package com.bruno.MyFinances.dto.autenticacao;

/**
 * Resposta de POST /api/identificarLogin.
 *
 * proximoPasso:
 *   SENHA  -> o app mostra o campo de senha (e segue pelo POST /login).
 *   CODIGO -> um código foi enviado ao e-mail; o app abre a tela do código.
 *   ERRO   -> e-mail em formato inválido ou bloqueio; o motivo vem em "mensagem".
 *
 * A resposta NUNCA diz se o e-mail existe: e-mail não cadastrado também recebe SENHA.
 */
public class IdentificarLoginResponse {

    public static final String SENHA = "SENHA";
    public static final String CODIGO = "CODIGO";
    public static final String ERRO = "ERRO";

    private final String proximoPasso;
    private final String mensagem;

    public IdentificarLoginResponse(String proximoPasso, String mensagem) {
        this.proximoPasso = proximoPasso;
        this.mensagem = mensagem;
    }

    public String getProximoPasso() { return proximoPasso; }
    public String getMensagem() { return mensagem; }
}
