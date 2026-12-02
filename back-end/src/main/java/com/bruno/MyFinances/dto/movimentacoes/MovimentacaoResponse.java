package com.bruno.MyFinances.dto.movimentacoes;

public class MovimentacaoResponse {

    private String data;
    private String valor;
    private String tipo;
    private String tabela;

    public MovimentacaoResponse(
            String data,
            String valor,
            String tipo,
            String tabela
    ) {
        this.data = data;
        this.valor = valor;
        this.tipo = tipo;
        this.tabela = tabela;
    }

    public String getData() {
        return data;
    }

    public String getValor() {
        return valor;
    }

    public String getTipo() {
        return tipo;
    }

    public String getTabela() {
        return tabela;
    }

    // Categoria (nulos em registros antigos ainda sem categoria)
    private String categoria;
    private String categoriaNome;
    private String icone;
    private String natureza;
    private String movimento;

    public MovimentacaoResponse comCategoria(String categoria, String categoriaNome, String icone,
                                             String natureza, String movimento) {
        this.categoria = categoria;
        this.categoriaNome = categoriaNome;
        this.icone = icone;
        this.natureza = natureza;
        this.movimento = movimento;
        return this;
    }

    public String getCategoria() { return categoria; }
    public String getCategoriaNome() { return categoriaNome; }
    public String getIcone() { return icone; }
    public String getNatureza() { return natureza; }
    public String getMovimento() { return movimento; }
}