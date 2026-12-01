package com.bruno.MyFinances.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Liga as tarefas agendadas (@Scheduled), como a atualização diária
 * das taxas de referência do Banco Central.
 */
@Configuration
@EnableScheduling
public class AgendamentoConfig {
}
