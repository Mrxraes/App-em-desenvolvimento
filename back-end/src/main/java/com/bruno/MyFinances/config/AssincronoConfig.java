package com.bruno.MyFinances.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

/**
 * Liga os métodos @Async (tarefas em segundo plano).
 * Usado no aviso de "login realizado": o e-mail sai em outra thread e a
 * resposta ao app não espera o servidor de e-mail.
 * O Spring Boot já fornece o pool de threads (applicationTaskExecutor).
 */
@Configuration
@EnableAsync
public class AssincronoConfig {
}
