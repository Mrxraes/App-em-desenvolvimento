package com.bruno.MyFinances.dto.categoria;

import java.util.List;

/**
 * Resposta de GET /api/categorias
 * grupos     -> os 5 grupos (Entrada fixa, Entrada variável, Gasto fixo,
 *               Gasto variável, Investimento), cada um com o próprio ícone
 * categorias -> todas as categorias ativas, na ordem de exibição
 */
public class CategoriasResponse {

    public static class Grupo {
        private final String movimento;
        private final String natureza;
        private final String nome;
        private final String icone;

        public Grupo(String movimento, String natureza, String nome, String icone) {
            this.movimento = movimento;
            this.natureza = natureza;
            this.nome = nome;
            this.icone = icone;
        }

        public String getMovimento() { return movimento; }
        public String getNatureza() { return natureza; }
        public String getNome() { return nome; }
        public String getIcone() { return icone; }
    }

    private final List<Grupo> grupos;
    private final List<CategoriaResponse> categorias;

    public CategoriasResponse(List<Grupo> grupos, List<CategoriaResponse> categorias) {
        this.grupos = grupos;
        this.categorias = categorias;
    }

    public List<Grupo> getGrupos() { return grupos; }
    public List<CategoriaResponse> getCategorias() { return categorias; }
}
