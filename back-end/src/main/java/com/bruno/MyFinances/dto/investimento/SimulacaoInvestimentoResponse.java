package com.bruno.MyFinances.dto.investimento;

/**
 * Resposta de POST /api/simularInvestimento.
 *
 * origem   -> USUARIO (taxa informada) | REFERENCIA (taxa do Banco Central) | NENHUMA
 * projecao -> nula quando não há taxa (informada nem de referência)
 * mensagem -> texto explicando a origem e incentivando informar a taxa
 */
public class SimulacaoInvestimentoResponse {

    private final InvestimentoCriadoResponse.Projecao projecao;
    private final String origem;
    private final String referenciaDescricao;
    private final String mensagem;

    public SimulacaoInvestimentoResponse(InvestimentoCriadoResponse.Projecao projecao, String origem,
                                         String referenciaDescricao, String mensagem) {
        this.projecao = projecao;
        this.origem = origem;
        this.referenciaDescricao = referenciaDescricao;
        this.mensagem = mensagem;
    }

    public InvestimentoCriadoResponse.Projecao getProjecao() { return projecao; }
    public String getOrigem() { return origem; }
    public String getReferenciaDescricao() { return referenciaDescricao; }
    public String getMensagem() { return mensagem; }
}
