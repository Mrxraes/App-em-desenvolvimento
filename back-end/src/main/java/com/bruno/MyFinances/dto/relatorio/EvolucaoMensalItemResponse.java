package com.bruno.MyFinances.dto.relatorio;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public class EvolucaoMensalItemResponse {

    private String nome;
    private LocalDateTime dataRegistro;
    private String tipo;
    private BigDecimal valor;
    private String obs;

    public EvolucaoMensalItemResponse() {
    }

    public EvolucaoMensalItemResponse(String nome, LocalDateTime dataRegistro, String tipo,
                                      BigDecimal valor, String obs) {
        this.nome = nome;
        this.dataRegistro = dataRegistro;
        this.tipo = tipo;
        this.valor = valor;
        this.obs = obs;
    }

    public String getNome() {
        return nome;
    }

    public LocalDateTime getDataRegistro() {
        return dataRegistro;
    }

    public String getTipo() {
        return tipo;
    }

    public BigDecimal getValor() {
        return valor;
    }

    public String getObs() {
        return obs;
    }
}
