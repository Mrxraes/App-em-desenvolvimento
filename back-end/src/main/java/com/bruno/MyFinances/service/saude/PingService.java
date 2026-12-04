package com.bruno.MyFinances.service.saude;

import java.util.Map;

import org.springframework.stereotype.Service;

/**
 * Resposta do "ping" que mantém o back-end acordado na Render.
 *
 * De propósito NÃO consulta o banco nem o Redis: o Neon (plano grátis) desliga
 * sozinho quando fica sem uso e só gasta horas de processamento quando alguém
 * consulta. Um ping que fizesse SELECT manteria o banco ligado 24 h por dia.
 */
@Service
public class PingService {

    private static final Map<String, String> OK = Map.of("status", "ok");

    public Map<String, String> responder() {
        return OK;
    }
}
