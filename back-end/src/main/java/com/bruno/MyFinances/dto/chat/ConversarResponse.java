package com.bruno.MyFinances.dto.chat;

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
