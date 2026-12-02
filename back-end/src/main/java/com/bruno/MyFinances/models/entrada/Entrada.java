package com.bruno.MyFinances.models.entrada;


import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.math.BigDecimal;
import java.math.BigInteger;

@Entity
@Table(name = "entrada")
public class Entrada {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String nome;
    @Column(name = "data_registro")
    private LocalDateTime dataRegistro;
    private String tipo;
    private BigDecimal valor;
    private String obs;
    private Long fk_user;

    public Entrada() {
        
    }

    public Entrada(String nome, LocalDateTime data, BigDecimal valor, String obs, Long id, String tipo) {
        this.nome = nome;
        this.dataRegistro = data;
        this.valor = valor;
        this.obs = obs;
        this.fk_user = id;
        this.tipo = tipo;
    }

    // Com categoria (script 002). "tipo" continua sendo gravado para compatibilidade
    // com as telas antigas até todas usarem a categoria.
    public Entrada(String nome, LocalDateTime data, BigDecimal valor, String obs, Long id, String tipo,
                   Integer categoriaId, Integer categoriaInvestimentoId) {
        this(nome, data, valor, obs, id, tipo);
        this.categoriaId = categoriaId;
        this.categoriaInvestimentoId = categoriaInvestimentoId;
    }

    // Categoria da entrada (Salário e Trabalho, Aluguéis...)
    @Column(name = "categoria_id")
    private Integer categoriaId;

    // Somente para RENDIMENTOS_INVESTIMENTOS: qual investimento rendeu
    @Column(name = "categoria_investimento_id")
    private Integer categoriaInvestimentoId;

    public Integer getCategoriaId() {
        return categoriaId;
    }

    public Integer getCategoriaInvestimentoId() {
        return categoriaInvestimentoId;
    }

     public String getNome() {
        return nome;
    }

    public LocalDateTime getDataRegistro() {
        return dataRegistro;
    }

    public String getTipo() {
        return tipo;
    }

      public BigDecimal getValor() {
        return valor;
    }

    public String getObs() {
        return obs;
    }

    public Long getFk() {
        return fk_user;
    }

}
