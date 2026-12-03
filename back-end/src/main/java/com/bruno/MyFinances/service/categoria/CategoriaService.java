package com.bruno.MyFinances.service.categoria;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import com.bruno.MyFinances.config.CacheConfig;
import com.bruno.MyFinances.dto.categoria.CategoriaResponse;
import com.bruno.MyFinances.dto.categoria.CategoriasResponse;
import com.bruno.MyFinances.models.categoria.Categoria;
import com.bruno.MyFinances.repository.categoria.CategoriaRepository;


/**
 * Único lugar que conhece a árvore de categorias e os tipos antigos.
 *
 * Tipos antigos (ainda enviados pelas telas não atualizadas):
 *   entrada: SALARIO | EXTRA | RENDIMENTO(S)
 *   saida:   FIXO/FIXA | VARIAVEL | INVESTIMENTO(S)
 * A coluna "tipo" continua sendo gravada (tipoLegado) para compatibilidade.
 */
@Service
public class CategoriaService {

    public static final String RENDIMENTOS_INVESTIMENTOS = "RENDIMENTOS_INVESTIMENTOS";
    public static final String OUTROS_INVESTIMENTOS = "OUTROS_INVESTIMENTOS";

    // Ícone de cada grupo (identificação visual rápida)
    private static final List<CategoriasResponse.Grupo> GRUPOS = List.of(
            new CategoriasResponse.Grupo(Categoria.ENTRADA, Categoria.FIXA, "Entradas fixas", "wallet-outline"),
            new CategoriasResponse.Grupo(Categoria.ENTRADA, Categoria.VARIAVEL, "Entradas variáveis", "flash-outline"),
            new CategoriasResponse.Grupo(Categoria.GASTO, Categoria.FIXA, "Gastos fixos", "calendar-outline"),
            new CategoriasResponse.Grupo(Categoria.GASTO, Categoria.VARIAVEL, "Gastos variáveis", "cart-outline"),
            new CategoriasResponse.Grupo(Categoria.INVESTIMENTO, null, "Investimentos", "rocket-outline")
    );

    private final CategoriaRepository categoriaRepository;

    public CategoriaService(CategoriaRepository categoriaRepository) {
        this.categoriaRepository = categoriaRepository;
    }

    // =====================================================
    // ÁRVORE PARA O APP
    // =====================================================

    /** Guardada no cache "categorias" (5 min): a árvore só muda por script no banco. */
    @Cacheable(CacheConfig.CATEGORIAS)
    public CategoriasResponse listar() {
        List<CategoriaResponse> categorias = categoriaRepository.findByAtivoTrueOrderByOrdemAsc()
                .stream()
                .map(c -> new CategoriaResponse(c.getMovimento(), c.getNatureza(), c.getCodigo(), c.getNome(), c.getIcone()))
                .toList();

        return new CategoriasResponse(GRUPOS, categorias);
    }

    /** id → categoria (para montar respostas sem consultar linha a linha). */
    public Map<Integer, Categoria> mapaPorId() {
        return categoriaRepository.findAll()
                .stream()
                .collect(Collectors.toMap(Categoria::getId, Function.identity()));
    }

    // =====================================================
    // VALIDAÇÃO
    // =====================================================

    /** Categoria ativa com esse código E desse movimento; vazio se inválida. */
    public Optional<Categoria> resolver(String codigo, String movimentoEsperado) {
        if (codigo == null || codigo.isBlank()) {
            return Optional.empty();
        }
        return categoriaRepository.findByCodigoAndAtivoTrue(codigo.trim().toUpperCase(Locale.ROOT))
                .filter(c -> c.getMovimento().equals(movimentoEsperado));
    }

    public Optional<Categoria> porId(Integer id) {
        return id == null ? Optional.empty() : categoriaRepository.findById(id);
    }

    public Optional<Categoria> porCodigo(String codigo) {
        return categoriaRepository.findByCodigo(codigo);
    }

    public boolean ehRendimento(Categoria categoria) {
        return categoria != null && RENDIMENTOS_INVESTIMENTOS.equals(categoria.getCodigo());
    }

    // =====================================================
    // TIPOS ANTIGOS
    // =====================================================

    /** Padroniza o texto antigo: "fixo" → FIXA, "Salário" → SALARIO, "rendimento" → RENDIMENTOS... */
    public String normalizarTipoLegado(String tipo) {
        if (tipo == null) {
            return "";
        }
        String t = tipo.trim().toUpperCase(Locale.ROOT).replace("Á", "A");
        return switch (t) {
            case "FIXO" -> "FIXA";
            case "RENDIMENTO" -> "RENDIMENTOS";
            case "INVESTIMENTO" -> "INVESTIMENTOS";
            default -> t;
        };
    }

    public boolean ehInvestimentoLegado(String tipo) {
        return "INVESTIMENTOS".equals(normalizarTipoLegado(tipo));
    }

    /** Tipo antigo de ENTRADA → código da categoria. */
    public Optional<Categoria> categoriaDeEntradaLegada(String tipo) {
        String codigo = switch (normalizarTipoLegado(tipo)) {
            case "SALARIO" -> "SALARIO_TRABALHO";
            case "EXTRA" -> "TRABALHO_AUTONOMO";
            case "RENDIMENTOS" -> RENDIMENTOS_INVESTIMENTOS;
            default -> null;
        };
        return codigo == null ? Optional.empty() : resolver(codigo, Categoria.ENTRADA);
    }

    /** Tipo antigo de GASTO → categoria "Outros" da natureza (investimento não é gasto). */
    public Optional<Categoria> categoriaDeGastoLegado(String tipo) {
        String codigo = switch (normalizarTipoLegado(tipo)) {
            case "FIXA" -> "OUTROS_GASTOS_FIXOS";
            case "VARIAVEL" -> "OUTROS_GASTOS_VARIAVEIS";
            default -> null;
        };
        return codigo == null ? Optional.empty() : resolver(codigo, Categoria.GASTO);
    }

    /** Valor gravado na coluna antiga "tipo", para as telas antigas continuarem exibindo. */
    public String tipoLegado(Categoria categoria) {
        if (categoria == null) {
            return "";
        }
        if (Categoria.INVESTIMENTO.equals(categoria.getMovimento())) {
            return "INVESTIMENTOS";
        }
        if (Categoria.ENTRADA.equals(categoria.getMovimento())) {
            if (ehRendimento(categoria)) {
                return "RENDIMENTOS";
            }
            return Categoria.FIXA.equals(categoria.getNatureza()) ? "SALARIO" : "EXTRA";
        }
        return Categoria.FIXA.equals(categoria.getNatureza()) ? "FIXA" : "VARIAVEL";
    }
}
