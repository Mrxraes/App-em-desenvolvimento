package com.bruno.saldin.service.chat;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.bruno.saldin.dto.chat.ConversarRequest;
import com.bruno.saldin.dto.chat.ConversarResponse;
import com.bruno.saldin.repository.autenticacao.TokenLoginRepository;
import com.bruno.saldin.repository.usuario.UsuarioRepository;
import com.bruno.saldin.service.chat.ia.AssistenteIaService;
import com.bruno.saldin.service.chat.ia.AssistenteIaService.Resultado;
import com.bruno.saldin.service.chat.ia.AssistenteIaService.Situacao;
import com.bruno.saldin.service.movimentacoes.MovimentacoesService;
import com.bruno.saldin.service.consultor.PerfilConsultor;
import com.bruno.saldin.service.consultor.PersonalizacaoConsultorService;

/** O que vai para a IA e o que fica nas respostas por regras. */
class ConversarServiceTest {

    private final TokenLoginRepository tokens = mock(TokenLoginRepository.class);
    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final AssistenteIaService ia = mock(AssistenteIaService.class);
    private final ConversarService chat =
            new ConversarService(tokens, usuarios, mock(MovimentacoesService.class), ia,
                    mock(HistoricoConversasService.class), personalizacaoPadrao());

    private static PersonalizacaoConsultorService personalizacaoPadrao() {
        PersonalizacaoConsultorService p = mock(PersonalizacaoConsultorService.class);
        when(p.perfilDo(any())).thenReturn(PerfilConsultor.PADRAO);
        return p;
    }


    @BeforeEach
    void preparar() {
        when(tokens.getId("token")).thenReturn(1L);
        when(usuarios.carregarDadosPessoais(anyLong())).thenReturn(List.of());
        when(ia.limiteDiario()).thenReturn(30);
    }

    private static ConversarRequest pedido(String intencao, String mensagem) {
        ConversarRequest r = new ConversarRequest();
        r.setToken("token");
        r.setData(LocalDateTime.of(2026, 12, 9, 12, 0));
        r.setPagina("inicio");
        r.setIntencao(intencao);
        r.setMensagem(mensagem);
        return r;
    }

    private void iaDevolve(Situacao situacao, String texto) {
        when(ia.responder(any(), any(), any(), any(), any(), any(), any(), anyBoolean())).thenReturn(new Resultado(situacao, texto));
    }

    @Test
    void perguntaEscritaVaiParaAIa() {
        iaDevolve(Situacao.RESPONDIDO, "Você gastou **R$ 100,00** com mercado.");

        ConversarResponse r = chat.conversar(pedido(null, "Quanto gastei com mercado esse mês?"));

        assertTrue(r.isSucesso());
        assertTrue(r.getResposta().startsWith("Você gastou **R$ 100,00** com mercado."));
        assertTrue(r.getResposta().contains("não é consultoria financeira"));
        assertFalse(r.getSugestoes().isEmpty());
    }

    @Test
    void botaoDeSugestaoFicaNasRegras() {
        chat.conversar(pedido("EDU_JUROS", ""));

        verify(ia, never()).responder(any(), any(), any(), any(), any(), any(), any(), anyBoolean());
    }

    @Test
    void respostaAUmaPerguntaDoBotFicaNasRegras() {
        // O bot perguntou a meta ("5000 em 10 meses"): o app manda a intenção META junto
        chat.conversar(pedido("META", "5000 em 10 meses"));

        verify(ia, never()).responder(any(), any(), any(), any(), any(), any(), any(), anyBoolean());
    }

    @Test
    void oiCurtoNaoGastaACota() {
        chat.conversar(pedido(null, "oi"));

        verify(ia, never()).responder(any(), any(), any(), any(), any(), any(), any(), anyBoolean());
    }

    @Test
    void iaForaDoArComAssuntoConhecidoRespondePelasRegras() {
        iaDevolve(Situacao.FALHOU, null);

        ConversarResponse r = chat.conversar(pedido(null, "o que são juros compostos?"));

        assertTrue(r.getResposta().contains("Juros compostos"));
    }

    @Test
    void iaForaDoArComAssuntoDesconhecidoPedeParaTentarDeNovo() {
        iaDevolve(Situacao.FALHOU, null);

        ConversarResponse r = chat.conversar(pedido(null, "vale a pena trocar de carro agora?"));

        assertTrue(r.getResposta().startsWith("Não consegui responder essa pergunta agora"));
    }

    @Test
    void limiteDoDiaExplicaOMotivo() {
        iaDevolve(Situacao.LIMITE_DO_DIA, null);

        ConversarResponse r = chat.conversar(pedido(null, "vale a pena trocar de carro agora?"));

        assertTrue(r.getResposta().contains("30 perguntas escritas de hoje"));
    }
}
