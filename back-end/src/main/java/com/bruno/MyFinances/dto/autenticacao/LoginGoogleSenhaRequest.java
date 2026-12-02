package com.bruno.MyFinances.dto.autenticacao;

/**
 * Corpo de POST /api/loginGoogleSenha
 * Segundo passo do login Google quando o usuário configurou uma senha.
 * O idToken é validado de novo (vale por ~1 hora), então o servidor não
 * precisa guardar nenhum estado entre o primeiro e o segundo passo.
 */
public class LoginGoogleSenhaRequest {

    private String idToken;
    private String senha;

    public String getIdToken() {
        return idToken;
    }

    public void setIdToken(String idToken) {
        this.idToken = idToken;
    }

    public String getSenha() {
        return senha;
    }

    public void setSenha(String senha) {
        this.senha = senha;
    }
}
