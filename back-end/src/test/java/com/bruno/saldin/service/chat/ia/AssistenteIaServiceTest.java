package com.bruno.saldin.service.chat.ia;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;

import com.bruno.saldin.dto.chat.MensagemHistorico;
import com.bruno.saldin.service.consultor.PerfilConsultor;
import com.bruno.saldin.service.consultor.PersonalizacaoConsultorService;

/** Conversa enviada ao Gemini, formatação e situações em que a IA não responde. */
class AssistenteIaServiceTest {

    private final GeminiCliente gemini = mock(GeminiCliente.class);
    private final LimiteChatIaService limite = mock(LimiteChatIaService.class);
    private final ContextoFinanceiroChat contexto = mock(ContextoFinanceiroChat.class);
    private final PersonalizacaoConsultorService personalizacao = mock(PersonalizacaoConsultorService.class);
    private final AssistenteIaService assistente = new AssistenteIaService(gemini, limite, contexto, personalizacao);

    private static MensagemHistorico msg(String autor, String texto) {
        MensagemHistorico m = new MensagemHistorico();
        m.setAutor(autor);
        m.setTexto(texto);
        return m;
    }

    private AssistenteIaService.Resultado perguntar() {
        return assistente.responder(1L, "token", null, "inicio", BigDecimal.ZERO, "Quanto gastei?", List.of());
    }

    @Test
    void conversaComecaPelaPessoaEJuntaMensagensSeguidasDoMesmoPapel() {
        List<GeminiCliente.Turno> turnos = AssistenteIaService.conversa(List.of(
                msg("bot", "Saudação que não pode abrir a conversa"),
                msg("usuario", "Quanto gastei?"),
                msg("bot", "R$ 100,00."),
                msg("usuario", "E no mercado?")
        ), "E com transporte?");

        assertEquals(List.of("user", "model", "user"), turnos.stream().map(GeminiCliente.Turno::papel).toList());
        assertEquals("E no mercado?\n\nE com transporte?", turnos.get(2).texto());
    }

    @Test
    void usaSoAsUltimasDezMensagens() {
        List<MensagemHistorico> longo = new ArrayList<>();
        for (int i = 1; i <= 30; i++) {
            longo.add(msg(i % 2 == 1 ? "usuario" : "bot", "mensagem " + i));
        }

        List<GeminiCliente.Turno> turnos = AssistenteIaService.conversa(longo, "pergunta");

        assertEquals("mensagem 21", turnos.get(0).texto());
        assertEquals(11, turnos.size());
    }

    @Test
    void formataTitulosEListasNoPadraoDoApp() {
        String texto = "## Resumo\n\n* Moradia: **R$ 1.980,00**\n- Mercado\n\n\n\nFim";

        assertEquals("**Resumo**\n\n• Moradia: **R$ 1.980,00**\n• Mercado\n\nFim", assistente.formatar(texto));
    }

    @Test
    void semChaveNaoUsaAIaNemGastaOLimite() {
        when(gemini.ativo()).thenReturn(false);

        assertEquals(AssistenteIaService.Situacao.DESATIVADO, perguntar().situacao());
        verify(limite, never()).consumir(any());
    }

    @Test
    void limiteDoDiaAtingido() {
        when(gemini.ativo()).thenReturn(true);
        when(limite.consumir(1L)).thenReturn(false);

        assertEquals(AssistenteIaService.Situacao.LIMITE_DO_DIA, perguntar().situacao());
        verify(gemini, never()).gerar(anyString(), any());
    }

    @Test
    void geminiForaDoArViraFalhaParaAsRegrasResponderem() {
        when(gemini.ativo()).thenReturn(true);
        when(limite.consumir(1L)).thenReturn(true);
        when(contexto.montar(any(), any(), any(), any(), any())).thenReturn("dados");
        when(gemini.gerar(anyString(), any())).thenReturn(Optional.empty());

        assertEquals(AssistenteIaService.Situacao.FALHOU, perguntar().situacao());
    }

    @Test
    void respondeComOsDadosDaPessoaNasInstrucoes() {
        when(gemini.ativo()).thenReturn(true);
        when(limite.consumir(1L)).thenReturn(true);
        when(contexto.montar(any(), any(), any(), any(), any())).thenReturn("Saldo atual: R$ 13.035,00");
        when(gemini.gerar(anyString(), any())).thenAnswer(chamada -> {
            String instrucoes = chamada.getArgument(0);
            assertTrue(instrucoes.endsWith("Saldo atual: R$ 13.035,00"));
            return Optional.of("* Você gastou **R$ 100,00**.");
        });

        AssistenteIaService.Resultado r = perguntar();

        assertEquals(AssistenteIaService.Situacao.RESPONDIDO, r.situacao());
        assertEquals("• Você gastou **R$ 100,00**.", r.texto());
    }

    // ---------------------------------------------------------
    // Título da conversa (primeira mensagem)
    // ---------------------------------------------------------

    @Test
    void separaALinhaDeTituloEmVariasFormas() {
        for (String primeira : List.of("TITULO: Gastos com mercado", "**Título:** Gastos com mercado",
                "# Título: \"Gastos com mercado\".", "  titulo : Gastos com mercado")) {
            String[] r = AssistenteIaService.separarTitulo(primeira + "\n\nVocê gastou R$ 100,00.");
            assertEquals("Gastos com mercado", r[0], primeira);
            assertEquals("Você gastou R$ 100,00.", r[1].trim(), primeira);
        }
    }

    @Test
    void semLinhaDeTituloARespostaFicaInteira() {
        String[] r = AssistenteIaService.separarTitulo("Você gastou R$ 100,00.\nTítulo: isto fica no texto");
        assertNull(r[0]);
        assertEquals("Você gastou R$ 100,00.\nTítulo: isto fica no texto", r[1]);
    }

    @Test
    void pedeOTituloSoNaPrimeiraMensagemENaoMostraALinha() {
        when(gemini.ativo()).thenReturn(true);
        when(limite.consumir(1L)).thenReturn(true);
        when(contexto.montar(any(), any(), any(), any(), any())).thenReturn("dados");
        when(gemini.gerar(anyString(), any())).thenAnswer(chamada -> {
            assertTrue(((String) chamada.getArgument(0)).contains("TÍTULO DA CONVERSA"));
            return Optional.of("TITULO: Gastos do mês\n\nVocê gastou **R$ 100,00**.");
        });

        AssistenteIaService.Resultado r = assistente.responder(
                1L, "token", null, "inicio", BigDecimal.ZERO, "Quanto gastei?", List.of(), true);

        assertEquals("Gastos do mês", r.titulo());
        assertEquals("Você gastou **R$ 100,00**.", r.texto());
    }

    @Test
    void semPedidoAsInstrucoesNaoFalamDeTitulo() {
        when(gemini.ativo()).thenReturn(true);
        when(limite.consumir(1L)).thenReturn(true);
        when(contexto.montar(any(), any(), any(), any(), any())).thenReturn("dados");
        when(gemini.gerar(anyString(), any())).thenAnswer(chamada -> {
            assertFalse(((String) chamada.getArgument(0)).contains("TÍTULO DA CONVERSA"));
            return Optional.of("Resposta.");
        });

        AssistenteIaService.Resultado r = perguntar();

        assertNull(r.titulo());
        assertEquals("Resposta.", r.texto());
    }
}
