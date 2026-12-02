package com.bruno.MyFinances.repository;

import java.math.BigInteger;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

/**
 * Tudo que lê ou altera a tabela codigo_temporario (códigos de 6 dígitos
 * enviados por e-mail: login, troca de dados, troca de senha, exclusão de conta).
 *
 * Separado do UsuarioRepository para não misturar responsabilidades:
 * UsuarioRepository cuida da tabela usuario; este cuida dos códigos.
 *
 * Por que uma classe com EntityManager (e não uma interface JpaRepository)?
 * A tabela não tem @Entity (é só um registro auxiliar); com SQL nativo
 * o controle das consultas fica todo aqui. A estrutura está em
 * back-end/database/postgres/001_estrutura_inicial.sql.
 *
 * Todo comando que altera dados é @Transactional: participa da transação de quem
 * chamou (ex.: ExclusaoContaService) ou abre uma própria quando chamado fora dela.
 *
 * Datas: o PostgreSQL guarda TIMESTAMP com precisão de microssegundos, mas o
 * LocalDateTime.now() do Java pode ter mais casas. Como o código é localizado
 * pela data de criação exata, a data é sempre cortada em microssegundos
 * (micros()) ao gravar e ao comparar, para os dois lados baterem.
 */
@Repository
public class CodigoTemporarioRepository {

    @PersistenceContext
    private EntityManager em;

    private static LocalDateTime micros(LocalDateTime data) {
        return data == null ? null : data.truncatedTo(ChronoUnit.MICROS);
    }

    // =====================================================
    // CRIAÇÃO
    // =====================================================

    /** Grava um novo código (ainda não usado). */
    @Transactional
    public int inserirCod(String codigo, LocalDateTime dataCriada, BigInteger fkUser, String finalidade) {
        return em.createNativeQuery("""
                INSERT INTO codigo_temporario (cod, data_criada, fk_user, finalidade, usado)
                VALUES (:codigo, :dataCriada, :fkUser, :finalidade, FALSE)
                """)
                .setParameter("codigo", codigo)
                .setParameter("dataCriada", micros(dataCriada))
                .setParameter("fkUser", fkUser == null ? null : fkUser.longValueExact())
                .setParameter("finalidade", finalidade)
                .executeUpdate();
    }

    // =====================================================
    // CONSULTA / VALIDAÇÃO
    // =====================================================

    /** Código gravado com esse valor e data de criação (null se não existir). */
    public String pegarCod(String codigo, LocalDateTime dataCriada) {
        List<?> resultado = em.createNativeQuery("""
                SELECT cod FROM codigo_temporario WHERE cod = :codigo AND data_criada = :dataCriada
                """)
                .setParameter("codigo", codigo)
                .setParameter("dataCriada", micros(dataCriada))
                .getResultList();

        return resultado.isEmpty() || resultado.get(0) == null ? null : resultado.get(0).toString();
    }

    /** Quantos códigos válidos (não usados, da finalidade, criados há no máximo 10 minutos) existem. */
    public int contarCodigoValido(Long id, String codigo, String finalidade) {
        Object total = em.createNativeQuery("""
                SELECT COUNT(*)
                FROM codigo_temporario
                WHERE fk_user = :id
                AND cod = :codigo
                AND usado = FALSE
                AND finalidade = :finalidade
                AND data_criada <= LOCALTIMESTAMP
                AND data_criada + INTERVAL '10 minutes' >= LOCALTIMESTAMP
                """)
                .setParameter("id", id)
                .setParameter("codigo", codigo)
                .setParameter("finalidade", finalidade)
                .getSingleResult();

        return total == null ? 0 : ((Number) total).intValue();
    }

    /** Marca o código como usado (não pode ser reaproveitado). */
    @Transactional
    public int marcarCodigoComoUsado(Long id, String codigo, String finalidade) {
        return em.createNativeQuery("""
                UPDATE codigo_temporario
                SET usado = TRUE
                WHERE fk_user = :id
                AND cod = :codigo
                AND usado = FALSE
                AND finalidade = :finalidade
                """)
                .setParameter("id", id)
                .setParameter("codigo", codigo)
                .setParameter("finalidade", finalidade)
                .executeUpdate();
    }

    // =====================================================
    // EXCLUSÃO
    // =====================================================

    /**
     * Apaga SOMENTE o código de login que acabou de ser validado.
     * (Antes era um DELETE sem WHERE, que apagava os códigos de todos
     * os usuários a cada login.)
     */
    @Transactional
    public int excluirCodigoAutenticacao(String codigo, LocalDateTime dataCriada) {
        return em.createNativeQuery("""
                DELETE FROM codigo_temporario
                WHERE cod = :codigo
                AND data_criada = :dataCriada
                AND finalidade = 'AUTENTICACAO'
                """)
                .setParameter("codigo", codigo)
                .setParameter("dataCriada", micros(dataCriada))
                .executeUpdate();
    }

    /** Apaga um código específico de um usuário. */
    @Transactional
    public int invalidarCodigo(Long fkUser, String codigo) {
        return em.createNativeQuery("""
                DELETE FROM codigo_temporario
                WHERE fk_user = :fkUser
                AND cod = :codigo
                """)
                .setParameter("fkUser", fkUser)
                .setParameter("codigo", codigo)
                .executeUpdate();
    }

    /** Invalida códigos anteriores de UM usuário para UMA finalidade (ex.: ao reenviar o código). */
    @Transactional
    public int excluirCodigosPorFinalidade(Long id, String finalidade) {
        return em.createNativeQuery("""
                DELETE FROM codigo_temporario
                WHERE fk_user = :id
                AND finalidade = :finalidade
                """)
                .setParameter("id", id)
                .setParameter("finalidade", finalidade)
                .executeUpdate();
    }

    /** Todos os códigos do usuário (todas as finalidades) — usado na exclusão de conta. */
    @Transactional
    public int excluirCodigosDoUsuario(Long id) {
        return em.createNativeQuery("""
                DELETE FROM codigo_temporario
                WHERE fk_user = :id
                """)
                .setParameter("id", id)
                .executeUpdate();
    }
}
