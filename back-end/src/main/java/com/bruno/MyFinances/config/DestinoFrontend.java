package com.bruno.MyFinances.config;

import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import jakarta.servlet.http.HttpServletRequest;

/**
 * Decide para onde mandar o usuário depois que ele clica num link do e-mail
 * (confirmação de cadastro e redefinição de senha).
 *
 * O link é aberto no navegador de quem clicou. Pelo User-Agent sabemos o dispositivo:
 * - Celular (Android, iPhone, iPad...) → app (deep link do Expo).
 * - Computador                          → versão web do MyFinances.
 *
 * Os endereços podem ser trocados no application.properties, sem mexer no código:
 *   app.frontend.url-app=exp://192.168.15.6:8081/--
 *   app.frontend.url-web=http://localhost:8081
 */
@Component
public class DestinoFrontend {

    private static final Pattern CELULAR =
            Pattern.compile("android|iphone|ipad|ipod|mobile", Pattern.CASE_INSENSITIVE);

    private final String urlApp;
    private final String urlWeb;

    public DestinoFrontend(
            @Value("${app.frontend.url-app:exp://192.168.15.6:8081/--}") String urlApp,
            @Value("${app.frontend.url-web:http://localhost:8081}") String urlWeb) {
        this.urlApp = semBarraNoFim(urlApp);
        this.urlWeb = semBarraNoFim(urlWeb);

        // Diagnóstico: mostra no log os endereços em uso (entre colchetes, para
        // aparecer qualquer caractere sobrando). Não são dados sensíveis.
        System.out.println("Links do e-mail -> web: [" + this.urlWeb + "] | app: [" + this.urlApp + "]");
    }

    /** true se o link foi aberto num celular ou tablet. */
    public boolean ehCelular(HttpServletRequest request) {
        String userAgent = request.getHeader("User-Agent");
        return userAgent != null && CELULAR.matcher(userAgent).find();
    }

    /**
     * Monta o redirecionamento para a tela certa.
     * @param caminho caminho da tela com a query, ex.: "/login?sucessoCadastro=true"
     */
    public String redirecionar(HttpServletRequest request, String caminho) {
        String base = ehCelular(request) ? urlApp : urlWeb;
        return "redirect:" + base + caminho;
    }

    // URL nunca tem espaço: remove QUALQUER espaço (inclusive invisíveis, como o
    // espaço "não separável"), em qualquer posição. Um espaço virava "%20" no link.
    private static String semBarraNoFim(String url) {
        String limpa = url == null ? "" : url.replaceAll("[\\s\\p{Z}\\u200B\\uFEFF]", "");
        return limpa.endsWith("/") ? limpa.substring(0, limpa.length() - 1) : limpa;
    }
}
