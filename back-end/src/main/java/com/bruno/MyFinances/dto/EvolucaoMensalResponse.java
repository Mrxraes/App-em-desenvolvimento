package com.bruno.MyFinances.dto;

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
}
