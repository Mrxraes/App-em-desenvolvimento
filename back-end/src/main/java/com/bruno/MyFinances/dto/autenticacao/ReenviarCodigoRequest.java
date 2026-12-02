package com.bruno.MyFinances.dto.autenticacao;

/** Corpo de POST /api/enviarEmailAutenticacao (reenvio do código de login). */
public class ReenviarCodigoRequest {

    private String email;

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
}
