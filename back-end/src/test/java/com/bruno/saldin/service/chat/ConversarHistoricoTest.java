package com.bruno.saldin.service.chat;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.bruno.saldin.dto.chat.ConversarRequest;
import com.bruno.saldin.dto.chat.ConversarResponse;
import com.bruno.saldin.models.chat.ConversaIa;
import com.bruno.saldin.models.chat.MensagemIa;
import com.bruno.saldin.models.chat.RemetenteMensagemIa;
import com.bruno.saldin.repository.autenticacao.TokenLoginRepository;
import com.bruno.saldin.repository.usuario.UsuarioRepository;
import com.bruno.saldin.service.chat.ia.AssistenteIaService;
import com.bruno.saldin.service.chat.ia.AssistenteIaService.Resultado;
import com.bruno.saldin.service.chat.ia.AssistenteIaService.Situacao;
import com.bruno.saldin.service.movimentacoes.MovimentacoesService;
import com.bruno.saldin.service.consultor.PerfilConsultor;
import com.bruno.saldin.service.consultor.PersonalizacaoConsultorService;

/** Conversas salvas: o que é gravado, de quem, e o que acontece em reenvio e falhas. */
class ConversarHistoricoTest {

    private static final String UUID_APP = "7f1c2a9e-3b4d-4e5f-8a6b-1c2d3e4f5a6b";

    private final TokenLoginRepository tokens = mock(TokenLoginRepository.class);
    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final AssistenteIaService ia = mock(AssistenteIaService.class);
    private final HistoricoConversasService historico = mock(HistoricoConversasService.class);
    private final ConversarService chat =
            new ConversarService(tokens, usuarios, mock(MovimentacoesService.class), ia, historico,
                    personalizacaoPadrao());

    private static PersonalizacaoConsultorService personalizacaoPadrao() {
        PersonalizacaoConsultorService p = mock(PersonalizacaoConsultorService.class);
        when(p.perfilDo(any())).thenReturn(PerfilConsultor.PADRAO);
        return p;
    }


    private final ConversaIa conversa = comId(new ConversaIa(1L, "Quanto gastei?", OffsetDateTime.now()), 50L);

    @BeforeEach
    void preparar() {
        when(tokens.getId("token")).thenReturn(1L);
        when(usuarios.carregarDadosPessoais(anyLong())).thenReturn(List.of());
        when(ia.limiteDiario()).thenReturn(30);
        when(historico.buscarReenvio(any(), anyLong())).thenReturn(Optional.empty());
        when(historico.criar(eq(1L), any())).thenReturn(conversa);
        when(historico.salvarMensagem(any(), any(), any(), any())).thenAnswer(c -> comId(new MensagemIa(
                50L, c.getArgument(1), c.getArgument(2), OffsetDateTime.now(), c.getArgument(3)), 900L));
        when(historico.contextoAntes(any())).thenReturn(List.of());
        when(historico.atualizar(any(), any())).thenAnswer(c -> {
            if (c.getArgument(1) != null) {
                conversa.setTitulo(c.getArgument(1));
            }
            return conversa;
        });
    }

    private static <T> T comId(T entidade, Long id) {
        ReflectionTestUtils.setField(entidade, "id", id);
        return entidade;
    }

    private static ConversarRequest pedido(String intencao, String mensagem, String exibido) {
        ConversarRequest r = new ConversarRequest();
        r.setToken("token");
        r.setData(LocalDateTime.of(2026, 12, 10, 12, 0));
        r.setPagina("inicio");
        r.setIntencao(intencao);
        r.setMensagem(mensagem);
        r.setTextoExibido(exibido);
        r.setIdCliente(UUID_APP);
        return r;
    }

    @Test
    void appAntigoSemCodigoNaoSalvaNada() {
        when(ia.responder(any(), any(), any(), any(), any(), any(), any(), anyBoolean()))
                .thenReturn(new Resultado(Situacao.RESPONDIDO, "Resposta."));
        ConversarRequest r = pedido(null, "Quanto gastei?", null);
        r.setIdCliente(null);

        ConversarResponse resposta = chat.conversar(r);

        assertTrue(resposta.isSucesso());
        assertNull(resposta.getIdConversa());
        verify(historico, never()).criar(anyLong(), any());
        verify(historico, never()).salvarMensagem(any(), any(), any(), any());
    }

