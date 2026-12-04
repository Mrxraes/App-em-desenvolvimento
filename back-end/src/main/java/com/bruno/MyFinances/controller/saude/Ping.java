package com.bruno.MyFinances.controller.saude;

import java.util.Map;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bruno.MyFinances.service.saude.PingService;

/**
 * GET /api/ping → {"status":"ok"}
 *
 * Usado por:
 *   - o "keep-alive" (UptimeRobot e/ou GitHub Actions a cada 10 min), que impede
 *     a Render de pôr o back-end para dormir após 15 min sem acesso;
 *   - o health check da própria Render (healthCheckPath no render.yaml).
 * Não exige login e não devolve nenhum dado de usuário.
 */
@RestController
@RequestMapping("/api")
public class Ping {

    private final PingService pingService;

    public Ping(PingService pingService) {
        this.pingService = pingService;
    }

    @GetMapping("/ping")
    public ResponseEntity<Map<String, String>> ping() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())   // nenhum cache no caminho: cada ping chega ao servidor
                .body(pingService.responder());
    }
}
