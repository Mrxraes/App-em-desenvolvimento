package com.bruno.saldin.dto.chat;

import java.util.List;

public class ConversarResponse {

    private final boolean sucesso;
    private final String resposta;
    private final String proximaIntencao;
    private final List<SugestaoChat> sugestoes;

    public ConversarResponse(
            boolean sucesso,
            String resposta,
            String proximaIntencao,
            List<SugestaoChat> sugestoes
    ) {
        this.sucesso = sucesso;
        this.resposta = resposta == null ? "" : resposta;
        this.proximaIntencao = proximaIntencao;
        this.sugestoes = sugestoes == null ? List.of() : sugestoes;
    }

    // ---- Histórico de conversas: preenchidos só quando a conversa foi salva ----
    private Long idConversa;
    private String titulo;
    /** Quem respondeu: GEMINI ou CHATBOT. */
    private String remetente;

    /** Esta resposta com os dados da conversa salva. */
    public ConversarResponse comConversa(Long idConversa, String titulo, String remetente) {
        ConversarResponse r = new ConversarResponse(sucesso, resposta, proximaIntencao, sugestoes);
        r.idConversa = idConversa;
        r.titulo = titulo;
        r.remetente = remetente;
        return r;
    }

    public Long getIdConversa() {
        return idConversa;
    }

    public String getTitulo() {
        return titulo;
    }

    public String getRemetente() {
        return remetente;
    }

    public boolean isSucesso() {
        return sucesso;
    }

    public String getResposta() {
        return resposta;
    }

    public String getProximaIntencao() {
        return proximaIntencao;
    }

    public List<SugestaoChat> getSugestoes() {
        return sugestoes;
    }
}
