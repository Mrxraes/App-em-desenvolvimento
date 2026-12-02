package com.bruno.MyFinances.dto.autenticacao;

/**
 * Resposta de POST /api/enviarEmailAutenticacao.
 * enviado  -> true se um novo código foi gerado e está sendo enviado
 * mensagem -> explicação quando não foi (aguarde, faça login de novo, bloqueado)
 */
public class ReenviarCodigoResponse {

    private final boolean enviado;
    private final String mensagem;

    public ReenviarCodigoResponse(boolean enviado, String mensagem) {
        this.enviado = enviado;
        this.mensagem = mensagem;
    }

    public boolean isEnviado() { return enviado; }
    public String getMensagem() { return mensagem; }
}
