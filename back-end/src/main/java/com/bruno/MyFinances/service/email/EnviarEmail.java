package com.bruno.MyFinances.service.email;


import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender; // conversa com o serviço SMTP --> Protocolo que transmita emails pela internet 
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;


@Service
public class EnviarEmail {

    private final JavaMailSender emailSender;

    public EnviarEmail(JavaMailSender estrutura) {
        this.emailSender = estrutura;
    }

    // Cada envio monta a SUA mensagem (antes era um campo compartilhado: com envios
    // simultâneos — inclusive os em segundo plano — um e-mail podia sair com os dados de outro).

    //
    //

    /**
     * Código de 6 dígitos do login. @Async: o /login responde sem esperar o
     * servidor de e-mail. Se falhar, vai para o log (a pessoa pode pedir reenvio).
     */
    @Async
    public void enviarEmailAutenticacao(String codigo, String email, String cadasOuLogin, String nome) {

        SimpleMailMessage mensagem = new SimpleMailMessage();
        mensagem.setTo(email);
        mensagem.setSubject("Seu código de verificação");
        mensagem.setText("Olá, " + nome + ", aqui segue seu código de verificação do seu email para a conclusão do seu " + cadasOuLogin + ": " + codigo
                + "\n\nO código vale por 10 minutos e só pode ser usado uma vez.");
        mensagem.setFrom("My Finances <myfinancesdoisfatores@gmail.com>"); /*O spring ja preenche automaticamente entao o set from, ah nao ser que eu faça a autenticação no servidor de protocolo e use outro email para enviar email ou queria deixar o nome mais bonito*/
        try {
            this.emailSender.send(mensagem);
        } catch (Exception e) {
            System.err.println("Falha ao enviar o código de login para " + email + ": " + e.getMessage());
        }
    }

    //
    //

    /**
     * Aviso de "login realizado" (dispositivo + IP). @Async: roda em segundo plano,
     * quem chama não espera o servidor de e-mail. Falhas vão para o log.
     */
    @Async
    public void enviarEntradaSucedida(String email, String cadasOuLogin, String nome, String dispositivo, String ip) {

        // INFORMAÇÕES PARA EMAIL - DATA
        LocalDateTime agora = LocalDateTime.now();
        DateTimeFormatter formatarDate = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss");
        String dataFormatada = agora.format(formatarDate);
        //
        SimpleMailMessage mensagem = new SimpleMailMessage();
        mensagem.setTo(email);
        mensagem.setSubject("Login realizado com sucesso no My Finances");
        mensagem.setText(
        "Olá, " + nome + "! Informamos que o acesso à sua conta no My Finances foi realizado com sucesso.\n\n" +
        "Caso tenha sido você, nenhuma ação adicional é necessária. Agora você pode acessar sua plataforma e gerenciar suas finanças com segurança.\n\n" +
        "Data e horário: " + dataFormatada + "\n" +
        "Dispositivo: " + dispositivo + "\n" +
        "Endereço IP: " + ip + "\n\n" +
        "Se você não reconhece esse acesso, recomendamos que altere sua senha imediatamente e entre em contato com nossa equipe de suporte.\n\n" +
        "Agradecemos por utilizar o My Finances.\n\n" +
        "Atenciosamente,\n" +
        "Equipe My Finances 💰"
        );
        mensagem.setFrom("My Finances <myfinancesdoisfatores@gmail.com>");
        try {
            this.emailSender.send(mensagem);
        } catch (Exception e) {
            // Em segundo plano não há quem receba a exceção: registra e segue.
            System.err.println("Falha ao enviar o aviso de login para " + email + ": " + e.getMessage());
        }
    }

    //
    //

