package com.bruno.saldin.models.consultor;

import java.time.OffsetDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Personalidade e quantidade de emojis do consultor, uma linha por usuário.
 * Sem linha = padrão (PARCEIRO, sem emojis). Estrutura: database/postgres/006_personalizacao_consultor.sql.
 */
@Entity
@Table(name = "preferencias_consultor")
public class PreferenciasConsultor {

    @Id
    @Column(name = "fk_usuario")
    private Long idUsuario;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PersonalidadeConsultor personalidade;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private NivelEmojis emojis;

    @Column(name = "data_atualizacao", nullable = false)
    private OffsetDateTime dataAtualizacao;

    protected PreferenciasConsultor() {
    }

    public PreferenciasConsultor(Long idUsuario, PersonalidadeConsultor personalidade, NivelEmojis emojis,
            OffsetDateTime agora) {
        this.idUsuario = idUsuario;
        this.personalidade = personalidade;
        this.emojis = emojis;
        this.dataAtualizacao = agora;
    }

    public Long getIdUsuario() { return idUsuario; }

    public PersonalidadeConsultor getPersonalidade() { return personalidade; }

    public NivelEmojis getEmojis() { return emojis; }

    public OffsetDateTime getDataAtualizacao() { return dataAtualizacao; }

    public void alterar(PersonalidadeConsultor personalidade, NivelEmojis emojis, OffsetDateTime agora) {
        this.personalidade = personalidade;
        this.emojis = emojis;
        this.dataAtualizacao = agora;
    }
}
