package com.bruno.MyFinances.dto.usuario;

/**
 * Corpo de POST /api/definirSenha
 * Usado por contas Google que ainda não têm senha (configuração opcional).
 */
public class DefinirSenhaRequest {

    private String token;
    private String novaSenha;
    private String confirmarSenha;

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    public String getNovaSenha() {
        return novaSenha;
    }

    public void setNovaSenha(String novaSenha) {
        this.novaSenha = novaSenha;
    }

    public String getConfirmarSenha() {
        return confirmarSenha;
    }

    public void setConfirmarSenha(String confirmarSenha) {
        this.confirmarSenha = confirmarSenha;
    }
}
