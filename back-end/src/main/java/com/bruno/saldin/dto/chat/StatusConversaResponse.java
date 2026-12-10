package com.bruno.saldin.dto.chat;

/** Resultado de uma ação numa conversa (ex.: excluir). */
public record StatusConversaResponse(
        boolean sucesso,
        String mensagem
) {
}
