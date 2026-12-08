package com.bruno.MyFinances.service.saida;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import com.bruno.MyFinances.repository.saida.SaidaAPagarRepository;
import com.bruno.MyFinances.service.comum.Periodo;

/**
 * "A pagar": despesas com data POSTERIOR a hoje.
 *
 * Regra (toda no back-end; o app só exibe):
 *   - hoje e dias anteriores = gasto realizado;
 *   - de amanhã em diante    = a pagar.
 *
 * Fuso: "hoje" é o dia no Brasil (America/Sao_Paulo). As datas chegam do app em UTC
 * e são gravadas assim, então o começo de amanhã no Brasil é convertido para UTC
 * antes de ir ao banco. Assim o servidor (UTC no Render) e o PC local dão o mesmo resultado.
 */
@Service
public class ServiceAPagar {

    public static final ZoneId FUSO_APP = ZoneId.of("America/Sao_Paulo");

    private final SaidaAPagarRepository repoAPagar;
    private final Clock relogio;

    @Autowired
    public ServiceAPagar(SaidaAPagarRepository repoAPagar) {
        this(repoAPagar, Clock.system(FUSO_APP));
    }

    /** Relógio injetável: permite testar a virada do dia sem depender da hora real. */
    ServiceAPagar(SaidaAPagarRepository repoAPagar, Clock relogio) {
        this.repoAPagar = repoAPagar;
        this.relogio = relogio;
    }

    /** Começo de amanhã (horário do Brasil) expresso em UTC, como as datas são gravadas. */
    LocalDateTime inicioDeAmanhaUtc() {
        return LocalDate.now(relogio.withZone(FUSO_APP))
                .plusDays(1)
                .atStartOfDay(FUSO_APP)
                .withZoneSameInstant(ZoneOffset.UTC)
                .toLocalDateTime();
    }

    /**
     * Total a pagar no mês da data de referência: de amanhã até o fim do mês.
     *
     * Começa no maior entre "amanhã" e o fim do período dos gastos realizados
     * (Periodo.doMesAte). Assim nenhuma despesa entra nas duas somas, mesmo no
     * fim da noite, quando a data enviada pelo app (UTC) já é o dia seguinte.
     * Meses passados: o limite já passou do fim do mês → zero.
     */
    public BigDecimal totalDoMes(Long idUsuario, LocalDateTime dataReferencia) {
        if (idUsuario == null || dataReferencia == null) {
            return BigDecimal.ZERO;
        }

        LocalDateTime fimDoMes = inicioDoMes(dataReferencia).plusMonths(1);
        LocalDateTime fimDosGastos = Periodo.doMesAte(dataReferencia).fim();
        LocalDateTime inicio = maior(inicioDeAmanhaUtc(), fimDosGastos);

        if (!inicio.isBefore(fimDoMes)) {
            return BigDecimal.ZERO;
        }

        BigDecimal total = repoAPagar.somarAPagar(idUsuario, inicio, fimDoMes);
        return total == null ? BigDecimal.ZERO : total;
    }

    /** Ids das despesas a pagar no mês da data (para a lista de Transações). */
    public Set<Long> idsDoMes(Long idUsuario, LocalDateTime dataReferencia) {
        if (idUsuario == null || dataReferencia == null) {
            return Set.of();
        }

        LocalDateTime inicioMes = inicioDoMes(dataReferencia);
        LocalDateTime fimDoMes = inicioMes.plusMonths(1);
        LocalDateTime inicio = maior(inicioDeAmanhaUtc(), inicioMes);

        if (!inicio.isBefore(fimDoMes)) {
            return Set.of();
        }

        return new HashSet<>(repoAPagar.idsAPagar(idUsuario, inicio, fimDoMes));
    }

    private static LocalDateTime inicioDoMes(LocalDateTime data) {
        return data.toLocalDate().withDayOfMonth(1).atStartOfDay();
    }

    private static LocalDateTime maior(LocalDateTime a, LocalDateTime b) {
        return a.isAfter(b) ? a : b;
    }
}
