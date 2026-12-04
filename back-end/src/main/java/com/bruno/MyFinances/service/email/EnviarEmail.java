package com.bruno.MyFinances.service.email;


import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import jakarta.mail.MessagingException;


/**
 * Monta o conteúdo de cada e-mail do sistema. A entrega fica com o CanalEmail
 * (SMTP do Gmail na IDE, API do Brevo em produção), escolhido no .env.
 *
 * Cada envio monta a SUA mensagem em variáveis locais (nada compartilhado entre envios).
 * Nomes vindos do usuário/Google são escapados para não virarem HTML no e-mail.
 */
@Service
public class EnviarEmail {

    private static final String ASSINATURA_HTML = "Atenciosamente,<br>Equipe My Finances 💰";
    private static final String ASSINATURA_TEXTO = "Atenciosamente,\nEquipe My Finances 💰";

    private final CanalEmail canal;

    /** Endereço público do back-end, usado nos links dos e-mails (sem "/" no fim). */
    private final String urlBackend;

    public EnviarEmail(CanalEmail canal,
            @Value("${app.backend.url-publica:http://192.168.15.6:8080}") String urlBackend) {
        this.canal = canal;
        this.urlBackend = urlBackend.replaceAll("/+$", "");
    }

    /**
     * Código de 6 dígitos do login. @Async: o /login responde sem esperar o
     * servidor de e-mail. Se falhar, vai para o log (a pessoa pode pedir reenvio).
     */
    @Async
    public void enviarEmailAutenticacao(String codigo, String email, String cadasOuLogin, String nome) {
        String n = esc(nome);
        String html = "<p>Olá, " + n + "! Aqui segue o código de verificação do seu e-mail para a conclusão do seu "
                + esc(cadasOuLogin) + ":</p>"
                + "<h2>" + esc(codigo) + "</h2>"
                + "<p>O código vale por 10 minutos e só pode ser usado uma vez.</p>";
        String texto = "Olá, " + nome + "! Aqui segue o código de verificação do seu e-mail para a conclusão do seu "
                + cadasOuLogin + ": " + codigo
                + "\n\nO código vale por 10 minutos e só pode ser usado uma vez.";
        try {
            canal.enviar(email, "Seu código de verificação", html, texto);
        } catch (Exception e) {
            System.err.println("Falha ao enviar o código de login: " + e.getClass().getSimpleName());
        }
    }

    /**
     * Aviso de "login realizado" (dispositivo + IP). @Async: roda em segundo plano,
     * quem chama não espera o servidor de e-mail. Falhas vão para o log.
     */
    @Async
    public void enviarEntradaSucedida(String email, String cadasOuLogin, String nome, String dispositivo, String ip) {
        String data = LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss"));

        String html = "<p>Olá, " + esc(nome) + "! Informamos que o acesso à sua conta no My Finances foi realizado com sucesso.</p>"
                + "<p>Caso tenha sido você, nenhuma ação adicional é necessária. Agora você pode acessar sua plataforma e gerenciar suas finanças com segurança.</p>"
                + "<p><strong>Data e horário:</strong> " + esc(data) + "<br>"
                + "<strong>Dispositivo:</strong> " + esc(dispositivo) + "<br>"
                + "<strong>Endereço IP:</strong> " + esc(ip) + "</p>"
                + "<p>Se você não reconhece esse acesso, recomendamos que altere sua senha imediatamente e entre em contato com nossa equipe de suporte.</p>"
                + "<p>Agradecemos por utilizar o My Finances.</p>"
                + "<p>" + ASSINATURA_HTML + "</p>";
        String texto = "Olá, " + nome + "! Informamos que o acesso à sua conta no My Finances foi realizado com sucesso.\n\n"
                + "Caso tenha sido você, nenhuma ação adicional é necessária. Agora você pode acessar sua plataforma e gerenciar suas finanças com segurança.\n\n"
                + "Data e horário: " + data + "\n"
                + "Dispositivo: " + dispositivo + "\n"
                + "Endereço IP: " + ip + "\n\n"
                + "Se você não reconhece esse acesso, recomendamos que altere sua senha imediatamente e entre em contato com nossa equipe de suporte.\n\n"
                + "Agradecemos por utilizar o My Finances.\n\n"
                + ASSINATURA_TEXTO;
        try {
            canal.enviar(email, "Login realizado com sucesso no My Finances", html, texto);
        } catch (Exception e) {
            // Em segundo plano não há quem receba a exceção: registra e segue.
            System.err.println("Falha ao enviar o aviso de login: " + e.getClass().getSimpleName());
        }
    }

    public boolean enviarEmailRecuperacaoSenha(String email, String nome, String token) {
        String link = urlBackend + "/api/redirecionamentoRedefinition?token=" + url(token);

        String html = "<p>Olá, " + esc(nome) + "!</p>"
                + "<p>Recebemos uma solicitação para redefinir a senha da sua conta no MyFinances.</p>"
                + "<p>Para criar uma nova senha, clique no link abaixo:</p>"
                + "<p><a href=\"" + esc(link) + "\">Redefinir Senha</a></p>"
                + "<p>Por motivos de segurança, este link é temporário e poderá ser utilizado apenas uma vez.</p>"
                + "<p>Se você não solicitou a redefinição de senha, pode ignorar este email. Sua senha atual permanecerá inalterada.</p>"
                + "<p>" + ASSINATURA_HTML + "</p>";
        String texto = "Olá, " + nome + "!\n\n"
                + "Recebemos uma solicitação para redefinir a senha da sua conta no MyFinances.\n\n"
                + "Para criar uma nova senha, abra o link abaixo:\n" + link + "\n\n"
                + "Por motivos de segurança, este link é temporário e poderá ser utilizado apenas uma vez.\n\n"
                + "Se você não solicitou a redefinição de senha, pode ignorar este email. Sua senha atual permanecerá inalterada.\n\n"
                + ASSINATURA_TEXTO;
        return enviarComResultado(email, "Redefinição de senha | MyFinances", html, texto, "redefinição de senha");
    }

