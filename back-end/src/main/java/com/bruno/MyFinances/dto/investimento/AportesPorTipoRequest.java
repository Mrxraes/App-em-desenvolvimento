package com.bruno.MyFinances.dto.investimento;

/** Corpo de POST /api/aportesPorTipo (categoria = código do tipo, ex.: RENDA_FIXA). */
public class AportesPorTipoRequest {

    private String token;
    private String categoria;

    public String getToken() { return token; }
    public void setToken(String token) { this.token = token; }

    public String getCategoria() { return categoria; }
    public void setCategoria(String categoria) { this.categoria = categoria; }
}
