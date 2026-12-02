package com.bruno.MyFinances.dto.investimento;

import java.math.BigDecimal;

/**
 * Corpo de POST /api/simularInvestimento (prévia na tela de cadastro).
 * Só calcula: nada é salvo.
 */
public class SimulacaoInvestimentoRequest {

    private BigDecimal valor;
    private String categoria;
    private BigDecimal taxaPercentual;
    private String periodoTaxa;
    private Integer prazoMeses;

    public BigDecimal getValor() { return valor; }
    public void setValor(BigDecimal valor) { this.valor = valor; }

    public String getCategoria() { return categoria; }
    public void setCategoria(String categoria) { this.categoria = categoria; }

    public BigDecimal getTaxaPercentual() { return taxaPercentual; }
    public void setTaxaPercentual(BigDecimal taxaPercentual) { this.taxaPercentual = taxaPercentual; }

    public String getPeriodoTaxa() { return periodoTaxa; }
    public void setPeriodoTaxa(String periodoTaxa) { this.periodoTaxa = periodoTaxa; }

    public Integer getPrazoMeses() { return prazoMeses; }
    public void setPrazoMeses(Integer prazoMeses) { this.prazoMeses = prazoMeses; }
}
