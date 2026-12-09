package com.bruno.saldin.service.entrada;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;
import com.bruno.saldin.models.investimento.Investimento;
import com.bruno.saldin.repository.entrada.EntradaAReceberRepository;
import com.bruno.saldin.repository.investimento.InvestimentoAInvestirRepository;

/**
 * Regra do "A receber" e da estimativa de rendimentos sem banco:
 * relógio fixo + repositórios simulados. "Hoje" é o dia no Brasil (UTC-3).
 */
class ServiceAReceberTest {

    private static final Long USUARIO = 7L;

    // 8/12/2026 às 14h no Brasil → amanhã começa 9/12 03:00 UTC
    private static final Clock HOJE = Clock.fixed(Instant.parse("2026-12-08T17:00:00Z"), ZoneOffset.UTC);
    private static final LocalDateTime REFERENCIA = LocalDateTime.of(2026, 12, 8, 17, 0);
    // Lista de Transações: a partir de amanhã de verdade (9/12 00:00 no Brasil = 03:00 UTC)
    private static final LocalDateTime AMANHA_UTC = LocalDateTime.of(2026, 12, 9, 3, 0);
    // Totais: logo depois do dia escolhido (REFERENCIA = 8/12)
    private static final LocalDateTime DEPOIS_DO_DIA = LocalDateTime.of(2026, 12, 9, 0, 0);
    private static final LocalDateTime FIM_DO_MES = LocalDateTime.of(2027, 1, 1, 0, 0);

    private final EntradaAReceberRepository repoEntradas = mock(EntradaAReceberRepository.class);
    private final InvestimentoAInvestirRepository repoInvestimentos = mock(InvestimentoAInvestirRepository.class);
    private final ServiceAReceber service = new ServiceAReceber(repoEntradas, repoInvestimentos, HOJE);

    private static Investimento aporte(String valor, LocalDateTime data, String taxa, String periodo, Integer prazo) {
        return new Investimento(USUARIO, 1, "Teste", new BigDecimal(valor), data, "",
                taxa == null ? null : new BigDecimal(taxa), periodo, prazo, "USUARIO");
    }

    @Test
    void totalDoMesVaiDoDiaSeguinteAoEscolhidoAteOFimDoMes() {
        when(repoEntradas.somarAReceber(eq(USUARIO), any(), any())).thenReturn(new BigDecimal("1200.00"));

        assertEquals(new BigDecimal("1200.00"), service.totalDoMes(USUARIO, REFERENCIA));
        verify(repoEntradas).somarAReceber(USUARIO, DEPOIS_DO_DIA, FIM_DO_MES);
    }

    @Test
    void diaAnteriorAHojeNaoDeixaNadaNoLimbo() {
        // Hoje é 8/12, mas a pessoa escolheu 1/12: tudo de 2/12 em diante é "a receber".
        service.totalDoMes(USUARIO, LocalDateTime.of(2026, 12, 1, 15, 0));
        verify(repoEntradas).somarAReceber(USUARIO, LocalDateTime.of(2026, 12, 2, 0, 0), FIM_DO_MES);
    }

    @Test
    void ultimoDiaDoMesNaoTemNadaAReceber() {
        LocalDateTime ultimoDia = LocalDateTime.of(2026, 12, 31, 15, 0);
        assertEquals(BigDecimal.ZERO, service.totalDoMes(USUARIO, ultimoDia));
        assertEquals(BigDecimal.ZERO, service.rendimentosEstimadosDoMes(USUARIO, ultimoDia));
        verify(repoEntradas, never()).somarAReceber(any(), any(), any());
        verify(repoInvestimentos, never()).aportesAntesDe(any(), any());
    }

    @Test
    void idsDoMesAtualComecamAmanha() {
        when(repoEntradas.idsAReceber(eq(USUARIO), any(), any())).thenReturn(List.of(5L));

        assertEquals(Set.of(5L), service.idsDoMes(USUARIO, LocalDateTime.of(2026, 12, 1, 3, 0)));
        verify(repoEntradas).idsAReceber(USUARIO, AMANHA_UTC, FIM_DO_MES);
    }

    @Test
    void semUsuarioNaoConsultaOBanco() {
        assertEquals(BigDecimal.ZERO, service.totalDoMes(null, REFERENCIA));
        assertEquals(BigDecimal.ZERO, service.rendimentosEstimadosDoMes(null, REFERENCIA));
        assertTrue(service.idsDoMes(null, REFERENCIA).isEmpty());
        verify(repoEntradas, never()).somarAReceber(any(), any(), any());
        verify(repoInvestimentos, never()).aportesAntesDe(any(), any());
    }

    @Test
    void estimativaUsaATaxaMensalNoQueFaltaDoMes() {
        when(repoInvestimentos.aportesAntesDe(USUARIO, DEPOIS_DO_DIA)).thenReturn(List.of(
                aporte("1000.00", LocalDateTime.of(2026, 10, 1, 12, 0), "1", "MES", null)));

        // Falta: 9/12 00:00 → 1/1 00:00 = 552 h de um mês de 744 h
        double esperado = 1000 * (Math.pow(1.01, 552.0 / 744.0) - 1);
        assertEquals(BigDecimal.valueOf(esperado).setScale(2, RoundingMode.HALF_EVEN),
                service.rendimentosEstimadosDoMes(USUARIO, REFERENCIA));
    }

    @Test
    void estimativaConverteTaxaAnualEmMensal() {
        when(repoInvestimentos.aportesAntesDe(USUARIO, DEPOIS_DO_DIA)).thenReturn(List.of(
                aporte("1000.00", LocalDateTime.of(2026, 10, 1, 12, 0), "12", "ANO", null)));

        double mensal = Math.pow(1.12, 1.0 / 12.0) - 1;
        double esperado = 1000 * (Math.pow(1 + mensal, 552.0 / 744.0) - 1);
        assertEquals(BigDecimal.valueOf(esperado).setScale(2, RoundingMode.HALF_EVEN),
                service.rendimentosEstimadosDoMes(USUARIO, REFERENCIA));
    }

    @Test
    void estimativaIgnoraAporteSemTaxaEComPrazoEncerrado() {
        when(repoInvestimentos.aportesAntesDe(USUARIO, DEPOIS_DO_DIA)).thenReturn(List.of(
                aporte("1000.00", LocalDateTime.of(2026, 10, 1, 12, 0), null, null, null),
                // 2 meses a partir de 1/10 → terminou em 1/12
                aporte("5000.00", LocalDateTime.of(2026, 10, 1, 12, 0), "1", "MES", 2)));

        assertEquals(new BigDecimal("0.00"), service.rendimentosEstimadosDoMes(USUARIO, REFERENCIA));
    }

    @Test
    void estimativaContaSoAteOFimDoPrazo() {
        // 1 mês a partir de 15/11 12:00 → termina 15/12 12:00 (156 h depois de 9/12 00:00)
        when(repoInvestimentos.aportesAntesDe(USUARIO, DEPOIS_DO_DIA)).thenReturn(List.of(
                aporte("1000.00", LocalDateTime.of(2026, 11, 15, 12, 0), "1", "MES", 1)));

        double esperado = 1000 * (Math.pow(1.01, 156.0 / 744.0) - 1);
        assertEquals(BigDecimal.valueOf(esperado).setScale(2, RoundingMode.HALF_EVEN),
                service.rendimentosEstimadosDoMes(USUARIO, REFERENCIA));
    }
}
