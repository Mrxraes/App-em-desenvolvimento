package com.bruno.saldin.dto.entrada;

import com.fasterxml.jackson.annotation.JsonProperty;

public class EntradaResponse {
    private String valorSalario;
    private String valorExtra;
    private String valorRendimento;
    private String valorTotal;
    @JsonProperty("porcentagemDiferenca")
    private String porcentagemDiferenca;

    public EntradaResponse(
        String valorSalario,
        String valorExtra,
        String valorRendimento,
        String valorTotal,
        String porcentagemDiferença
) {
    this.valorSalario = valorSalario;
    this.valorExtra = valorExtra;
    this.valorRendimento = valorRendimento;
    this.valorTotal = valorTotal;
    this.porcentagemDiferenca =  porcentagemDiferença;
}

public String getValorSalario() {
    return valorSalario;
}

public String getValorExtra() {
    return valorExtra;
}

public String getValorRendimento() {
    return valorRendimento;
}

public String getValorTotal() {
    return valorTotal;

}

public String getPorcentagemDiferença() {
    return porcentagemDiferenca;

}

// A RECEBER: entradas futuras do mês (do dia seguinte ao escolhido até o fim do mês). Não fazem parte do total.
private String valorAReceber = "0";

// Estimativa do que os investimentos ainda rendem no mês. Só informativa.
private String rendimentosEstimados = "0";

public EntradaResponse comAReceber(String valorAReceber, String rendimentosEstimados) {
    this.valorAReceber = valorAReceber;
    this.rendimentosEstimados = rendimentosEstimados;
    return this;
}

public String getValorAReceber() {
    return valorAReceber;
}

public String getRendimentosEstimados() {
    return rendimentosEstimados;
}
}