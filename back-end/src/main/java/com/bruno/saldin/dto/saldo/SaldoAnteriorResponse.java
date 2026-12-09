package com.bruno.saldin.dto.saldo;

import java.math.BigDecimal;

/**
 * Saldo que sobrou antes do mês consultado (POST /api/saldoMesAnterior).
 *
 * saldoMesAnterior: saldo final do mês anterior (tudo o que entrou − gastos − aportes
 *                   até o dia 1 do mês). Início e Transações somam este valor.
 * saldoAnoAnterior: o mesmo até 1º de janeiro do ano do mês consultado. Relatórios
 *                   parte dele e vai acumulando o resultado de cada mês.
 */
public class SaldoAnteriorResponse {

    private final BigDecimal saldoMesAnterior;
    private final BigDecimal saldoAnoAnterior;

    public SaldoAnteriorResponse(BigDecimal saldoMesAnterior, BigDecimal saldoAnoAnterior) {
        this.saldoMesAnterior = saldoMesAnterior;
        this.saldoAnoAnterior = saldoAnoAnterior;
    }

    public BigDecimal getSaldoMesAnterior() {
        return saldoMesAnterior;
    }

    public BigDecimal getSaldoAnoAnterior() {
        return saldoAnoAnterior;
    }
}
