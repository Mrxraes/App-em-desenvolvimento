package com.bruno.MyFinances.dto.autenticacao;

import com.fasterxml.jackson.annotation.JsonProperty;

public class LoginResponse {

    @JsonProperty("passarPag")
    private boolean passarPag;
    @JsonProperty("mensagem")
    private String mensagem;
    @JsonProperty("perfilAtivo")
    private boolean perfilAtivo;

    public LoginResponse(boolean passarPag, String mensagem, boolean perfilAtivo) {
        this.passarPag = passarPag;
        this.mensagem = mensagem;
        this.perfilAtivo = perfilAtivo;
    }

    public String getMensagem() {
        return mensagem;
    }

    public boolean getpassarPag() {
        return passarPag;
    }

    public boolean getPerfilAtivo() {
        return perfilAtivo;
    }

    // Limite de tentativas (LimiteTentativasLoginService)
    // bloqueado           -> true quando o e-mail atingiu 5 falhas em 30 minutos
    // tentativasRestantes -> quantas falhas ainda são permitidas (null quando não se aplica)
    // minutosParaLiberar  -> quanto falta para poder tentar de novo (0 quando não está bloqueado)
    @JsonProperty("bloqueado")
    private boolean bloqueado;
    @JsonProperty("tentativasRestantes")
    private Integer tentativasRestantes;
    @JsonProperty("minutosParaLiberar")
    private long minutosParaLiberar;

    public LoginResponse comLimite(boolean bloqueado, Integer tentativasRestantes, long minutosParaLiberar) {
        this.bloqueado = bloqueado;
        this.tentativasRestantes = tentativasRestantes;
        this.minutosParaLiberar = minutosParaLiberar;
        return this;
    }

    public boolean getBloqueado() {
        return bloqueado;
    }

    public Integer getTentativasRestantes() {
        return tentativasRestantes;
    }

    public long getMinutosParaLiberar() {
        return minutosParaLiberar;
    }
    
}