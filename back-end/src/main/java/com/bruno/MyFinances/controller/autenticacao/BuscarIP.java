package com.bruno.MyFinances.controller.autenticacao;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;


import jakarta.servlet.http.HttpServletRequest;
import com.bruno.MyFinances.dto.autenticacao.NotificarLoginRequest;
import com.bruno.MyFinances.service.autenticacao.NotificacaoLoginService;

/**
 * Identifica o dispositivo e o IP de um login e dispara o aviso por e-mail.
 *
 * POST /api/notificarLogin — chamado pela tela inicial do app logo após o login.
 * Responde 202 (Accepted) na hora: o e-mail é enviado em segundo plano.
 *
 * Aqui fica só o que é HTTP (IP e User-Agent da requisição);
 * a regra fica no NotificacaoLoginService.
 */
@RestController
@RequestMapping("/api")
public class BuscarIP {

    private final NotificacaoLoginService notificacaoLoginService;

    public BuscarIP(NotificacaoLoginService notificacaoLoginService) {
        this.notificacaoLoginService = notificacaoLoginService;
    }

    @PostMapping("/notificarLogin")
    public ResponseEntity<Void> notificarLogin(@RequestBody NotificarLoginRequest request,
                                               HttpServletRequest http) {
        notificacaoLoginService.notificar(request, ipDaRequisicao(http), http.getHeader("User-Agent"));
        return ResponseEntity.accepted().build();
    }

    /** IP real de quem chamou (considera proxy/túnel, que informa o IP original no X-Forwarded-For). */
    private static String ipDaRequisicao(HttpServletRequest http) {
        String encaminhado = http.getHeader("X-Forwarded-For");
        if (encaminhado != null && !encaminhado.isBlank()) {
            return encaminhado.split(",")[0].trim();
        }
        String ip = http.getRemoteAddr();
        // IPv6 de "localhost" fica mais legível como 127.0.0.1
        return "0:0:0:0:0:0:0:1".equals(ip) ? "127.0.0.1" : ip;
    }
}
