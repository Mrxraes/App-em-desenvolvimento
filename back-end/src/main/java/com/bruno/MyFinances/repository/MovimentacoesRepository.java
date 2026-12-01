package com.bruno.MyFinances.repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.bruno.MyFinances.models.Saida;

/**
 * Movimentações de entrada, gasto e investimento (aporte), juntas.
 * Investimentos aparecem com tipo 'INVESTIMENTOS' e tabela 'investimento'.
 */
public interface MovimentacoesRepository
        extends JpaRepository<Saida, Long> {

    /*
     * Últimas 4 movimentações até a data.
     * Colunas: data_registro, valor, tipo, tabela,
     *          categoria, categoria_nome, icone, natureza, movimento
     */
    @Query(value = """
        SELECT TOP 4
            m.data_registro,
            m.valor,
            m.tipo,
            m.tabela,
            c.codigo,
            c.nome,
            c.icone,
            c.natureza,
            c.movimento
        FROM (
            SELECT data_registro, valor, tipo, 'entrada' AS tabela, categoria_id
            FROM entrada
            WHERE fk_user = :fk_user AND data_registro < :fim

            UNION ALL

            SELECT data_registro, valor, tipo, 'saida' AS tabela, categoria_id
            FROM saida
            WHERE fk_user = :fk_user AND data_registro < :fim

            UNION ALL

            SELECT data_registro, valor, 'INVESTIMENTOS' AS tipo, 'investimento' AS tabela, categoria_id
            FROM investimento
            WHERE fk_user = :fk_user AND data_registro < :fim
        ) AS m
        LEFT JOIN categoria c ON c.id = m.categoria_id
        ORDER BY m.data_registro DESC
        """, nativeQuery = true)
    List<Object[]> buscarUltimasMovimentacoes(
            @Param("fk_user") Long fk_user,
            @Param("fim") LocalDateTime fim
    );

    /*
     * Todas as movimentações do período.
     * Colunas: id, nome, data_registro, valor, tipo, tabela, obs,
     *          categoria, categoria_nome, icone, natureza, movimento,
     *          categoria_investimento, categoria_investimento_nome,
     *          taxa_percentual, periodo_taxa, prazo_meses, origem_taxa
     */
    @Query(value = """
        SELECT
            m.id,
            m.nome,
            m.data_registro,
            m.valor,
            m.tipo,
            m.tabela,
            m.obs,
            c.codigo,
            c.nome,
            c.icone,
            c.natureza,
            c.movimento,
            ci.codigo,
            ci.nome,
            m.taxa_percentual,
            m.periodo_taxa,
            m.prazo_meses,
            m.origem_taxa
        FROM (
            SELECT id, nome, data_registro, valor, tipo, 'entrada' AS tabela, obs,
                   categoria_id, categoria_investimento_id,
                   CAST(NULL AS DECIMAL(9,4)) AS taxa_percentual,
                   CAST(NULL AS VARCHAR(5)) AS periodo_taxa,
                   CAST(NULL AS INT) AS prazo_meses,
                   CAST(NULL AS VARCHAR(12)) AS origem_taxa
            FROM entrada
            WHERE fk_user = :fk_user AND data_registro >= :inicio AND data_registro < :fim

            UNION ALL

            SELECT id, nome, data_registro, valor, tipo, 'saida', obs,
                   categoria_id, CAST(NULL AS INT),
                   CAST(NULL AS DECIMAL(9,4)), CAST(NULL AS VARCHAR(5)), CAST(NULL AS INT),
                   CAST(NULL AS VARCHAR(12))
            FROM saida
            WHERE fk_user = :fk_user AND data_registro >= :inicio AND data_registro < :fim

            UNION ALL

            SELECT id, nome, data_registro, valor, 'INVESTIMENTOS', 'investimento', obs,
                   categoria_id, CAST(NULL AS INT),
                   taxa_percentual, periodo_taxa, prazo_meses, origem_taxa
            FROM investimento
            WHERE fk_user = :fk_user AND data_registro >= :inicio AND data_registro < :fim
        ) AS m
        LEFT JOIN categoria c ON c.id = m.categoria_id
        LEFT JOIN categoria ci ON ci.id = m.categoria_investimento_id
        ORDER BY m.data_registro DESC
        """, nativeQuery = true)
    List<Object[]> buscarTodasMovimentacoes(
            @Param("fk_user") Long fk_user,
            @Param("inicio") LocalDateTime inicio,
            @Param("fim") LocalDateTime fim
    );

    /*
     * A exclusão só acontece se o registro ainda corresponder
     * aos dados originais enviados pelo aplicativo.
     */

    @Modifying
    @Query(value = """
        DELETE FROM entrada
        WHERE id = :id
          AND fk_user = :fk_user
          AND nome = :nome
          AND tipo = :tipo
          AND valor = :valor
          AND data_registro = :dataRegistro
          AND (
              obs = :obs
              OR (obs IS NULL AND :obs IS NULL)
          )
        """, nativeQuery = true)
    int removerEntrada(
            @Param("id") Long id,
            @Param("fk_user") Long fkUser,
            @Param("nome") String nome,
            @Param("tipo") String tipo,
            @Param("valor") BigDecimal valor,
            @Param("dataRegistro") LocalDateTime dataRegistro,
            @Param("obs") String obs
    );

    @Modifying
    @Query(value = """
        DELETE FROM saida
        WHERE id = :id
          AND fk_user = :fk_user
          AND nome = :nome
          AND tipo = :tipo
          AND valor = :valor
          AND data_registro = :dataRegistro
          AND (
              obs = :obs
              OR (obs IS NULL AND :obs IS NULL)
          )
        """, nativeQuery = true)
    int removerSaida(
            @Param("id") Long id,
            @Param("fk_user") Long fkUser,
            @Param("nome") String nome,
            @Param("tipo") String tipo,
            @Param("valor") BigDecimal valor,
            @Param("dataRegistro") LocalDateTime dataRegistro,
            @Param("obs") String obs
    );

    @Modifying
    @Query(value = """
        DELETE FROM investimento
        WHERE id = :id
          AND fk_user = :fk_user
          AND nome = :nome
          AND valor = :valor
          AND data_registro = :dataRegistro
          AND (
              obs = :obs
              OR (obs IS NULL AND :obs IS NULL)
          )
        """, nativeQuery = true)
    int removerInvestimento(
            @Param("id") Long id,
            @Param("fk_user") Long fkUser,
            @Param("nome") String nome,
            @Param("valor") BigDecimal valor,
            @Param("dataRegistro") LocalDateTime dataRegistro,
            @Param("obs") String obs
    );

    /*
     * A alteração também exige que todos os dados originais
     * correspondam ao registro existente.
     * Categorias: 0 = sem categoria (NULLIF evita enviar NULL sem tipo ao SQL Server).
     */

    @Modifying
    @Query(value = """
        UPDATE entrada
        SET nome = :novoNome,
            valor = :novoValor,
            tipo = :novoTipo,
            data_registro = :novaDataRegistro,
            obs = :novaObs,
            categoria_id = NULLIF(:novaCategoriaId, 0),
            categoria_investimento_id = NULLIF(:novaCategoriaInvestimentoId, 0)
        WHERE id = :id
          AND fk_user = :fk_user
          AND nome = :nomeOriginal
          AND tipo = :tipoOriginal
          AND valor = :valorOriginal
          AND data_registro = :dataRegistroOriginal
          AND (
              obs = :obsOriginal
              OR (obs IS NULL AND :obsOriginal IS NULL)
          )
        """, nativeQuery = true)
    int alterarEntrada(
            @Param("id") Long id,
            @Param("fk_user") Long fkUser,
            @Param("nomeOriginal") String nomeOriginal,
            @Param("tipoOriginal") String tipoOriginal,
            @Param("valorOriginal") BigDecimal valorOriginal,
            @Param("dataRegistroOriginal") LocalDateTime dataRegistroOriginal,
            @Param("obsOriginal") String obsOriginal,
            @Param("novoNome") String novoNome,
            @Param("novoValor") BigDecimal novoValor,
            @Param("novoTipo") String novoTipo,
            @Param("novaDataRegistro") LocalDateTime novaDataRegistro,
            @Param("novaObs") String novaObs,
            @Param("novaCategoriaId") int novaCategoriaId,
            @Param("novaCategoriaInvestimentoId") int novaCategoriaInvestimentoId
    );

    @Modifying
    @Query(value = """
        UPDATE saida
        SET nome = :novoNome,
            valor = :novoValor,
            tipo = :novoTipo,
            data_registro = :novaDataRegistro,
            obs = :novaObs,
            categoria_id = NULLIF(:novaCategoriaId, 0)
        WHERE id = :id
          AND fk_user = :fk_user
          AND nome = :nomeOriginal
          AND tipo = :tipoOriginal
          AND valor = :valorOriginal
          AND data_registro = :dataRegistroOriginal
          AND (
              obs = :obsOriginal
              OR (obs IS NULL AND :obsOriginal IS NULL)
          )
        """, nativeQuery = true)
    int alterarSaida(
            @Param("id") Long id,
            @Param("fk_user") Long fkUser,
            @Param("nomeOriginal") String nomeOriginal,
            @Param("tipoOriginal") String tipoOriginal,
            @Param("valorOriginal") BigDecimal valorOriginal,
            @Param("dataRegistroOriginal") LocalDateTime dataRegistroOriginal,
            @Param("obsOriginal") String obsOriginal,
            @Param("novoNome") String novoNome,
            @Param("novoValor") BigDecimal novoValor,
            @Param("novoTipo") String novoTipo,
            @Param("novaDataRegistro") LocalDateTime novaDataRegistro,
            @Param("novaObs") String novaObs,
            @Param("novaCategoriaId") int novaCategoriaId
    );

    @Modifying
    @Query(value = """
        UPDATE investimento
        SET nome = :novoNome,
            valor = :novoValor,
            data_registro = :novaDataRegistro,
            obs = :novaObs,
            categoria_id = :novaCategoriaId
        WHERE id = :id
          AND fk_user = :fk_user
          AND nome = :nomeOriginal
          AND valor = :valorOriginal
          AND data_registro = :dataRegistroOriginal
          AND (
              obs = :obsOriginal
              OR (obs IS NULL AND :obsOriginal IS NULL)
          )
        """, nativeQuery = true)
    int alterarInvestimento(
            @Param("id") Long id,
            @Param("fk_user") Long fkUser,
            @Param("nomeOriginal") String nomeOriginal,
            @Param("valorOriginal") BigDecimal valorOriginal,
            @Param("dataRegistroOriginal") LocalDateTime dataRegistroOriginal,
            @Param("obsOriginal") String obsOriginal,
            @Param("novoNome") String novoNome,
            @Param("novoValor") BigDecimal novoValor,
            @Param("novaDataRegistro") LocalDateTime novaDataRegistro,
            @Param("novaObs") String novaObs,
            @Param("novaCategoriaId") int novaCategoriaId
    );
}
