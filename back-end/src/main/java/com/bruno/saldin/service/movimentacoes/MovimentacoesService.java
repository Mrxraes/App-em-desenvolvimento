package com.bruno.saldin.service.movimentacoes;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.Locale;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.bruno.saldin.dto.movimentacoes.AlterarMovimentacaoRequest;
import com.bruno.saldin.dto.movimentacoes.MovimentacaoResponse;
import com.bruno.saldin.dto.movimentacoes.OperacaoMovimentacaoResponse;
import com.bruno.saldin.dto.movimentacoes.RemoverMovimentacaoRequest;
import com.bruno.saldin.dto.movimentacoes.TodasMovimentacoesResponse;
import com.bruno.saldin.models.categoria.Categoria;
import com.bruno.saldin.repository.autenticacao.TokenLoginRepository;
import com.bruno.saldin.repository.entrada.EntradaRepository;
import com.bruno.saldin.repository.investimento.InvestimentoRepository;
import com.bruno.saldin.repository.movimentacoes.MovimentacoesRepository;
import com.bruno.saldin.repository.saida.SaidaRepository;
import com.bruno.saldin.config.CacheConfig;
import com.bruno.saldin.service.cache.CacheUsuarioService;
import com.bruno.saldin.service.saida.ServiceAPagar;
import com.bruno.saldin.service.entrada.ServiceAReceber;
import com.bruno.saldin.service.investimento.ServiceAInvestir;
import com.bruno.saldin.service.categoria.CategoriaService;
import com.bruno.saldin.service.comum.Pendencias;
import com.bruno.saldin.service.comum.Periodo;


/**
 * Listagem, edição e exclusão de movimentações (entrada, gasto e investimento).
 */
@Service
public class MovimentacoesService {

    private final MovimentacoesRepository repositorioMove;
    private final TokenLoginRepository tokenLoginRepositorio;
    private final CategoriaService categoriaService;
    private final EntradaRepository entradaRepository;
    private final SaidaRepository saidaRepository;
    private final InvestimentoRepository investimentoRepository;
    private final CacheUsuarioService cacheUsuario;
    private final ServiceAPagar serviceAPagar;
    private final ServiceAReceber serviceAReceber;
    private final ServiceAInvestir serviceAInvestir;

    public MovimentacoesService(
            MovimentacoesRepository repositorioMove,
            TokenLoginRepository tokenLoginRepositorio,
            CategoriaService categoriaService,
            EntradaRepository entradaRepository,
            SaidaRepository saidaRepository,
            InvestimentoRepository investimentoRepository,
            CacheUsuarioService cacheUsuario,
            ServiceAPagar serviceAPagar,
            ServiceAReceber serviceAReceber,
            ServiceAInvestir serviceAInvestir
    ) {
        this.serviceAPagar = serviceAPagar;
        this.serviceAReceber = serviceAReceber;
        this.serviceAInvestir = serviceAInvestir;
        this.repositorioMove = repositorioMove;
        this.tokenLoginRepositorio = tokenLoginRepositorio;
        this.categoriaService = categoriaService;
        this.entradaRepository = entradaRepository;
        this.saidaRepository = saidaRepository;
        this.investimentoRepository = investimentoRepository;
        this.cacheUsuario = cacheUsuario;
    }

    // =====================================================
    // LISTAGENS
    // =====================================================

    public List<MovimentacaoResponse> quatroMove(String token, LocalDateTime data) {

        Long id = tokenLoginRepositorio.getId(token);

        // Cache "quatroMovimentacoes": por usuário e dia (5 min, limpo quando ele grava algo)
        return cacheUsuario.buscar(CacheConfig.QUATRO_MOVIMENTACOES, id, data.toLocalDate().toString(),
                () -> calcularQuatroMove(id, data));
    }

