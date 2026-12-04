package com.bruno.MyFinances.config;

import java.nio.charset.StandardCharsets;

import org.springframework.beans.factory.annotation.Value;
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
    private final IpCliente ipCliente;
    private final boolean ativo;

    /**
     * app.limite-requisicoes.ativo (padrão true). Só deve ser false em TESTE DE CARGA local
     * (k6): no Docker Desktop todos os acessos chegam com o mesmo IP, e o limite barraria
     * o próprio teste. Em produção, nunca desligue.
     */
    public LimiteRequisicoesConfig(LimiteRequisicoesService limiteRequisicoes, IpCliente ipCliente,
            @Value("${app.limite-requisicoes.ativo:true}") boolean ativo) {
        this.limiteRequisicoes = limiteRequisicoes;
        this.ipCliente = ipCliente;
        this.ativo = ativo;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        if (!ativo) {
            System.out.println("ATENÇÃO: limite de requisições DESLIGADO (app.limite-requisicoes.ativo=false). Use só em teste de carga.");
            return;
        }
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
                    throws Exception {

                // Pré-checagem do CORS feita pelo navegador: não conta
                if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
                    return true;
                }

                LimiteRequisicoesService.Decisao decisao =
                        limiteRequisicoes.verificar(caminho(request), ipCliente.de(request));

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
        }).addPathPatterns("/api/**")
          // Ping do keep-alive e do health check da Render: chamado o tempo todo e não custa nada
          .excludePathPatterns("/api/ping");
    }

    private static String caminho(HttpServletRequest request) {
        String uri = request.getRequestURI();
        return uri.length() > 1 && uri.endsWith("/") ? uri.substring(0, uri.length() - 1) : uri;
    }
}
