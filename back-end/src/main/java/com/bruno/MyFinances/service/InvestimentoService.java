package com.bruno.MyFinances.service;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bruno.MyFinances.dto.InvestimentoCriadoResponse;
import com.bruno.MyFinances.dto.InvestimentoRequest;
import com.bruno.MyFinances.dto.SimulacaoInvestimentoRequest;
import com.bruno.MyFinances.dto.SimulacaoInvestimentoResponse;
import com.bruno.MyFinances.models.Categoria;
import com.bruno.MyFinances.models.Investimento;
import com.bruno.MyFinances.repository.InvestimentoRepository;
import com.bruno.MyFinances.repository.TokenLoginRepository;

/**
 * Aportes (dinheiro aplicado em investimentos) + projeção de rendimento.
 */
@Service
public class InvestimentoService {

    private static final int PRAZO_PADRAO_MESES = 12;
    private static final int PRAZO_MAXIMO_MESES = 600; // 50 anos
    private static final BigDecimal TAXA_MAXIMA = new BigDecimal("1000");

    static final String DICA_SEM_TAXA =
            "Informe quanto esse investimento rende (% ao mês ou ao ano) e por quanto tempo vai deixá-lo aplicado. "
            + "Com esses dados, o MyFinances projeta seus ganhos e faz uma análise mais completa das suas finanças.";

    static final String DICA_SEM_PRAZO =
            "Projeção feita para 12 meses. Informe por quanto tempo vai deixar o dinheiro aplicado para uma análise mais precisa.";

    static final String DICA_COMPLETA =
            "Projeção estimada com a taxa informada. Rendimentos reais podem variar.";

    private final InvestimentoRepository investimentoRepository;
    private final TokenLoginRepository tokenLoginRepository;
    private final Token tokenService;
    private final CategoriaService categoriaService;
    private final TaxaReferenciaService taxaReferenciaService;

    public InvestimentoService(InvestimentoRepository investimentoRepository,
                               TokenLoginRepository tokenLoginRepository,
                               Token tokenService,
                               CategoriaService categoriaService,
                               TaxaReferenciaService taxaReferenciaService) {
        this.investimentoRepository = investimentoRepository;
        this.tokenLoginRepository = tokenLoginRepository;
        this.tokenService = tokenService;
        this.categoriaService = categoriaService;
        this.taxaReferenciaService = taxaReferenciaService;
    }

    // =====================================================
    // CADASTRO DE APORTE
    // =====================================================