    private List<MovimentacaoResponse> calcularQuatroMove(Long id, LocalDateTime data) {

        LocalDateTime fim = data.toLocalDate().plusDays(1).atStartOfDay();

        List<MovimentacaoResponse> movimentacoes = new ArrayList<>();

        for (Object[] dados : repositorioMove.buscarUltimasMovimentacoes(id, fim)) {
            movimentacoes.add(
                    new MovimentacaoResponse(
                            String.valueOf(dados[0]),
                            String.valueOf(dados[1]),
                            String.valueOf(dados[2]),
                            String.valueOf(dados[3])
                    ).comCategoria(texto(dados[4]), texto(dados[5]), texto(dados[6]), texto(dados[7]), texto(dados[8]))
            );
        }

        return movimentacoes;
    }

    public List<TodasMovimentacoesResponse> buscarTodasMovimentacoes(String token, LocalDateTime data) {

        Long idUsuario = tokenLoginRepositorio.getId(token);

        // Cache "allMovimentacoes": por usuário e dia (5 min, limpo quando ele grava algo)
        return cacheUsuario.buscar(CacheConfig.ALL_MOVIMENTACOES, idUsuario, data.toLocalDate().toString(),
                () -> calcularTodasMovimentacoes(idUsuario, data));
    }

    private List<TodasMovimentacoesResponse> calcularTodasMovimentacoes(Long idUsuario, LocalDateTime data) {

        LocalDateTime inicio = data.toLocalDate().withDayOfMonth(1).atStartOfDay();
        LocalDateTime fim = inicio.plusMonths(1);

        List<TodasMovimentacoesResponse> movimentacoes = new ArrayList<>();

        // Despesas a pagar do mês, vindas da consulta própria (ServiceAPagar): só são marcadas aqui.
        Set<Long> idsAPagar = serviceAPagar.idsDoMes(idUsuario, data);
        // Idem para entradas a receber e aportes a investir.
        Set<Long> idsAReceber = serviceAReceber.idsDoMes(idUsuario, data);
        Set<Long> idsAInvestir = serviceAInvestir.idsDoMes(idUsuario, data);

        // Extrato: dia de cada movimentação, para o saldo no fim de cada dia
        List<LocalDate> diasDasMovimentacoes = new ArrayList<>();
        List<SaldoDiario.Lancamento> lancamentos = new ArrayList<>();

        for (Object[] m : repositorioMove.buscarTodasMovimentacoes(idUsuario, inicio, fim)) {
            long idMovimentacao = ((Number) m[0]).longValue();
            LocalDate dia = diaDe(m[2]);
            diasDasMovimentacoes.add(dia);
            if (dia != null) {
                lancamentos.add(new SaldoDiario.Lancamento(dia, String.valueOf(m[5]), new BigDecimal(m[3].toString())));
            }
            movimentacoes.add(
                    new TodasMovimentacoesResponse(
                            ((Number) m[0]).longValue(),
                            String.valueOf(m[1]),
                            String.valueOf(m[2]),
                            String.valueOf(m[3]),
                            String.valueOf(m[4]),
                            String.valueOf(m[5]),
                            texto(m[6])
                    )
                    .comCategoria(texto(m[7]), texto(m[8]), texto(m[9]), texto(m[10]), texto(m[11]))
                    .comInvestimento(texto(m[12]), texto(m[13]),
                            m[14] == null ? null : new BigDecimal(m[14].toString()).stripTrailingZeros().toPlainString(),
                            texto(m[15]),
                            m[16] == null ? null : ((Number) m[16]).intValue())
                    .comOrigemTaxa(texto(m[17]))
                    .comAPagar("saida".equals(String.valueOf(m[5])) && idsAPagar.contains(idMovimentacao))
                    .comPendencias(
                            "entrada".equals(String.valueOf(m[5])) && idsAReceber.contains(idMovimentacao),
                            "investimento".equals(String.valueOf(m[5])) && idsAInvestir.contains(idMovimentacao))
            );
        }

        // Saldo que veio dos meses anteriores: tudo o que entrou − gastos − aportes até o dia 1 do mês
        Periodo antes = new Periodo(Periodo.acumuladoAte(inicio).inicio(), inicio);
        BigDecimal saldoMesAnterior = nz(entradaRepository.somarPeriodo(idUsuario, antes.inicio(), antes.fim()))
                .subtract(nz(saidaRepository.somarGastos(idUsuario, antes.inicio(), antes.fim())))
                .subtract(nz(investimentoRepository.somarPeriodo(idUsuario, antes.inicio(), antes.fim())));

        Map<LocalDate, BigDecimal> saldoPorDia = SaldoDiario.calcular(saldoMesAnterior, lancamentos);
        LocalDate hoje = LocalDate.now(Pendencias.FUSO_APP);
        String textoMesAnterior = saldoMesAnterior.toPlainString();

        for (int i = 0; i < movimentacoes.size(); i++) {
            LocalDate dia = diasDasMovimentacoes.get(i);
            BigDecimal saldoDoDia = dia == null ? null : saldoPorDia.get(dia);
            movimentacoes.get(i).comSaldo(
                    saldoDoDia == null ? null : saldoDoDia.toPlainString(),
                    dia != null && dia.isAfter(hoje),
                    textoMesAnterior);
        }

        return movimentacoes;
    }