    public boolean enviarEmailRecuperacaoSenha(String email, String nome, String link) {
        boolean envio;

        //            link = "myfinances://redefinir-senha?token=" + token;

        String linkHTML = "<a href=\"" + "http://192.168.15.6:8080/api/redirecionamentoRedefinition?token="+ link + "\">Redefinir Senha</a>" ;
        try {

            MimeMessage mensagem = emailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mensagem, true, "UTF-8");

            helper.setTo(email);
            helper.setSubject("Redefinição de senha | MyFinances");
            helper.setText(
            "Olá, " + nome + "!<br><br>" +
            "Recebemos uma solicitação para redefinir a senha da sua conta no MyFinances.<br><br>" +
                "Para criar uma nova senha, clique no botão abaixo: <br><br>" +
                linkHTML + "<br><br>" +
                "Por motivos de segurança, este link é temporário e poderá ser utilizado apenas uma vez.<br><br>" +
                "Se você não solicitou a redefinição de senha, pode ignorar este email. Sua senha atual permanecerá inalterada.<br><br>" +
            "Atenciosamente, <br>" +
            "Equipe My Finances 💰",
            true
            );
            helper.setFrom("My Finances <myfinancesdoisfatores@gmail.com>"); /*O spring ja preenche automaticamente entao o set from, ah nao ser que eu faça a autenticação no servidor de protocolo e use outro email para enviar email ou queria deixar o nome mais bonito*/
            envio = true;
        this.emailSender.send(mensagem);
        } catch (Exception e) {
            envio = false;
            e.printStackTrace();
        }
       return envio;
    }

    //
    //

    public boolean enviarEmailConfirmarEmail(String email, String nome, String token, String loginSucedido) {
        boolean envio;

        //            link = "myfinances://redefinir-senha?token=" + token;

        String linkHTML = "<a href=\"" + "http://192.168.15.6:8080/api/redirecionamentoConfirmMail?token="+ token + "&loginSucedido=" + loginSucedido + "\">Confirmar E-mail</a>" ;
        try {

            MimeMessage mensagem = emailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mensagem, true, "UTF-8");

            helper.setTo(email);
            helper.setSubject("Confirmar E-mail | MyFinances");
            helper.setText(
            "Olá " + nome + "!<br><br>" +
            "Recebemos uma solicitação para confirmar a sua conta no MyFinances.<br><br>" +
                "Para criar se tornar um usuário dos nossos serviços, clique no link abaixo: <br><br>" +
                linkHTML + "<br><br>" +
                "Por motivos de segurança, este link é temporário e poderá ser utilizado apenas uma vez.<br><br>" +
                "Se você não está tentando criar uma conta no MyFinances, pode ignorar este email. Nenhuma informação corre risco.<br><br>" +
            "Atenciosamente, <br>" +
            "Equipe My Finances 💰",
            true
            );
            helper.setFrom("My Finances <myfinancesdoisfatores@gmail.com>"); /*O spring ja preenche automaticamente entao o set from, ah nao ser que eu faça a autenticação no servidor de protocolo e use outro email para enviar email ou queria deixar o nome mais bonito*/
            this.emailSender.send(mensagem);
            envio = true; // só é sucesso depois que o servidor de e-mail aceitou a mensagem
        } catch (Exception e) {
            envio = false;
            e.printStackTrace();
        }
       return envio;
    }

    public void enviarEmailAlteracao(
        String codigo,
        String email,
        String campo,
        String nome
    ) throws MessagingException  {

    MimeMessage mensagem = emailSender.createMimeMessage();

    MimeMessageHelper helper = new MimeMessageHelper(
            mensagem,
            true,
            "UTF-8"
    );

    helper.setTo(email);
    helper.setSubject("Código de confirmação de alteração");

    helper.setText(
            "<html>" +
            "<body>" +
            "<p>Olá, " + nome + "!</p>" +
            "<p>Recebemos uma solicitação para alterar seus dados pessoais.</p>" +
            "<p>O campo solicitado foi: <strong>" + campo.toUpperCase() + "</strong>.</p>" +
            "<p>Para confirmar essa alteração, utilize o código abaixo:</p>" +
            "<h2>" + codigo + "</h2>" +
            "</body>" +
            "</html>",
            true
    );

    helper.setFrom("My Finances <myfinancesdoisfatores@gmail.com>");

    emailSender.send(mensagem);

    }

    // Código de 6 dígitos para confirmar a EXCLUSÃO DEFINITIVA da conta
    public void enviarEmailExclusaoConta(
        String codigo,
        String email,
        String nome
    ) throws MessagingException {

        MimeMessage mensagem = emailSender.createMimeMessage();

        MimeMessageHelper helper = new MimeMessageHelper(
                mensagem,
                true,
                "UTF-8"
        );

        // O nome pode vir do Google: escapa para não virar HTML no e-mail
        String nomeSeguro = HtmlUtils.htmlEscape(nome == null ? "" : nome);

        helper.setTo(email);
        helper.setSubject("Confirmação de exclusão de conta | MyFinances");

        helper.setText(
                "<html>" +
                "<body>" +
                "<p>Olá, " + nomeSeguro + "!</p>" +
                "<p>Recebemos uma solicitação para <strong>excluir definitivamente</strong> a sua conta do MyFinances.</p>" +
                "<p>Ao confirmar, serão apagados <strong>permanentemente</strong>: seus dados pessoais, todas as entradas, " +
                "todas as saídas, o histórico financeiro e as sessões de login. <strong>Não será possível recuperar nada.</strong></p>" +
                "<p>Se você realmente deseja continuar, utilize o código abaixo (válido por 10 minutos):</p>" +
                "<h2>" + codigo + "</h2>" +
                "<p>Se não foi você que pediu, ignore este e-mail e considere alterar sua senha. Sua conta continuará intacta.</p>" +
                "</body>" +
                "</html>",
                true
        );

        helper.setFrom("My Finances <myfinancesdoisfatores@gmail.com>");

        emailSender.send(mensagem);
    }
}


