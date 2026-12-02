package com.bruno.MyFinances.repository.investimento;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.bruno.MyFinances.models.investimento.Investimento;


/**
 * Aportes (dinheiro aplicado). Períodos sempre como [inicio, fim).
 */
public interface InvestimentoRepository extends JpaRepository<Investimento, Long> {

    // Total investido no período. Inclui investimentos antigos que ainda estejam
    // na tabela saida (antes do script 003), para o total nunca ficar errado.
    @Query(value = """
        SELECT COALESCE(SUM(t.valor), 0)
        FROM (
            SELECT i.valor
            FROM investimento i
            WHERE i.fk_user = :fk_user
              AND i.data_registro >= :inicio
              AND i.data_registro < :fim

            UNION ALL

            SELECT s.valor
            FROM saida s
            WHERE s.fk_user = :fk_user
              AND s.data_registro >= :inicio
              AND s.data_registro < :fim
              AND s.categoria_id IS NULL
              AND UPPER(s.tipo) IN ('INVESTIMENTO', 'INVESTIMENTOS')
        ) t
        """, nativeQuery = true)
    BigDecimal somarPeriodo(
        @Param("fk_user") Long fk_user,
        @Param("inicio") LocalDateTime inicio,
        @Param("fim") LocalDateTime fim
    );

    // Aportes entre dataInicial (inclusive) e dataFinal (exclusive)
    @Query(value = """
        SELECT *
        FROM investimento
        WHERE fk_user = :fk_user
          AND data_registro >= :dataInicial
          AND data_registro < :dataFinal
        ORDER BY data_registro ASC
        """, nativeQuery = true)
    List<Investimento> selectPeriodo(
        @Param("fk_user") Long fk_user,
        @Param("dataInicial") LocalDateTime dataInicial,
        @Param("dataFinal") LocalDateTime dataFinal
    );

    // Todos os aportes do usuário em um tipo de investimento (mais recente primeiro)
    @Query(value = """
        SELECT *
        FROM investimento
        WHERE fk_user = :fk_user
          AND categoria_id = :categoria_id
        ORDER BY data_registro DESC, id DESC
        """, nativeQuery = true)
    List<Investimento> listarPorCategoria(
        @Param("fk_user") Long fk_user,
        @Param("categoria_id") Integer categoria_id
    );

    // Categoria atual de um aporte do usuário (usada na edição)
    @Query(value = """
        SELECT categoria_id
        FROM investimento
        WHERE id = :id
          AND fk_user = :fk_user
        """, nativeQuery = true)
    Integer buscarCategoriaId(
        @Param("id") Long id,
        @Param("fk_user") Long fk_user
    );
}
