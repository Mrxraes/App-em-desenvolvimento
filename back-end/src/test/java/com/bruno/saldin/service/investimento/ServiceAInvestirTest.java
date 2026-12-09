package com.bruno.saldin.service.investimento;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.Test;
import com.bruno.saldin.repository.investimento.InvestimentoAInvestirRepository;

/** Regra do "A investir" (aportes agendados) sem banco. */
class ServiceAInvestirTest {

    private static final Long USUARIO = 7L;
    private static final Clock HOJE = Clock.fixed(Instant.parse("2026-12-08T17:00:00Z"), ZoneOffset.UTC);

    private final InvestimentoAInvestirRepository repo = mock(InvestimentoAInvestirRepository.class);
    private final ServiceAInvestir service = new ServiceAInvestir(repo, HOJE);

    @Test
    void totalDoMesVaiDoDiaSeguinteAoEscolhidoAteOFimDoMes() {
        when(repo.somarAInvestir(eq(USUARIO), any(), any())).thenReturn(new BigDecimal("500.00"));

        assertEquals(new BigDecimal("500.00"), service.totalDoMes(USUARIO, LocalDateTime.of(2026, 12, 8, 17, 0)));
        verify(repo).somarAInvestir(USUARIO, LocalDateTime.of(2026, 12, 9, 0, 0), LocalDateTime.of(2027, 1, 1, 0, 0));
    }

    @Test
    void diaAnteriorAHojeNaoDeixaNadaNoLimbo() {
        // Hoje é 8/12, mas a pessoa escolheu 1/12: os aportes de 2/12 em diante são "a investir".
        service.totalDoMes(USUARIO, LocalDateTime.of(2026, 12, 1, 15, 0));
        verify(repo).somarAInvestir(USUARIO, LocalDateTime.of(2026, 12, 2, 0, 0), LocalDateTime.of(2027, 1, 1, 0, 0));
    }

    @Test
    void noFimDaNoiteNaoContaDuasVezesOQueJaEstaNoInvestido() {
        // 8/12 às 22h no Brasil: o app manda 9/12 01:00 (UTC), o investido vai até 10/12 00:00.
        Clock noite = Clock.fixed(Instant.parse("2026-12-09T01:00:00Z"), ZoneOffset.UTC);
        ServiceAInvestir tarde = new ServiceAInvestir(repo, noite);
        when(repo.somarAInvestir(eq(USUARIO), any(), any())).thenReturn(BigDecimal.ONE);

        tarde.totalDoMes(USUARIO, LocalDateTime.of(2026, 12, 9, 1, 0));

        verify(repo).somarAInvestir(USUARIO, LocalDateTime.of(2026, 12, 10, 0, 0), LocalDateTime.of(2027, 1, 1, 0, 0));
    }

    @Test
    void ultimoDiaDoMesNaoTemNadaAInvestir() {
        assertEquals(BigDecimal.ZERO, service.totalDoMes(USUARIO, LocalDateTime.of(2026, 12, 31, 12, 0)));
        verify(repo, never()).somarAInvestir(any(), any(), any());
    }

    @Test
    void idsDeMesFuturoComecamNoInicioDoMes() {
        when(repo.idsAInvestir(eq(USUARIO), any(), any())).thenReturn(List.of(3L));

        assertEquals(Set.of(3L), service.idsDoMes(USUARIO, LocalDateTime.of(2027, 1, 1, 0, 0)));
        verify(repo).idsAInvestir(USUARIO, LocalDateTime.of(2027, 1, 1, 0, 0), LocalDateTime.of(2027, 2, 1, 0, 0));
    }
}
