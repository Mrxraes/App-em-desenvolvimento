package com.bruno.saldin.dto.chat;

import java.util.List;

/** Conversas do usuário, da mais recente para a mais antiga. */
public record ListaConversasResponse(
        boolean sucesso,
        String mensagem,
        List<ConversaResumo> conversas
) {
    public static ListaConversasResponse falha(String mensagem) {
        return new ListaConversasResponse(false, mensagem, List.of());
    }
}
