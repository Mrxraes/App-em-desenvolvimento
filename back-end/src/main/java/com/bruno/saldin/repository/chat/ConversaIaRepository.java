package com.bruno.saldin.repository.chat;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import com.bruno.saldin.models.chat.ConversaIa;

/**
 * Conversas do assistente. Toda consulta recebe o id do usuário: uma conversa
 * só é encontrada pelo próprio dono (o id vem do token, nunca do app).
 */
public interface ConversaIaRepository extends JpaRepository<ConversaIa, Long> {

    // Lista do usuário, da conversa mais recente para a mais antiga
    List<ConversaIa> findByIdUsuarioOrderByDataUltimaMensagemDescIdDesc(Long idUsuario);

    // Uma conversa, só se for do usuário
    Optional<ConversaIa> findByIdAndIdUsuario(Long id, Long idUsuario);

    // Exclui uma conversa do usuário; as mensagens vão junto (ON DELETE CASCADE)
    @Modifying
    @Transactional
    @Query(value = """
        DELETE FROM conversas_ia
        WHERE id_conversa = :idConversa AND fk_usuario = :idUsuario
        """, nativeQuery = true)
    int excluirDoUsuario(@Param("idConversa") Long idConversa, @Param("idUsuario") Long idUsuario);

    // Exclusão de conta: apaga todas as conversas (e mensagens) do usuário
    @Modifying
    @Transactional
    @Query(value = "DELETE FROM conversas_ia WHERE fk_usuario = :idUsuario", nativeQuery = true)
    int excluirTodasDoUsuario(@Param("idUsuario") Long idUsuario);
}
