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

    // As últimas N mensagens (mais recente primeiro): contexto enviado ao Gemini
    @Query(value = """
        SELECT * FROM mensagens_ia
        WHERE fk_conversa = :idConversa
        ORDER BY data_envio DESC, id_mensagem DESC
        LIMIT :limite
        """, nativeQuery = true)
    List<MensagemIa> buscarUltimas(@Param("idConversa") Long idConversa, @Param("limite") int limite);

    // Reenvio: a mesma mensagem (mesmo código do app) já foi salva nesta conversa?
    Optional<MensagemIa> findByIdConversaAndIdCliente(Long idConversa, UUID idCliente);

    // A mensagem salva logo depois de outra (a resposta a uma mensagem USER reenviada)
    @Query(value = """
        SELECT * FROM mensagens_ia
        WHERE fk_conversa = :idConversa AND id_mensagem > :idMensagem
        ORDER BY id_mensagem
        LIMIT 1
        """, nativeQuery = true)
    Optional<MensagemIa> buscarSeguinte(@Param("idConversa") Long idConversa, @Param("idMensagem") Long idMensagem);
}
