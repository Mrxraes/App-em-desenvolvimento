package com.bruno.MyFinances.dto.autenticacao;

public class ValidationTokenLoginRequest {
    private String token;

    public void setToken(String token) {
        this.token = token;
    }

    public String getToken() {
        return token;
    }
}
