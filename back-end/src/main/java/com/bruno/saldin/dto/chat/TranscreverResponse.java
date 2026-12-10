package com.bruno.saldin.dto.chat;

/** Texto transcrito (vai para a caixa de mensagem do app) ou o motivo da falha. */
public record TranscreverResponse(
        boolean sucesso,
        String mensagem,
        String texto
) {
    public static TranscreverResponse falha(String mensagem) {
        return new TranscreverResponse(false, mensagem, null);
    }
}
