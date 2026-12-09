package com.bruno.saldin.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.time.LocalDateTime;

import org.junit.jupiter.api.Test;
import org.springframework.http.converter.json.Jackson2ObjectMapperBuilder;

import com.fasterxml.jackson.databind.ObjectMapper;

/** Camada de horário: tudo o que chega vira horário de Brasília. */
class HorarioBrasiliaConfigTest {

    /** Mesmo mapper que o Spring monta para as requisições, com a camada aplicada. */
    private final ObjectMapper mapper = criarMapper();

    private static ObjectMapper criarMapper() {
        Jackson2ObjectMapperBuilder builder = new Jackson2ObjectMapperBuilder();
        new HorarioBrasiliaConfig().horarioDeBrasilia().customize(builder);
        return builder.build();
    }

    record Pedido(LocalDateTime data) {}

    private LocalDateTime ler(String json) throws Exception {
        return mapper.readValue(json, Pedido.class).data();
    }

    @Test
    void utcDoAppViraHorarioDeBrasilia() throws Exception {
        // O app envia o Date em UTC: 12:51Z = 09:51 em Brasília
        assertEquals(LocalDateTime.of(2026, 12, 9, 9, 51, 22, 923_000_000),
                ler("{\"data\":\"2026-12-09T12:51:22.923Z\"}"));
    }

    @Test
    void lancamentoDepoisDas21hContinuaNoMesmoDia() throws Exception {
        // 22h do dia 9 em Brasília = 01:00Z do dia 10
        assertEquals(LocalDateTime.of(2026, 12, 9, 22, 0), ler("{\"data\":\"2026-12-10T01:00:00.000Z\"}"));
    }

    @Test
    void ultimoDiaDoMesNaoViraOMesSeguinte() throws Exception {
        // 23h do dia 31/12 em Brasília = 02:00Z do dia 1/1
        assertEquals(LocalDateTime.of(2026, 12, 31, 23, 0), ler("{\"data\":\"2027-01-01T02:00:00Z\"}"));
    }

    @Test
    void comFusoExplicitoConverteOInstante() throws Exception {
        assertEquals(LocalDateTime.of(2026, 12, 9, 9, 0), ler("{\"data\":\"2026-12-09T10:00:00-02:00\"}"));
    }

    @Test
    void semFusoJaEhHorarioDeBrasilia() throws Exception {
        // Edição em Transações envia o horário local, sem "Z": fica como está
        assertEquals(LocalDateTime.of(2026, 12, 9, 9, 51, 22), ler("{\"data\":\"2026-12-09T09:51:22\"}"));
        assertEquals(LocalDateTime.of(2026, 12, 9, 9, 51, 22), ler("{\"data\":\"2026-12-09 09:51:22\"}"));
    }

    @Test
    void vazioOuNuloViraNulo() throws Exception {
        assertNull(ler("{\"data\":\"\"}"));
        assertNull(ler("{\"data\":null}"));
    }
}
