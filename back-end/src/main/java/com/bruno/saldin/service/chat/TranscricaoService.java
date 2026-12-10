package com.bruno.saldin.service.chat;

import java.util.Base64;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Service;

import com.bruno.saldin.dto.chat.TranscreverRequest;
import com.bruno.saldin.dto.chat.TranscreverResponse;
import com.bruno.saldin.repository.autenticacao.TokenLoginRepository;
import com.bruno.saldin.service.chat.ia.GeminiCliente;
import com.bruno.saldin.service.chat.ia.LimiteChatIaService;

/**
 * Pergunta falada no chat: o Gemini transcreve o áudio e o texto volta para a
 * caixa de mensagem do app (a pessoa confere antes de enviar).
 *
 * • O áudio só passa por aqui a caminho do Gemini: não é salvo em lugar nenhum.
 * • Até 1 minuto (o app para a gravação sozinho); aqui o limite é pelo tamanho do arquivo.
 * • Limite diário próprio (app.gemini.limite-transcricoes), separado das perguntas escritas.
 */
@Service
public class TranscricaoService {

    /** 1 minuto em AAC (celular) fica perto de 1 MB; 3 MB deixa folga para outros formatos. */
    static final int TAMANHO_MAXIMO_BYTES = 3 * 1024 * 1024;
    /** Menos que isso não tem fala (toque acidental no microfone). */
    static final int TAMANHO_MINIMO_BYTES = 1024;
    /** Mesmo limite de uma mensagem escrita. */
    static final int TAMANHO_MAXIMO_TEXTO = 500;

    static final String SEM_FALA = "[SEM_FALA]";

    /** Tipos aceitos → o nome que o Gemini entende. */
    private static final Map<String, String> TIPOS = Map.ofEntries(
            Map.entry("audio/mp4", "audio/mp4"),
            Map.entry("audio/m4a", "audio/mp4"),
            Map.entry("audio/x-m4a", "audio/mp4"),
            Map.entry("audio/aac", "audio/aac"),
            Map.entry("audio/webm", "audio/webm"),
            Map.entry("audio/ogg", "audio/ogg"),
            Map.entry("audio/mpeg", "audio/mp3"),
            Map.entry("audio/mp3", "audio/mp3"),
            Map.entry("audio/wav", "audio/wav"),
            Map.entry("audio/x-wav", "audio/wav"),
            Map.entry("audio/flac", "audio/flac"));

    static final String INSTRUCOES = """
            Você transcreve áudios curtos em que uma pessoa faz uma pergunta ao assistente financeiro
            do aplicativo Saldin.
            • Escreva exatamente o que a pessoa disse, em português do Brasil, com pontuação correta.
            • Não responda à pergunta, não comente, não resuma e não acrescente nada.
            • Valores em dinheiro no formato brasileiro (R$ 1.234,56) quando forem ditos.
            • Se não houver fala que dê para entender, responda exatamente: [SEM_FALA]
            """;

    private final TokenLoginRepository tokenLoginRepositorio;
    private final GeminiCliente gemini;
    private final LimiteChatIaService limite;

    public TranscricaoService(
            TokenLoginRepository tokenLoginRepositorio,
            GeminiCliente gemini,
            LimiteChatIaService limite
    ) {
        this.tokenLoginRepositorio = tokenLoginRepositorio;
        this.gemini = gemini;
        this.limite = limite;
    }

    public TranscreverResponse transcrever(TranscreverRequest request) {
        Long idUsuario = usuarioDoToken(request);
        if (idUsuario == null) {
            return TranscreverResponse.falha(HistoricoConversasService.SEM_SESSAO);
        }

        String tipo = tipoAceito(request.getTipoAudio());
        if (tipo == null) {
            return TranscreverResponse.falha("Formato de áudio não suportado. Atualize o app e tente de novo.");
        }

        String audio = request.getAudioBase64() == null ? "" : request.getAudioBase64().trim();
        int tamanho;
        try {
            tamanho = Base64.getDecoder().decode(audio).length;
        } catch (IllegalArgumentException e) {
            return TranscreverResponse.falha("Não foi possível ler o áudio. Grave de novo.");
        }
        if (tamanho < TAMANHO_MINIMO_BYTES) {
            return TranscreverResponse.falha("O áudio ficou muito curto. Segure um pouco mais e fale a sua pergunta.");
        }
        if (tamanho > TAMANHO_MAXIMO_BYTES) {
            return TranscreverResponse.falha("O áudio passou de 1 minuto. Grave uma pergunta mais curta.");
        }

        if (!gemini.ativo()) {
            return TranscreverResponse.falha("O áudio não está disponível agora. Escreva a sua pergunta.");
        }
        if (!limite.consumirTranscricao(idUsuario)) {
            return TranscreverResponse.falha("Você já enviou os " + limite.limiteTranscricoes()
                    + " áudios de hoje. Amanhã o áudio volta; até lá, escreva a sua pergunta.");
        }

        Optional<String> resposta;
        try {
            resposta = gemini.transcrever(INSTRUCOES, audio, tipo);
        } catch (RuntimeException erro) {
            System.out.println("Transcrição: falha (" + erro.getClass().getSimpleName() + ")");
            resposta = Optional.empty();
        }
        if (resposta.isEmpty()) {
            return TranscreverResponse.falha("Não consegui ouvir o áudio agora. Tente de novo em instantes ou escreva a sua pergunta.");
        }

        String texto = limpar(resposta.get());
        if (texto.isEmpty() || texto.contains(SEM_FALA)) {
            return TranscreverResponse.falha("Não entendi o áudio. Tente falar de novo, mais perto do microfone.");
        }
        return new TranscreverResponse(true, null, texto);
    }

    /** "audio/webm;codecs=opus" → "audio/webm"; tipo fora da lista → null. */
    static String tipoAceito(String tipoAudio) {
        if (tipoAudio == null) {
            return null;
        }
        String base = tipoAudio.split(";")[0].trim().toLowerCase(Locale.ROOT);
        return TIPOS.get(base);
    }

    /** Tira aspas/espaços sobrando e corta no tamanho de uma mensagem. */
    static String limpar(String texto) {
        String t = texto.replace("\r\n", "\n").replaceAll("[ \\t]+", " ").trim();
        if (t.length() >= 2 && t.startsWith("\"") && t.endsWith("\"")) {
            t = t.substring(1, t.length() - 1).trim();
        }
        return t.length() > TAMANHO_MAXIMO_TEXTO ? t.substring(0, TAMANHO_MAXIMO_TEXTO).trim() : t;
    }

    private Long usuarioDoToken(TranscreverRequest request) {
        if (request == null || request.getToken() == null || request.getToken().isBlank()) {
            return null;
        }
        try {
            return tokenLoginRepositorio.getId(request.getToken());
        } catch (RuntimeException e) {
            return null;
        }
    }
}
