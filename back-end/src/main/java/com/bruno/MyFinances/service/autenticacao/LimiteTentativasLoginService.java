package com.bruno.MyFinances.service.autenticacao;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Locale;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import com.bruno.MyFinances.models.autenticacao.TentativaLogin;
import com.bruno.MyFinances.models.autenticacao.TipoTentativaLogin;
import com.bruno.MyFinances.repository.autenticacao.TentativaLoginRepository;


/**
 * Limite de tentativas de login (proteção contra quem tenta adivinhar a senha ou o código).
 *
 * Regra, igual para as duas etapas e contada SEPARADAMENTE por tipo:
 *   SENHA  -> senha errada / e-mail que não corresponde (POST /api/login)
 *   CODIGO -> código de 6 dígitos errado (POST /api/validarEmail)
 * 5 falhas do mesmo tipo, do mesmo e-mail, dentro de 30 minutos → bloqueio de
 * 30 minutos, contados a partir da 5ª falha.
 *
 * - Enquanto está bloqueado, nada é conferido nem registrado (o prazo não aumenta).
 * - Acertar zera só as falhas daquele tipo: acertar a senha NÃO zera os erros de
 *   código (senão daria para alternar senha certa e códigos errados sem limite).
 * - Falhas ficam no banco (tabela tentativa_login): o bloqueio continua valendo
 *   mesmo se o servidor reiniciar.
 */
@Service
public class LimiteTentativasLoginService {

    public static final int MAXIMO_FALHAS = 5;
    public static final Duration JANELA = Duration.ofMinutes(30);   // período em que as falhas contam
    public static final Duration BLOQUEIO = Duration.ofMinutes(30); // espera depois da 5ª falha

    /** Situação do e-mail antes de tentar. */
    public record Situacao(boolean bloqueado, long minutosParaLiberar) {

        static final Situacao LIVRE = new Situacao(false, 0);

        /** Junta duas situações: vale o bloqueio mais longo. */
        Situacao ouMaisRestrita(Situacao outra) {
            return outra.minutosParaLiberar > this.minutosParaLiberar ? outra : this;
        }
    }

    private final TentativaLoginRepository repository;

    public LimiteTentativasLoginService(TentativaLoginRepository repository) {
        this.repository = repository;
    }

    /** O e-mail pode tentar esta etapa agora? */
    public Situacao verificar(String email, TipoTentativaLogin tipo) {
        String chave = normalizar(email);
        if (chave.isEmpty()) {
            return Situacao.LIVRE;
        }

        LocalDateTime agora = LocalDateTime.now();
        long falhas = repository.countByEmailAndTipoAndDataTentativaGreaterThanEqual(chave, tipo, agora.minus(JANELA));
        if (falhas < MAXIMO_FALHAS) {
            return Situacao.LIVRE;
        }

        LocalDateTime liberaEm = repository.findFirstByEmailAndTipoOrderByDataTentativaDesc(chave, tipo)
                .map(t -> t.getDataTentativa().plus(BLOQUEIO))
                .orElse(agora);

        if (!agora.isBefore(liberaEm)) {
            return Situacao.LIVRE;
        }

        // Arredonda para cima: "faltam 29 min e 10 s" vira 30 minutos
        long segundos = Duration.between(agora, liberaEm).getSeconds();
        return new Situacao(true, Math.max(1, (segundos + 59) / 60));
    }

    /**
     * Login com senha: bloqueado se a SENHA ou o CÓDIGO estiver bloqueado
     * (com o código bloqueado, não adianta pedir outro código por e-mail).
     */
    public Situacao verificarLogin(String email) {
        return verificar(email, TipoTentativaLogin.SENHA)
                .ouMaisRestrita(verificar(email, TipoTentativaLogin.CODIGO));
    }

    /**
     * Registra uma falha do tipo informado.
     * @return quantas tentativas ainda restam antes do bloqueio (0 = acabou de bloquear)
     */
    public int registrarFalha(String email, String ip, TipoTentativaLogin tipo) {
        String chave = normalizar(email);
        if (chave.isEmpty()) {
            return MAXIMO_FALHAS;
        }

        LocalDateTime agora = LocalDateTime.now().truncatedTo(ChronoUnit.MICROS);
        repository.save(new TentativaLogin(chave, ip, agora, tipo));

        long falhas = repository.countByEmailAndTipoAndDataTentativaGreaterThanEqual(chave, tipo, agora.minus(JANELA));
        return (int) Math.max(0, MAXIMO_FALHAS - falhas);
    }

    /** Acerto: zera as falhas daquele tipo para o e-mail. */
    public void limpar(String email, TipoTentativaLogin tipo) {
        String chave = normalizar(email);
        if (!chave.isEmpty()) {
            repository.apagarDoEmail(chave, tipo);
        }
    }

    /** Todo dia às 3h: apaga falhas com mais de 1 dia (já não influenciam nenhum bloqueio). */
    @Scheduled(cron = "0 0 3 * * *", zone = "America/Sao_Paulo")
    public void limparAntigas() {
        repository.apagarAnterioresA(LocalDateTime.now().minusDays(1));
    }

    /** Texto padrão para quem está bloqueado. */
    public static String mensagemBloqueio(long minutos) {
        return "Muitas tentativas sem sucesso. Por segurança, aguarde "
                + minutos + (minutos == 1 ? " minuto" : " minutos")
                + " para tentar novamente.";
    }

    /** Texto padrão de tentativas restantes. */
    public static String mensagemRestantes(int restantes) {
        return restantes == 1 ? "Resta 1 tentativa." : "Restam " + restantes + " tentativas.";
    }

    private static String normalizar(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }
}
