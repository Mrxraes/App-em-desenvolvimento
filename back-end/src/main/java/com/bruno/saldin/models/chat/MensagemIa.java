package com.bruno.saldin.models.chat;

import java.time.OffsetDateTime;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Uma mensagem de uma conversa do assistente (ConversaIa).
 * Estrutura: database/postgres/005_conversas_ia.sql.
 */
@Entity
@Table(name = "mensagens_ia")
public class MensagemIa {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_mensagem")
    private Long id;

    @Column(name = "fk_conversa", nullable = false)
    private Long idConversa;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private RemetenteMensagemIa remetente;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String conteudo;

    @Column(name = "data_envio", nullable = false)
    private OffsetDateTime dataEnvio;

    /** Código gerado pelo app (só em mensagens USER): evita duplicar num reenvio. */
    @Column(name = "id_cliente")
    private UUID idCliente;

    protected MensagemIa() {
    }

    public MensagemIa(Long idConversa, RemetenteMensagemIa remetente, String conteudo,
            OffsetDateTime dataEnvio, UUID idCliente) {
        this.idConversa = idConversa;
        this.remetente = remetente;
        this.conteudo = conteudo;
        this.dataEnvio = dataEnvio;
        this.idCliente = idCliente;
    }

    public Long getId() { return id; }
    public Long getIdConversa() { return idConversa; }
    public RemetenteMensagemIa getRemetente() { return remetente; }
    public String getConteudo() { return conteudo; }
    public OffsetDateTime getDataEnvio() { return dataEnvio; }
    public UUID getIdCliente() { return idCliente; }
}