    // =====================================================
    // EXCLUSÃO
    // =====================================================

    @Transactional
    public OperacaoMovimentacaoResponse removerMovimentacao(RemoverMovimentacaoRequest request) {
        try {
            if (!dadosOriginaisValidos(request)) {
                return falha("Os dados da movimentação são inválidos.");
            }

            Long idUsuario = tokenLoginRepositorio.getId(request.getToken());
            String tabela = normalizarTabela(request.getTabela());

            int linhasAfetadas = switch (tabela) {
                case "entrada" -> repositorioMove.removerEntrada(
                        request.getId(), idUsuario, request.getNomeOriginal(), request.getTipoOriginal(),
                        request.getValorOriginal(), request.getDataRegistroOriginal(), request.getObsOriginal());
                case "saida" -> repositorioMove.removerSaida(
                        request.getId(), idUsuario, request.getNomeOriginal(), request.getTipoOriginal(),
                        request.getValorOriginal(), request.getDataRegistroOriginal(), request.getObsOriginal());
                case "investimento" -> repositorioMove.removerInvestimento(
                        request.getId(), idUsuario, request.getNomeOriginal(),
                        request.getValorOriginal(), request.getDataRegistroOriginal(), request.getObsOriginal());
                default -> -1;
            };

            if (linhasAfetadas == -1) {
                return falha("Tipo de movimentação inválido.");
            }

            if (linhasAfetadas != 1) {
                return falha("A movimentação não foi encontrada ou seus dados foram alterados. Atualize a lista e tente novamente.");
            }

            cacheUsuario.limpar(idUsuario);
            return new OperacaoMovimentacaoResponse(true, "Movimentação excluída com sucesso.");

        } catch (RuntimeException e) {
            return falha("Não foi possível excluir a movimentação. Verifique sua sessão e tente novamente.");
        }
    }

    // =====================================================
    // ALTERAÇÃO
    // =====================================================

