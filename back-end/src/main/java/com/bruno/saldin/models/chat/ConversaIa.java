package com.bruno.saldin.models.chat;

import java.time.OffsetDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Uma conversa do assistente. Sempre pertence a um usuário (fk_usuario) e
 * tem as suas próprias mensagens (MensagemIa). Estrutura: database/postgres/005_conversas_ia.sql.
 */
@Entity
@Table(name = "conversas_ia")
public class ConversaIa {

    /** Tamanho máximo do título (igual à coluna). */
    public static final int TAMANHO_TITULO = 150;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_conversa")
    private Long id;

    @Column(name = "fk_usuario", nullable = false)
    private Long idUsuario;

    @Column(nullable = false, length = TAMANHO_TITULO)
    private String titulo;

    @Column(name = "data_criacao", nullable = false)
    private OffsetDateTime dataCriacao;

    @Column(name = "data_ultima_mensagem", nullable = false)
    private OffsetDateTime dataUltimaMensagem;

    protected ConversaIa() {
    }

    public ConversaIa(Long idUsuario, String titulo, OffsetDateTime agora) {
        this.idUsuario = idUsuario;
        this.titulo = titulo;
        this.dataCriacao = agora;
        this.dataUltimaMensagem = agora;
    }

    public Long getId() { return id; }
    public Long getIdUsuario() { return idUsuario; }
    public String getTitulo() { return titulo; }
    public OffsetDateTime getDataCriacao() { return dataCriacao; }
    public OffsetDateTime getDataUltimaMensagem() { return dataUltimaMensagem; }

    public void setTitulo(String titulo) { this.titulo = titulo; }
    public void setDataUltimaMensagem(OffsetDateTime dataUltimaMensagem) { this.dataUltimaMensagem = dataUltimaMensagem; }
}
