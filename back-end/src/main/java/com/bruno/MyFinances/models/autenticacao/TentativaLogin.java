package com.bruno.MyFinances.models.autenticacao;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Uma tentativa de login que FALHOU (senha errada ou e-mail que não corresponde).
 * Usada pelo LimiteTentativasLoginService para bloquear o e-mail depois de 5 falhas
 * em 30 minutos. Estrutura: database/postgres/002_tentativas_login.sql.
 */
@Entity
@Table(name = "tentativa_login")
public class TentativaLogin {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 255)
    private String email;

    @Column(length = 64)
    private String ip;

    @Column(name = "data_tentativa", nullable = false)
    private LocalDateTime dataTentativa;

    // SENHA ou CODIGO: cada etapa tem a sua contagem (script 003)
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private TipoTentativaLogin tipo;

    protected TentativaLogin() {
    }

    public TentativaLogin(String email, String ip, LocalDateTime dataTentativa, TipoTentativaLogin tipo) {
        this.email = email;
        this.ip = ip;
        this.dataTentativa = dataTentativa;
        this.tipo = tipo;
    }

    public Long getId() { return id; }
    public String getEmail() { return email; }
    public String getIp() { return ip; }
    public LocalDateTime getDataTentativa() { return dataTentativa; }
    public TipoTentativaLogin getTipo() { return tipo; }
}
