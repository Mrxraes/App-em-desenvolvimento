package com.bruno.saldin.service.chat;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bruno.saldin.config.HorarioBrasiliaConfig;
import com.bruno.saldin.dto.chat.ConversaRequest;
import com.bruno.saldin.dto.chat.ConversaResumo;
import com.bruno.saldin.dto.chat.ListaConversasResponse;
import com.bruno.saldin.dto.chat.MensagemConversa;
import com.bruno.saldin.dto.chat.MensagensConversaResponse;
import com.bruno.saldin.dto.chat.StatusConversaResponse;
import com.bruno.saldin.models.chat.ConversaIa;
import com.bruno.saldin.models.chat.MensagemIa;
import com.bruno.saldin.models.chat.RemetenteMensagemIa;
import com.bruno.saldin.repository.autenticacao.TokenLoginRepository;
import com.bruno.saldin.repository.chat.ConversaIaRepository;
import com.bruno.saldin.repository.chat.MensagemIaRepository;

/**
 * Histórico do assistente: conversas independentes, cada uma com as suas mensagens.
 *
 * • As telas do app (listar, abrir, excluir) chegam pelos métodos públicos com o token.
 * • O ConversarService usa os outros métodos para salvar cada mensagem enviada/respondida.
 *
 * Segurança: o usuário vem SEMPRE do token. Toda busca de conversa leva o id dele, então
 * a conversa de outra pessoa simplesmente "não existe" (mesma resposta de uma excluída).
 */
@Service
public class HistoricoConversasService {

    /** Mensagens anteriores enviadas ao Gemini como contexto (as mais recentes). */
    static final int MENSAGENS_DE_CONTEXTO = 10;

    /** Título provisório: começo da primeira mensagem. */
    private static final int TAMANHO_TITULO_PROVISORIO = 60;

    static final String SEM_SESSAO = "Não foi possível identificar a sua sessão. Entre novamente no app.";
    static final String NAO_ENCONTRADA = "Conversa não encontrada. Ela pode ter sido excluída.";

    private final TokenLoginRepository tokenLoginRepositorio;
    private final ConversaIaRepository conversas;
    private final MensagemIaRepository mensagens;

    public HistoricoConversasService(
            TokenLoginRepository tokenLoginRepositorio,
            ConversaIaRepository conversas,
            MensagemIaRepository mensagens
    ) {
        this.tokenLoginRepositorio = tokenLoginRepositorio;
        this.conversas = conversas;
        this.mensagens = mensagens;
    }

    // =========================================================
    // TELAS DO APP
    // =========================================================

    public ListaConversasResponse listar(ConversaRequest request) {
        Long idUsuario = usuarioDoToken(request);
        if (idUsuario == null) {
            return ListaConversasResponse.falha(SEM_SESSAO);
        }
        try {
            List<ConversaResumo> lista = conversas
                    .findByIdUsuarioOrderByDataUltimaMensagemDescIdDesc(idUsuario).stream()
                    .map(c -> new ConversaResumo(c.getId(), c.getTitulo(), c.getDataUltimaMensagem()))
                    .toList();
            return new ListaConversasResponse(true, null, lista);
        } catch (RuntimeException erro) {
            registrar("listar as conversas", erro);
            return ListaConversasResponse.falha("Não foi possível carregar as suas conversas. Tente novamente.");
        }
    }

    public MensagensConversaResponse mensagens(ConversaRequest request) {
        Long idUsuario = usuarioDoToken(request);
        if (idUsuario == null) {
            return MensagensConversaResponse.falha(SEM_SESSAO);
        }
        if (request.getIdConversa() == null) {
            return MensagensConversaResponse.falha(NAO_ENCONTRADA);
        }
        try {
            Optional<ConversaIa> conversa = buscarDoUsuario(request.getIdConversa(), idUsuario);
            if (conversa.isEmpty()) {
                return MensagensConversaResponse.falha(NAO_ENCONTRADA);
            }
            List<MensagemConversa> lista = mensagens
                    .findByIdConversaOrderByDataEnvioAscIdAsc(conversa.get().getId()).stream()
                    .map(m -> new MensagemConversa(m.getId(), m.getRemetente().name(), m.getConteudo(), m.getDataEnvio()))
                    .toList();
            return new MensagensConversaResponse(true, null, conversa.get().getId(), conversa.get().getTitulo(), lista);
        } catch (RuntimeException erro) {
            registrar("carregar as mensagens", erro);
            return MensagensConversaResponse.falha("Não foi possível carregar esta conversa. Tente novamente.");
        }
    }

    public StatusConversaResponse excluir(ConversaRequest request) {
        Long idUsuario = usuarioDoToken(request);
        if (idUsuario == null) {
            return new StatusConversaResponse(false, SEM_SESSAO);
        }
        if (request.getIdConversa() == null) {
            return new StatusConversaResponse(false, NAO_ENCONTRADA);
        }
        try {
            // O DELETE já filtra pelo dono: a conversa de outra pessoa não é apagada (0 linhas)
            int apagadas = conversas.excluirDoUsuario(request.getIdConversa(), idUsuario);
            return apagadas == 1
                    ? new StatusConversaResponse(true, "Conversa excluída.")
                    : new StatusConversaResponse(false, NAO_ENCONTRADA);
        } catch (RuntimeException erro) {
            registrar("excluir a conversa", erro);
            return new StatusConversaResponse(false, "Não foi possível excluir a conversa. Tente novamente.");
        }
    }

