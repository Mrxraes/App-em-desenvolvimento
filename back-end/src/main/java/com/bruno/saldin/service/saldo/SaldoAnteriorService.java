package com.bruno.saldin.service.saldo;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.YearMonth;

import org.springframework.stereotype.Service;

import com.bruno.saldin.config.CacheConfig;
import com.bruno.saldin.dto.saldo.SaldoAnteriorResponse;
import com.bruno.saldin.repository.autenticacao.TokenLoginRepository;
import com.bruno.saldin.repository.entrada.EntradaRepository;
import com.bruno.saldin.repository.investimento.InvestimentoRepository;
import com.bruno.saldin.repository.saida.SaidaRepository;
import com.bruno.saldin.service.cache.CacheUsuarioService;
import com.bruno.saldin.service.comum.Periodo;

/**
 * Saldo que sobrou dos meses anteriores e passa para o mês consultado
 * (como o saldo de uma conta no banco).
 *
 * Saldo antes de uma data = tudo o que entrou − gastos − aportes, do primeiro
 * registro até a data (sem incluí-la). Entradas incluem os rendimentos; aportes
 * diminuem o saldo, assim como no "Saldo atual" do Início.
 *
 * Uma regra só para Início, Transações e Relatórios: o valor é sempre o mesmo.
 */
@Service
public class SaldoAnteriorService {

    private final TokenLoginRepository tokenLoginRepositorio;
    private final EntradaRepository entradaRepository;
    private final SaidaRepository saidaRepository;
    private final InvestimentoRepository investimentoRepository;
    private final CacheUsuarioService cacheUsuario;

    public SaldoAnteriorService(
            TokenLoginRepository tokenLoginRepositorio,
            EntradaRepository entradaRepository,
            SaidaRepository saidaRepository,
            InvestimentoRepository investimentoRepository,
            CacheUsuarioService cacheUsuario
    ) {
        this.tokenLoginRepositorio = tokenLoginRepositorio;
        this.entradaRepository = entradaRepository;
        this.saidaRepository = saidaRepository;
        this.investimentoRepository = investimentoRepository;
        this.cacheUsuario = cacheUsuario;
    }

    /** Saldo final do mês anterior e do ano anterior ao mês da data informada. */
    public SaldoAnteriorResponse consultar(String token, LocalDateTime data) {
        Long idUsuario = tokenLoginRepositorio.getId(token);
        YearMonth mes = YearMonth.from(data);

        // Cache "saldoAnterior": por usuário e mês (5 min, limpo quando ele grava algo)
        return cacheUsuario.buscar(CacheConfig.SALDO_ANTERIOR, idUsuario, mes.toString(),
                () -> calcular(idUsuario, mes));
    }

    SaldoAnteriorResponse calcular(Long idUsuario, YearMonth mes) {
        LocalDateTime inicioDoAno = mes.withMonth(1).atDay(1).atStartOfDay();
        BigDecimal saldoAnoAnterior = saldoAntesDe(idUsuario, inicioDoAno);

        // Janeiro: o mês anterior é dezembro, então os dois valores são o mesmo
        BigDecimal saldoMesAnterior = mes.getMonthValue() == 1
                ? saldoAnoAnterior
                : saldoAntesDe(idUsuario, mes.atDay(1).atStartOfDay());

        return new SaldoAnteriorResponse(saldoMesAnterior, saldoAnoAnterior);
    }

    /** Tudo o que entrou − gastos − aportes do primeiro registro até {@code ate} (exclusive). */
    public BigDecimal saldoAntesDe(Long idUsuario, LocalDateTime ate) {
        LocalDateTime desde = Periodo.acumuladoAte(ate).inicio();
        return nz(entradaRepository.somarPeriodo(idUsuario, desde, ate))
                .subtract(nz(saidaRepository.somarGastos(idUsuario, desde, ate)))
                .subtract(nz(investimentoRepository.somarPeriodo(idUsuario, desde, ate)));
    }

    private static BigDecimal nz(BigDecimal valor) {
        return valor == null ? BigDecimal.ZERO : valor;
    }
}
