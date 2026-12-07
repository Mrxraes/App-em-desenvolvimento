package com.bruno.MyFinances.dto.autenticacao;

/** Corpo de POST /api/identificarLogin (1ª etapa do login: só o e-mail). */
public class IdentificarLoginRequest {

    private String email;

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
}
