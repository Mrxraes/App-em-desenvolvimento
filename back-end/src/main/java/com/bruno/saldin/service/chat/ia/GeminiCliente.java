package com.bruno.saldin.service.chat.ia;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import com.fasterxml.jackson.databind.JsonNode;

/**
 * Chamada à API do Gemini (Google AI Studio):
 * POST https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent
 *
 * Só o back-end fala com o Google: a chave nunca vai para o app.
 *
 * Para quase sempre ter resposta, tenta em ordem:
 *   1. o modelo principal;
 *   2. o principal de novo, se ele recusou na hora por sobrecarga ou cota (503, 429, 500);
 *   3. o modelo reserva (mais leve).
 * Se tudo falhar devolve vazio, e o chat usa as respostas por regras.
 */
@Service
public class GeminiCliente {

    /** Uma mensagem da conversa: papel "user" (pessoa) ou "model" (assistente). */
    public record Turno(String papel, String texto) {}

    /**
     * Falha ao chamar o Gemini. {@code status}: código HTTP; 0 = sem resposta
     * (tempo esgotado, rede); -1 = resposta sem texto.
     */
    static class FalhaGemini extends RuntimeException {
        final int status;

        FalhaGemini(int status, String mensagem) {
            super(mensagem, null, false, false);
            this.status = status;
        }

        boolean valeTentarDeNovo() {
            return status == 429 || status == 500 || status == 503;
        }
    }

    private static final String URL_BASE = "https://generativelanguage.googleapis.com/v1beta";

    private final RestClient gemini;
    private final String chave;
    private final String modelo;
    private final String modeloReserva;
    private final String raciocinio;

    public GeminiCliente(
            @Value("${app.gemini.api-key:}") String chave,
            @Value("${app.gemini.modelo:gemini-3.5-flash}") String modelo,
            @Value("${app.gemini.modelo-reserva:gemini-3.5-flash-lite}") String modeloReserva,
            @Value("${app.gemini.raciocinio:minimal}") String raciocinio
    ) {
        // Resposta lenta não pode prender a pessoa: depois de 20 s, passa para o próximo modelo
        SimpleClientHttpRequestFactory tempos = new SimpleClientHttpRequestFactory();
        tempos.setConnectTimeout(Duration.ofSeconds(5));
        tempos.setReadTimeout(Duration.ofSeconds(20));

        this.gemini = RestClient.builder()
                .baseUrl(URL_BASE)
                .requestFactory(tempos)
                .build();
        this.chave = chave == null ? "" : chave.trim();
        this.modelo = modelo;
        this.modeloReserva = modeloReserva;
        this.raciocinio = raciocinio;
    }

    /** Há chave configurada? Sem ela o chat fica só com as regras. */
    public boolean ativo() {
        return !chave.isBlank();
    }

    /**
     * Gera a resposta para a conversa (a última mensagem é a pergunta atual).
     * Vazio quando todos os modelos falharam.
     */
    public Optional<String> gerar(String instrucoes, List<Turno> conversa) {
        if (!ativo() || conversa == null || conversa.isEmpty()) {
            return Optional.empty();
        }

        return comReserva(montarCorpo(instrucoes, conversa));
    }

    /**
     * Transcreve um áudio curto (pergunta falada no chat). O áudio vai só nesta
     * chamada, em base64, e não é guardado. Vazio quando todos os modelos falharam.
     */
    public Optional<String> transcrever(String instrucoes, String audioBase64, String tipoAudio) {
        if (!ativo() || audioBase64 == null || audioBase64.isBlank()) {
            return Optional.empty();
        }
        Map<String, Object> corpo = Map.of(
                "systemInstruction", Map.of("parts", List.of(Map.of("text", instrucoes))),
                "contents", List.of(Map.of(
                        "role", "user",
                        "parts", List.of(
                                Map.of("inlineData", Map.of("mimeType", tipoAudio, "data", audioBase64)),
                                Map.of("text", "Transcreva este áudio.")))),
                "generationConfig", Map.of(
                        "temperature", 0.0,
                        "maxOutputTokens", 1024,
                        "thinkingConfig", Map.of("thinkingLevel", raciocinio)));
        return comReserva(corpo);
    }

