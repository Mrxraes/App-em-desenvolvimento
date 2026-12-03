package com.bruno.MyFinances.config;

import java.nio.charset.StandardCharsets;

import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import com.bruno.MyFinances.service.seguranca.LimiteRequisicoesService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;


/**
 * Aplica o limite de requisições (LimiteRequisicoesService) antes de qualquer controller da API.
 * Passou do limite → HTTP 429 (Too Many Requests), com o tempo de espera no cabeçalho Retry-After.
 * Nenhum controller precisou mudar.
 */
@Configuration
public class LimiteRequisicoesConfig implements WebMvcConfigurer {

    private final LimiteRequisicoesService limiteRequisicoes;

    public LimiteRequisicoesConfig(LimiteRequisicoesService limiteRequisicoes) {
        this.limiteRequisicoes = limiteRequisicoes;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
                    throws Exception {

                // Pré-checagem do CORS feita pelo navegador: não conta
                if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
                    return true;
                }

                LimiteRequisicoesService.Decisao decisao =
                        limiteRequisicoes.verificar(caminho(request), ipDoCliente(request));

                if (decisao.permitido()) {
                    return true;
                }

                response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
                response.setHeader("Retry-After", String.valueOf(decisao.segundosParaLiberar()));
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                response.setCharacterEncoding(StandardCharsets.UTF_8.name());
                response.getWriter().write("{\"sucesso\":false,\"mensagem\":\""
                        + LimiteRequisicoesService.mensagem(decisao.segundosParaLiberar()) + "\"}");
                return false;
            }
        }).addPathPatterns("/api/**");
    }

    private static String caminho(HttpServletRequest request) {
        String uri = request.getRequestURI();
        return uri.length() > 1 && uri.endsWith("/") ? uri.substring(0, uri.length() - 1) : uri;
    }

    /**
     * IP de quem chamou. Atrás do Nginx vale o X-Real-IP, que o próprio Nginx preenche
     * com o endereço da conexão (o cliente não consegue forjar). O X-Forwarded-For NÃO
     * é usado aqui: o cliente pode inventar valores nele para escapar do limite.
     * Rodando pela IDE (sem Nginx), vale o endereço da conexão.
     */
    private static String ipDoCliente(HttpServletRequest request) {
        String realIp = request.getHeader("X-Real-IP");
        String ip = realIp != null && !realIp.isBlank() ? realIp.trim() : request.getRemoteAddr();
        // Só caracteres de IP (v4/v6), no máximo 45: evita chaves estranhas no Redis
        String limpo = ip.replaceAll("[^0-9a-fA-F:.]", "");
        return limpo.length() > 45 ? limpo.substring(0, 45) : limpo;
    }
}
