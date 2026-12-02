package com.bruno.MyFinances.models.categoria;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Categoria de uma movimentação (tabela categoria, criada pelo script 002).
 *
 * movimento -> ENTRADA | GASTO | INVESTIMENTO
 * natureza  -> FIXA | VARIAVEL (nula em INVESTIMENTO)
 * codigo    -> identificador estável usado pelo back-end e pelo app
 * icone     -> nome do ícone (Ionicons) exibido no app
 *
 * Somente leitura pelo sistema: a árvore é mantida pelos scripts SQL.
 */
@Entity
@Table(name = "categoria")
public class Categoria {

    public static final String ENTRADA = "ENTRADA";
    public static final String GASTO = "GASTO";
    public static final String INVESTIMENTO = "INVESTIMENTO";

    public static final String FIXA = "FIXA";
    public static final String VARIAVEL = "VARIAVEL";

    @Id
    private Integer id;

    @Column(nullable = false, length = 20)
    private String movimento;

    @Column(length = 20)
    private String natureza;

    @Column(nullable = false, length = 40)
    private String codigo;

    @Column(nullable = false, length = 60)
    private String nome;

    @Column(nullable = false, length = 60)
    private String icone;

    @Column(nullable = false)
    private Integer ordem;

    @Column(nullable = false)
    private boolean ativo;

    // Investimentos: taxa de referência (ex.: CDI) e o percentual dela (ex.: 100 = 100% do CDI).
    // Nulos quando não há taxa previsível (renda variável, cripto).
    @Column(name = "referencia_codigo", length = 20)
    private String referenciaCodigo;

    @Column(name = "referencia_percentual", precision = 7, scale = 2)
    private java.math.BigDecimal referenciaPercentual;

    protected Categoria() {
    }

    public String getReferenciaCodigo() {
        return referenciaCodigo;
    }

    public java.math.BigDecimal getReferenciaPercentual() {
        return referenciaPercentual;
    }

    public Integer getId() {
        return id;
    }

    public String getMovimento() {
        return movimento;
    }

    public String getNatureza() {
        return natureza;
    }

    public String getCodigo() {
        return codigo;
    }

    public String getNome() {
        return nome;
    }

    public String getIcone() {
        return icone;
    }

    public Integer getOrdem() {
        return ordem;
    }

    public boolean isAtivo() {
        return ativo;
    }
}
