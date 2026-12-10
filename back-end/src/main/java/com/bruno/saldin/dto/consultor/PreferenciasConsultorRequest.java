package com.bruno.saldin.dto.consultor;

/**
 * Buscar ou salvar a personalização do consultor. O usuário vem do token.
 * personalidade/emojis só são usados ao salvar (ex.: "SERIO", "POUCO").
 */
public class PreferenciasConsultorRequest {

    private String token;
    private String personalidade;
    private String emojis;

    public String getToken() { return token; }

    public void setToken(String token) { this.token = token; }

    public String getPersonalidade() { return personalidade; }

    public void setPersonalidade(String personalidade) { this.personalidade = personalidade; }

    public String getEmojis() { return emojis; }

    public void setEmojis(String emojis) { this.emojis = emojis; }
}
