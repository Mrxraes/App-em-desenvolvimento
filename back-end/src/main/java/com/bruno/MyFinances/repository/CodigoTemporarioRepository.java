package com.bruno.MyFinances.repository;

import java.math.BigInteger;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

/**
 * Tudo que lê ou altera a tabela codigoTemporario (códigos de 6 dígitos
 * enviados por e-mail: login, troca de dados, troca de senha, exclusão de conta).
 *
 * Separado do UsuarioRepository para não misturar responsabilidades:
 * UsuarioRepository cuida da tabela usuario; este cuida dos códigos.
 *
 * Por que uma classe com EntityManager (e não uma interface JpaRepository)?
 * Um JpaRepository exige uma @Entity da tabela, e com spring.jpa.hibernate.ddl-auto=update
 * o Hibernate poderia alterar a tabela existente (ou criar outra, "codigo_temporario",
 * por causa da conversão de nomes). Aqui os SQLs são exatamente os mesmos que já
 * rodavam no UsuarioRepository, sem nenhuma mudança no banco.
 *
 * Todo comando que altera dados é @Transactional: participa da transação de quem
 * chamou (ex.: ExclusaoContaService) ou abre uma própria quando chamado fora dela.
 */
@Repository
public class CodigoTemporarioRepository {

    @PersistenceContext
    private EntityManager em;

    // =====================================================
    // CRIAÇÃO
    // =====================================================

    /** Grava um novo código (usado = 0). */
    @Transactional
    public int inserirCod(String codigo, LocalDateTime dataCriada, BigInteger fkUser, String finalidade) {
        return em.createNativeQuery("""
                INSERT INTO codigoTemporario (cod, dataCriada, fk_user, finalidade, usado)
                VALUES (:codigo, :dataCriada, :fk_user, :finalidade, 0)
                """)
                .setParameter("codigo", codigo)
                .setParameter("dataCriada", dataCriada)
                .setParameter("fk_user", fkUser)
                .setParameter("finalidade", finalidade)
                .executeUpdate();
    }

    // =====================================================
    // CONSULTA / VALIDAÇÃO
    // =====================================================

    /** Código gravado com esse valor e data de criação (null se não existir). */
    public String pegarCod(String codigo, LocalDateTime dataCriada) {
        List<?> resultado = em.createNativeQuery("""
                SELECT cod FROM codigoTemporario WHERE cod = :codigo AND dataCriada = :dataCriada
                """)
                .setParameter("codigo", codigo)
                .setParameter("dataCriada", dataCriada)
                .getResultList();

        return resultado.isEmpty() || resultado.get(0) == null ? null : resultado.get(0).toString();
    }

    /** Quantos códigos válidos (não usados, da finalidade, criados há no máximo 10 minutos) existem. */
    public int contarCodigoValido(Long id, String codigo, String finalidade) {
        Object total = em.createNativeQuery("""
                SELECT COUNT(*)
                FROM codigoTemporario
                WHERE fk_user = :id
                AND cod = :codigo
                AND usado = 0
                AND finalidade = :finalidade
                AND dataCriada <= GETDATE()
                AND DATEADD(MINUTE, 10, dataCriada) >= GETDATE()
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
                UPDATE codigoTemporario
                SET usado = 1
                WHERE fk_user = :id
                AND cod = :codigo
                AND usado = 0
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
     * (Antes era "DELETE FROM codigoTemporario" sem WHERE, que apagava os
     * códigos de todos os usuários a cada login.)
     */
    @Transactional
    public int excluirCodigoAutenticacao(String codigo, LocalDateTime dataCriada) {
        return em.createNativeQuery("""
                DELETE FROM codigoTemporario
                WHERE cod = :codigo
                AND dataCriada = :dataCriada
                AND finalidade = 'AUTENTICACAO'
                """)
                .setParameter("codigo", codigo)
                .setParameter("dataCriada", dataCriada)
                .executeUpdate();
    }

    /** Apaga um código específico de um usuário. */
    @Transactional
    public int invalidarCodigo(Long fkUser, String codigo) {
        return em.createNativeQuery("""
                DELETE FROM codigoTemporario
                WHERE fk_user = :fk_user
                AND cod = :codigo
                """)
                .setParameter("fk_user", fkUser)
                .setParameter("codigo", codigo)
                .executeUpdate();
    }

    /** Invalida códigos anteriores de UM usuário para UMA finalidade (ex.: ao reenviar o código). */
    @Transactional
    public int excluirCodigosPorFinalidade(Long id, String finalidade) {
        return em.createNativeQuery("""
                DELETE FROM codigoTemporario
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
                DELETE FROM codigoTemporario
                WHERE fk_user = :id
                """)
                .setParameter("id", id)
                .executeUpdate();
    }
}
