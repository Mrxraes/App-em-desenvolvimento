package com.bruno.MyFinances.config;

import java.net.UnknownHostException;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.Properties;

import org.springframework.boot.context.event.ApplicationEnvironmentPreparedEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.core.env.Environment;

/**
 * Diagnóstico da conexão com o banco, na subida do back-end.
 *
 * Quando o banco recusa a conexão, o Spring só mostra um erro genérico
 * ("Unable to determine Dialect without JDBC metadata") e a causa real fica
 * escondida no meio do log. Esta classe testa a conexão ANTES de o Spring começar
 * e escreve uma linha clara, começando com "BANCO:", dizendo o tipo do problema.
 *
 * Nunca escreve a senha nem a URL: só o tipo do problema.
 * Registrada em META-INF/spring.factories (roda antes da criação dos beans).
 */
public class VerificacaoBanco implements ApplicationListener<ApplicationEnvironmentPreparedEvent> {

    private static final String PREFIXO = "jdbc:postgresql://";

    @Override
    public void onApplicationEvent(ApplicationEnvironmentPreparedEvent event) {
        Environment env = event.getEnvironment();
        String url = env.getProperty("spring.datasource.url", "");
        String usuario = env.getProperty("spring.datasource.username", "");
        String senha = env.getProperty("spring.datasource.password", "");

        String problemaFormato = problemaDeFormato(url, usuario, senha);
        if (problemaFormato != null) {
            System.out.println("BANCO: configuração errada: " + problemaFormato);
            return; // não adianta tentar conectar
        }

        Properties props = new Properties();
        props.setProperty("user", usuario);
        props.setProperty("password", senha);
        props.setProperty("connectTimeout", "15");   // segundos
        props.setProperty("loginTimeout", "20");

        try (Connection c = DriverManager.getConnection(url, props)) {
            System.out.println("BANCO: conexão OK.");
        } catch (SQLException e) {
            System.out.println("BANCO: não conectou. Motivo: " + motivo(e));
        } catch (RuntimeException e) {
            System.out.println("BANCO: não conectou. Motivo: erro inesperado (" + e.getClass().getSimpleName() + ")");
        }
    }

    /** Erros que dá para ver sem conectar. Devolve null se o formato parece certo. */
    private static String problemaDeFormato(String url, String usuario, String senha) {
        if (url.isEmpty()) return "DB_URL está vazio.";
        if (!url.equals(url.trim())) return "DB_URL tem espaço no começo ou no fim.";
        if (url.matches("(?s).*\s.*")) return "DB_URL tem espaço ou quebra de linha no meio.";
        if (!url.startsWith(PREFIXO)) return "DB_URL não começa com \"" + PREFIXO + "\".";
        if (url.substring(PREFIXO.length()).contains("@"))
            return "DB_URL tem usuário/senha dentro (\"...@host\"). Tire essa parte: eles vão em DB_USER e DB_PASSWORD.";
        if (url.contains("channel_binding")) return "DB_URL tem \"channel_binding\". Deixe só ?sslmode=require.";
        if (usuario.isEmpty()) return "DB_USER está vazio.";
        if (!usuario.equals(usuario.trim())) return "DB_USER tem espaço no começo ou no fim.";
        if (senha.isEmpty()) return "DB_PASSWORD está vazio.";
        if (!senha.equals(senha.trim())) return "DB_PASSWORD tem espaço no começo ou no fim.";
        return null;
    }

    /** Traduz o erro do PostgreSQL para o tipo do problema (sem valores sensíveis). */
    private static String motivo(SQLException e) {
        String estado = e.getSQLState() == null ? "" : e.getSQLState();
        if (estado.equals("28P01") || estado.equals("28000"))
            return "usuário ou senha recusados pelo banco (confira DB_USER e DB_PASSWORD).";
        if (estado.equals("3D000"))
            return "o banco informado no fim do DB_URL não existe (no Neon costuma ser /neondb).";
        for (Throwable t = e; t != null; t = t.getCause()) {
            if (t instanceof UnknownHostException)
                return "servidor não encontrado: o host no DB_URL está errado.";
        }
        if (estado.startsWith("08"))
            return "não foi possível abrir a conexão (host, porta ou SSL). SQLState " + estado + ".";
        return "SQLState " + (estado.isEmpty() ? "?" : estado) + " (" + e.getClass().getSimpleName() + ").";
    }
}
