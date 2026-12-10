package com.bruno.saldin.dto.consultor;

/** Personalização atual do consultor + o primeiro nome usado na saudação do chat. */
public record PreferenciasConsultorResponse(
        boolean sucesso,
        String mensagem,
        String personalidade,
        String emojis,
        String primeiroNome
) {
    public static PreferenciasConsultorResponse falha(String mensagem) {
        return new PreferenciasConsultorResponse(false, mensagem, null, null, null);
    }
}