    public boolean enviarEmailConfirmarEmail(String email, String nome, String token, String loginSucedido) {
        String link = urlBackend + "/api/redirecionamentoConfirmMail?token=" + url(token)
                + "&loginSucedido=" + url(loginSucedido);

        String html = "<p>Olá " + esc(nome) + "!</p>"
                + "<p>Recebemos uma solicitação para confirmar a sua conta no MyFinances.</p>"
                + "<p>Para se tornar um usuário dos nossos serviços, clique no link abaixo:</p>"
                + "<p><a href=\"" + esc(link) + "\">Confirmar E-mail</a></p>"
                + "<p>Por motivos de segurança, este link é temporário e poderá ser utilizado apenas uma vez.</p>"
                + "<p>Se você não está tentando criar uma conta no MyFinances, pode ignorar este email. Nenhuma informação corre risco.</p>"
                + "<p>" + ASSINATURA_HTML + "</p>";
        String texto = "Olá " + nome + "!\n\n"
                + "Recebemos uma solicitação para confirmar a sua conta no MyFinances.\n\n"
                + "Para se tornar um usuário dos nossos serviços, abra o link abaixo:\n" + link + "\n\n"
                + "Por motivos de segurança, este link é temporário e poderá ser utilizado apenas uma vez.\n\n"
                + "Se você não está tentando criar uma conta no MyFinances, pode ignorar este email. Nenhuma informação corre risco.\n\n"
                + ASSINATURA_TEXTO;
        // só é sucesso depois que o provedor de e-mail aceitou a mensagem
        return enviarComResultado(email, "Confirmar E-mail | MyFinances", html, texto, "confirmação de e-mail");
    }

    public void enviarEmailAlteracao(String codigo, String email, String campo, String nome) throws MessagingException {
        String campoMaiusculo = campo == null ? "" : campo.toUpperCase();
        String html = "<p>Olá, " + esc(nome) + "!</p>"
                + "<p>Recebemos uma solicitação para alterar seus dados pessoais.</p>"
                + "<p>O campo solicitado foi: <strong>" + esc(campoMaiusculo) + "</strong>.</p>"
                + "<p>Para confirmar essa alteração, utilize o código abaixo:</p>"
                + "<h2>" + esc(codigo) + "</h2>";
        String texto = "Olá, " + nome + "!\n\n"
                + "Recebemos uma solicitação para alterar seus dados pessoais.\n"
                + "O campo solicitado foi: " + campoMaiusculo + ".\n\n"
                + "Para confirmar essa alteração, utilize o código: " + codigo;
        enviarOuFalhar(email, "Código de confirmação de alteração", html, texto);
    }

    // Código de 6 dígitos para confirmar a EXCLUSÃO DEFINITIVA da conta
    public void enviarEmailExclusaoConta(String codigo, String email, String nome) throws MessagingException {
        String html = "<p>Olá, " + esc(nome) + "!</p>"
                + "<p>Recebemos uma solicitação para <strong>excluir definitivamente</strong> a sua conta do MyFinances.</p>"
                + "<p>Ao confirmar, serão apagados <strong>permanentemente</strong>: seus dados pessoais, todas as entradas, "
                + "todas as saídas, o histórico financeiro e as sessões de login. <strong>Não será possível recuperar nada.</strong></p>"
                + "<p>Se você realmente deseja continuar, utilize o código abaixo (válido por 10 minutos):</p>"
                + "<h2>" + esc(codigo) + "</h2>"
                + "<p>Se não foi você que pediu, ignore este e-mail e considere alterar sua senha. Sua conta continuará intacta.</p>";
        String texto = "Olá, " + nome + "!\n\n"
                + "Recebemos uma solicitação para EXCLUIR DEFINITIVAMENTE a sua conta do MyFinances.\n\n"
                + "Ao confirmar, serão apagados permanentemente: seus dados pessoais, todas as entradas, todas as saídas, "
                + "o histórico financeiro e as sessões de login. Não será possível recuperar nada.\n\n"
                + "Se você realmente deseja continuar, utilize o código (válido por 10 minutos): " + codigo + "\n\n"
                + "Se não foi você que pediu, ignore este e-mail e considere alterar sua senha. Sua conta continuará intacta.";
        enviarOuFalhar(email, "Confirmação de exclusão de conta | MyFinances", html, texto);
    }

    // =====================================================
    // AUXILIARES
    // =====================================================

    private boolean enviarComResultado(String para, String assunto, String html, String texto, String tipo) {
        try {
            canal.enviar(para, assunto, html, texto);
            return true;
        } catch (Exception e) {
            System.err.println("Falha ao enviar o e-mail de " + tipo + ": " + e.getClass().getSimpleName());
            return false;
        }
    }

    /** Mantém o contrato antigo (MessagingException) para quem já trata esse erro. */
    private void enviarOuFalhar(String para, String assunto, String html, String texto) throws MessagingException {
        try {
            canal.enviar(para, assunto, html, texto);
        } catch (MessagingException e) {
            throw e;
        } catch (Exception e) {
            throw new MessagingException("Falha no envio do e-mail: " + e.getClass().getSimpleName(), e);
        }
    }

    private static String esc(String valor) {
        return HtmlUtils.htmlEscape(valor == null ? "" : valor);
    }

    private static String url(String valor) {
        return URLEncoder.encode(valor == null ? "" : valor, StandardCharsets.UTF_8);
    }
}
