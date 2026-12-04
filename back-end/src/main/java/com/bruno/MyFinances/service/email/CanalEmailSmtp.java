package com.bruno.MyFinances.service.email;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.internet.MimeMessage;


/** Envio por SMTP (Gmail com senha de app). Padrão quando app.email.provedor não é informado. */
@Service
@ConditionalOnProperty(name = "app.email.provedor", havingValue = "smtp", matchIfMissing = true)
public class CanalEmailSmtp implements CanalEmail {

    private final JavaMailSender emailSender;
    private final String remetenteEmail;
    private final String remetenteNome;

    public CanalEmailSmtp(JavaMailSender emailSender,
            @Value("${app.email.remetente-email:${spring.mail.username:}}") String remetenteEmail,
            @Value("${app.email.remetente-nome:My Finances}") String remetenteNome) {
        this.emailSender = emailSender;
        this.remetenteEmail = remetenteEmail;
        this.remetenteNome = remetenteNome;
    }

    @Override
    public void enviar(String para, String assunto, String html, String texto) throws Exception {
        MimeMessage mensagem = emailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(mensagem, true, "UTF-8");
        helper.setTo(para);
        helper.setSubject(assunto);
        helper.setText(texto, html); // texto puro + HTML na mesma mensagem
        helper.setFrom(remetenteEmail, remetenteNome);
        emailSender.send(mensagem);
    }
}
