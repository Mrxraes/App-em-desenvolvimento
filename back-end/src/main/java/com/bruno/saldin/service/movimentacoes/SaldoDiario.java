package com.bruno.saldin.service.movimentacoes;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Saldo no FIM DE CADA DIA, como num extrato de banco.
 *
 * Começa no saldo que veio dos meses anteriores e, do dia mais antigo para o mais novo,
 * soma as entradas e subtrai os gastos e os aportes. Cada dia termina com o saldo
 * acumulado até ele (o dia seguinte parte desse valor).
 */
public final class SaldoDiario {

    private SaldoDiario() {
    }

    /** Uma movimentação reduzida ao que importa para o saldo. */
    public record Lancamento(LocalDate dia, String tabela, BigDecimal valor) {}

    /** Entrada soma; gasto (saida) e aporte (investimento) subtraem. */
    public static BigDecimal efeito(String tabela, BigDecimal valor) {
        BigDecimal v = valor == null ? BigDecimal.ZERO : valor;
        return "entrada".equals(tabela) ? v : v.negate();
    }

    /** Saldo no fim de cada dia que tem movimentação, em ordem de data. */
    public static Map<LocalDate, BigDecimal> calcular(BigDecimal saldoInicial, List<Lancamento> lancamentos) {
        List<Lancamento> ordenados = new ArrayList<>(lancamentos);
        ordenados.sort(Comparator.comparing(Lancamento::dia));

        Map<LocalDate, BigDecimal> saldos = new TreeMap<>();
        BigDecimal saldo = saldoInicial == null ? BigDecimal.ZERO : saldoInicial;
        for (Lancamento l : ordenados) {
            saldo = saldo.add(efeito(l.tabela(), l.valor()));
            saldos.put(l.dia(), saldo);
        }
        return saldos;
    }
}