    @Transactional
    public OperacaoMovimentacaoResponse alterarMovimentacao(AlterarMovimentacaoRequest request) {
        try {
            if (!dadosOriginaisValidos(request)) {
                return falha("Os dados originais são inválidos.");
            }

            String tabela = normalizarTabela(request.getTabela());
            boolean temNovaCategoria = request.getNovaCategoria() != null && !request.getNovaCategoria().isBlank();

            // Investimento não usa "tipo"; os demais precisam de novoTipo ou novaCategoria
            if (!novosDadosValidos(request, temNovaCategoria || "investimento".equals(tabela))) {
                return falha("Confira o nome, o valor, a categoria e a data informados.");
            }

            Long idUsuario = tokenLoginRepositorio.getId(request.getToken());

            int linhasAfetadas;

            if ("entrada".equals(tabela)) {
                Integer atual = entradaRepository.buscarCategoriaId(request.getId(), idUsuario);
                Optional<Categoria> categoria = temNovaCategoria
                        ? categoriaService.resolver(request.getNovaCategoria(), Categoria.ENTRADA)
                        : categoriaPorTipoAntigo(atual, request.getNovoTipo(), true);

                if (categoria.isEmpty()) {
                    return falha("Categoria de entrada inválida.");
                }

                int investimentoId = 0;
                if (categoriaService.ehRendimento(categoria.get())) {
                    investimentoId = categoriaService
                            .resolver(request.getNovaCategoriaInvestimento(), Categoria.INVESTIMENTO)
                            .map(Categoria::getId)
                            .or(() -> Optional.ofNullable(entradaRepository.buscarCategoriaInvestimentoId(request.getId(), idUsuario)))
                            .or(() -> categoriaService.porCodigo(CategoriaService.OUTROS_INVESTIMENTOS).map(Categoria::getId))
                            .orElse(0);
                }

                linhasAfetadas = repositorioMove.alterarEntrada(
                        request.getId(), idUsuario,
                        request.getNomeOriginal(), request.getTipoOriginal(), request.getValorOriginal(),
                        request.getDataRegistroOriginal(), request.getObsOriginal(),
                        request.getNovoNome().trim(), request.getNovoValor(),
                        categoriaService.tipoLegado(categoria.get()),
                        request.getNovaDataRegistro(), request.getNovaObs(),
                        categoria.get().getId(), investimentoId);

            } else if ("saida".equals(tabela)) {
                if (!temNovaCategoria && categoriaService.ehInvestimentoLegado(request.getNovoTipo())) {
                    return falha("Investimento não é gasto. Cadastre-o em Investimentos e exclua este gasto.");
                }

                Integer atual = saidaRepository.buscarCategoriaId(request.getId(), idUsuario);
                Optional<Categoria> categoria = temNovaCategoria
                        ? categoriaService.resolver(request.getNovaCategoria(), Categoria.GASTO)
                        : categoriaPorTipoAntigo(atual, request.getNovoTipo(), false);

                if (categoria.isEmpty()) {
                    return falha("Categoria de gasto inválida.");
                }

                linhasAfetadas = repositorioMove.alterarSaida(
                        request.getId(), idUsuario,
                        request.getNomeOriginal(), request.getTipoOriginal(), request.getValorOriginal(),
                        request.getDataRegistroOriginal(), request.getObsOriginal(),
                        request.getNovoNome().trim(), request.getNovoValor(),
                        categoriaService.tipoLegado(categoria.get()),
                        request.getNovaDataRegistro(), request.getNovaObs(),
                        categoria.get().getId());

            } else if ("investimento".equals(tabela)) {
                Optional<Categoria> categoria = temNovaCategoria
                        ? categoriaService.resolver(request.getNovaCategoria(), Categoria.INVESTIMENTO)
                        : categoriaService.porId(investimentoRepository.buscarCategoriaId(request.getId(), idUsuario));

                if (categoria.isEmpty()) {
                    return falha("Tipo de investimento inválido.");
                }

                linhasAfetadas = repositorioMove.alterarInvestimento(
                        request.getId(), idUsuario,
                        request.getNomeOriginal(), request.getValorOriginal(),
                        request.getDataRegistroOriginal(), request.getObsOriginal(),
                        request.getNovoNome().trim(), request.getNovoValor(),
                        request.getNovaDataRegistro(), request.getNovaObs(),
                        categoria.get().getId());

            } else {
                return falha("Tipo de movimentação inválido.");
            }

            if (linhasAfetadas != 1) {
                return falha("A movimentação não foi encontrada ou seus dados foram alterados. Atualize a lista e tente novamente.");
            }

            cacheUsuario.limpar(idUsuario);
            return new OperacaoMovimentacaoResponse(true, "Movimentação alterada com sucesso.");

        } catch (RuntimeException e) {
            return falha("Não foi possível alterar a movimentação. Verifique os dados e sua sessão.");
        }
    }

