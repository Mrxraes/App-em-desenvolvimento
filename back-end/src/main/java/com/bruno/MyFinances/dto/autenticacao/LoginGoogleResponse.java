package com.bruno.MyFinances.dto.autenticacao;

import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * Resposta do login com Google.
 *
 * sucesso       -> true quando o token de login do MyFinances foi gerado
 * mensagem      -> texto para mostrar ao usuário
 * exigeSenha    -> true quando a conta tem senha configurada: o app deve pedir a
 *                  senha e chamar /api/loginGoogleSenha (Google + senha)
 * novoCadastro  -> true quando a conta acabou de ser criada com os dados do Google
 * possuiSenha   -> se a conta tem senha (o app usa para sugerir "Definir senha")
 * token         -> token de login do MyFinances (nulo se ainda não autenticado)
 */
public class LoginGoogleResponse {

    @JsonProperty("sucesso")
    private boolean sucesso;
    @JsonProperty("mensagem")
    private String mensagem;
    @JsonProperty("exigeSenha")
    private boolean exigeSenha;
    @JsonProperty("novoCadastro")
    private boolean novoCadastro;
    @JsonProperty("possuiSenha")
    private boolean possuiSenha;
    @JsonProperty("token")
    private String token;

    public LoginGoogleResponse(boolean sucesso, String mensagem, boolean exigeSenha, boolean novoCadastro, boolean possuiSenha, String token) {
        this.sucesso = sucesso;
        this.mensagem = mensagem;
        this.exigeSenha = exigeSenha;
        this.novoCadastro = novoCadastro;
        this.possuiSenha = possuiSenha;
        this.token = token;
    }

    public static LoginGoogleResponse falha(String mensagem) {
        return new LoginGoogleResponse(false, mensagem, false, false, false, null);
    }

    public boolean getSucesso() {
        return sucesso;
    }

    public String getMensagem() {
        return mensagem;
    }

    public boolean getExigeSenha() {
        return exigeSenha;
    }

    public boolean getNovoCadastro() {
        return novoCadastro;
    }

    public boolean getPossuiSenha() {
        return possuiSenha;
    }

    public String getToken() {
        return token;
    }
}
