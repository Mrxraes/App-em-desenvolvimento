package com.bruno.MyFinances.repository.entrada;


import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.bruno.MyFinances.models.entrada.Entrada;

/**
 * Entradas (dinheiro que entrou na conta), inclusive os rendimentos de
 * investimentos (categoria RENDIMENTOS_INVESTIMENTOS).
 * Períodos sempre como [inicio, fim) — calculados no Service.
 */
public interface EntradaRepository extends JpaRepository<Entrada, Long> {

    // Total de entradas no período
    @Query(value = """
        SELECT COALESCE(SUM(e.valor), 0)
        FROM entrada e
        WHERE e.fk_user = :fk_user
          AND e.data_registro >= :inicio
          AND e.data_registro < :fim
        """, nativeQuery = true)
    BigDecimal somarPeriodo(
        @Param("fk_user") Long fk_user,
        @Param("inicio") LocalDateTime inicio,
        @Param("fim") LocalDateTime fim
    );

    // Total por natureza (FIXA / VARIAVEL), SEM os rendimentos de investimentos
    @Query(value = """
        SELECT COALESCE(SUM(e.valor), 0)
        FROM entrada e
        JOIN categoria c ON c.id = e.categoria_id
        WHERE e.fk_user = :fk_user
          AND e.data_registro >= :inicio
          AND e.data_registro < :fim
          AND c.natureza = :natureza
          AND c.codigo <> 'RENDIMENTOS_INVESTIMENTOS'
        """, nativeQuery = true)
    BigDecimal somarPorNaturezaSemRendimentos(
        @Param("fk_user") Long fk_user,
        @Param("inicio") LocalDateTime inicio,
        @Param("fim") LocalDateTime fim,
        @Param("natureza") String natureza
    );

    // Total de uma categoria específica (ex.: RENDIMENTOS_INVESTIMENTOS)
    @Query(value = """
        SELECT COALESCE(SUM(e.valor), 0)
        FROM entrada e
        JOIN categoria c ON c.id = e.categoria_id
        WHERE e.fk_user = :fk_user
          AND e.data_registro >= :inicio
          AND e.data_registro < :fim
          AND c.codigo = :codigo
        """, nativeQuery = true)
    BigDecimal somarPorCodigo(
        @Param("fk_user") Long fk_user,
        @Param("inicio") LocalDateTime inicio,
        @Param("fim") LocalDateTime fim,
        @Param("codigo") String codigo
    );

    // Categoria atual de uma entrada do usuário (usada na edição)
    @Query(value = """
        SELECT categoria_id
        FROM entrada
        WHERE id = :id
          AND fk_user = :fk_user
        """, nativeQuery = true)
    Integer buscarCategoriaId(
        @Param("id") Long id,
        @Param("fk_user") Long fk_user
    );

    // Rendimento: qual investimento rendeu (usada na edição)
    @Query(value = """
        SELECT categoria_investimento_id
        FROM entrada
        WHERE id = :id
          AND fk_user = :fk_user
        """, nativeQuery = true)
    Integer buscarCategoriaInvestimentoId(
        @Param("id") Long id,
        @Param("fk_user") Long fk_user
    );

    // Lista todas as entradas do período, da mais recente para a mais antiga
    @Query(value = """
        SELECT *
        FROM entrada
        WHERE fk_user = :fk_user
          AND data_registro >= DATE_TRUNC('month', CAST(:data AS TIMESTAMP))
          AND data_registro < CAST(:data AS DATE) + INTERVAL '1 day'
        ORDER BY data_registro DESC
        """, nativeQuery = true)
    List<Entrada> selectTodos(
        @Param("fk_user") Long fk_user,
        @Param("data") LocalDateTime data
    );

    // Todas as entradas entre dataInicial (inclusive) e dataFinal (exclusive)
    @Query(value = """
        SELECT *
        FROM entrada
        WHERE fk_user = :fk_user
          AND data_registro >= :dataInicial
          AND data_registro < :dataFinal
        ORDER BY data_registro ASC
        """, nativeQuery = true)
    List<Entrada> selectEvolucaoMensal(
        @Param("fk_user") Long fk_user,
        @Param("dataInicial") LocalDateTime dataInicial,
        @Param("dataFinal") LocalDateTime dataFinal
    );
}
