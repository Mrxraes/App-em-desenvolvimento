package com.bruno.MyFinances.repository.autenticacao;

import java.math.BigInteger;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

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
 * REGRA DE SEGURANÇA: um código é sempre procurado pelo seu DONO (fk_user) +
 * código + finalidade. A data de criação NUNCA identifica um código: serve só
 * para saber se ele ainda vale (10 minutos) e para o prazo de reenvio.
 * (Antes o login procurava "código + data exata de criação", guardados em campos
 * compartilhados do servidor: com dois logins ao mesmo tempo, um podia usar o
 * código do outro — ou entrar na conta de outra pessoa.)
 *
 * Datas gravadas com precisão de microssegundos (a mesma do TIMESTAMP do PostgreSQL).
 */
@Repository
public class CodigoTemporarioRepository {

    @PersistenceContext
    private EntityManager em;

    /** Um código vale por 10 minutos a partir de data_criada. */
    private static final long VALIDADE_MINUTOS = 10;

    private static LocalDateTime micros(LocalDateTime data) {
        return data == null ? null : data.truncatedTo(ChronoUnit.MICROS);
    }

    /**
     * "Agora" medido pelo MESMO relógio que gravou data_criada (LocalDateTime.now() do Java).
     * Não usar LOCALTIMESTAMP do banco: no Neon a conexão fica em UTC e o Java em
     * America/Sao_Paulo, então o banco achava que todo código tinha 3 horas de idade.
     */
    private static LocalDateTime agora() {
        return micros(LocalDateTime.now());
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

    /**
     * Valida E consome o código numa única operação: só funciona se o código for
     * DESTE usuário (fk_user), da finalidade, ainda não usado e com menos de 10 minutos.
     * Marcar como usado no mesmo comando impede que o mesmo código seja aceito duas vezes.
     * @return true se o código era válido (e agora está marcado como usado)
     */
    @Transactional
    public boolean consumirCodigoValido(Long idUsuario, String codigo, String finalidade) {
        int alterados = em.createNativeQuery("""
                UPDATE codigo_temporario
                SET usado = TRUE
                WHERE fk_user = :idUsuario
                AND cod = :codigo
                AND finalidade = :finalidade
                AND usado = FALSE
                AND data_criada <= :agora
                AND data_criada >= :limite
                """)
                .setParameter("idUsuario", idUsuario)
                .setParameter("codigo", codigo)
                .setParameter("finalidade", finalidade)
                .setParameter("agora", agora())
                .setParameter("limite", agora().minusMinutes(VALIDADE_MINUTOS))
                .executeUpdate();
        return alterados > 0;
    }

    /**
     * O usuário tem este código (não usado), mesmo que já vencido?
     * Serve para diferenciar "código expirado" de "código errado".
     */
    public boolean existeCodigoPendente(Long idUsuario, String codigo, String finalidade) {
        Object total = em.createNativeQuery("""
                SELECT COUNT(*)
                FROM codigo_temporario
                WHERE fk_user = :idUsuario
                AND cod = :codigo
                AND finalidade = :finalidade
                AND usado = FALSE
                """)
                .setParameter("idUsuario", idUsuario)
                .setParameter("codigo", codigo)
                .setParameter("finalidade", finalidade)
                .getSingleResult();
        return total != null && ((Number) total).intValue() > 0;
    }

    /**
     * Quando foi gerado o último código pendente (não usado) DESTE usuário para a finalidade.
     * Usado só para regras de prazo (reenvio), nunca para identificar o código.
     * @return null se o usuário não tem código pendente
     */
    public LocalDateTime ultimoCodigoPendente(Long idUsuario, String finalidade) {
        Object data = em.createNativeQuery("""
                SELECT MAX(data_criada)
                FROM codigo_temporario
                WHERE fk_user = :idUsuario
                AND finalidade = :finalidade
                AND usado = FALSE
                """)
                .setParameter("idUsuario", idUsuario)
                .setParameter("finalidade", finalidade)
                .getSingleResult();

        if (data instanceof LocalDateTime ldt) return ldt;
        if (data instanceof java.sql.Timestamp ts) return ts.toLocalDateTime();
        return null;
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
                AND data_criada <= :agora
                AND data_criada >= :limite
                """)
                .setParameter("id", id)
                .setParameter("codigo", codigo)
                .setParameter("finalidade", finalidade)
                .setParameter("agora", agora())
                .setParameter("limite", agora().minusMinutes(VALIDADE_MINUTOS))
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
