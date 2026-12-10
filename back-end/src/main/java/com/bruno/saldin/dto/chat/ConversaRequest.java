package com.bruno.saldin.dto.chat;

/**
 * Pedido das telas de histórico: listar, abrir ou excluir conversas.
 * O usuário vem do token; o idConversa é conferido contra ele no servidor.
 */
public class ConversaRequest {

    private String token;

    /** Não usado ao listar. */
    private Long idConversa;

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    public Long getIdConversa() {
        return idConversa;
    }

    public void setIdConversa(Long idConversa) {
        this.idConversa = idConversa;
    }
}
