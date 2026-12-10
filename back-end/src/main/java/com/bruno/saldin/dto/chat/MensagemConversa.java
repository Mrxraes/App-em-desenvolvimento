package com.bruno.saldin.dto.chat;

import java.time.OffsetDateTime;

/** Uma mensagem salva, para o app remontar a conversa. remetente: USER, GEMINI ou CHATBOT. */
public record MensagemConversa(
        Long idMensagem,
        String remetente,
        String conteudo,
        OffsetDateTime dataEnvio
) {
}
