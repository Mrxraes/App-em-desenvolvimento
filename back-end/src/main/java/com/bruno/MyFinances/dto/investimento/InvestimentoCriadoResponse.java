package com.bruno.MyFinances.dto.investimento;

import java.math.BigDecimal;

/**
 * Resposta de POST /api/salvarInvestimento.
 *
 * projecao -> preenchida quando a taxa foi informada (prazo padrão: 12 meses)
 * dica     -> incentivo para informar os dados opcionais (taxa e prazo),
 *             que permitem ao MyFinances fazer uma análise mais completa
 */
public class InvestimentoCriadoResponse {

    public static class Projecao {
        private final BigDecimal valorAplicado;
        private final BigDecimal valorFinal;
        private final BigDecimal rendimento;
        private final int prazoMeses;
        private final BigDecimal taxaMensalPercentual;

        public Projecao(BigDecimal valorAplicado, BigDecimal valorFinal, BigDecimal rendimento,
                        int prazoMeses, BigDecimal taxaMensalPercentual) {
            this.valorAplicado = valorAplicado;
            this.valorFinal = valorFinal;
            this.rendimento = rendimento;
            this.prazoMeses = prazoMeses;
            this.taxaMensalPercentual = taxaMensalPercentual;
        }

        public BigDecimal getValorAplicado() { return valorAplicado; }
        public BigDecimal getValorFinal() { return valorFinal; }
        public BigDecimal getRendimento() { return rendimento; }
        public int getPrazoMeses() { return prazoMeses; }
        public BigDecimal getTaxaMensalPercentual() { return taxaMensalPercentual; }
    }

    private final boolean investimentoSalvo;
    private final String mensagemSucesso;
    private final String mensagemNome;
    private final String mensagemValor;
    private final String mensagemObs;
    private final String mensagemCategoria;
    private final String mensagemTaxa;
    private final Projecao projecao;
    private final String dica;

    public InvestimentoCriadoResponse(boolean investimentoSalvo, String mensagemSucesso, String mensagemNome,
                                      String mensagemValor, String mensagemObs, String mensagemCategoria,
                                      String mensagemTaxa, Projecao projecao, String dica) {
        this.investimentoSalvo = investimentoSalvo;
        this.mensagemSucesso = mensagemSucesso;
        this.mensagemNome = mensagemNome;
        this.mensagemValor = mensagemValor;
        this.mensagemObs = mensagemObs;
        this.mensagemCategoria = mensagemCategoria;
        this.mensagemTaxa = mensagemTaxa;
        this.projecao = projecao;
        this.dica = dica;
    }

    public boolean isInvestimentoSalvo() { return investimentoSalvo; }
    public String getMensagemSucesso() { return mensagemSucesso; }
    public String getMensagemNome() { return mensagemNome; }
    public String getMensagemValor() { return mensagemValor; }
    public String getMensagemObs() { return mensagemObs; }
    public String getMensagemCategoria() { return mensagemCategoria; }
    public String getMensagemTaxa() { return mensagemTaxa; }
    public Projecao getProjecao() { return projecao; }
    public String getDica() { return dica; }

    // De onde veio a taxa da projeção: USUARIO | REFERENCIA | null (sem projeção)
    private String origemTaxa;
    private String referenciaDescricao;

    public InvestimentoCriadoResponse comOrigem(String origemTaxa, String referenciaDescricao) {
        this.origemTaxa = origemTaxa;
        this.referenciaDescricao = referenciaDescricao;
        return this;
    }

    public String getOrigemTaxa() { return origemTaxa; }
    public String getReferenciaDescricao() { return referenciaDescricao; }
}
