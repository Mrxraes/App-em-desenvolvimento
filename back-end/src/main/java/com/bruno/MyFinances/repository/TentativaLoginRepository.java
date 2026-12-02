package com.bruno.MyFinances.repository;

import java.time.LocalDateTime;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import com.bruno.MyFinances.models.TentativaLogin;

/**
 * Tentativas de login que falharam (tabela tentativa_login).
 */
public interface TentativaLoginRepository extends JpaRepository<TentativaLogin, Long> {

    /** Quantas falhas este e-mail teve a partir de "desde". */
    long countByEmailAndDataTentativaGreaterThanEqual(String email, LocalDateTime desde);

    /** A falha mais recente deste e-mail (base para calcular quando o bloqueio termina). */
    Optional<TentativaLogin> findFirstByEmailOrderByDataTentativaDesc(String email);

    /** Login com a senha certa: zera as falhas do e-mail. */
    @Modifying
    @Transactional
    @Query("DELETE FROM TentativaLogin t WHERE t.email = :email")
    int apagarDoEmail(@Param("email") String email);

    /** Limpeza diária: falhas antigas não servem mais para nada. */
    @Modifying
    @Transactional
    @Query("DELETE FROM TentativaLogin t WHERE t.dataTentativa < :limite")
    int apagarAnterioresA(@Param("limite") LocalDateTime limite);
}
