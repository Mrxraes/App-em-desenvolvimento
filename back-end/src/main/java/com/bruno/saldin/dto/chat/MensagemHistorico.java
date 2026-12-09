package com.bruno.saldin.dto.chat;

/** Uma mensagem anterior da conversa, enviada pelo app para o chat lembrar o contexto. */
public class MensagemHistorico {

    /** "usuario" (pessoa) ou "bot" (assistente). */
    private String autor;
    private String texto;

    public String getAutor() {
        return autor;
    }

    public void setAutor(String autor) {
        this.autor = autor;
    }

    public String getTexto() {
        return texto;
    }

    public void setTexto(String texto) {
        this.texto = texto;
    }
}
