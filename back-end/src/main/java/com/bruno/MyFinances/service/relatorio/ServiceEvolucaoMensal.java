package com.bruno.MyFinances.service.relatorio;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.bruno.MyFinances.config.CacheConfig;
import com.bruno.MyFinances.dto.relatorio.EvolucaoMensalItemResponse;
import com.bruno.MyFinances.dto.relatorio.EvolucaoMensalRequest;
import com.bruno.MyFinances.dto.relatorio.EvolucaoMensalResponse;
import com.bruno.MyFinances.models.entrada.Entrada;
import com.bruno.MyFinances.models.investimento.Investimento;
import com.bruno.MyFinances.models.saida.Saida;
import com.bruno.MyFinances.repository.autenticacao.TokenLoginRepository;
import com.bruno.MyFinances.repository.entrada.EntradaRepository;
import com.bruno.MyFinances.repository.investimento.InvestimentoRepository;
import com.bruno.MyFinances.repository.saida.SaidaRepository;
import com.bruno.MyFinances.service.cache.CacheUsuarioService;
import com.bruno.MyFinances.service.categoria.CategoriaService;


@Service
public class ServiceEvolucaoMensal {

    private final EntradaRepository repoEntrada;
    private final SaidaRepository repoSaida;
    private final InvestimentoRepository repoInvestimento;
    private final TokenLoginRepository tokenLoginRepositorio;
    private final CategoriaService categoriaService;
    private final CacheUsuarioService cacheUsuario;

    public ServiceEvolucaoMensal(EntradaRepository repoEntrada,
                                 SaidaRepository repoSaida,
                                 InvestimentoRepository repoInvestimento,
                                 TokenLoginRepository tokenLoginRepositorio,
                                 CategoriaService categoriaService,
                                 CacheUsuarioService cacheUsuario) {
        this.cacheUsuario = cacheUsuario;
        this.repoEntrada = repoEntrada;
        this.repoSaida = repoSaida;
        this.repoInvestimento = repoInvestimento;
        this.tokenLoginRepositorio = tokenLoginRepositorio;
        this.categoriaService = categoriaService;
    }

    public EvolucaoMensalResponse evolucaoMensal(EvolucaoMensalRequest request) {

        // 1. Validação
        if (request == null
                || request.getToken() == null
                || request.getToken().isBlank()
                || request.getData() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Token e data são obrigatórios.");
        }

        // 2. Usuário identificado pelo token
        Long id = tokenLoginRepositorio.getId(request.getToken());
        if (id == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão inválida.");
        }

        // Cache "evolucaoMensal": por usuário e dia (5 min, limpo quando ele grava algo)
        LocalDateTime data = request.getData();
        return cacheUsuario.buscar(CacheConfig.EVOLUCAO_MENSAL, id, data.toLocalDate().toString(),
                () -> calcularEvolucao(id, data));
    }

    private EvolucaoMensalResponse calcularEvolucao(Long id, LocalDateTime data) {

        // 3. Intervalo: 01/01 do ano até o 1º dia do mês seguinte (exclusivo)
        LocalDateTime dataInicial = LocalDate.of(data.getYear(), 1, 1).atStartOfDay();
        LocalDateTime dataFinal = YearMonth.from(data).plusMonths(1).atDay(1).atStartOfDay();

        // 4. Consultas independentes
        List<Entrada> entradasBanco = repoEntrada.selectEvolucaoMensal(id, dataInicial, dataFinal);
        List<Saida> saidasBanco = repoSaida.selectEvolucaoMensal(id, dataInicial, dataFinal);

        // 5. Dois ArrayLists independentes (nunca null)
        ArrayList<EvolucaoMensalItemResponse> listaEntradas = new ArrayList<>();
        ArrayList<EvolucaoMensalItemResponse> listaSaidas = new ArrayList<>();

        if (entradasBanco != null) {
            for (Entrada e : entradasBanco) {
                listaEntradas.add(new EvolucaoMensalItemResponse(
                        e.getNome(), e.getDataRegistro(), e.getTipo(), e.getValor(), e.getObs()));
            }
        }

        ArrayList<EvolucaoMensalItemResponse> listaInvestimentos = new ArrayList<>();

        if (saidasBanco != null) {
            for (Saida s : saidasBanco) {
                EvolucaoMensalItemResponse item = new EvolucaoMensalItemResponse(
                        s.getNome(), s.getDataRegistro(), s.getTipo(), s.getValor(), s.getObs());
                listaSaidas.add(item);

                // Investimento antigo ainda na tabela saida (antes do script 003)
                if (s.getCategoriaId() == null && categoriaService.ehInvestimentoLegado(s.getTipo())) {
                    listaInvestimentos.add(item);
                }
            }
        }

        // Aportes: entram em "saidas" (compatibilidade) e em "investimentos"
        for (Investimento i : repoInvestimento.selectPeriodo(id, dataInicial, dataFinal)) {
            EvolucaoMensalItemResponse item = new EvolucaoMensalItemResponse(
                    i.getNome(), i.getDataRegistro(), "INVESTIMENTOS", i.getValor(), i.getObs());
            listaSaidas.add(item);
            listaInvestimentos.add(item);
        }

        listaSaidas.sort(Comparator.comparing(EvolucaoMensalItemResponse::getDataRegistro));

        return new EvolucaoMensalResponse(listaEntradas, listaSaidas).comInvestimentos(listaInvestimentos);
    }
}
