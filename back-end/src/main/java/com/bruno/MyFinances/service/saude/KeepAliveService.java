package com.bruno.MyFinances.service.saude;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/**
 * KEEP-ALIVE: impede que a Render ponha o back-end para dormir.
 *
 * No plano grátis, a Render desliga o serviço depois de 15 min sem requisições
 * vindas de fora, e religar leva alguns minutos. A cada 10 min (app.keep-alive.intervalo)
 * este agendamento chama GET {URL pública}/api/ping. A chamada sai pela internet e volta
 * pelo proxy da Render, então conta como acesso externo (um ping em localhost não contaria).
 *
 * Só liga quando há URL pública (app.keep-alive.url). Na Render ela vem sozinha da
 * variável RENDER_EXTERNAL_URL; local e no Docker fica vazia, e nada é chamado.
 *
 * O /api/ping não consulta o banco: o Neon continua podendo desligar quando ninguém usa o app.
 */
@Service
public class KeepAliveService {

    private final String url;
    private final RestClient cliente;

    public KeepAliveService(@Value("${app.keep-alive.url:}") String urlPublica) {
        String base = urlPublica == null ? "" : urlPublica.trim();
        while (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        this.url = base.isEmpty() ? "" : base + "/api/ping";

        SimpleClientHttpRequestFactory tempos = new SimpleClientHttpRequestFactory();
        tempos.setConnectTimeout(Duration.ofSeconds(10));
        tempos.setReadTimeout(Duration.ofSeconds(30));
        this.cliente = RestClient.builder().requestFactory(tempos).build();

        if (!this.url.isEmpty()) {
            System.out.println("Keep-alive ligado: ping em " + this.url);
        }
    }

    @Scheduled(initialDelayString = "${app.keep-alive.intervalo:600000}",
               fixedDelayString = "${app.keep-alive.intervalo:600000}")
    public void pingar() {
        if (url.isEmpty()) {
            return;
        }
        try {
            cliente.get().uri(url).retrieve().toBodilessEntity();
        } catch (Exception e) {
            // Uma falha isolada não é grave: o próximo ping é daqui a 10 min (antes dos 15 da Render)
            System.out.println("Keep-alive: falha no ping (" + e.getClass().getSimpleName() + ")");
        }
    }
}
