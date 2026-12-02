package com.bruno.MyFinances.models.investimento;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Aporte: dinheiro que o usuário aplicou (tabela investimento, script 002).
 * Não entra no total de GASTOS. Os rendimentos ficam em Entrada
 * (categoria RENDIMENTOS_INVESTIMENTOS).
 *
 * taxaPercentual / periodoTaxa / prazoMeses são opcionais e servem para a
 * projeção de rendimento.
 */
@Entity
@Table(name = "investimento")
public class Investimento {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "fk_user", nullable = false)
    private Long fkUser;

    @Column(name = "categoria_id", nullable = false)
    private Integer categoriaId;

    @Column(nullable = false, length = 255)
    private String nome;

    @Column(nullable = false, precision = 38, scale = 2)
    private BigDecimal valor;

    @Column(name = "data_registro", nullable = false)
    private LocalDateTime dataRegistro;

    @Column(length = 255)
    private String obs;

    @Column(name = "taxa_percentual", precision = 9, scale = 4)
    private BigDecimal taxaPercentual;

    @Column(name = "periodo_taxa", length = 5)
    private String periodoTaxa;

    @Column(name = "prazo_meses")
    private Integer prazoMeses;

    @Column(name = "origem_taxa", length = 12)
    private String origemTaxa;

    protected Investimento() {
    }

    public Investimento(Long fkUser, Integer categoriaId, String nome, BigDecimal valor,
                        LocalDateTime dataRegistro, String obs, BigDecimal taxaPercentual,
                        String periodoTaxa, Integer prazoMeses, String origemTaxa) {
        this.fkUser = fkUser;
        this.categoriaId = categoriaId;
        this.nome = nome;
        this.valor = valor;
        this.dataRegistro = dataRegistro;
        this.obs = obs;
        this.taxaPercentual = taxaPercentual;
        this.periodoTaxa = periodoTaxa;
        this.prazoMeses = prazoMeses;
        this.origemTaxa = origemTaxa;
    }

    public Long getId() { return id; }
    public Long getFkUser() { return fkUser; }
    public Integer getCategoriaId() { return categoriaId; }
    public String getNome() { return nome; }
    public BigDecimal getValor() { return valor; }
    public LocalDateTime getDataRegistro() { return dataRegistro; }
    public String getObs() { return obs; }
    public BigDecimal getTaxaPercentual() { return taxaPercentual; }
    public String getPeriodoTaxa() { return periodoTaxa; }
    public Integer getPrazoMeses() { return prazoMeses; }
    public String getOrigemTaxa() { return origemTaxa; }
}
