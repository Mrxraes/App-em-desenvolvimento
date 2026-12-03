package com.bruno.MyFinances.dto.autenticacao;

/**
 * Resposta de POST /api/trocarCodigoLogin.
 * sucesso = true → token traz a sessão nova; false → código inválido, já usado ou vencido
 * (token = null) e o app segue para a tela de login normal.
 */
public class TrocarCodigoLoginResponse {

    private final boolean sucesso;
    private final String token;

    public TrocarCodigoLoginResponse(boolean sucesso, String token) {
        this.sucesso = sucesso;
        this.token = token;
    }

    public boolean getSucesso() {
        return sucesso;
    }

    public String getToken() {
        return token;
    }
}
