package com.bruno.MyFinances.dto.autenticacao;

/**
 * Corpo de POST /api/loginGoogle
 * idToken -> token entregue pelo Google ao app. Só é usado para validar
 *            o login e NUNCA é gravado no banco.
 */
public class LoginGoogleRequest {

    private String idToken;

    public String getIdToken() {
        return idToken;
    }

    public void setIdToken(String idToken) {
        this.idToken = idToken;
    }
}
