package com.bruno.saldin.service.chat;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Base64;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.bruno.saldin.dto.chat.TranscreverRequest;
import com.bruno.saldin.dto.chat.TranscreverResponse;
import com.bruno.saldin.repository.autenticacao.TokenLoginRepository;
import com.bruno.saldin.service.chat.ia.GeminiCliente;
import com.bruno.saldin.service.chat.ia.LimiteChatIaService;

/** Pergunta falada: validações, limite próprio e o texto que volta para a caixa. */
class TranscricaoServiceTest {

    private final TokenLoginRepository tokens = mock(TokenLoginRepository.class);
    private final GeminiCliente gemini = mock(GeminiCliente.class);
    private final LimiteChatIaService limite = mock(LimiteChatIaService.class);
    private final TranscricaoService servico = new TranscricaoService(tokens, gemini, limite);

    private static final String AUDIO = Base64.getEncoder().encodeToString(new byte[4096]);

    @BeforeEach
    void preparar() {
        when(tokens.getId("token")).thenReturn(1L);
        when(gemini.ativo()).thenReturn(true);
        when(limite.consumirTranscricao(1L)).thenReturn(true);
        when(limite.limiteTranscricoes()).thenReturn(30);
    }

    private static TranscreverRequest pedido(String audio, String tipo) {
        TranscreverRequest r = new TranscreverRequest();
        r.setToken("token");
        r.setAudioBase64(audio);
        r.setTipoAudio(tipo);
        return r;
    }

    @Test
    void transcreveEDevolveOTexto() {
        when(gemini.transcrever(anyString(), eq(AUDIO), eq("audio/webm")))
                .thenReturn(Optional.of("  Quanto eu gastei com mercado esse mês?  "));

        TranscreverResponse r = servico.transcrever(pedido(AUDIO, "audio/webm;codecs=opus"));

        assertTrue(r.sucesso());
        assertEquals("Quanto eu gastei com mercado esse mês?", r.texto());
    }

    @Test
    void m4aDoCelularViraAudioMp4() {
        assertEquals("audio/mp4", TranscricaoService.tipoAceito("audio/x-m4a"));
        assertEquals("audio/mp4", TranscricaoService.tipoAceito("audio/mp4"));
        assertNull(TranscricaoService.tipoAceito("video/mp4"));
        assertNull(TranscricaoService.tipoAceito(null));
    }

    @Test
    void semFalaVoltaComAviso() {
        when(gemini.transcrever(anyString(), any(), any())).thenReturn(Optional.of("[SEM_FALA]"));

        TranscreverResponse r = servico.transcrever(pedido(AUDIO, "audio/mp4"));

        assertFalse(r.sucesso());
        assertTrue(r.mensagem().contains("Não entendi"));
    }

    @Test
    void limiteDoDiaNaoChamaOGemini() {
        when(limite.consumirTranscricao(1L)).thenReturn(false);

        TranscreverResponse r = servico.transcrever(pedido(AUDIO, "audio/mp4"));

        assertFalse(r.sucesso());
        assertTrue(r.mensagem().contains("30 áudios"));
        verify(gemini, never()).transcrever(any(), any(), any());
    }

    @Test
    void recusaAudioInvalidoCurtoGrandeOuDeOutroTipoSemGastarOLimite() {
        String grande = Base64.getEncoder().encodeToString(new byte[TranscricaoService.TAMANHO_MAXIMO_BYTES + 1]);
        String curto = Base64.getEncoder().encodeToString(new byte[10]);

        assertFalse(servico.transcrever(pedido("isto não é base64!", "audio/mp4")).sucesso());
        assertFalse(servico.transcrever(pedido(curto, "audio/mp4")).sucesso());
        assertFalse(servico.transcrever(pedido(grande, "audio/mp4")).sucesso());
        assertFalse(servico.transcrever(pedido(AUDIO, "application/pdf")).sucesso());
        verify(limite, never()).consumirTranscricao(any());
    }

    @Test
    void semSessaoRecusa() {
        TranscreverRequest r = pedido(AUDIO, "audio/mp4");
        r.setToken("outro");

        assertFalse(servico.transcrever(r).sucesso());
        verify(gemini, never()).transcrever(any(), any(), any());
    }

    @Test
    void geminiForaDoArAvisa() {
        when(gemini.transcrever(anyString(), any(), any())).thenReturn(Optional.empty());

        TranscreverResponse r = servico.transcrever(pedido(AUDIO, "audio/mp4"));

        assertFalse(r.sucesso());
        assertTrue(r.mensagem().contains("Tente de novo"));
    }
}