    @Test
    void primeiraPerguntaCriaConversaSalvaOsDoisLadosEUsaOTituloDoGemini() {
        when(ia.responder(any(), any(), any(), any(), any(), any(), any(), eq(true)))
                .thenReturn(new Resultado(Situacao.RESPONDIDO, "Você gastou R$ 100,00.", "Gastos do mês"));

        ConversarResponse r = chat.conversar(pedido(null, "Quanto gastei?", null));

        assertTrue(r.isSucesso());
        assertEquals(50L, r.getIdConversa());
        assertEquals("Gastos do mês", r.getTitulo());
        assertEquals("GEMINI", r.getRemetente());
        verify(historico).salvarMensagem(conversa, RemetenteMensagemIa.USER, "Quanto gastei?", UUID.fromString(UUID_APP));
        verify(historico).salvarMensagem(eq(conversa), eq(RemetenteMensagemIa.GEMINI), any(), isNull());
    }

    @Test
    void botaoESalvoComONomeDoBotaoERespondidoPeloChatbot() {
        ConversarResponse r = chat.conversar(pedido("EDUCACAO", "", "Me ensine a investir"));

        assertTrue(r.isSucesso());
        assertEquals("CHATBOT", r.getRemetente());
        verify(historico).salvarMensagem(conversa, RemetenteMensagemIa.USER, "Me ensine a investir", UUID.fromString(UUID_APP));
        verify(historico).salvarMensagem(eq(conversa), eq(RemetenteMensagemIa.CHATBOT), any(), isNull());
        verify(ia, never()).responder(any(), any(), any(), any(), any(), any(), any(), anyBoolean());
    }

    @Test
    void geminiForaDoArAPerguntaFicaSalvaEOChatbotAvisa() {
        when(ia.responder(any(), any(), any(), any(), any(), any(), any(), anyBoolean()))
                .thenReturn(new Resultado(Situacao.FALHOU, null));

        ConversarResponse r = chat.conversar(pedido(null, "Como está meu orçamento de lazer?", null));

        assertTrue(r.isSucesso());
        assertEquals("CHATBOT", r.getRemetente());
        verify(historico).salvarMensagem(eq(conversa), eq(RemetenteMensagemIa.USER), any(), any());
        verify(historico).salvarMensagem(eq(conversa), eq(RemetenteMensagemIa.CHATBOT), any(), isNull());
    }

    @Test
    void conversaDeOutroUsuarioNaoExisteENadaESalvo() {
        when(historico.buscarDoUsuario(77L, 1L)).thenReturn(Optional.empty());
        ConversarRequest r = pedido(null, "Quanto gastei?", null);
        r.setIdConversa(77L);

        ConversarResponse resposta = chat.conversar(r);

        assertFalse(resposta.isSucesso());
        assertEquals(HistoricoConversasService.NAO_ENCONTRADA, resposta.getResposta());
        verify(historico, never()).salvarMensagem(any(), any(), any(), any());
        verify(ia, never()).responder(any(), any(), any(), any(), any(), any(), any(), anyBoolean());
    }

    @Test
    void reenvioDevolveARespostaSalvaSemChamarAIaDeNovo() {
        MensagemIa pergunta = comId(new MensagemIa(50L, RemetenteMensagemIa.USER, "Quanto gastei?",
                OffsetDateTime.now(), UUID.fromString(UUID_APP)), 900L);
        MensagemIa resposta = comId(new MensagemIa(50L, RemetenteMensagemIa.GEMINI, "Você gastou R$ 100,00.",
                OffsetDateTime.now(), null), 901L);
        when(historico.buscarReenvio(UUID.fromString(UUID_APP), 1L)).thenReturn(Optional.of(pergunta));
        when(historico.buscarDoUsuario(50L, 1L)).thenReturn(Optional.of(conversa));
        when(historico.respostaDe(pergunta)).thenReturn(Optional.of(resposta));

        ConversarResponse r = chat.conversar(pedido(null, "Quanto gastei?", null));

        assertEquals("Você gastou R$ 100,00.", r.getResposta());
        assertEquals("GEMINI", r.getRemetente());
        verify(historico, never()).salvarMensagem(any(), any(), any(), any());
        verify(ia, never()).responder(any(), any(), any(), any(), any(), any(), any(), anyBoolean());
    }

