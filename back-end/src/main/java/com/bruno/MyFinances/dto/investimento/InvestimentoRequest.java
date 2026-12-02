package com.bruno.MyFinances.dto.investimento;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Corpo de POST /api/salvarInvestimento (aporte).
 *
 * Obrigatórios: token, nome (qual investimento), data, valor, categoria.
 * Opcionais (projeção): taxaPercentual + periodoTaxa (MES | ANO) e prazoMeses.
 */
public class InvestimentoRequest {

    private String token;
    private String nome;
    private LocalDateTime data;
    private BigDecimal valor;
    private String observacao;
    private String categoria;
    private BigDecimal taxaPercentual;
    private String periodoTaxa;
    private Integer prazoMeses;

    public String getToken() { return token; }
    public void setToken(String token) { this.token = token; }

    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }

    public LocalDateTime getData() { return data; }
    public void setData(LocalDateTime data) { this.data = data; }

    public BigDecimal getValor() { return valor; }
    public void setValor(BigDecimal valor) { this.valor = valor; }

    public String getObservacao() { return observacao; }
    public void setObservacao(String observacao) { this.observacao = observacao; }

    public String getCategoria() { return categoria; }
    public void setCategoria(String categoria) { this.categoria = categoria; }

    public BigDecimal getTaxaPercentual() { return taxaPercentual; }
    public void setTaxaPercentual(BigDecimal taxaPercentual) { this.taxaPercentual = taxaPercentual; }

    public String getPeriodoTaxa() { return periodoTaxa; }
    public void setPeriodoTaxa(String periodoTaxa) { this.periodoTaxa = periodoTaxa; }

    public Integer getPrazoMeses() { return prazoMeses; }
    public void setPrazoMeses(Integer prazoMeses) { this.prazoMeses = prazoMeses; }
}
