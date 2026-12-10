package com.bruno.saldin.dto.chat;

import java.util.List;

/** Mensagens de uma conversa, em ordem cronológica. */
public record MensagensConversaResponse(
        boolean sucesso,
        String mensagem,
        Long idConversa,
        String titulo,
        List<MensagemConversa> mensagens
) {
    public static MensagensConversaResponse falha(String mensagem) {
        return new MensagensConversaResponse(false, mensagem, null, null, List.of());
    }
}
