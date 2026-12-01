package com.bruno.MyFinances.config;

import java.util.Arrays;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * CORS: autoriza o app web (navegador) a chamar a API.
 *
 * O navegador só deixa uma página chamar um servidor de outra origem
 * (protocolo + endereço + porta) se o servidor autorizar. O app web do Expo roda,
 * por exemplo, em http://localhost:8081 e a API em :8080 — origens diferentes.
 * O app no celular não passa por essa regra (ela só existe em navegadores).
 *
 * Boas práticas aplicadas:
 * - Lista explícita de origens (nunca "*"), configurável sem mexer no código.
 * - Só os métodos e cabeçalhos que a API usa.
 * - Sem credenciais (cookies), pois a autenticação vai no corpo da requisição.
 * - Cache do "preflight" (OPTIONS) por 1 hora, para não repetir a checagem a cada chamada.
 *
 * Para liberar outra origem (ex.: o site publicado), defina no application.properties:
 *   app.cors.origens-permitidas=http://localhost:8081,https://meusite.com
 */
@Configuration
public class CorsConfig implements WebMvcConfigurer {

    private final String[] origensPermitidas;

    public CorsConfig(
            @Value("${app.cors.origens-permitidas:http://localhost:8081,http://127.0.0.1:8081,http://192.168.15.6:8081}")
            String origens) {
        this.origensPermitidas = Arrays.stream(origens.split(","))
                .map(String::trim)
                .filter(origem -> !origem.isEmpty())
                .toArray(String[]::new);
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins(origensPermitidas)
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("Content-Type", "Accept", "Authorization")
                .allowCredentials(false)
                .maxAge(3600);
    }
}
