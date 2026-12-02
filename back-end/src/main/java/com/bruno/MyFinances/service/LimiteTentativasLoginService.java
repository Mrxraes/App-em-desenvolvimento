package com.bruno.MyFinances.service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Locale;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import com.bruno.MyFinances.models.TentativaLogin;
import com.bruno.MyFinances.repository.TentativaLoginRepository;

/**
 * Limite de tentativas de login (proteção contra quem tenta adivinhar a senha).
 *
 * Regra: 5 tentativas que FALHARAM (senha errada / e-mail que não corresponde),
 * do mesmo e-mail, dentro de 30 minutos → aquele e-mail fica bloqueado por
 * 30 minutos, contados a partir da 5ª falha.
 *
 * - Enquanto está bloqueado, o login nem confere a senha (e nada é registrado,
 *   então o prazo não aumenta).
 * - Login com a senha certa zera as falhas do e-mail.
 * - Falhas ficam no banco (tabela tentativa_login): o bloqueio continua valendo
 *   mesmo se o servidor reiniciar.
 */
@Service
public class LimiteTentativasLoginService {

    public static final int MAXIMO_FALHAS = 5;
    public static final Duration JANELA = Duration.ofMinutes(30);   // período em que as falhas contam
    public static final Duration BLOQUEIO = Duration.ofMinutes(30); // espera depois da 5ª falha

    /** Situação do e-mail antes de tentar o login. */
    public record Situacao(boolean bloqueado, long minutosParaLiberar) {}

    private final TentativaLoginRepository repository;

    public LimiteTentativasLoginService(TentativaLoginRepository repository) {
        this.repository = repository;
    }

    /** O e-mail pode tentar o login agora? */
    public Situacao verificar(String email) {
        String chave = normalizar(email);
        if (chave.isEmpty()) {
            return new Situacao(false, 0);
        }

        LocalDateTime agora = LocalDateTime.now();
        long falhas = repository.countByEmailAndDataTentativaGreaterThanEqual(chave, agora.minus(JANELA));
        if (falhas < MAXIMO_FALHAS) {
            return new Situacao(false, 0);
        }

        LocalDateTime liberaEm = repository.findFirstByEmailOrderByDataTentativaDesc(chave)
                .map(t -> t.getDataTentativa().plus(BLOQUEIO))
                .orElse(agora);

        if (!agora.isBefore(liberaEm)) {
            return new Situacao(false, 0);
        }

        // Arredonda para cima: "faltam 29 min e 10 s" vira 30 minutos
        long segundos = Duration.between(agora, liberaEm).getSeconds();
        return new Situacao(true, Math.max(1, (segundos + 59) / 60));
    }

    /**
     * Registra uma falha.
     * @return quantas tentativas ainda restam antes do bloqueio (0 = acabou de bloquear)
     */
    public int registrarFalha(String email, String ip) {
        String chave = normalizar(email);
        if (chave.isEmpty()) {
            return MAXIMO_FALHAS;
        }

        LocalDateTime agora = LocalDateTime.now().truncatedTo(ChronoUnit.MICROS);
        repository.save(new TentativaLogin(chave, ip, agora));

        long falhas = repository.countByEmailAndDataTentativaGreaterThanEqual(chave, agora.minus(JANELA));
        return (int) Math.max(0, MAXIMO_FALHAS - falhas);
    }

    /** Senha certa: zera as falhas do e-mail. */
    public void limpar(String email) {
        String chave = normalizar(email);
        if (!chave.isEmpty()) {
            repository.apagarDoEmail(chave);
        }
    }

    /** Todo dia às 3h: apaga falhas com mais de 1 dia (já não influenciam nenhum bloqueio). */
    @Scheduled(cron = "0 0 3 * * *", zone = "America/Sao_Paulo")
    public void limparAntigas() {
        repository.apagarAnterioresA(LocalDateTime.now().minusDays(1));
    }

    private static String normalizar(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }
}