    @Transactional
    public InvestimentoCriadoResponse registrar(InvestimentoRequest request) {

        if (request == null || !tokenService.validarToken(request.getToken())) {
            return falha("Sessão expirada. Entre novamente.", "", "", "", "", "");
        }

        Long idUsuario = tokenLoginRepository.getId(request.getToken());

        String nome = request.getNome() == null ? "" : request.getNome().trim();
        String mensagemNome = "";
        if (nome.isEmpty()) {
            mensagemNome = "Informe qual é o investimento (ex.: CDB Banco X).";
        } else if (nome.length() > 255) {
            mensagemNome = "O nome não pode possuir mais de 255 caracteres.";
        }

        String mensagemValor = "";
        if (request.getValor() == null || request.getValor().signum() <= 0) {
            mensagemValor = "Informe um valor maior que zero.";
        }

        String obs = request.getObservacao() == null ? "" : request.getObservacao().trim();
        String mensagemObs = "";
        if (obs.length() > 255) {
            mensagemObs = "A observação não pode possuir mais de 255 caracteres.";
        }

        Optional<Categoria> categoria = categoriaService.resolver(request.getCategoria(), Categoria.INVESTIMENTO);
        String mensagemCategoria = categoria.isPresent() ? "" : "Escolha o tipo de investimento.";

        // Dados opcionais da projeção
        String periodo = request.getPeriodoTaxa() == null
                ? null
                : request.getPeriodoTaxa().trim().toUpperCase(Locale.ROOT);
        BigDecimal taxa = request.getTaxaPercentual();
        Integer prazo = request.getPrazoMeses();
        String mensagemTaxa = "";

        if (taxa != null) {
            if (taxa.signum() < 0 || taxa.compareTo(TAXA_MAXIMA) > 0) {
                mensagemTaxa = "Informe uma taxa entre 0% e 1000%.";
            } else if (!"MES".equals(periodo) && !"ANO".equals(periodo)) {
                mensagemTaxa = "Informe se a taxa é ao mês ou ao ano.";
            }
        } else {
            periodo = null; // período sem taxa não tem significado
        }

        if (prazo != null && (prazo <= 0 || prazo > PRAZO_MAXIMO_MESES)) {
            mensagemTaxa = "Informe um prazo entre 1 e 600 meses.";
        }

        boolean valido = mensagemNome.isEmpty() && mensagemValor.isEmpty() && mensagemObs.isEmpty()
                && mensagemCategoria.isEmpty() && mensagemTaxa.isEmpty() && request.getData() != null;

        if (!valido) {
            return falha(request.getData() == null ? "Informe a data do investimento." : "",
                    mensagemNome, mensagemValor, mensagemObs, mensagemCategoria, mensagemTaxa);
        }

        // Sem taxa informada: usa a taxa de referência do tipo (ex.: 100% do CDI), se houver.
        TaxaEscolhida escolhida = escolherTaxa(categoria.get(), taxa, periodo);

        Investimento investimento = new Investimento(
                idUsuario,
                categoria.get().getId(),
                nome,
                request.getValor(),
                request.getData(),
                obs.isEmpty() ? "Sem observações" : obs,
                escolhida.taxa(),
                escolhida.periodo(),
                prazo,
                escolhida.origem()
        );

        investimentoRepository.save(investimento);

        InvestimentoCriadoResponse.Projecao projecao =
                projetar(request.getValor(), escolhida.taxa(), escolhida.periodo(), prazo);

        return new InvestimentoCriadoResponse(true, "Investimento registrado com sucesso!",
                "", "", "", "", "", projecao, dica(escolhida, prazo))
                .comOrigem(escolhida.origem(), escolhida.referenciaDescricao());
    }

    // =====================================================
    // SIMULAÇÃO (prévia na tela, nada é salvo)
    // =====================================================

    public SimulacaoInvestimentoResponse simular(SimulacaoInvestimentoRequest request) {

        if (request == null || request.getValor() == null || request.getValor().signum() <= 0) {
            return new SimulacaoInvestimentoResponse(null, "NENHUMA", null, "Informe o valor para ver a projeção.");
        }

        Optional<Categoria> categoria = categoriaService.resolver(request.getCategoria(), Categoria.INVESTIMENTO);

        BigDecimal taxa = request.getTaxaPercentual();
        String periodo = request.getPeriodoTaxa() == null ? null : request.getPeriodoTaxa().trim().toUpperCase(Locale.ROOT);
        Integer prazo = request.getPrazoMeses();

        if (taxa != null && (taxa.signum() < 0 || taxa.compareTo(TAXA_MAXIMA) > 0 || (!"MES".equals(periodo) && !"ANO".equals(periodo)))) {
            return new SimulacaoInvestimentoResponse(null, "NENHUMA", null, "Confira a taxa informada.");
        }
        if (prazo != null && (prazo <= 0 || prazo > PRAZO_MAXIMO_MESES)) {
            prazo = null;
        }

        TaxaEscolhida escolhida = categoria.isPresent()
                ? escolherTaxa(categoria.get(), taxa, periodo)
                : new TaxaEscolhida(taxa, taxa == null ? null : periodo, taxa == null ? null : "USUARIO", null);

        InvestimentoCriadoResponse.Projecao projecao =
                projetar(request.getValor(), escolhida.taxa(), escolhida.periodo(), prazo);

        return new SimulacaoInvestimentoResponse(
                projecao,
                escolhida.origem() == null ? "NENHUMA" : escolhida.origem(),
                escolhida.referenciaDescricao(),
                dica(escolhida, prazo)
        );
    }

    // =====================================================
    // TAXA USADA NA PROJEÇÃO
    // =====================================================

