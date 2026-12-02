package com.bruno.MyFinances.repository.saida;


import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.bruno.MyFinances.models.saida.Saida;

/**
 * Gastos (consumo). Investimentos NÃO entram aqui: ficam na tabela
 * investimento. Linhas antigas com tipo INVESTIMENTO(S) que ainda não foram
 * movidas pelo script 003 são ignoradas nas somas de gastos.
 * Períodos sempre como [inicio, fim) — calculados no Service.
 */
public interface SaidaRepository extends JpaRepository<Saida, Long> {

    // Total de GASTOS no período (sem investimentos)
    @Query(value = """
        SELECT COALESCE(SUM(s.valor), 0)
        FROM saida s
        WHERE s.fk_user = :fk_user
          AND s.data_registro >= :inicio
          AND s.data_registro < :fim
          AND (s.categoria_id IS NOT NULL
               OR UPPER(s.tipo) NOT IN ('INVESTIMENTO', 'INVESTIMENTOS'))
        """, nativeQuery = true)
    BigDecimal somarGastos(
        @Param("fk_user") Long fk_user,
        @Param("inicio") LocalDateTime inicio,
        @Param("fim") LocalDateTime fim
    );

    // Total de gastos por natureza (FIXA / VARIAVEL)
    @Query(value = """
        SELECT COALESCE(SUM(s.valor), 0)
        FROM saida s
        JOIN categoria c ON c.id = s.categoria_id
        WHERE s.fk_user = :fk_user
          AND s.data_registro >= :inicio
          AND s.data_registro < :fim
          AND c.movimento = 'GASTO'
          AND c.natureza = :natureza
        """, nativeQuery = true)
    BigDecimal somarGastosPorNatureza(
        @Param("fk_user") Long fk_user,
        @Param("inicio") LocalDateTime inicio,
        @Param("fim") LocalDateTime fim,
        @Param("natureza") String natureza
    );

    // Categoria atual de um gasto do usuário (usada na edição)
    @Query(value = """
        SELECT categoria_id
        FROM saida
        WHERE id = :id
          AND fk_user = :fk_user
        """, nativeQuery = true)
    Integer buscarCategoriaId(
        @Param("id") Long id,
        @Param("fk_user") Long fk_user
    );

    // Lista todas as saídas do período
    @Query(value = """
        SELECT *
        FROM saida
        WHERE fk_user = :fk_user
          AND data_registro >= DATE_TRUNC('month', CAST(:data AS TIMESTAMP))
          AND data_registro < CAST(:data AS DATE) + INTERVAL '1 day'
        ORDER BY data_registro DESC
        """, nativeQuery = true)
    List<Saida> selectTodos(
        @Param("fk_user") Long fk_user,
        @Param("data") LocalDateTime data
    );

    // Todas as saídas entre dataInicial (inclusive) e dataFinal (exclusive)
    @Query(value = """
        SELECT *
        FROM saida
        WHERE fk_user = :fk_user
          AND data_registro >= :dataInicial
          AND data_registro < :dataFinal
        ORDER BY data_registro ASC
        """, nativeQuery = true)
    List<Saida> selectEvolucaoMensal(
        @Param("fk_user") Long fk_user,
        @Param("dataInicial") LocalDateTime dataInicial,
        @Param("dataFinal") LocalDateTime dataFinal
    );
}
