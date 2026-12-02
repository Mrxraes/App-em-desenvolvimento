package com.bruno.MyFinances.repository.categoria;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.bruno.MyFinances.models.categoria.Categoria;


public interface CategoriaRepository extends JpaRepository<Categoria, Integer> {

    // Árvore exibida no app
    List<Categoria> findByAtivoTrueOrderByOrdemAsc();

    // Categoria ativa pelo código (ex.: ALIMENTACAO)
    Optional<Categoria> findByCodigoAndAtivoTrue(String codigo);

    // Categoria pelo código, mesmo inativa (dados antigos)
    Optional<Categoria> findByCodigo(String codigo);

    /*
     * Total do período por categoria, nas três tabelas.
     * Colunas: movimento, natureza, codigo, nome, icone, total
     */
    @Query(value = """
        SELECT c.movimento, c.natureza, c.codigo, c.nome, c.icone, SUM(m.valor) AS total
        FROM (
            SELECT categoria_id, valor
            FROM entrada
            WHERE fk_user = :fk_user AND data_registro >= :inicio AND data_registro < :fim

            UNION ALL

            SELECT categoria_id, valor
            FROM saida
            WHERE fk_user = :fk_user AND data_registro >= :inicio AND data_registro < :fim

            UNION ALL

            SELECT categoria_id, valor
            FROM investimento
            WHERE fk_user = :fk_user AND data_registro >= :inicio AND data_registro < :fim
        ) m
        JOIN categoria c ON c.id = m.categoria_id
        GROUP BY c.movimento, c.natureza, c.codigo, c.nome, c.icone, c.ordem
        ORDER BY c.ordem
        """, nativeQuery = true)
    List<Object[]> resumoPorCategoria(
        @Param("fk_user") Long fkUser,
        @Param("inicio") LocalDateTime inicio,
        @Param("fim") LocalDateTime fim
    );

    /*
     * Por categoria de investimento: quanto foi aplicado e quanto rendeu.
     * Colunas: codigo, nome, icone, aportado, rendido
     */
    @Query(value = """
        SELECT c.codigo, c.nome, c.icone,
               SUM(CASE WHEN m.origem = 'APORTE' THEN m.valor ELSE 0 END) AS aportado,
               SUM(CASE WHEN m.origem = 'RENDIMENTO' THEN m.valor ELSE 0 END) AS rendido
        FROM (
            SELECT i.categoria_id AS categoria, i.valor, 'APORTE' AS origem
            FROM investimento i
            WHERE i.fk_user = :fk_user AND i.data_registro >= :inicio AND i.data_registro < :fim

            UNION ALL

            SELECT e.categoria_investimento_id, e.valor, 'RENDIMENTO'
            FROM entrada e
            WHERE e.fk_user = :fk_user AND e.data_registro >= :inicio AND e.data_registro < :fim
              AND e.categoria_investimento_id IS NOT NULL
        ) m
        JOIN categoria c ON c.id = m.categoria
        GROUP BY c.codigo, c.nome, c.icone, c.ordem
        ORDER BY c.ordem
        """, nativeQuery = true)
    List<Object[]> desempenhoInvestimentos(
        @Param("fk_user") Long fkUser,
        @Param("inicio") LocalDateTime inicio,
        @Param("fim") LocalDateTime fim
    );
}
