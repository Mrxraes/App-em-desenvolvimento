package com.bruno.MyFinances.repository.saida;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.bruno.MyFinances.models.saida.Saida;

/**
 * Despesas FUTURAS ("A pagar"): gastos cuja data ainda não chegou.
 *
 * Consultas independentes do SaidaRepository (gastos realizados), que continua igual.
 * O limite "a partir de quando é futuro" é calculado no ServiceAPagar e chega aqui
 * pronto em :inicio — o repositório só filtra. Período sempre [inicio, fim).
 * Investimentos antigos gravados na tabela saida ficam de fora, como nas somas de gastos.
 */
public interface SaidaAPagarRepository extends JpaRepository<Saida, Long> {

    // Total das despesas a pagar do usuário no período
    @Query(value = """
        SELECT COALESCE(SUM(s.valor), 0)
        FROM saida s
        WHERE s.fk_user = :fk_user
          AND s.data_registro >= :inicio
          AND s.data_registro < :fim
          AND (s.categoria_id IS NOT NULL
               OR UPPER(s.tipo) NOT IN ('INVESTIMENTO', 'INVESTIMENTOS'))
        """, nativeQuery = true)
    BigDecimal somarAPagar(
        @Param("fk_user") Long fk_user,
        @Param("inicio") LocalDateTime inicio,
        @Param("fim") LocalDateTime fim
    );

    // Ids das despesas a pagar do usuário no período (para destacá-las nas listas)
    @Query(value = """
        SELECT s.id
        FROM saida s
        WHERE s.fk_user = :fk_user
          AND s.data_registro >= :inicio
          AND s.data_registro < :fim
          AND (s.categoria_id IS NOT NULL
               OR UPPER(s.tipo) NOT IN ('INVESTIMENTO', 'INVESTIMENTOS'))
        """, nativeQuery = true)
    List<Long> idsAPagar(
        @Param("fk_user") Long fk_user,
        @Param("inicio") LocalDateTime inicio,
        @Param("fim") LocalDateTime fim
    );
}
