package com.bruno.MyFinances.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import jakarta.servlet.http.HttpServletRequest;

/**
 * Descobre o IP de quem chamou. Único lugar do back-end que faz isso
 * (limite de requisições, tentativas de login e aviso de login usam este).
 *
 * O cabeçalho lido depende de onde o back-end roda (app.ip-cliente.cabecalho):
 *   - X-Real-IP (padrão): atrás do Nginx (local) ou do Caddy (VM). O próprio proxy
 *     preenche com o endereço da conexão, então o cliente não consegue forjar.
 *   - X-Forwarded-For: na Render, que não envia X-Real-IP. Vale o PRIMEIRO endereço
 *     da lista, que é o cliente original.
 * Sem o cabeçalho (rodando pela IDE), vale o endereço da conexão.
 */
@Component
public class IpCliente {

    private final String cabecalho;

    public IpCliente(@Value("${app.ip-cliente.cabecalho:X-Real-IP}") String cabecalho) {
        this.cabecalho = cabecalho == null || cabecalho.isBlank() ? "X-Real-IP" : cabecalho.trim();
    }

    public String de(HttpServletRequest request) {
        String valor = request.getHeader(cabecalho);
        String ip = valor != null && !valor.isBlank()
                ? valor.split(",")[0].trim()     // X-Forwarded-For: "cliente, proxy1, proxy2"
                : request.getRemoteAddr();

        // IPv6 de "localhost" fica mais legível como 127.0.0.1
        if ("0:0:0:0:0:0:0:1".equals(ip) || "::1".equals(ip)) {
            ip = "127.0.0.1";
        }
        // Só caracteres de IP (v4/v6), no máximo 45: evita chaves estranhas no Redis e no banco
        String limpo = ip == null ? "" : ip.replaceAll("[^0-9a-fA-F:.]", "");
        return limpo.length() > 45 ? limpo.substring(0, 45) : limpo;
    }
}
