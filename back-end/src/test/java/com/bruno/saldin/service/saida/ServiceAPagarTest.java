package com.bruno.saldin.service.saida;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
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
import com.bruno.saldin.repository.saida.SaidaAPagarRepository;

/**
 * Regra do "A pagar" sem banco: relógio fixo + repositório simulado.
 * As datas do banco estão no horário de Brasília; "hoje" é o dia no Brasil (UTC-3),
 * mesmo com o servidor em UTC.
 */
class ServiceAPagarTest {

    private static final Long USUARIO = 7L;

    /** Relógio parado num instante UTC (como o servidor na Render). */
    private static Clock em(String instanteUtc) {
        return Clock.fixed(Instant.parse(instanteUtc), ZoneOffset.UTC);
    }

    @Test
    void amanhaEhMeiaNoiteNoHorarioDeBrasilia() {
        // 8/12 às 14h no Brasil (17h UTC) → amanhã começa 9/12 00:00 (Brasília)
        ServiceAPagar service = new ServiceAPagar(mock(SaidaAPagarRepository.class), em("2026-12-08T17:00:00Z"));
        assertEquals(LocalDateTime.of(2026, 12, 9, 0, 0), service.inicioDeAmanha());
    }

    @Test
    void depoisDas21hNoBrasilAindaEhOMesmoDia() {
        // 8/12 às 22h no Brasil = 9/12 01:00 UTC. "Hoje" continua sendo 8/12.
        ServiceAPagar service = new ServiceAPagar(mock(SaidaAPagarRepository.class), em("2026-12-09T01:00:00Z"));
        assertEquals(LocalDateTime.of(2026, 12, 9, 0, 0), service.inicioDeAmanha());
    }

    @Test
    void totalDoMesVaiDoDiaSeguinteAoEscolhidoAteOFimDoMes() {
        SaidaAPagarRepository repo = mock(SaidaAPagarRepository.class);
        when(repo.somarAPagar(eq(USUARIO), any(), any())).thenReturn(new BigDecimal("350.00"));
        ServiceAPagar service = new ServiceAPagar(repo, em("2026-12-08T17:00:00Z"));

        BigDecimal total = service.totalDoMes(USUARIO, LocalDateTime.of(2026, 12, 8, 17, 0));

        assertEquals(new BigDecimal("350.00"), total);
        verify(repo).somarAPagar(USUARIO,
                LocalDateTime.of(2026, 12, 9, 0, 0),   // logo depois do dia escolhido (fim dos gastos realizados)
                LocalDateTime.of(2027, 1, 1, 0, 0));   // fim do mês
    }

    @Test
    void diaAnteriorAHojeNaoDeixaNadaNoLimbo() {
        // Hoje é 8/12, mas a pessoa escolheu 1/12: tudo de 2/12 em diante é "a pagar".
        SaidaAPagarRepository repo = mock(SaidaAPagarRepository.class);
        when(repo.somarAPagar(eq(USUARIO), any(), any())).thenReturn(BigDecimal.TEN);
        ServiceAPagar service = new ServiceAPagar(repo, em("2026-12-08T17:00:00Z"));

        service.totalDoMes(USUARIO, LocalDateTime.of(2026, 12, 1, 15, 0));

        verify(repo).somarAPagar(USUARIO, LocalDateTime.of(2026, 12, 2, 0, 0), LocalDateTime.of(2027, 1, 1, 0, 0));
    }

    @Test
    void diaFuturoComecaDepoisDele() {
        SaidaAPagarRepository repo = mock(SaidaAPagarRepository.class);
        when(repo.somarAPagar(eq(USUARIO), any(), any())).thenReturn(BigDecimal.TEN);
        ServiceAPagar service = new ServiceAPagar(repo, em("2026-12-08T17:00:00Z"));

        service.totalDoMes(USUARIO, LocalDateTime.of(2026, 12, 20, 15, 0));

        verify(repo).somarAPagar(USUARIO, LocalDateTime.of(2026, 12, 21, 0, 0), LocalDateTime.of(2027, 1, 1, 0, 0));
    }