    @Test
    void codigoDaMensagemInvalidoERecusado() {
        ConversarRequest r = pedido(null, "Quanto gastei?", null);
        r.setIdCliente("nao-e-um-uuid");

        assertFalse(chat.conversar(r).isSucesso());
        verify(historico, never()).criar(anyLong(), any());
    }

    @Test
    void editarTrocaAMensagemApagaAsSeguintesEGeraOutraResposta() {
        MensagemIa antiga = comId(new MensagemIa(50L, RemetenteMensagemIa.USER, "Quanto gastei?",
                OffsetDateTime.now(), UUID.randomUUID()), 700L);
        when(historico.buscarMensagemDoUsuario(700L, 1L)).thenReturn(Optional.of(antiga));
        when(historico.buscarDoUsuario(50L, 1L)).thenReturn(Optional.of(conversa));
        when(historico.substituir(eq(antiga), eq(conversa), any(), any())).thenAnswer(c -> comId(new MensagemIa(
                50L, RemetenteMensagemIa.USER, c.getArgument(2), OffsetDateTime.now(), c.getArgument(3)), 950L));
        when(ia.responder(any(), any(), any(), any(), any(), any(), any(), anyBoolean()))
                .thenReturn(new Resultado(Situacao.RESPONDIDO, "Com lazer você gastou R$ 80,00."));
        ConversarRequest r = pedido(null, "Quanto gastei com lazer?", null);
        r.setIdConversa(50L);
        r.setIdMensagemEditada(700L);

        ConversarResponse resposta = chat.conversar(r);

        assertTrue(resposta.isSucesso());
        assertEquals(950L, resposta.getIdMensagemUsuario());
        verify(historico).substituir(antiga, conversa, "Quanto gastei com lazer?", UUID.fromString(UUID_APP));
        verify(historico, never()).criar(anyLong(), any());
        verify(historico).salvarMensagem(eq(conversa), eq(RemetenteMensagemIa.GEMINI), any(), isNull());
    }

    @Test
    void naoEditaMensagemDeOutroUsuario() {
        when(historico.buscarMensagemDoUsuario(700L, 1L)).thenReturn(Optional.empty());
        ConversarRequest r = pedido(null, "Texto novo", null);
        r.setIdMensagemEditada(700L);

        ConversarResponse resposta = chat.conversar(r);

        assertFalse(resposta.isSucesso());
        verify(historico, never()).substituir(any(), any(), any(), any());
        verify(ia, never()).responder(any(), any(), any(), any(), any(), any(), any(), anyBoolean());
    }

    @Test
    void naoEditaMensagemDeOutraConversa() {
        MensagemIa antiga = comId(new MensagemIa(50L, RemetenteMensagemIa.USER, "Quanto gastei?",
                OffsetDateTime.now(), null), 700L);
        when(historico.buscarMensagemDoUsuario(700L, 1L)).thenReturn(Optional.of(antiga));
        when(historico.buscarDoUsuario(50L, 1L)).thenReturn(Optional.of(conversa));
        ConversarRequest r = pedido(null, "Texto novo", null);
        r.setIdMensagemEditada(700L);
        r.setIdConversa(51L);

        assertFalse(chat.conversar(r).isSucesso());
        verify(historico, never()).substituir(any(), any(), any(), any());
    }

    @Test
    void falhaAoSalvarAConversaNovaNaoDeixaConversaVazia() {
        when(historico.salvarMensagem(any(), eq(RemetenteMensagemIa.USER), any(), any()))
                .thenThrow(new RuntimeException("banco fora"));

        ConversarResponse r = chat.conversar(pedido(null, "Quanto gastei?", null));

        assertFalse(r.isSucesso());
        verify(historico).descartar(conversa);
    }
}
