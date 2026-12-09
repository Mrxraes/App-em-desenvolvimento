package com.bruno.saldin.repository.entrada;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.bruno.saldin.models.entrada.Entrada;

/**
 * Entradas FUTURAS ("A receber"): entradas cuja data ainda não chegou.
 *
 * Consultas independentes do EntradaRepository (entradas realizadas), que continua igual.
 * O limite "a partir de quando é futuro" é calculado no ServiceAReceber e chega aqui
 * pronto em :inicio — o repositório só filtra. Período sempre [inicio, fim).
 * Inclui os rendimentos que o próprio usuário lançou com data futura.
 */
public interface EntradaAReceberRepository extends JpaRepository<Entrada, Long> {

    // Total das entradas a receber do usuário no período
    @Query(value = """
        SELECT COALESCE(SUM(e.valor), 0)
        FROM entrada e
        WHERE e.fk_user = :fk_user
          AND e.data_registro >= :inicio
          AND e.data_registro < :fim
        """, nativeQuery = true)
    BigDecimal somarAReceber(
        @Param("fk_user") Long fk_user,
        @Param("inicio") LocalDateTime inicio,
        @Param("fim") LocalDateTime fim
    );

    // Ids das entradas a receber do usuário no período (para destacá-las nas listas)
    @Query(value = """
        SELECT e.id
        FROM entrada e
        WHERE e.fk_user = :fk_user
          AND e.data_registro >= :inicio
          AND e.data_registro < :fim
        """, nativeQuery = true)
    List<Long> idsAReceber(
        @Param("fk_user") Long fk_user,
        @Param("inicio") LocalDateTime inicio,
        @Param("fim") LocalDateTime fim
    );
}
