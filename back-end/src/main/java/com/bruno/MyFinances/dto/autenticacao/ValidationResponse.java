package com.bruno.MyFinances.dto.autenticacao;

public class ValidationResponse {
    private boolean loginSucedido;
    private String mensagem;
    private boolean perfilAtivo;
    private String token;

    public ValidationResponse(boolean loginSucedido, String mensagem, boolean perfilAtivo, String token) {
        this.loginSucedido = loginSucedido;
        this.mensagem = mensagem;
        this.perfilAtivo = perfilAtivo;
        this.token = token;
    }

    public boolean getloginSucedido() {
        return loginSucedido;
    }

    public String getMensagem() {
        return mensagem;
    }

    public boolean getPerfilAtivo() {
        return perfilAtivo;
    }

    public String getToken() {
        return token;
    }

    // Limite de tentativas do código (LimiteTentativasLoginService, tipo CODIGO)
    // bloqueado           -> true quando o e-mail atingiu 5 códigos errados em 30 minutos
    // tentativasRestantes -> quantos erros ainda são permitidos (null quando não se aplica)
    // minutosParaLiberar  -> quanto falta para poder tentar de novo (0 quando não está bloqueado)
    private boolean bloqueado;
    private Integer tentativasRestantes;
    private long minutosParaLiberar;

    public ValidationResponse comLimite(boolean bloqueado, Integer tentativasRestantes, long minutosParaLiberar) {
        this.bloqueado = bloqueado;
        this.tentativasRestantes = tentativasRestantes;
        this.minutosParaLiberar = minutosParaLiberar;
        return this;
    }

    public boolean getBloqueado() {
        return bloqueado;
    }

    public Integer getTentativasRestantes() {
        return tentativasRestantes;
    }

    public long getMinutosParaLiberar() {
        return minutosParaLiberar;
    }

}
