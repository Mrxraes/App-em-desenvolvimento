package com.bruno.MyFinances.models;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Taxa de referência do mercado (tabela taxa_referencia, script 005).
 * Valores atualizados pelo back-end a partir da API pública do Banco Central (SGS).
 */
@Entity
@Table(name = "taxa_referencia")
public class TaxaReferencia {

    // IDENTITY também aqui: se o Hibernate criar a tabela antes do script 005,
    // o MERGE do script continua funcionando.
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false, length = 20)
    private String codigo;

    @Column(nullable = false, length = 60)
    private String nome;

    @Column(name = "serie_sgs", nullable = false)
    private Integer serieSgs;

    // % ao ano (nulo até a primeira atualização)
    @Column(name = "taxa_anual", precision = 9, scale = 4)
    private BigDecimal taxaAnual;

    @Column(name = "data_referencia")
    private LocalDate dataReferencia;

    @Column(name = "atualizado_em")
    private LocalDateTime atualizadoEm;

    @Column(nullable = false, length = 120)
    private String fonte;

    protected TaxaReferencia() {
    }

    public void atualizar(BigDecimal taxaAnual, LocalDate dataReferencia, LocalDateTime atualizadoEm) {
        this.taxaAnual = taxaAnual;
        this.dataReferencia = dataReferencia;
        this.atualizadoEm = atualizadoEm;
    }

    public Integer getId() { return id; }
    public String getCodigo() { return codigo; }
    public String getNome() { return nome; }
    public Integer getSerieSgs() { return serieSgs; }
    public BigDecimal getTaxaAnual() { return taxaAnual; }
    public LocalDate getDataReferencia() { return dataReferencia; }
    public LocalDateTime getAtualizadoEm() { return atualizadoEm; }
    public String getFonte() { return fonte; }
}
