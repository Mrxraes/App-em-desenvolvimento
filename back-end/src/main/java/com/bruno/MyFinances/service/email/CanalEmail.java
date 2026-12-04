package com.bruno.MyFinances.service.email;

/**
 * COMO o e-mail sai do servidor. O EnviarEmail monta o conteúdo; o canal só entrega.
 *
 * Escolhido por app.email.provedor:
 *   smtp  (padrão) → Gmail com senha de app (desenvolvimento pela IDE)
 *   brevo          → API HTTPS do Brevo (produção: provedores de nuvem costumam
 *                    bloquear as portas SMTP; a API usa a porta 443)
 */
public interface CanalEmail {

    /**
     * Envia um e-mail. Lança exceção se o provedor recusar ou não responder,
     * para quem chamou decidir (mostrar erro ou só registrar no log).
     *
     * @param para   destinatário
     * @param assunto assunto
     * @param html   corpo em HTML
     * @param texto  mesmo conteúdo em texto puro (para leitores sem HTML)
     */
    void enviar(String para, String assunto, String html, String texto) throws Exception;
}
