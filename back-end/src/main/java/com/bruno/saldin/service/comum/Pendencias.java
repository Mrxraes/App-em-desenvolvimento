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
 * Totais (Início, Relatórios): o limite é o DIA ESCOLHIDO na tela
 * (realizado até ele, pendente depois dele).
 * Lista de Transações: o limite é HOJE de verdade (de amanhã em diante = pendência).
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
     * Período das pendências usado nos TOTAIS (Início e Relatórios), a partir do DIA ESCOLHIDO:
     *
     *   - realizado = do dia 1 até o dia escolhido (Periodo.doMesAte);
     *   - pendente  = do dia seguinte ao escolhido até o fim do mês.
     *
     * As duas faixas se encostam: nada fica de fora ("limbo") e nada é contado duas vezes,
     * seja o dia escolhido hoje, um dia passado ou um dia futuro.
     * Último dia do mês: vazio.
     */
    public static Optional<Periodo> doMesParaTotais(LocalDateTime dataReferencia) {
        LocalDateTime fimDoMes = inicioDoMes(dataReferencia).plusMonths(1);
        LocalDateTime inicio = Periodo.doMesAte(dataReferencia).fim();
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
