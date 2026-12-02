package com.bruno.MyFinances.dto.categoria;

/**
 * Uma categoria da árvore (GET /api/categorias).
 * movimento: ENTRADA | GASTO | INVESTIMENTO · natureza: FIXA | VARIAVEL | null
 */
public class CategoriaResponse {

    private final String movimento;
    private final String natureza;
    private final String codigo;
    private final String nome;
    private final String icone;

    public CategoriaResponse(String movimento, String natureza, String codigo, String nome, String icone) {
        this.movimento = movimento;
        this.natureza = natureza;
        this.codigo = codigo;
        this.nome = nome;
        this.icone = icone;
    }

    public String getMovimento() { return movimento; }
    public String getNatureza() { return natureza; }
    public String getCodigo() { return codigo; }
    public String getNome() { return nome; }
    public String getIcone() { return icone; }
}
