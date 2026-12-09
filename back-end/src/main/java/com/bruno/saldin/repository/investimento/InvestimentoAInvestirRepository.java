package com.bruno.saldin.repository.investimento;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.bruno.saldin.models.investimento.Investimento;

/**
 * Aportes FUTUROS ("A investir"): aportes cuja data ainda não chegou.
 *
 * Consultas independentes do InvestimentoRepository (aportes realizados), que continua igual.
 * O limite "a partir de quando é futuro" é calculado no ServiceAInvestir e chega aqui
 * pronto em :inicio. Período sempre [inicio, fim).
 */
public interface InvestimentoAInvestirRepository extends JpaRepository<Investimento, Long> {

    // Total a investir no período. Como no total investido, inclui investimentos
    // antigos que ainda estejam na tabela saida (antes do script 003).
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
    BigDecimal somarAInvestir(
        @Param("fk_user") Long fk_user,
        @Param("inicio") LocalDateTime inicio,
        @Param("fim") LocalDateTime fim
    );

    // Ids dos aportes a investir no período (para destacá-los na lista de Transações)
    @Query(value = """
        SELECT i.id
        FROM investimento i
        WHERE i.fk_user = :fk_user
          AND i.data_registro >= :inicio
          AND i.data_registro < :fim
        """, nativeQuery = true)
    List<Long> idsAInvestir(
        @Param("fk_user") Long fk_user,
        @Param("inicio") LocalDateTime inicio,
        @Param("fim") LocalDateTime fim
    );

    // Aportes feitos ANTES de :ate (base da estimativa de rendimentos)
    @Query(value = """
        SELECT *
        FROM investimento
        WHERE fk_user = :fk_user
          AND data_registro < :ate
        """, nativeQuery = true)
    List<Investimento> aportesAntesDe(
        @Param("fk_user") Long fk_user,
        @Param("ate") LocalDateTime ate
    );
}
