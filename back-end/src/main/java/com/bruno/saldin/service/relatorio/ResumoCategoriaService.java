package com.bruno.saldin.service.relatorio;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.bruno.saldin.config.CacheConfig;
import com.bruno.saldin.dto.relatorio.ResumoCategoriasResponse;
import com.bruno.saldin.repository.autenticacao.TokenLoginRepository;
import com.bruno.saldin.repository.categoria.CategoriaRepository;
import com.bruno.saldin.repository.entrada.EntradaRepository;
import com.bruno.saldin.repository.investimento.InvestimentoRepository;
import com.bruno.saldin.repository.saida.SaidaRepository;
import com.bruno.saldin.service.saida.ServiceAPagar;
import com.bruno.saldin.service.entrada.ServiceAReceber;
import com.bruno.saldin.service.autenticacao.Token;
import com.bruno.saldin.service.cache.CacheUsuarioService;
import com.bruno.saldin.service.comum.Periodo;


/**
 * Resumo do mês por categoria + desempenho dos investimentos.
 * Base dos gráficos de Relatórios e da aba de investimentos.
 */
@Service
public class ResumoCategoriaService {

    private final CategoriaRepository categoriaRepository;
    private final EntradaRepository entradaRepository;
    private final SaidaRepository saidaRepository;
    private final InvestimentoRepository investimentoRepository;
    private final TokenLoginRepository tokenLoginRepository;
    private final Token tokenService;
    private final CacheUsuarioService cacheUsuario;
    private final ServiceAPagar serviceAPagar;
    private final ServiceAReceber serviceAReceber;

    public ResumoCategoriaService(CategoriaRepository categoriaRepository,
                                  EntradaRepository entradaRepository,
                                  SaidaRepository saidaRepository,
                                  InvestimentoRepository investimentoRepository,
                                  TokenLoginRepository tokenLoginRepository,
                                  Token tokenService,
                                  CacheUsuarioService cacheUsuario,
                                  ServiceAPagar serviceAPagar,
                                  ServiceAReceber serviceAReceber) {
        this.serviceAPagar = serviceAPagar;
        this.serviceAReceber = serviceAReceber;
        this.cacheUsuario = cacheUsuario;
        this.categoriaRepository = categoriaRepository;
        this.entradaRepository = entradaRepository;
        this.saidaRepository = saidaRepository;
        this.investimentoRepository = investimentoRepository;
        this.tokenLoginRepository = tokenLoginRepository;
        this.tokenService = tokenService;
    }

    public ResumoCategoriasResponse resumo(String token, LocalDateTime data) {

        if (!tokenService.validarToken(token)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão inválida.");
        }
        if (data == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Data obrigatória.");
        }

        Long id = tokenLoginRepository.getId(token);

        // Cache "resumoCategorias": por usuário e dia (5 min, limpo quando ele grava algo)
        return cacheUsuario.buscar(CacheConfig.RESUMO_CATEGORIAS, id, data.toLocalDate().toString(),
                () -> calcularResumo(id, data));
    }

    private ResumoCategoriasResponse calcularResumo(Long id, LocalDateTime data) {

        Periodo mes = Periodo.doMesAte(data);
        Periodo acumulado = Periodo.acumuladoAte(data);

        BigDecimal entradas = nz(entradaRepository.somarPeriodo(id, mes.inicio(), mes.fim()));
        BigDecimal gastos = nz(saidaRepository.somarGastos(id, mes.inicio(), mes.fim()));
        BigDecimal investido = nz(investimentoRepository.somarPeriodo(id, mes.inicio(), mes.fim()));
        BigDecimal saldo = entradas.subtract(gastos).subtract(investido);

        List<ResumoCategoriasResponse.ItemCategoria> categorias = categoriaRepository
                .resumoPorCategoria(id, mes.inicio(), mes.fim())
                .stream()
                .map(l -> new ResumoCategoriasResponse.ItemCategoria(
                        texto(l[0]), texto(l[1]), texto(l[2]), texto(l[3]), texto(l[4]), numero(l[5])))
                .toList();

        return new ResumoCategoriasResponse(
                entradas, gastos, investido, saldo, categorias,
                desempenho(id, mes),
                desempenho(id, acumulado)
        ).comTotalAPagar(serviceAPagar.totalDoMes(id, data))
         .comTotalAReceber(serviceAReceber.totalDoMes(id, data));
    }

    private List<ResumoCategoriasResponse.Desempenho> desempenho(Long id, Periodo periodo) {
        return categoriaRepository.desempenhoInvestimentos(id, periodo.inicio(), periodo.fim())
                .stream()
                .map(l -> {
                    BigDecimal aportado = numero(l[3]);
                    BigDecimal rendido = numero(l[4]);
                    BigDecimal rentabilidade = aportado.signum() > 0
                            ? rendido.divide(aportado, 6, RoundingMode.HALF_EVEN)
                                     .multiply(BigDecimal.valueOf(100))
                                     .setScale(2, RoundingMode.HALF_EVEN)
                            : null;
                    return new ResumoCategoriasResponse.Desempenho(
                            texto(l[0]), texto(l[1]), texto(l[2]), aportado, rendido, rentabilidade);
                })
                .toList();
    }

    private static String texto(Object valor) {
        return valor == null ? null : valor.toString();
    }

    private static BigDecimal numero(Object valor) {
        if (valor == null) {
            return BigDecimal.ZERO;
        }
        return valor instanceof BigDecimal b ? b : new BigDecimal(valor.toString());
    }

    private static BigDecimal nz(BigDecimal valor) {
        return valor == null ? BigDecimal.ZERO : valor;
    }
}
