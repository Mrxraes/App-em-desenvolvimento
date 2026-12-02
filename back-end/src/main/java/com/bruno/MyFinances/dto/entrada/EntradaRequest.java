package com.bruno.MyFinances.dto.entrada;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public class EntradaRequest {

    private String token;

    private String nome;

    private LocalDateTime data;

    private String tipo;

    private BigDecimal valor;

    private String observacao;

    // TOKEN

    public void setToken(String token) {
        this.token = token;
    }

    public String getToken() {
        return token;
    }

    // NOME

    public void setNome(String nome) {
        this.nome = nome;
    }

    public String getNome() {
        return nome;
    }

    // DATA

    public void setData(LocalDateTime data) {
        this.data = data;
    }

    public LocalDateTime getData() {
        return data;
    }

    // TIPO

    public void setTipo(String tipo) {
        this.tipo = tipo;
    }

    public String getTipo() {
        return tipo;
    }

    // VALOR

    public void setValor(BigDecimal valor) {
        this.valor = valor;
    }

    public BigDecimal getValor() {
        return valor;
    }

    // OBSERVAÇÃO

    public void setObservacao(String observacao) {
        this.observacao = observacao;
    }

    public String getObservacao() {
        return observacao;
    }

    // Código da categoria (ex.: SALARIO_TRABALHO). Se vier vazio, usa o "tipo" antigo.
    private String categoria;

    // Somente para RENDIMENTOS_INVESTIMENTOS: qual investimento rendeu (ex.: RENDA_FIXA)
    private String categoriaInvestimento;

    public String getCategoria() {
        return categoria;
    }

    public void setCategoria(String categoria) {
        this.categoria = categoria;
    }

    public String getCategoriaInvestimento() {
        return categoriaInvestimento;
    }

    public void setCategoriaInvestimento(String categoriaInvestimento) {
        this.categoriaInvestimento = categoriaInvestimento;
    }
}