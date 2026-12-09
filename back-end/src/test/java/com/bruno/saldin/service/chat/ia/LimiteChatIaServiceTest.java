package com.bruno.saldin.service.chat.ia;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;

import com.bruno.saldin.repository.seguranca.LimiteRequisicoesRepository;

/** Limite diário de perguntas à IA por usuário. */
class LimiteChatIaServiceTest {

    private static final Long USUARIO = 7L;
    // 9/12 às 23h30 em Brasília = 10/12 02:30 UTC: o dia que vale é o de Brasília
    private static final Clock NOITE = Clock.fixed(Instant.parse("2026-12-10T02:30:00Z"), ZoneOffset.UTC);

    private final LimiteRequisicoesRepository redis = mock(LimiteRequisicoesRepository.class);

    @Test
    void ateOLimiteLiberaEDepoisBloqueia() {
        LimiteChatIaService limite = new LimiteChatIaService(redis, 30, NOITE);

        when(redis.somar(anyString(), any())).thenReturn(30L);
        assertTrue(limite.consumir(USUARIO));

        when(redis.somar(anyString(), any())).thenReturn(31L);
        assertFalse(limite.consumir(USUARIO));
    }

    @Test
    void contaPorUsuarioEPeloDiaDeBrasilia() {
        when(redis.somar(anyString(), any())).thenReturn(1L);

        new LimiteChatIaService(redis, 30, NOITE).consumir(USUARIO);

        verify(redis).somar(eq("limite:chat-ia:7:2026-12-09"), any());
    }

    @Test
    void semRedisContaNaMemoria() {
        when(redis.somar(anyString(), any())).thenThrow(new RuntimeException("Redis fora do ar"));
        LimiteChatIaService limite = new LimiteChatIaService(redis, 2, NOITE);

        assertTrue(limite.consumir(USUARIO));
        assertTrue(limite.consumir(USUARIO));
        assertFalse(limite.consumir(USUARIO));
        assertTrue(limite.consumir(8L)); // outro usuário tem o próprio limite
    }

    @Test
    void semUsuarioNaoUsaAIa() {
        assertFalse(new LimiteChatIaService(redis, 30, NOITE).consumir(null));
    }
}
