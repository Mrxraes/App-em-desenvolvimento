package com.bruno.saldin.dto.movimentacoes;

import com.fasterxml.jackson.annotation.JsonProperty;

public class TodasMovimentacoesResponse {

    private Long id;
    private String nome;
    private String dataRegistro;
    private String valor;
    private String tipo;
    private String tabela;
    private String obs;

    public TodasMovimentacoesResponse(
            Long id,
            String nome,
            String dataRegistro,
            String valor,
            String tipo,
            String tabela,
            String obs
    ) {
        this.id = id;
        this.nome = nome;
        this.dataRegistro = dataRegistro;
        this.valor = valor;
        this.tipo = tipo;
        this.tabela = tabela;
        this.obs = obs;
    }

    public Long getId() {
        return id;
    }

    public String getNome() {
        return nome;
    }

    public String getDataRegistro() {
        return dataRegistro;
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

    public String getObs() {
        return obs;
    }

    // Categoria (nulos em registros antigos ainda sem categoria)
    private String categoria;
    private String categoriaNome;
    private String icone;
    private String natureza;
    private String movimento;

    // Rendimentos: qual investimento rendeu
    private String categoriaInvestimento;
    private String categoriaInvestimentoNome;

    // Aportes: dados opcionais da projeção
    private String taxaPercentual;
    private String periodoTaxa;
    private Integer prazoMeses;

    public TodasMovimentacoesResponse comCategoria(String categoria, String categoriaNome, String icone,
                                                   String natureza, String movimento) {
        this.categoria = categoria;
        this.categoriaNome = categoriaNome;
        this.icone = icone;
        this.natureza = natureza;
        this.movimento = movimento;
        return this;
    }

    public TodasMovimentacoesResponse comInvestimento(String categoriaInvestimento, String categoriaInvestimentoNome,
                                                      String taxaPercentual, String periodoTaxa, Integer prazoMeses) {
        this.categoriaInvestimento = categoriaInvestimento;
        this.categoriaInvestimentoNome = categoriaInvestimentoNome;
        this.taxaPercentual = taxaPercentual;
        this.periodoTaxa = periodoTaxa;
        this.prazoMeses = prazoMeses;
        return this;
    }

    public String getCategoria() { return categoria; }
    public String getCategoriaNome() { return categoriaNome; }
    public String getIcone() { return icone; }
    public String getNatureza() { return natureza; }
    public String getMovimento() { return movimento; }
    public String getCategoriaInvestimento() { return categoriaInvestimento; }
    public String getCategoriaInvestimentoNome() { return categoriaInvestimentoNome; }
    public String getTaxaPercentual() { return taxaPercentual; }
    public String getPeriodoTaxa() { return periodoTaxa; }
    public Integer getPrazoMeses() { return prazoMeses; }

    // Origem da taxa do aporte: USUARIO (informada) | REFERENCIA (Banco Central)
    private String origemTaxa;

    public TodasMovimentacoesResponse comOrigemTaxa(String origemTaxa) {
        this.origemTaxa = origemTaxa;
        return this;
    }

    public String getOrigemTaxa() { return origemTaxa; }

    // A PAGAR: despesa com data futura (definido no back-end pelo ServiceAPagar)
    private boolean aPagar;

    public TodasMovimentacoesResponse comAPagar(boolean aPagar) {
        this.aPagar = aPagar;
        return this;
    }

    @JsonProperty("aPagar")
    public boolean isAPagar() { return aPagar; }

    // A RECEBER: entrada com data futura · A INVESTIR: aporte com data futura
    // (definidos no back-end pelo ServiceAReceber e pelo ServiceAInvestir)
    private boolean aReceber;
    private boolean aInvestir;

    public TodasMovimentacoesResponse comPendencias(boolean aReceber, boolean aInvestir) {
        this.aReceber = aReceber;
        this.aInvestir = aInvestir;
        return this;
    }

    @JsonProperty("aReceber")
    public boolean isAReceber() { return aReceber; }

    @JsonProperty("aInvestir")
    public boolean isAInvestir() { return aInvestir; }

    // SALDO (extrato): saldo da conta no fim do dia desta movimentação; "previsto" em dias depois de hoje.
    // saldoMesAnterior: o que sobrou dos meses anteriores (o mesmo valor em todos os itens do mês).
    private String saldoFimDoDia;
    private boolean saldoPrevisto;
    private String saldoMesAnterior;

    public TodasMovimentacoesResponse comSaldo(String saldoFimDoDia, boolean saldoPrevisto, String saldoMesAnterior) {
        this.saldoFimDoDia = saldoFimDoDia;
        this.saldoPrevisto = saldoPrevisto;
        this.saldoMesAnterior = saldoMesAnterior;
        return this;
    }

    public String getSaldoFimDoDia() { return saldoFimDoDia; }

    @JsonProperty("saldoPrevisto")
    public boolean isSaldoPrevisto() { return saldoPrevisto; }

    public String getSaldoMesAnterior() { return saldoMesAnterior; }
}