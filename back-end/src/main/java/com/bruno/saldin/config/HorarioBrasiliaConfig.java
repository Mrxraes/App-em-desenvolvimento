package com.bruno.saldin.config;

import java.io.IOException;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;

import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.JsonToken;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.JsonDeserializer;
import com.fasterxml.jackson.datatype.jsr310.deser.LocalDateTimeDeserializer;

/**
 * Camada única de horário: TODA data com hora (LocalDateTime) que chega nas requisições
 * é convertida para o horário de Brasília antes de chegar aos services.
 *
 *   - com fuso ("2026-12-09T12:51:22.923Z" ou "...-03:00"): converte o instante para Brasília
 *     (é o que o app manda ao enviar um Date: JSON.stringify gera UTC com "Z");
 *   - sem fuso ("2026-12-09T09:51:22"): já é horário de Brasília (ex.: edição em Transações).
 *
 * Assim o banco grava sempre o horário de Brasília, independente de onde rodam
 * o servidor (Render) e o banco (Neon, na Virgínia). As colunas são TIMESTAMP sem fuso:
 * o banco guarda exatamente o valor recebido.
 */
@Configuration
public class HorarioBrasiliaConfig {

    public static final ZoneId FUSO_BRASILIA = ZoneId.of("America/Sao_Paulo");

    @Bean
    public Jackson2ObjectMapperBuilderCustomizer horarioDeBrasilia() {
        return builder -> builder.deserializerByType(LocalDateTime.class, new LeitorHorarioBrasilia());
    }

    /** Converte o texto recebido para LocalDateTime no horário de Brasília. */
    public static LocalDateTime paraBrasilia(String texto) {
        String valor = texto.trim();
        try {
            // Com fuso (Z ou ±hh:mm): mesmo instante, expresso em Brasília
            return OffsetDateTime.parse(valor).atZoneSameInstant(FUSO_BRASILIA).toLocalDateTime();
        } catch (DateTimeParseException semFuso) {
            // Sem fuso: já está no horário de Brasília. Aceita também "yyyy-MM-dd HH:mm:ss".
            return LocalDateTime.parse(valor.replace(' ', 'T'));
        }
    }

    static class LeitorHorarioBrasilia extends JsonDeserializer<LocalDateTime> {

        @Override
        public LocalDateTime deserialize(JsonParser p, DeserializationContext ctxt) throws IOException {
            if (p.hasToken(JsonToken.VALUE_STRING)) {
                String texto = p.getText();
                if (texto == null || texto.isBlank()) {
                    return null;
                }
                try {
                    return paraBrasilia(texto);
                } catch (DateTimeParseException e) {
                    return (LocalDateTime) ctxt.handleWeirdStringValue(LocalDateTime.class, texto,
                            "Data inválida: %s", e.getMessage());
                }
            }
            // Outros formatos (ex.: [2026,12,9,9,51]): comportamento padrão do Jackson
            return LocalDateTimeDeserializer.INSTANCE.deserialize(p, ctxt);
        }
    }
}
