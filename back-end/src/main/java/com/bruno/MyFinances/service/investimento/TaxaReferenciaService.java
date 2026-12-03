package com.bruno.MyFinances.service.investimento;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.context.event.EventListener;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import com.bruno.MyFinances.config.CacheConfig;
import com.bruno.MyFinances.dto.investimento.TaxasReferenciaResponse;
import com.bruno.MyFinances.models.categoria.Categoria;
import com.bruno.MyFinances.models.investimento.TaxaReferencia;
import com.bruno.MyFinances.repository.categoria.CategoriaRepository;
import com.bruno.MyFinances.repository.investimento.TaxaReferenciaRepository;


/**
 * Taxas de referência (Selic, CDI, Poupança, IPCA) vindas da API pública e
 * gratuita do Banco Central — SGS (https://api.bcb.gov.br/dados/serie/...).
 *
 * - Atualiza ao iniciar (se estiver desatualizado) e todo dia às 7h.
 * - Se o Banco Central não responder, mantém o último valor salvo.
 * - Nunca inventa taxa: sem valor salvo, a projeção por referência fica indisponível.
 */
@Service
public class TaxaReferenciaService {

    /** Referência efetiva de uma categoria de investimento (ex.: 100% do CDI ≈ 13,65% a.a.). */
    public record Referencia(
            String codigo,
            String nome,
            BigDecimal percentual,
            BigDecimal taxaAnualBase,
            BigDecimal taxaAnualEfetiva,
            LocalDate dataReferencia
    ) {
        /** Ex.: "100% do CDI (13,65% ao ano, Banco Central, 30/11/2026)" */
        public String descricao() {
            String pct = percentual.stripTrailingZeros().toPlainString();
            String data = dataReferencia == null ? "" : ", " + dataReferencia.format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
            return pct + "% do " + nome + " (" + taxaAnualEfetiva.setScale(2, RoundingMode.HALF_EVEN).toPlainString().replace('.', ',')
                    + "% ao ano, Banco Central" + data + ")";
        }
    }

    public static final String CDI = "CDI";

    private static final DateTimeFormatter DATA_BCB = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final Duration VALIDADE = Duration.ofHours(20);

    private final TaxaReferenciaRepository repository;
    private final CategoriaRepository categoriaRepository;
    private final CacheManager cacheManager;
    private final RestClient bancoCentral;

    public TaxaReferenciaService(TaxaReferenciaRepository repository, CategoriaRepository categoriaRepository,
                                 CacheManager cacheManager) {
        this.repository = repository;
        this.categoriaRepository = categoriaRepository;
        this.cacheManager = cacheManager;

        SimpleClientHttpRequestFactory fabrica = new SimpleClientHttpRequestFactory();
        fabrica.setConnectTimeout(Duration.ofSeconds(5));
        fabrica.setReadTimeout(Duration.ofSeconds(10));

        this.bancoCentral = RestClient.builder()
                .requestFactory(fabrica)
                .baseUrl("https://api.bcb.gov.br")
                .defaultHeader("Accept", MediaType.APPLICATION_JSON_VALUE)
                .build();
    }

    // =====================================================
    // CONSULTA
    // =====================================================

    public List<TaxaReferencia> listar() {
        return repository.findAll().stream()
                .sorted(Comparator.comparing(TaxaReferencia::getId))
                .toList();
    }

    /**
     * Taxas atuais + referência de cada tipo de investimento (GET /api/taxasReferencia).
     * Guardado no cache "taxasReferencia" (5 min); limpo em atualizarTodas().
     */
    @Cacheable(CacheConfig.TAXAS_REFERENCIA)
    public TaxasReferenciaResponse resumo() {
        List<TaxasReferenciaResponse.Taxa> taxas = listar().stream()
                .map(t -> new TaxasReferenciaResponse.Taxa(
                        t.getCodigo(),
                        t.getNome(),
                        t.getTaxaAnual() == null ? null : t.getTaxaAnual().setScale(2, RoundingMode.HALF_EVEN),
                        t.getDataReferencia() == null ? null : t.getDataReferencia().format(DATA_BCB),
                        t.getFonte()))
                .toList();

        List<TaxasReferenciaResponse.ReferenciaCategoria> referencias = categoriaRepository.findByAtivoTrueOrderByOrdemAsc()
                .stream()
                .filter(c -> Categoria.INVESTIMENTO.equals(c.getMovimento()))
                .map(c -> referenciaDe(c).map(r -> new TaxasReferenciaResponse.ReferenciaCategoria(
                        c.getCodigo(),
                        r.codigo(),
                        r.nome(),
                        r.percentual(),
                        r.taxaAnualEfetiva().setScale(2, RoundingMode.HALF_EVEN),
                        r.descricao())))
                .flatMap(Optional::stream)
                .toList();

        return new TaxasReferenciaResponse(taxas, referencias);
    }

    /** Taxa atual de um índice (ex.: "CDI"), se já tiver sido obtida do Banco Central. */
    public Optional<TaxaReferencia> taxaAtual(String codigo) {
        return repository.findByCodigo(codigo).filter(t -> t.getTaxaAnual() != null);
    }

