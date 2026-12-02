package com.bruno.MyFinances.dto.usuario;

import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * Resposta de POST /api/statusSenha
 * possuiSenha   -> a conta já tem senha configurada
 * provedorLogin -> 'LOCAL' ou 'GOOGLE' (nulo se o token for inválido)
 */
public class StatusSenhaResponse {

    @JsonProperty("possuiSenha")
    private boolean possuiSenha;
    @JsonProperty("provedorLogin")
    private String provedorLogin;

    public StatusSenhaResponse(boolean possuiSenha, String provedorLogin) {
        this.possuiSenha = possuiSenha;
        this.provedorLogin = provedorLogin;
    }

    public boolean getPossuiSenha() {
        return possuiSenha;
    }

    public String getProvedorLogin() {
        return provedorLogin;
    }
}
