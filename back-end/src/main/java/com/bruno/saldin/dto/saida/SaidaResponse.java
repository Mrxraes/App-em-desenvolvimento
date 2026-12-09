package com.bruno.saldin.dto.saida;

import com.fasterxml.jackson.annotation.JsonProperty;

public class SaidaResponse {
private String valorFixo;
private String valorVariavel;
private String valorInvestimentos;
private String valorTotal;
@JsonProperty("porcentagemDiferenca")
private String porcentagemDiferenca;


public SaidaResponse(
        String valorFixo,
        String valorVariavel,
        String valorInvestimentos,
        String valorTotal,
        String porcentagemDiferenca
) {
    this.valorFixo = valorFixo;
    this.valorVariavel = valorVariavel;
    this.valorInvestimentos = valorInvestimentos;
    this.valorTotal = valorTotal;
    this.porcentagemDiferenca = porcentagemDiferenca;
}

public String getValorFixo() {
    return valorFixo;
}

public String getValorVariavel() {
    return valorVariavel;
}

public String getValorInvestimentos() {
    return valorInvestimentos;
}

public String getValorTotal() {
    return valorTotal;
}

public String getPorcentagemDiferença() {
    return porcentagemDiferenca;

}

// Novos totais separados (gastos NÃO incluem investimentos).
// valorTotal continua = gastos + investido até as telas usarem estes campos.
private String valorTotalGastos = "0";
private String valorTotalInvestido = "0";

public SaidaResponse comTotaisSeparados(String valorTotalGastos, String valorTotalInvestido) {
    this.valorTotalGastos = valorTotalGastos;
    this.valorTotalInvestido = valorTotalInvestido;
    return this;
}

public String getValorTotalGastos() {
    return valorTotalGastos;
}

public String getValorTotalInvestido() {
    return valorTotalInvestido;
}

// % dos GASTOS (sem investimentos) em relação ao mês anterior
private String porcentagemGastos = "0";

public SaidaResponse comPorcentagemGastos(String porcentagemGastos) {
    this.porcentagemGastos = porcentagemGastos;
    return this;
}

public String getPorcentagemGastos() {
    return porcentagemGastos;
}

// A PAGAR: despesas futuras do mês (do dia seguinte ao escolhido até o fim do mês). Não fazem parte dos gastos.
private String valorAPagar = "0";

public SaidaResponse comValorAPagar(String valorAPagar) {
    this.valorAPagar = valorAPagar;
    return this;
}

public String getValorAPagar() {
    return valorAPagar;
}

// A INVESTIR: aportes futuros do mês (do dia seguinte ao escolhido até o fim do mês). Não fazem parte do investido.
private String valorAInvestir = "0";

public SaidaResponse comValorAInvestir(String valorAInvestir) {
    this.valorAInvestir = valorAInvestir;
    return this;
}

public String getValorAInvestir() {
    return valorAInvestir;
}
}