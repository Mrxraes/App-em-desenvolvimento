package com.bruno.saldin.service.movimentacoes;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import com.bruno.saldin.service.movimentacoes.SaldoDiario.Lancamento;

/** Extrato: saldo no fim de cada dia, partindo do que sobrou do mês anterior. */
class SaldoDiarioTest {

    private static Lancamento l(int dia, String tabela, String valor) {
        return new Lancamento(LocalDate.of(2026, 12, dia), tabela, new BigDecimal(valor));
    }

    @Test
    void partimDoSaldoDoMesAnteriorEEncadeiamOsDias() {
        // Sobrou 3.000 de novembro; dia 5 entra salário; dia 6 aporte e mercado; dia 20 freela
        Map<LocalDate, BigDecimal> saldos = SaldoDiario.calcular(new BigDecimal("3000.00"), List.of(
                l(5, "entrada", "6200.00"),
                l(6, "investimento", "500.00"),
                l(6, "saida", "640.00"),
                l(20, "entrada", "800.00")));

        assertEquals(new BigDecimal("9200.00"), saldos.get(LocalDate.of(2026, 12, 5)));
        assertEquals(new BigDecimal("8060.00"), saldos.get(LocalDate.of(2026, 12, 6)));   // só o fim do dia
        assertEquals(new BigDecimal("8860.00"), saldos.get(LocalDate.of(2026, 12, 20)));
        assertEquals(3, saldos.size());
    }

    @Test
    void ordemDaListaNaoImporta() {
        // A lista do app vem do mais novo para o mais antigo
        Map<LocalDate, BigDecimal> saldos = SaldoDiario.calcular(BigDecimal.ZERO, List.of(
                l(20, "saida", "100.00"),
                l(5, "entrada", "1000.00")));

        assertEquals(new BigDecimal("1000.00"), saldos.get(LocalDate.of(2026, 12, 5)));
        assertEquals(new BigDecimal("900.00"), saldos.get(LocalDate.of(2026, 12, 20)));
    }

    @Test
    void saldoPodeFicarNegativo() {
        Map<LocalDate, BigDecimal> saldos = SaldoDiario.calcular(new BigDecimal("50.00"), List.of(
                l(3, "saida", "200.00")));

        assertEquals(new BigDecimal("-150.00"), saldos.get(LocalDate.of(2026, 12, 3)));
    }

    @Test
    void mesSemMovimentacoesNaoTemDias() {
        assertTrue(SaldoDiario.calcular(new BigDecimal("10.00"), List.of()).isEmpty());
    }

    @Test
    void entradaSomaGastoEAporteSubtraem() {
        assertEquals(new BigDecimal("10"), SaldoDiario.efeito("entrada", BigDecimal.TEN));
        assertEquals(new BigDecimal("-10"), SaldoDiario.efeito("saida", BigDecimal.TEN));
        assertEquals(new BigDecimal("-10"), SaldoDiario.efeito("investimento", BigDecimal.TEN));
    }
}
