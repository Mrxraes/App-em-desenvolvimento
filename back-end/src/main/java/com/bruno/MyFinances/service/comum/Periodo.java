package com.bruno.MyFinances.service.comum;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Intervalo [inicio, fim) usado nas somas por período.
 */
public record Periodo(LocalDateTime inicio, LocalDateTime fim) {

    /** Do dia 1 do mês até o fim do dia informado (mesma regra das telas atuais). */
    public static Periodo doMesAte(LocalDateTime data) {
        LocalDate dia = data.toLocalDate();
        return new Periodo(dia.withDayOfMonth(1).atStartOfDay(), dia.plusDays(1).atStartOfDay());
    }

    /** O mês anterior inteiro. */
    public static Periodo mesAnterior(LocalDateTime data) {
        LocalDate inicioMes = data.toLocalDate().withDayOfMonth(1);
        return new Periodo(inicioMes.minusMonths(1).atStartOfDay(), inicioMes.atStartOfDay());
    }

    /** Desde o início até o fim do dia informado (acumulado). */
    public static Periodo acumuladoAte(LocalDateTime data) {
        return new Periodo(LocalDate.of(1900, 1, 1).atStartOfDay(), data.toLocalDate().plusDays(1).atStartOfDay());
    }

    /**
     * Variação em relação ao mês anterior.
     * Mantém a regra antiga: sem valor no mês anterior → devolve o próprio total
     * (as telas atuais já tratam esse caso). Nunca divide por zero.
     */
    public static BigDecimal variacaoPercentual(BigDecimal atual, BigDecimal anterior) {
        if (anterior.signum() == 0) {
            return atual.signum() == 0 ? BigDecimal.ZERO : atual;
        }
        return atual.subtract(anterior)
                .divide(anterior, 6, RoundingMode.HALF_EVEN)
                .multiply(BigDecimal.valueOf(100));
    }
}
