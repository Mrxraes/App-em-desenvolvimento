package com.bruno.saldin.service.chat.ia;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.ObjectMapper;

/** Ordem de tentativas do Gemini, sem chamar o Google. */
class GeminiClienteTest {

    private static final String PRINCIPAL = "modelo-principal";
    private static final String RESERVA = "modelo-reserva";
    private static final List<GeminiCliente.Turno> PERGUNTA = List.of(new GeminiCliente.Turno("user", "Oi?"));

    private GeminiCliente cliente;

    @BeforeEach
    void preparar() {
        cliente = spy(new GeminiCliente("chave-de-teste", PRINCIPAL, RESERVA, "minimal"));
        doNothing().when(cliente).pausar();
    }

    private static GeminiCliente.FalhaGemini falha(int status) {
        return new GeminiCliente.FalhaGemini(status, "HTTP " + status);
    }

    @Test
    void principalRespondeENaoUsaOReserva() {
        doReturn("Resposta").when(cliente).chamar(eq(PRINCIPAL), any());

        assertEquals(Optional.of("Resposta"), cliente.gerar("instruções", PERGUNTA));
        verify(cliente, never()).chamar(eq(RESERVA), any());
    }

    @Test
    void sobrecargaNoPrincipalTentaDeNovoEResponde() {
        doThrow(falha(503)).doReturn("Na segunda").when(cliente).chamar(eq(PRINCIPAL), any());

        assertEquals(Optional.of("Na segunda"), cliente.gerar("instruções", PERGUNTA));
        verify(cliente, times(2)).chamar(eq(PRINCIPAL), any());
        verify(cliente, never()).chamar(eq(RESERVA), any());
    }

    @Test
    void principalSemCotaDuasVezesPassaParaOReserva() {
        doThrow(falha(429)).when(cliente).chamar(eq(PRINCIPAL), any());
        doReturn("Do reserva").when(cliente).chamar(eq(RESERVA), any());

        assertEquals(Optional.of("Do reserva"), cliente.gerar("instruções", PERGUNTA));
        verify(cliente, times(2)).chamar(eq(PRINCIPAL), any());
    }

    @Test
    void tempoEsgotadoNoPrincipalNaoRepeteEVaiDiretoAoReserva() {
        doThrow(falha(0)).when(cliente).chamar(eq(PRINCIPAL), any());
        doReturn("Do reserva").when(cliente).chamar(eq(RESERVA), any());

        assertEquals(Optional.of("Do reserva"), cliente.gerar("instruções", PERGUNTA));
        verify(cliente, times(1)).chamar(eq(PRINCIPAL), any());
    }

    @Test
    void respostaVaziaDoPrincipalVaiAoReserva() {
        doReturn("   ").when(cliente).chamar(eq(PRINCIPAL), any());
        doReturn("Do reserva").when(cliente).chamar(eq(RESERVA), any());

        assertEquals(Optional.of("Do reserva"), cliente.gerar("instruções", PERGUNTA));
        verify(cliente, times(1)).chamar(eq(PRINCIPAL), any());
    }

    @Test
    void tudoFalhandoDevolveVazio() {
        doThrow(falha(503)).when(cliente).chamar(anyString(), any());

        assertTrue(cliente.gerar("instruções", PERGUNTA).isEmpty());
    }

    @Test
    void semChaveNemTenta() {
        GeminiCliente semChave = spy(new GeminiCliente("  ", PRINCIPAL, RESERVA, "minimal"));

        assertTrue(semChave.gerar("instruções", PERGUNTA).isEmpty());
        verify(semChave, never()).chamar(anyString(), any());
    }

    @Test
    void textoIgnoraOsPensamentosDoModelo() throws Exception {
        String json = """
                {"candidates":[{"content":{"parts":[
                  {"text":"rascunho interno","thought":true},
                  {"text":"Resposta "},
                  {"text":"final"}
                ]}}]}
                """;

        assertEquals("Resposta final", GeminiCliente.extrairTexto(new ObjectMapper().readTree(json)));
    }
}