    private record TaxaEscolhida(BigDecimal taxa, String periodo, String origem, String referenciaDescricao) {}

    /** Taxa da pessoa tem prioridade; senão, a de referência do tipo de investimento. */
    private TaxaEscolhida escolherTaxa(Categoria categoria, BigDecimal taxaInformada, String periodoInformado) {
        if (taxaInformada != null) {
            return new TaxaEscolhida(taxaInformada, periodoInformado, "USUARIO", null);
        }

        return taxaReferenciaService.referenciaDe(categoria)
                .map(r -> new TaxaEscolhida(r.taxaAnualEfetiva(), "ANO", "REFERENCIA", r.descricao()))
                .orElse(new TaxaEscolhida(null, null, null, null));
    }

    private String dica(TaxaEscolhida escolhida, Integer prazo) {
        if ("REFERENCIA".equals(escolhida.origem())) {
            return "Projeção estimada com a taxa de referência: " + escolhida.referenciaDescricao() + ". "
                    + "Se você souber quanto o seu investimento rende e por quanto tempo vai deixá-lo aplicado, "
                    + "informe para o MyFinances fazer uma análise mais precisa.";
        }
        if (escolhida.taxa() == null) {
            return DICA_SEM_TAXA;
        }
        return prazo == null ? DICA_SEM_PRAZO : DICA_COMPLETA;
    }

    /**
     * Investimento enviado pela tela antiga de saídas (tipo INVESTIMENTO):
     * vai para a tabela investimento, categoria "Outros investimentos".
     */
    @Transactional
    public boolean registrarDeSaidaAntiga(Long idUsuario, String nome, LocalDateTime data,
                                          BigDecimal valor, String obs) {
        Optional<Categoria> outros = categoriaService.porCodigo(CategoriaService.OUTROS_INVESTIMENTOS);
        if (outros.isEmpty() || valor == null || valor.signum() <= 0) {
            return false;
        }
        investimentoRepository.save(new Investimento(idUsuario, outros.get().getId(), nome, valor, data,
                obs, null, null, null, null));
        return true;
    }

    // =====================================================
    // PROJEÇÃO (juros compostos)
    // =====================================================

    /**
     * valorFinal = valor × (1 + i)^n
     * i = taxa mensal (taxa anual convertida: (1 + a)^(1/12) − 1)
     * n = prazo em meses (12 se não informado)
     */
    public InvestimentoCriadoResponse.Projecao projetar(BigDecimal valor, BigDecimal taxaPercentual,
                                                       String periodo, Integer prazoMeses) {
        if (valor == null || taxaPercentual == null || periodo == null) {
            return null;
        }

        double taxa = taxaPercentual.doubleValue() / 100.0;
        double mensal = "ANO".equals(periodo) ? Math.pow(1 + taxa, 1.0 / 12.0) - 1 : taxa;
        int meses = prazoMeses == null ? PRAZO_PADRAO_MESES : prazoMeses;

        BigDecimal fator = BigDecimal.valueOf(Math.pow(1 + mensal, meses));
        BigDecimal valorFinal = valor.multiply(fator, MathContext.DECIMAL64).setScale(2, RoundingMode.HALF_EVEN);
        BigDecimal rendimento = valorFinal.subtract(valor).setScale(2, RoundingMode.HALF_EVEN);
        BigDecimal taxaMensal = BigDecimal.valueOf(mensal * 100).setScale(4, RoundingMode.HALF_EVEN);

        return new InvestimentoCriadoResponse.Projecao(valor.setScale(2, RoundingMode.HALF_EVEN),
                valorFinal, rendimento, meses, taxaMensal);
    }

    private InvestimentoCriadoResponse falha(String mensagemSucesso, String mensagemNome, String mensagemValor,
                                             String mensagemObs, String mensagemCategoria, String mensagemTaxa) {
        return new InvestimentoCriadoResponse(false, mensagemSucesso, mensagemNome, mensagemValor, mensagemObs,
                mensagemCategoria, mensagemTaxa, null, DICA_SEM_TAXA);
    }
}
