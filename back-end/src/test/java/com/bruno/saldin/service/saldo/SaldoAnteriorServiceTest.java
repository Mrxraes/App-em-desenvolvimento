package com.bruno.saldin.service.saldo;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.YearMonth;

import org.junit.jupiter.api.Test;

import com.bruno.saldin.dto.saldo.SaldoAnteriorResponse;
import com.bruno.saldin.repository.autenticacao.TokenLoginRepository;
import com.bruno.saldin.repository.entrada.EntradaRepository;
import com.bruno.saldin.repository.investimento.InvestimentoRepository;
import com.bruno.saldin.repository.saida.SaidaRepository;
import com.bruno.saldin.service.cache.CacheUsuarioService;

/** Saldo que sobrou dos meses anteriores, sem banco. */
class SaldoAnteriorServiceTest {

    private static final Long USUARIO = 7L;
    private static final LocalDateTime DESDE = LocalDateTime.of(1900, 1, 1, 0, 0);
    private static final LocalDateTime INICIO_DEZ = LocalDateTime.of(2026, 12, 1, 0, 0);
    private static final LocalDateTime INICIO_ANO = LocalDateTime.of(2026, 1, 1, 0, 0);

    private final EntradaRepository entradas = mock(EntradaRepository.class);
    private final SaidaRepository saidas = mock(SaidaRepository.class);
    private final InvestimentoRepository investimentos = mock(InvestimentoRepository.class);
    private final SaldoAnteriorService service = new SaldoAnteriorService(
            mock(TokenLoginRepository.class), entradas, saidas, investimentos, mock(CacheUsuarioService.class));

    @Test
    void entradasMenosGastosMenosAportesDoPrimeiroRegistroAteODia1() {
        when(entradas.somarPeriodo(USUARIO, DESDE, INICIO_DEZ)).thenReturn(new BigDecimal("20000.00"));
        when(saidas.somarGastos(USUARIO, DESDE, INICIO_DEZ)).thenReturn(new BigDecimal("7000.00"));
        when(investimentos.somarPeriodo(USUARIO, DESDE, INICIO_DEZ)).thenReturn(new BigDecimal("1913.50"));

        assertEquals(new BigDecimal("11086.50"), service.saldoAntesDe(USUARIO, INICIO_DEZ));
    }

    @Test
    void mesAnteriorNegativoPassaNegativo() {
        when(entradas.somarPeriodo(eq(USUARIO), any(), any())).thenReturn(new BigDecimal("100.00"));
        when(saidas.somarGastos(eq(USUARIO), any(), any())).thenReturn(new BigDecimal("250.00"));
        when(investimentos.somarPeriodo(eq(USUARIO), any(), any())).thenReturn(BigDecimal.ZERO);

        assertEquals(new BigDecimal("-150.00"), service.saldoAntesDe(USUARIO, INICIO_DEZ));
    }

    @Test
    void semRegistrosOuSomasNulasDaZero() {
        assertEquals(BigDecimal.ZERO, service.saldoAntesDe(USUARIO, INICIO_DEZ));
    }

    @Test
    void devolveOSaldoDoMesAnteriorEODoAnoAnterior() {
        when(entradas.somarPeriodo(USUARIO, DESDE, INICIO_DEZ)).thenReturn(new BigDecimal("9000"));
        when(entradas.somarPeriodo(USUARIO, DESDE, INICIO_ANO)).thenReturn(new BigDecimal("1500"));

        SaldoAnteriorResponse r = service.calcular(USUARIO, YearMonth.of(2026, 12));

        assertEquals(new BigDecimal("9000"), r.getSaldoMesAnterior());
        assertEquals(new BigDecimal("1500"), r.getSaldoAnoAnterior());
    }

    @Test
    void emJaneiroOMesAnteriorEOAnoAnteriorSaoOMesmo() {
        when(entradas.somarPeriodo(USUARIO, DESDE, INICIO_ANO)).thenReturn(new BigDecimal("1500"));

        SaldoAnteriorResponse r = service.calcular(USUARIO, YearMonth.of(2026, 1));

        assertEquals(new BigDecimal("1500"), r.getSaldoMesAnterior());
        assertEquals(new BigDecimal("1500"), r.getSaldoAnoAnterior());
    }
}