    @Test
    void noFimDaNoiteNaoContaDuasVezesOQueJaEstaNosGastos() {
        // 8/12 às 22h no Brasil: o app manda a data 9/12 01:00 (UTC), então os gastos vão até 10/12 00:00.
        // O "a pagar" começa no fim dos gastos, não às 03:00 do dia 9.
        SaidaAPagarRepository repo = mock(SaidaAPagarRepository.class);
        when(repo.somarAPagar(eq(USUARIO), any(), any())).thenReturn(BigDecimal.TEN);
        ServiceAPagar service = new ServiceAPagar(repo, em("2026-12-09T01:00:00Z"));

        service.totalDoMes(USUARIO, LocalDateTime.of(2026, 12, 9, 1, 0));

        verify(repo).somarAPagar(USUARIO,
                LocalDateTime.of(2026, 12, 10, 0, 0),
                LocalDateTime.of(2027, 1, 1, 0, 0));
    }

    @Test
    void diaNoMeioDeUmMesPassadoMostraORestoDaqueleMes() {
        SaidaAPagarRepository repo = mock(SaidaAPagarRepository.class);
        when(repo.somarAPagar(eq(USUARIO), any(), any())).thenReturn(BigDecimal.TEN);
        ServiceAPagar service = new ServiceAPagar(repo, em("2026-12-08T17:00:00Z"));

        service.totalDoMes(USUARIO, LocalDateTime.of(2026, 11, 15, 12, 0));

        verify(repo).somarAPagar(USUARIO, LocalDateTime.of(2026, 11, 16, 0, 0), LocalDateTime.of(2026, 12, 1, 0, 0));
    }

    @Test
    void ultimoDiaDoMesNaoTemNadaAPagarNoMesmoMes() {
        // 31/12 escolhido: o dia seguinte já é janeiro.
        SaidaAPagarRepository repo = mock(SaidaAPagarRepository.class);
        ServiceAPagar service = new ServiceAPagar(repo, em("2026-12-08T17:00:00Z"));

        assertEquals(BigDecimal.ZERO, service.totalDoMes(USUARIO, LocalDateTime.of(2026, 12, 31, 17, 0)));
        verify(repo, never()).somarAPagar(any(), any(), any());
    }

    @Test
    void idsDeMesFuturoComecamNoInicioDoMes() {
        SaidaAPagarRepository repo = mock(SaidaAPagarRepository.class);
        when(repo.idsAPagar(eq(USUARIO), any(), any())).thenReturn(List.of(1L, 2L));
        ServiceAPagar service = new ServiceAPagar(repo, em("2026-12-08T17:00:00Z"));

        Set<Long> ids = service.idsDoMes(USUARIO, LocalDateTime.of(2027, 1, 1, 0, 0));

        assertEquals(Set.of(1L, 2L), ids);
        verify(repo).idsAPagar(USUARIO,
                LocalDateTime.of(2027, 1, 1, 0, 0),
                LocalDateTime.of(2027, 2, 1, 0, 0));
    }

    @Test
    void idsDoMesAtualComecamAmanha() {
        SaidaAPagarRepository repo = mock(SaidaAPagarRepository.class);
        when(repo.idsAPagar(eq(USUARIO), any(), any())).thenReturn(List.of());
        ServiceAPagar service = new ServiceAPagar(repo, em("2026-12-08T17:00:00Z"));

        assertTrue(service.idsDoMes(USUARIO, LocalDateTime.of(2026, 12, 1, 3, 0)).isEmpty());
        verify(repo).idsAPagar(USUARIO,
                LocalDateTime.of(2026, 12, 9, 0, 0),
                LocalDateTime.of(2027, 1, 1, 0, 0));
    }

    @Test
    void semUsuarioNaoConsultaOBanco() {
        SaidaAPagarRepository repo = mock(SaidaAPagarRepository.class);
        ServiceAPagar service = new ServiceAPagar(repo, em("2026-12-08T17:00:00Z"));

        assertEquals(BigDecimal.ZERO, service.totalDoMes(null, LocalDateTime.of(2026, 12, 8, 17, 0)));
        assertTrue(service.idsDoMes(null, LocalDateTime.of(2026, 12, 8, 17, 0)).isEmpty());
        verify(repo, never()).somarAPagar(any(), any(), any());
        verify(repo, never()).idsAPagar(any(), any(), any());
    }
}
