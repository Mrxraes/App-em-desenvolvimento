package com.bruno.MyFinances.repository.autenticacao;

import java.time.LocalDateTime;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;
import com.bruno.MyFinances.models.autenticacao.TentativaLogin;
import com.bruno.MyFinances.models.autenticacao.TipoTentativaLogin;


/**
 * Tentativas de login que falharam (tabela tentativa_login), separadas por tipo
 * (SENHA ou CODIGO).
 */
public interface TentativaLoginRepository extends JpaRepository<TentativaLogin, Long> {

    /** Quantas falhas deste tipo o e-mail teve a partir de "desde". */
    long countByEmailAndTipoAndDataTentativaGreaterThanEqual(String email, TipoTentativaLogin tipo, LocalDateTime desde);

    /** A falha mais recente deste tipo (base para calcular quando o bloqueio termina). */
    Optional<TentativaLogin> findFirstByEmailAndTipoOrderByDataTentativaDesc(String email, TipoTentativaLogin tipo);

    /** Acerto: zera as falhas daquele tipo para o e-mail. */
    @Modifying
    @Transactional
    @Query("DELETE FROM TentativaLogin t WHERE t.email = :email AND t.tipo = :tipo")
    int apagarDoEmail(@Param("email") String email, @Param("tipo") TipoTentativaLogin tipo);

    /** Limpeza diária: falhas antigas não servem mais para nada. */
    @Modifying
    @Transactional
    @Query("DELETE FROM TentativaLogin t WHERE t.dataTentativa < :limite")
    int apagarAnterioresA(@Param("limite") LocalDateTime limite);
}