    /** Principal → principal de novo (se recusou na hora) → reserva. */
    private Optional<String> comReserva(Map<String, Object> corpo) {
        // 1. Principal
        try {
            return Optional.of(tentar(modelo, corpo));
        } catch (FalhaGemini falha) {
            avisar(modelo, falha.getMessage());

            // 2. Principal de novo, só se ele recusou na hora (sobrecarga/cota); tempo esgotado não repete
            if (falha.valeTentarDeNovo()) {
                pausar();
                try {
                    return Optional.of(tentar(modelo, corpo));
                } catch (FalhaGemini falhaDeNovo) {
                    avisar(modelo, falhaDeNovo.getMessage());
                }
            }
        }

        // 3. Reserva
        if (modeloReserva == null || modeloReserva.isBlank() || modeloReserva.equals(modelo)) {
            return Optional.empty();
        }
        try {
            return Optional.of(tentar(modeloReserva, corpo));
        } catch (FalhaGemini falha) {
            avisar(modeloReserva, falha.getMessage());
            return Optional.empty();
        }
    }

    /** Chama o modelo; resposta vazia também conta como falha. */
    private String tentar(String nomeModelo, Map<String, Object> corpo) {
        String texto = chamar(nomeModelo, corpo);
        if (texto == null || texto.isBlank()) {
            throw new FalhaGemini(-1, "resposta vazia");
        }
        return texto.trim();
    }

    /** Pausa curta antes de repetir (sobrecarga costuma passar em instantes). */
    void pausar() {
        try {
            Thread.sleep(800);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private Map<String, Object> montarCorpo(String instrucoes, List<Turno> conversa) {
        List<Map<String, Object>> conteudos = new ArrayList<>();
        for (Turno turno : conversa) {
            conteudos.add(Map.of(
                    "role", turno.papel(),
                    "parts", List.of(Map.of("text", turno.texto()))));
        }

        return Map.of(
                "systemInstruction", Map.of("parts", List.of(Map.of("text", instrucoes))),
                "contents", conteudos,
                "generationConfig", Map.of(
                        "temperature", 0.4,
                        "maxOutputTokens", 2048,
                        "thinkingConfig", Map.of("thinkingLevel", raciocinio)));
    }

    /** Uma chamada a um modelo. Devolve o texto da resposta (sem os "pensamentos"). */
    String chamar(String nomeModelo, Map<String, Object> corpo) {
        JsonNode resposta;
        try {
            resposta = gemini.post()
                    .uri("/models/{modelo}:generateContent", nomeModelo)
                    .header("x-goog-api-key", chave)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(corpo)
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientResponseException erro) {
            // Nunca registra o corpo da requisição (tem os dados da pessoa) nem a chave
            throw new FalhaGemini(erro.getStatusCode().value(), "HTTP " + erro.getStatusCode().value());
        } catch (RuntimeException erro) {
            throw new FalhaGemini(0, erro.getClass().getSimpleName());
        }

        return extrairTexto(resposta);
    }

    static String extrairTexto(JsonNode resposta) {
        if (resposta == null) {
            return null;
        }
        JsonNode partes = resposta.path("candidates").path(0).path("content").path("parts");
        StringBuilder texto = new StringBuilder();
        for (JsonNode parte : partes) {
            if (!parte.path("thought").asBoolean(false) && parte.hasNonNull("text")) {
                texto.append(parte.get("text").asText());
            }
        }
        return texto.toString();
    }

    private static void avisar(String nomeModelo, String motivo) {
        System.out.println("Gemini (" + nomeModelo + ") não respondeu: " + motivo);
    }
}
