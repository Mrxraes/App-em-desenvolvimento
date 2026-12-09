package com.bruno.saldin.service.saida;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.HashSet;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import com.bruno.saldin.repository.saida.SaidaAPagarRepository;
import com.bruno.saldin.service.comum.Pendencias;

/**
 * "A pagar": despesas com data POSTERIOR ao dia de referência.
 *
 * Regra (toda no back-end; o app só exibe):
 *   - totais (Início, Relatórios): até o dia escolhido = gasto realizado; depois dele = a pagar;
 *   - lista de Transações: até hoje = realizado; de amanhã em diante = a pagar.
 *
 * A regra de data fica em Pendencias, a mesma usada por "A receber" e "A investir".
 */
@Service
public class ServiceAPagar {

    public static final ZoneId FUSO_APP = Pendencias.FUSO_APP;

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

    /** Começo de amanhã no horário de Brasília (o mesmo horário em que as datas são gravadas). */
    LocalDateTime inicioDeAmanha() {
        return Pendencias.inicioDeAmanha(relogio);
    }

    /**
     * Total a pagar do dia seguinte ao escolhido até o fim do mês.
     * Nunca soma o que já está nos gastos realizados (Pendencias).
     */
    public BigDecimal totalDoMes(Long idUsuario, LocalDateTime dataReferencia) {
        if (idUsuario == null || dataReferencia == null) {
            return BigDecimal.ZERO;
        }
        return Pendencias.doMesParaTotais(dataReferencia)
                .map(p -> repoAPagar.somarAPagar(idUsuario, p.inicio(), p.fim()))
                .map(total -> total == null ? BigDecimal.ZERO : total)
                .orElse(BigDecimal.ZERO);
    }

    /** Ids das despesas a pagar no mês da data (para a lista de Transações). */
    public Set<Long> idsDoMes(Long idUsuario, LocalDateTime dataReferencia) {
        if (idUsuario == null || dataReferencia == null) {
            return Set.of();
        }
        return Pendencias.doMesParaLista(relogio, dataReferencia)
                .<Set<Long>>map(p -> new HashSet<>(repoAPagar.idsAPagar(idUsuario, p.inicio(), p.fim())))
                .orElse(Set.of());
    }
}
