package com.bruno.MyFinances.dto.usuario;

/**
 * Corpo de POST /api/confirmarExclusaoConta
 * token  -> token de login do MyFinances (identifica o usuário)
 * codigo -> código de 6 dígitos enviado por e-mail
 */
public class ExcluirContaRequest {

    private String token;
    private String codigo;

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    public String getCodigo() {
        return codigo;
    }

    public void setCodigo(String codigo) {
        this.codigo = codigo;
    }
}