    // =========================================================
    // USADO PELO ConversarService (o usuário já foi identificado pelo token)
    // =========================================================

    /** A conversa, só se for do usuário. */
    Optional<ConversaIa> buscarDoUsuario(Long idConversa, Long idUsuario) {
        return conversas.findByIdAndIdUsuario(idConversa, idUsuario);
    }

    /** Mensagem USER já salva com este código (reenvio do app), em qualquer conversa do usuário. */
    Optional<MensagemIa> buscarReenvio(UUID idCliente, Long idUsuario) {
        return mensagens.buscarReenvio(idCliente, idUsuario);
    }

    /** A resposta salva logo depois de uma mensagem da pessoa (se já existir). */
    Optional<MensagemIa> respostaDe(MensagemIa mensagemUsuario) {
        return mensagens.buscarSeguinte(mensagemUsuario.getIdConversa(), mensagemUsuario.getId())
                .filter(m -> m.getRemetente() != RemetenteMensagemIa.USER);
    }

    /** Cria a conversa com um título provisório (o começo da primeira mensagem). */
    ConversaIa criar(Long idUsuario, String primeiraMensagem) {
        return conversas.save(new ConversaIa(idUsuario, tituloProvisorio(primeiraMensagem), agora()));
    }

    /** Apaga uma conversa que acabou de ser criada e ficou vazia (a primeira mensagem não foi salva). */
    void descartar(ConversaIa conversa) {
        try {
            conversas.excluirDoUsuario(conversa.getId(), conversa.getIdUsuario());
        } catch (RuntimeException erro) {
            registrar("descartar a conversa vazia", erro);
        }
    }

    /** Uma mensagem DA PESSOA numa conversa do usuário (para editar/reenviar). */
    Optional<MensagemIa> buscarMensagemDoUsuario(Long idMensagem, Long idUsuario) {
        return mensagens.buscarDoUsuario(idMensagem, idUsuario)
                .filter(m -> m.getRemetente() == RemetenteMensagemIa.USER);
    }

    /**
     * Editar/reenviar: apaga a mensagem antiga e todas as que vieram depois dela, e salva
     * o texto novo no lugar. Tudo numa transação: se salvar falhar, nada é apagado.
     */
    @Transactional
    public MensagemIa substituir(MensagemIa antiga, ConversaIa conversa, String novoTexto, UUID idCliente) {
        mensagens.apagarAPartirDe(conversa.getId(), antiga.getDataEnvio(), antiga.getId());
        return salvarMensagem(conversa, RemetenteMensagemIa.USER, novoTexto, idCliente);
    }

    MensagemIa salvarMensagem(ConversaIa conversa, RemetenteMensagemIa remetente, String conteudo, UUID idCliente) {
        return mensagens.save(new MensagemIa(conversa.getId(), remetente, conteudo, agora(), idCliente));
    }

    /** As mensagens anteriores a esta, em ordem cronológica, para o Gemini lembrar a conversa. */
    List<MensagemIa> contextoAntes(MensagemIa mensagemUsuario) {
        List<MensagemIa> ultimas = new ArrayList<>(mensagens.buscarUltimasAntes(
                mensagemUsuario.getIdConversa(), mensagemUsuario.getId(), MENSAGENS_DE_CONTEXTO));
        Collections.reverse(ultimas);
        return ultimas;
    }

    /** Registra a última mensagem e, se vier, troca o título. */
    ConversaIa atualizar(ConversaIa conversa, String novoTitulo) {
        if (novoTitulo != null && !novoTitulo.isBlank()) {
            conversa.setTitulo(cortar(novoTitulo.trim(), ConversaIa.TAMANHO_TITULO));
        }
        conversa.setDataUltimaMensagem(agora());
        return conversas.save(conversa);
    }

    /** O código do app, ou null se não veio (app antigo: nada é salvo). Lança se vier inválido. */
    static UUID lerIdCliente(String idCliente) {
        if (idCliente == null || idCliente.isBlank()) {
            return null;
        }
        return UUID.fromString(idCliente.trim());
    }

    static String tituloProvisorio(String primeiraMensagem) {
        String limpo = primeiraMensagem == null ? "" : primeiraMensagem.replaceAll("\\s+", " ").trim();
        return limpo.isEmpty() ? "Nova conversa" : cortar(limpo, TAMANHO_TITULO_PROVISORIO);
    }

    // =========================================================
    // APOIO
    // =========================================================

    private Long usuarioDoToken(ConversaRequest request) {
        if (request == null || request.getToken() == null || request.getToken().isBlank()) {
            return null;
        }
        try {
            return tokenLoginRepositorio.getId(request.getToken());
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static OffsetDateTime agora() {
        return OffsetDateTime.now(HorarioBrasiliaConfig.FUSO_BRASILIA);
    }

    private static String cortar(String texto, int maximo) {
        return texto.length() > maximo ? texto.substring(0, maximo - 1).trim() + "…" : texto;
    }

    private static void registrar(String acao, RuntimeException erro) {
        System.out.println("Histórico do chat: falha ao " + acao + " (" + erro.getClass().getSimpleName() + ")");
    }
}
