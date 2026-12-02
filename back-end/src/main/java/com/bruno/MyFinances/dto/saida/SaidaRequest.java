package com.bruno.MyFinances.dto.saida;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Corpo de /api/salvarSaida e das consultas de saída.
 * categoria -> código da categoria de GASTO (ex.: ALIMENTACAO). Se vier vazio,
 *              usa o "tipo" antigo (FIXO / VARIAVEL / INVESTIMENTO).
 */
public class SaidaRequest {

    private String token;
    private String nome;
    private LocalDateTime data;
    private String tipo;
    private BigDecimal valor;
    private String observacao;
    private String categoria;

    public SaidaRequest() {
    }

    public SaidaRequest(
            String token,
            String nome,
            LocalDateTime data,
            String tipo,
            BigDecimal valor,
            String observacao) {
        this.token = token;
        this.nome = nome;
        this.data = data;
        this.tipo = tipo;
        this.valor = valor;
        this.observacao = observacao;
    }

    public String getToken() { return token; }
    public void setToken(String token) { this.token = token; }

    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }

    public LocalDateTime getData() { return data; }
    public void setData(LocalDateTime data) { this.data = data; }

    public String getTipo() { return tipo; }
    public void setTipo(String tipo) { this.tipo = tipo; }

    public BigDecimal getValor() { return valor; }
    public void setValor(BigDecimal valor) { this.valor = valor; }

    public String getObservacao() { return observacao; }
    public void setObservacao(String observacao) { this.observacao = observacao; }

    public String getCategoria() { return categoria; }
    public void setCategoria(String categoria) { this.categoria = categoria; }
}
