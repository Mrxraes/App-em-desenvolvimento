package com.bruno.MyFinances.dto.relatorio;

import java.util.ArrayList;
import java.util.List;

public class EvolucaoMensalResponse {

    private List<EvolucaoMensalItemResponse> entradas = new ArrayList<>();
    private List<EvolucaoMensalItemResponse> saidas = new ArrayList<>();

    public EvolucaoMensalResponse() {
    }

    public EvolucaoMensalResponse(List<EvolucaoMensalItemResponse> entradas,
                                  List<EvolucaoMensalItemResponse> saidas) {
        this.entradas = entradas;
        this.saidas = saidas;
    }

    public List<EvolucaoMensalItemResponse> getEntradas() {
        return entradas;
    }

    public List<EvolucaoMensalItemResponse> getSaidas() {
        return saidas;
    }

    // Somente os aportes em investimentos.
    // "saidas" continua incluindo os investimentos (gráfico atual de Relatórios);
    // as telas novas usam saidas − investimentos para mostrar só os gastos.
    private List<EvolucaoMensalItemResponse> investimentos = new ArrayList<>();

    public EvolucaoMensalResponse comInvestimentos(List<EvolucaoMensalItemResponse> investimentos) {
        this.investimentos = investimentos;
        return this;
    }

    public List<EvolucaoMensalItemResponse> getInvestimentos() {
        return investimentos;
    }
}
