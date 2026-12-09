package com.bruno.saldin.service.saida;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;
import com.bruno.saldin.config.CacheConfig;
import com.bruno.saldin.models.categoria.Categoria;
import com.bruno.saldin.repository.autenticacao.TokenLoginRepository;
import com.bruno.saldin.repository.investimento.InvestimentoRepository;
import com.bruno.saldin.repository.saida.SaidaRepository;
import com.bruno.saldin.service.cache.CacheUsuarioService;
import com.bruno.saldin.service.comum.Periodo;
import com.bruno.saldin.service.investimento.ServiceAInvestir;


/**
 * Totais de GASTOS e de INVESTIDO no mês.
 */
@Service
public class ServiceGasto {

    private final SaidaRepository repoSaida;
    private final InvestimentoRepository repoInvestimento;
    private final TokenLoginRepository tokenLoginRepositorio;
    private final CacheUsuarioService cacheUsuario;
    private final ServiceAPagar serviceAPagar;
    private final ServiceAInvestir serviceAInvestir;

    public ServiceGasto(SaidaRepository repoSaida,
                        InvestimentoRepository repoInvestimento,
                        TokenLoginRepository tokenLoginRepositorio,
                        CacheUsuarioService cacheUsuario,
                        ServiceAPagar serviceAPagar,
                        ServiceAInvestir serviceAInvestir) {
        this.serviceAPagar = serviceAPagar;
        this.serviceAInvestir = serviceAInvestir;
        this.repoSaida = repoSaida;
        this.repoInvestimento = repoInvestimento;
        this.tokenLoginRepositorio = tokenLoginRepositorio;
        this.cacheUsuario = cacheUsuario;
    }

    /*
     * Do dia 1 do mês até a data informada.
     *   0 = gastos fixos
     *   1 = gastos variáveis
     *   2 = investido (aportes)
     *   3 = total de SAÍDAS DO DINHEIRO = gastos + investido
     *       (mantido assim para o saldo da Home não mudar até a tela ser atualizada)
     *   4 = % do item 3 em relação ao mês anterior inteiro
     *   5 = total de GASTOS (sem investimentos)
     *   6 = total INVESTIDO
     *   7 = % dos GASTOS em relação ao mês anterior inteiro
     *   8 = A PAGAR: despesas do dia seguinte até o fim do mês (ServiceAPagar; não entram nos gastos)
     *   9 = A INVESTIR: aportes do dia seguinte até o fim do mês (ServiceAInvestir; não entram no investido)
     */
    public List<BigDecimal> gastoTotal(String token, LocalDateTime data) {

        Long id = tokenLoginRepositorio.getId(token);

        // Cache "dadosSaida": por usuário e dia (5 min, limpo quando ele grava algo)
        return cacheUsuario.buscar(CacheConfig.DADOS_SAIDA, id, data.toLocalDate().toString(),
                () -> calcularGastoTotal(id, data));
    }

    private List<BigDecimal> calcularGastoTotal(Long id, LocalDateTime data) {

        Periodo periodo = Periodo.doMesAte(data);
        Periodo anterior = Periodo.mesAnterior(data);

        BigDecimal fixos = nz(repoSaida.somarGastosPorNatureza(id, periodo.inicio(), periodo.fim(), Categoria.FIXA));
        BigDecimal variaveis = nz(repoSaida.somarGastosPorNatureza(id, periodo.inicio(), periodo.fim(), Categoria.VARIAVEL));
        BigDecimal gastos = nz(repoSaida.somarGastos(id, periodo.inicio(), periodo.fim()));
        BigDecimal investido = nz(repoInvestimento.somarPeriodo(id, periodo.inicio(), periodo.fim()));
        BigDecimal saidaTotal = gastos.add(investido);

        BigDecimal gastosAnterior = nz(repoSaida.somarGastos(id, anterior.inicio(), anterior.fim()));
        BigDecimal saidaAnterior = gastosAnterior
                .add(nz(repoInvestimento.somarPeriodo(id, anterior.inicio(), anterior.fim())));

        List<BigDecimal> resultado = new ArrayList<>();
        resultado.add(fixos);
        resultado.add(variaveis);
        resultado.add(investido);
        resultado.add(saidaTotal);
        resultado.add(Periodo.variacaoPercentual(saidaTotal, saidaAnterior));
        resultado.add(gastos);
        resultado.add(investido);
        resultado.add(Periodo.variacaoPercentual(gastos, gastosAnterior));
        resultado.add(serviceAPagar.totalDoMes(id, data));
        resultado.add(serviceAInvestir.totalDoMes(id, data));
        return resultado;
    }

    /** Total investido no mês anterior inteiro (insights de Relatórios). */
    public BigDecimal investimentosBeforeMonth(String token, LocalDateTime data) {
        Long id = tokenLoginRepositorio.getId(token);
        Periodo anterior = Periodo.mesAnterior(data);

        // Cache "dadosInvestimentoBefore": por usuário e dia
        return cacheUsuario.buscar(CacheConfig.DADOS_INVESTIMENTO_BEFORE, id, data.toLocalDate().toString(),
                () -> nz(repoInvestimento.somarPeriodo(id, anterior.inicio(), anterior.fim())));
    }

    private static BigDecimal nz(BigDecimal valor) {
        return valor == null ? BigDecimal.ZERO : valor;
    }
}
