package com.bruno.MyFinances.service.email;

import java.time.Duration;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;


/**
 * Envio pela API HTTPS do Brevo (https://api.brevo.com/v3/smtp/email).
 * Usado em produção: a nuvem pode bloquear SMTP, mas não a porta 443.
 *
 * Configuração (no .env do servidor):
 *   EMAIL_PROVEDOR=brevo
 *   BREVO_API_KEY=...            (painel do Brevo → SMTP & API → API Keys)
 *   EMAIL_REMETENTE=...          (precisa estar verificado no Brevo como "sender")
 */
@Service
@ConditionalOnProperty(name = "app.email.provedor", havingValue = "brevo")
public class CanalEmailBrevo implements CanalEmail {

    private final RestClient brevo;
    private final String remetenteEmail;
    private final String remetenteNome;

    public CanalEmailBrevo(
            @Value("${app.email.brevo.api-key}") String apiKey,
            @Value("${app.email.remetente-email}") String remetenteEmail,
            @Value("${app.email.remetente-nome:My Finances}") String remetenteNome) {

        if (apiKey == null || apiKey.isBlank() || remetenteEmail == null || remetenteEmail.isBlank()) {
            throw new IllegalStateException(
                    "app.email.provedor=brevo exige BREVO_API_KEY e EMAIL_REMETENTE no .env");
        }

        // Tempo máximo de espera: um provedor lento não pode prender a requisição
        SimpleClientHttpRequestFactory tempos = new SimpleClientHttpRequestFactory();
        tempos.setConnectTimeout(Duration.ofSeconds(5));
        tempos.setReadTimeout(Duration.ofSeconds(10));

        this.brevo = RestClient.builder()
                .baseUrl("https://api.brevo.com/v3")
                .requestFactory(tempos)
                .defaultHeader("api-key", apiKey)
                .build();
        this.remetenteEmail = remetenteEmail;
        this.remetenteNome = remetenteNome;
    }

    @Override
    public void enviar(String para, String assunto, String html, String texto) throws Exception {
        Map<String, Object> corpo = Map.of(
                "sender", Map.of("name", remetenteNome, "email", remetenteEmail),
                "to", List.of(Map.of("email", para)),
                "subject", assunto,
                "htmlContent", html,
                "textContent", texto);

        // Resposta diferente de 2xx vira exceção (RestClient), tratada por quem chamou
        brevo.post()
                .uri("/smtp/email")
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.APPLICATION_JSON)
                .body(corpo)
                .retrieve()
                .toBodilessEntity();
    }
}
