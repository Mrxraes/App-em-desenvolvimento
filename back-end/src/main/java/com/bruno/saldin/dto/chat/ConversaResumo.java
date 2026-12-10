package com.bruno.saldin.dto.chat;

import java.time.OffsetDateTime;

/** Uma conversa na lista do histórico. */
public record ConversaResumo(
        Long idConversa,
        String titulo,
        OffsetDateTime dataUltimaMensagem
) {
}