    /** Referência da categoria, se ela tiver uma e a taxa já tiver sido obtida. */
    public Optional<Referencia> referenciaDe(Categoria categoria) {
        if (categoria == null || categoria.getReferenciaCodigo() == null || categoria.getReferenciaPercentual() == null) {
            return Optional.empty();
        }

        return repository.findByCodigo(categoria.getReferenciaCodigo())
                .filter(t -> t.getTaxaAnual() != null)
                .map(t -> {
                    BigDecimal efetiva = t.getTaxaAnual()
                            .multiply(categoria.getReferenciaPercentual())
                            .divide(BigDecimal.valueOf(100), 4, RoundingMode.HALF_EVEN);
                    return new Referencia(t.getCodigo(), t.getNome(), categoria.getReferenciaPercentual(),
                            t.getTaxaAnual(), efetiva, t.getDataReferencia());
                });
    }

    // =====================================================
    // ATUALIZAÇÃO (Banco Central)
    // =====================================================

    /** Ao subir o back-end: atualiza em segundo plano, sem atrasar a inicialização. */
    @EventListener(ApplicationReadyEvent.class)
    public void aoIniciar() {
        CompletableFuture.runAsync(() -> {
            boolean desatualizado = repository.findAll().stream().anyMatch(t ->
                    t.getAtualizadoEm() == null
                            || t.getAtualizadoEm().isBefore(LocalDateTime.now().minus(VALIDADE)));
            if (desatualizado) {
                atualizarTodas();
            }
        });
    }

    /** Todo dia às 7h (horário de Brasília). */
    @Scheduled(cron = "0 0 7 * * *", zone = "America/Sao_Paulo")
    public void atualizarDiariamente() {
        atualizarTodas();
    }

    public void atualizarTodas() {
        for (TaxaReferencia taxa : repository.findAll()) {
            try {
                Optional<Map<String, Object>> ultimo = buscarUltimoValor(taxa.getSerieSgs());
                if (ultimo.isEmpty()) {
                    continue;
                }

                BigDecimal valor = new BigDecimal(String.valueOf(ultimo.get().get("valor")).trim());
                LocalDate data = LocalDate.parse(String.valueOf(ultimo.get().get("data")), DATA_BCB);

                // Poupança (SGS 195) vem em % ao mês: converte para % ao ano
                BigDecimal anual = "POUPANCA".equals(taxa.getCodigo()) ? mensalParaAnual(valor) : valor;

                taxa.atualizar(anual.setScale(4, RoundingMode.HALF_EVEN), data, LocalDateTime.now());
                repository.save(taxa);

            } catch (Exception erro) {
                System.out.println("Taxa " + taxa.getCodigo() + " não atualizada: " + erro.getMessage());
            }
        }

        limparCacheDasTaxas();
    }

    /**
     * Apaga os caches que usam as taxas, para o app receber os valores novos na hora:
     * "taxasReferencia" e "aportesPorTipo" (a comparação com o CDI de todos os usuários).
     * Feito aqui, e não com @CacheEvict, porque aoIniciar() e atualizarDiariamente()
     * chamam atualizarTodas() de dentro da própria classe — e aí a anotação não rodaria.
     */
    private void limparCacheDasTaxas() {
        for (String nome : List.of(CacheConfig.TAXAS_REFERENCIA, CacheConfig.APORTES_POR_TIPO)) {
            try {
                Cache cache = cacheManager.getCache(nome);
                if (cache != null) {
                    cache.clear();
                }
            } catch (RuntimeException erro) {
                System.out.println("Cache " + nome + ": não foi possível limpar (" + erro.getMessage() + ")");
            }
        }
    }

    /**
     * Últimos valores da série; escolhe o de data mais recente até hoje
     * (a Selic traz datas futuras de vigência, e a ordem da resposta não é garantida).
     */
    private Optional<Map<String, Object>> buscarUltimoValor(int serie) {
        List<Map<String, Object>> dados = bancoCentral.get()
                .uri("/dados/serie/bcdata.sgs.{serie}/dados/ultimos/10?formato=json", serie)
                .retrieve()
                .body(new ParameterizedTypeReference<List<Map<String, Object>>>() {});

        if (dados == null || dados.isEmpty()) {
            return Optional.empty();
        }

        LocalDate hoje = LocalDate.now();

        Comparator<Map<String, Object>> porData = Comparator.comparing(d -> LocalDate.parse(String.valueOf(d.get("data")), DATA_BCB));

        return dados.stream()
                .filter(Objects::nonNull)
                .filter(d -> d.get("data") != null && d.get("valor") != null)
                .filter(d -> !LocalDate.parse(String.valueOf(d.get("data")), DATA_BCB).isAfter(hoje))
                .max(porData)
                .or(() -> dados.stream().filter(d -> d.get("data") != null && d.get("valor") != null).max(porData));
    }

    /** (1 + m)^12 − 1, em % */
    private BigDecimal mensalParaAnual(BigDecimal mensalPercentual) {
        double m = mensalPercentual.doubleValue() / 100.0;
        return BigDecimal.valueOf((Math.pow(1 + m, 12) - 1) * 100);
    }
}
