package com.bruno.MyFinances.dto.investimento;

import java.math.BigDecimal;
import java.util.List;

/**
 * Resposta de GET /api/taxasReferencia
 * taxas       -> Selic, CDI, Poupança e IPCA (% ao ano) com a data do Banco Central
 * referencias -> para cada tipo de investimento que tem referência: qual taxa e quanto dela
 */
public class TaxasReferenciaResponse {

    public record Taxa(String codigo, String nome, BigDecimal taxaAnual, String dataReferencia, String fonte) {}

    public record ReferenciaCategoria(String categoria, String referenciaCodigo, String referenciaNome,
                                      BigDecimal percentual, BigDecimal taxaAnualEfetiva, String descricao) {}

    private final List<Taxa> taxas;
    private final List<ReferenciaCategoria> referencias;

    public TaxasReferenciaResponse(List<Taxa> taxas, List<ReferenciaCategoria> referencias) {
        this.taxas = taxas;
        this.referencias = referencias;
    }

    public List<Taxa> getTaxas() { return taxas; }
    public List<ReferenciaCategoria> getReferencias() { return referencias; }
}
