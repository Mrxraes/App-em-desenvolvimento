package com.bruno.MyFinances.models.saida;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.math.BigDecimal;
import java.math.BigInteger;

@Entity
@Table(name = "saida")
public class Saida {

    @Id
    @GeneratedValue (strategy = GenerationType.IDENTITY)
    private Long id;
    private String nome;

    @Column(name = "data_registro", nullable = false)
    private LocalDateTime  dataRegistro;

    private String tipo; // Declarada no tipo Class, e so aceita valores iguais ao TipoSaida. 

    private BigDecimal valor;
    private String obs;

    
    private Long fk_user;
    
    public Saida() {
        
    }

    public Saida(String nome, LocalDateTime registro, String tipo, BigDecimal valor, String obs, Long id) {
        this.nome = nome;
        this.dataRegistro = registro;
        this.tipo = tipo;
        this.valor = valor;
        this.obs = obs;
        this.fk_user = id;
    }

    // Com categoria (script 002). "tipo" continua sendo gravado para compatibilidade.
    public Saida(String nome, LocalDateTime registro, String tipo, BigDecimal valor, String obs, Long id,
                 Integer categoriaId) {
        this(nome, registro, tipo, valor, obs, id);
        this.categoriaId = categoriaId;
    }

    // Categoria do gasto (Moradia, Alimentação...)
    @Column(name = "categoria_id")
    private Integer categoriaId;

    public Integer getCategoriaId() {
        return categoriaId;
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