    /*
     * Tela antiga enviou só o tipo (SALARIO, FIXA...).
     * Se o tipo não mudou, mantém a categoria detalhada atual (ex.: Aluguéis);
     * se mudou, usa a categoria correspondente ao tipo antigo.
     */
    private Optional<Categoria> categoriaPorTipoAntigo(Integer categoriaAtualId, String novoTipo, boolean entrada) {
        Optional<Categoria> atual = categoriaService.porId(categoriaAtualId);
        String tipo = categoriaService.normalizarTipoLegado(novoTipo);

        if (atual.isPresent() && categoriaService.tipoLegado(atual.get()).equals(tipo)) {
            return atual;
        }
        return entrada
                ? categoriaService.categoriaDeEntradaLegada(tipo)
                : categoriaService.categoriaDeGastoLegado(tipo);
    }

    // =====================================================
    // VALIDAÇÕES
    // =====================================================

    private boolean dadosOriginaisValidos(RemoverMovimentacaoRequest request) {
        return request != null
                && request.getToken() != null
                && !request.getToken().isBlank()
                && request.getTabela() != null
                && request.getId() != null
                && request.getId() > 0
                && request.getNomeOriginal() != null
                && !request.getNomeOriginal().isBlank()
                && (request.getTipoOriginal() != null || "investimento".equals(normalizarTabela(request.getTabela())))
                && request.getValorOriginal() != null
                && request.getValorOriginal().compareTo(BigDecimal.ZERO) > 0
                && request.getDataRegistroOriginal() != null;
    }

    private boolean dadosOriginaisValidos(AlterarMovimentacaoRequest request) {
        return request != null
                && request.getToken() != null
                && !request.getToken().isBlank()
                && request.getTabela() != null
                && request.getId() != null
                && request.getId() > 0
                && request.getNomeOriginal() != null
                && !request.getNomeOriginal().isBlank()
                && (request.getTipoOriginal() != null || "investimento".equals(normalizarTabela(request.getTabela())))
                && request.getValorOriginal() != null
                && request.getValorOriginal().compareTo(BigDecimal.ZERO) > 0
                && request.getDataRegistroOriginal() != null;
    }

    private boolean novosDadosValidos(AlterarMovimentacaoRequest request, boolean dispensaTipo) {
        return request.getNovoNome() != null
                && !request.getNovoNome().isBlank()
                && request.getNovoNome().trim().length() <= 150
                && request.getNovoValor() != null
                && request.getNovoValor().compareTo(BigDecimal.ZERO) > 0
                && (dispensaTipo || (request.getNovoTipo() != null && !request.getNovoTipo().isBlank()))
                && request.getNovaDataRegistro() != null;
    }

    private String normalizarTabela(String tabela) {
        return tabela == null ? "" : tabela.trim().toLowerCase(Locale.ROOT);
    }

    private static String texto(Object valor) {
        return valor == null ? null : String.valueOf(valor);
    }

    private static BigDecimal nz(BigDecimal valor) {
        return valor == null ? BigDecimal.ZERO : valor;
    }

    /** Dia de uma data vinda da consulta nativa (Timestamp, LocalDateTime ou texto). */
    private static LocalDate diaDe(Object data) {
        if (data == null) {
            return null;
        }
        if (data instanceof LocalDateTime ldt) {
            return ldt.toLocalDate();
        }
        if (data instanceof Timestamp ts) {
            return ts.toLocalDateTime().toLocalDate();
        }
        String texto = data.toString();
        return texto.length() >= 10 ? LocalDate.parse(texto.substring(0, 10)) : null;
    }

    private OperacaoMovimentacaoResponse falha(String mensagem) {
        return new OperacaoMovimentacaoResponse(false, mensagem);
    }
}
