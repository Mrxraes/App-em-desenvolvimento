package com.bruno.saldin.repository.chat;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.bruno.saldin.models.chat.MensagemIa;

/**
 * Mensagens das conversas do assistente. Antes de chamar qualquer método,
 * o service confere que a conversa é do usuário (ConversaIaRepository).
 */
public interface MensagemIaRepository extends JpaRepository<MensagemIa, Long> {

    // Todas as mensagens da conversa, em ordem cronológica
    List<MensagemIa> findByIdConversaOrderByDataEnvioAscIdAsc(Long idConversa);

    // As últimas N mensagens ANTES de uma mensagem (mais recente primeiro): contexto enviado ao Gemini
    @Query(value = """
        SELECT * FROM mensagens_ia
        WHERE fk_conversa = :idConversa AND id_mensagem < :antesDe
        ORDER BY id_mensagem DESC
        LIMIT :limite
        """, nativeQuery = true)
    List<MensagemIa> buscarUltimasAntes(
        @Param("idConversa") Long idConversa,
        @Param("antesDe") Long antesDe,
        @Param("limite") int limite
    );

    // Reenvio: a mesma mensagem (mesmo código do app) já foi salva numa conversa DESTE usuário?
    // Procura em todas as conversas dele: se a primeira mensagem de uma conversa nova for
    // reenviada, o app ainda não sabe o número da conversa.
    @Query(value = """
        SELECT m.* FROM mensagens_ia m
        JOIN conversas_ia c ON c.id_conversa = m.fk_conversa
        WHERE m.id_cliente = :idCliente AND c.fk_usuario = :idUsuario
        LIMIT 1
        """, nativeQuery = true)
    Optional<MensagemIa> buscarReenvio(@Param("idCliente") UUID idCliente, @Param("idUsuario") Long idUsuario);

    // A mensagem salva logo depois de outra (a resposta a uma mensagem USER reenviada)
    @Query(value = """
        SELECT * FROM mensagens_ia
        WHERE fk_conversa = :idConversa AND id_mensagem > :idMensagem
        ORDER BY id_mensagem
        LIMIT 1
        """, nativeQuery = true)
    Optional<MensagemIa> buscarSeguinte(@Param("idConversa") Long idConversa, @Param("idMensagem") Long idMensagem);
}
