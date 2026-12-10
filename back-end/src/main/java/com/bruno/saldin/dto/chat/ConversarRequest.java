package com.bruno.saldin.dto.chat;

import java.time.LocalDateTime;
import java.util.List;

public class ConversarRequest {

    private String token;
    private LocalDateTime data;
    private String pagina;
    private String intencao;
    private String mensagem;

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    public LocalDateTime getData() {
        return data;
    }

    public void setData(LocalDateTime data) {
        this.data = data;
    }

    public String getPagina() {
        return pagina;
    }

    public void setPagina(String pagina) {
        this.pagina = pagina;
    }

    public String getIntencao() {
        return intencao;
    }

    public void setIntencao(String intencao) {
        this.intencao = intencao;
    }

    public String getMensagem() {
        return mensagem;
    }

    public void setMensagem(String mensagem) {
        this.mensagem = mensagem;
    }

    // Últimas mensagens da conversa (o app manda as mais recentes; o servidor usa até 10)
    private List<MensagemHistorico> historico;

    public List<MensagemHistorico> getHistorico() {
        return historico;
    }

    public void setHistorico(List<MensagemHistorico> historico) {
        this.historico = historico;
    }

    // ---- Histórico de conversas (app novo). Sem idCliente, nada é salvo (app antigo). ----

    /** Conversa em andamento; vazio = conversa nova (criada na primeira mensagem). */
    private Long idConversa;

    /** Código único que o app gera para esta mensagem (UUID): um reenvio não duplica. */
    private String idCliente;

    /** O que aparece no balão da pessoa (num botão, o nome dele; a mensagem vai vazia). */
    private String textoExibido;

    public Long getIdConversa() {
        return idConversa;
    }

    public void setIdConversa(Long idConversa) {
        this.idConversa = idConversa;
    }

    public String getIdCliente() {
        return idCliente;
    }

    public void setIdCliente(String idCliente) {
        this.idCliente = idCliente;
    }

    /** Editar/reenviar: a mensagem da pessoa que será trocada (ela e as seguintes são apagadas). */
    private Long idMensagemEditada;

    public Long getIdMensagemEditada() {
        return idMensagemEditada;
    }

    public void setIdMensagemEditada(Long idMensagemEditada) {
        this.idMensagemEditada = idMensagemEditada;
    }

    public String getTextoExibido() {
        return textoExibido;
    }

    public void setTextoExibido(String textoExibido) {
        this.textoExibido = textoExibido;
    }
}
