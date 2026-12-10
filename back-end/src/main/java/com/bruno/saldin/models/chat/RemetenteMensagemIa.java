package com.bruno.saldin.models.chat;

/** Quem escreveu uma mensagem do histórico do assistente. */
public enum RemetenteMensagemIa {
    /** A pessoa. */
    USER,
    /** Resposta escrita pela IA (Gemini). */
    GEMINI,
    /** Resposta pronta das regras (botões e avisos quando a IA não responde). */
    CHATBOT
}
