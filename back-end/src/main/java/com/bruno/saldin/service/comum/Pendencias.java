package com.bruno.saldin.service.comum;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Optional;

/**
 * Regra de data comum a "A pagar", "A receber" e "A investir".
 *
 *   - hoje e dias anteriores = realizado;
 *   - de amanhã em diante    = pendência.
 *
 * Fuso: "hoje" é o dia no Brasil (America/Sao_Paulo). As datas chegam do app em UTC
 * e são gravadas assim, então o começo de amanhã no Brasil é convertido para UTC
 * antes de ir ao banco. Assim o servidor (UTC no Render) e o PC local dão o mesmo resultado.
 */
public final class Pendencias {

    public static final ZoneId FUSO_APP = ZoneId.of("America/Sao_Paulo");

    private Pendencias() {
    }

    /** Começo de amanhã (horário do Brasil) expresso em UTC, como as datas são gravadas. */
    public static LocalDateTime inicioDeAmanhaUtc(Clock relogio) {
        return LocalDate.now(relogio.withZone(FUSO_APP))
                .plusDays(1)
                .atStartOfDay(FUSO_APP)
                .withZoneSameInstant(ZoneOffset.UTC)
                .toLocalDateTime();
    }

    /**
     * Período das pendências usado nos TOTAIS do mês da data de referência.
     *
     * Começa no maior entre "amanhã" e o fim do período dos valores realizados
     * (Periodo.doMesAte). Assim nada entra nas duas somas, mesmo no fim da noite,
     * quando a data enviada pelo app (UTC) já é o dia seguinte.
     * Meses passados: vazio.
     */
    public static Optional<Periodo> doMesParaTotais(Clock relogio, LocalDateTime dataReferencia) {
        LocalDateTime fimDoMes = inicioDoMes(dataReferencia).plusMonths(1);
        LocalDateTime fimRealizado = Periodo.doMesAte(dataReferencia).fim();
        LocalDateTime inicio = maior(inicioDeAmanhaUtc(relogio), fimRealizado);
        return inicio.isBefore(fimDoMes) ? Optional.of(new Periodo(inicio, fimDoMes)) : Optional.empty();
    }

    /**
     * Período das pendências usado para MARCAR movimentações na lista do mês
     * (a lista de Transações mostra o mês inteiro). Meses passados: vazio.
     */
    public static Optional<Periodo> doMesParaLista(Clock relogio, LocalDateTime dataReferencia) {
        LocalDateTime inicioMes = inicioDoMes(dataReferencia);
        LocalDateTime fimDoMes = inicioMes.plusMonths(1);
        LocalDateTime inicio = maior(inicioDeAmanhaUtc(relogio), inicioMes);
        return inicio.isBefore(fimDoMes) ? Optional.of(new Periodo(inicio, fimDoMes)) : Optional.empty();
    }

    private static LocalDateTime inicioDoMes(LocalDateTime data) {
        return data.toLocalDate().withDayOfMonth(1).atStartOfDay();
    }

    private static LocalDateTime maior(LocalDateTime a, LocalDateTime b) {
        return a.isAfter(b) ? a : b;
    }
}
