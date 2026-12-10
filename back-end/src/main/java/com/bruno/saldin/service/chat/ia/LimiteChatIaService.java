package com.bruno.saldin.service.chat.ia;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.bruno.saldin.config.HorarioBrasiliaConfig;
import com.bruno.saldin.repository.seguranca.LimiteRequisicoesRepository;

/**
 * Quantas perguntas ao Gemini cada usuário pode fazer por dia (horário de Brasília).
 * Protege a cota da chave: uma pessoa não consegue gastar a cota de todos.
 * Passou do limite, o chat responde pelas regras até o dia seguinte.
 *
 * Conta no Redis (vale para todos os backends). Sem Redis — por exemplo, na Render
 * sem Redis configurado — conta na memória deste servidor, para o limite continuar valendo.
 */
@Service
public class LimiteChatIaService {

    private final LimiteRequisicoesRepository contador;
    private final int limiteDiario;
    private final int limiteTranscricoes;
    private final Clock relogio;

    /** Contagem na memória quando o Redis não responde (chave → total do dia). */
    private final Map<String, AtomicLong> naMemoria = new ConcurrentHashMap<>();

    @Autowired
    public LimiteChatIaService(
            LimiteRequisicoesRepository contador,
            @Value("${app.gemini.limite-diario:30}") int limiteDiario,
            @Value("${app.gemini.limite-transcricoes:30}") int limiteTranscricoes
    ) {
        this(contador, limiteDiario, limiteTranscricoes, Clock.systemUTC());
    }

    LimiteChatIaService(LimiteRequisicoesRepository contador, int limiteDiario, Clock relogio) {
        this(contador, limiteDiario, limiteDiario, relogio);
    }

    LimiteChatIaService(LimiteRequisicoesRepository contador, int limiteDiario, int limiteTranscricoes, Clock relogio) {
        this.contador = contador;
        this.limiteDiario = limiteDiario;
        this.limiteTranscricoes = limiteTranscricoes;
        this.relogio = relogio;
    }

    public int limiteDiario() {
        return limiteDiario;
    }

    public int limiteTranscricoes() {
        return limiteTranscricoes;
    }

    /** Conta esta pergunta e diz se ela ainda cabe no limite de hoje. */
    public boolean consumir(Long idUsuario) {
        return consumir("limite:chat-ia:", idUsuario, limiteDiario);
    }

    /** Conta este áudio (transcrição) e diz se ainda cabe no limite de hoje. Contagem separada das perguntas. */
    public boolean consumirTranscricao(Long idUsuario) {
        return consumir("limite:chat-audio:", idUsuario, limiteTranscricoes);
    }

    private boolean consumir(String prefixo, Long idUsuario, int limite) {
        if (idUsuario == null || limite <= 0) {
            return false;
        }

        String dia = LocalDate.now(relogio.withZone(HorarioBrasiliaConfig.FUSO_BRASILIA)).toString();
        String chave = prefixo + idUsuario + ":" + dia;

        long total;
        try {
            // Validade de 2 dias: sobra para a virada do dia, e a chave tem a data
            total = contador.somar(chave, Duration.ofDays(2));
        } catch (RuntimeException redisFora) {
            naMemoria.keySet().removeIf(k -> !k.endsWith(":" + dia)); // descarta os dias anteriores
            total = naMemoria.computeIfAbsent(chave, k -> new AtomicLong()).incrementAndGet();
        }

        return total <= limite;
    }
}
