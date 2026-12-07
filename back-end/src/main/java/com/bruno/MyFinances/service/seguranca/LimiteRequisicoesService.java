package com.bruno.MyFinances.service.seguranca;

import java.time.Duration;
import java.util.Map;

import org.springframework.stereotype.Service;
import com.bruno.MyFinances.repository.seguranca.LimiteRequisicoesRepository;


/**
 * Limite de requisições por IP nas rotas sensíveis (rate limit).
 *
 * Protege contra:
 *  - envio em massa de e-mails (recuperação de senha, cadastro, reenvio de código);
 *  - tentativas repetidas de adivinhar códigos de 6 dígitos e senhas;
 *  - inundação geral da API.
 *
 * Contado no Redis: vale junto para os 3 backends. Se o Redis estiver fora do ar,
 * a requisição é LIBERADA (o app continua funcionando) e o login segue protegido
 * pelo limite por e-mail no banco (LimiteTentativasLoginService).
 */
@Service
public class LimiteRequisicoesService {

    /** Uma regra: no máximo "maximo" requisições por IP a cada "janela". */
    public record Regra(String nome, int maximo, Duration janela) {}

    /** Resultado da verificação. */
    public record Decisao(boolean permitido, long segundosParaLiberar) {
        static final Decisao LIVRE = new Decisao(true, 0);
    }

    private static final Duration MIN_15 = Duration.ofMinutes(15);

    /** Rotas sensíveis (caminho → regra). */
    private static final Map<String, Regra> REGRAS = Map.ofEntries(
            // Enviam e-mail: poucas por IP
            Map.entry("/api/socilitarRedefinicao", new Regra("recuperar-senha", 5, MIN_15)),
            Map.entry("/api/cadastro", new Regra("cadastro", 5, Duration.ofHours(1))),
            Map.entry("/api/confirmarCadastro", new Regra("confirmar-cadastro", 5, MIN_15)),
            Map.entry("/api/enviarEmailAutenticacao", new Regra("reenviar-codigo", 5, MIN_15)),
            Map.entry("/api/enviarCodigoAlteracao", new Regra("codigo-alteracao", 5, MIN_15)),
            Map.entry("/api/solicitarAlteracaoSenha", new Regra("codigo-senha", 5, MIN_15)),
            Map.entry("/api/solicitarExclusaoConta", new Regra("codigo-exclusao", 5, MIN_15)),

            // Conferem senha, token ou código de 6 dígitos: contra tentativa e erro
            Map.entry("/api/login", new Regra("login", 20, MIN_15)),
            Map.entry("/api/identificarLogin", new Regra("identificar-login", 20, MIN_15)),
            Map.entry("/api/validarEmail", new Regra("validar-codigo-login", 20, MIN_15)),
            Map.entry("/api/loginGoogle", new Regra("login-google", 20, MIN_15)),
            Map.entry("/api/loginGoogleSenha", new Regra("login-google-senha", 20, MIN_15)),
            Map.entry("/api/redefinirSenha", new Regra("redefinir-senha", 10, MIN_15)),
            Map.entry("/api/definirSenha", new Regra("definir-senha", 10, MIN_15)),
            Map.entry("/api/validarCodigoAlteracao", new Regra("validar-codigo-alteracao", 10, MIN_15)),
            Map.entry("/api/confirmarAlteracaoSenha", new Regra("validar-codigo-senha", 10, MIN_15)),
            Map.entry("/api/confirmarExclusaoConta", new Regra("validar-codigo-exclusao", 10, MIN_15)),
            Map.entry("/api/trocarCodigoLogin", new Regra("trocar-codigo-login", 10, MIN_15))
    );

    /** Toda a API: contra inundação (a Home faz ~8 chamadas; 300/min é folgado para uso normal). */
    private static final Regra GERAL = new Regra("geral", 300, Duration.ofMinutes(1));

    private final LimiteRequisicoesRepository repository;

    public LimiteRequisicoesService(LimiteRequisicoesRepository repository) {
        this.repository = repository;
    }

    /** Conta esta requisição e diz se ela pode seguir. */
    public Decisao verificar(String caminho, String ip) {
        try {
            Decisao geral = aplicar(GERAL, ip);
            if (!geral.permitido()) {
                return geral;
            }

            Regra regra = REGRAS.get(caminho);
            return regra == null ? Decisao.LIVRE : aplicar(regra, ip);

        } catch (RuntimeException erro) {
            // Redis indisponível: libera (disponibilidade) — ver comentário da classe
            System.out.println("Limite de requisições indisponível (Redis): " + erro.getClass().getSimpleName());
            return Decisao.LIVRE;
        }
    }

    private Decisao aplicar(Regra regra, String ip) {
        String chave = "limite:" + regra.nome() + ":" + ip;
        long total = repository.somar(chave, regra.janela());

        if (total <= regra.maximo()) {
            return Decisao.LIVRE;
        }
        return new Decisao(false, Math.max(1, repository.segundosRestantes(chave)));
    }

    /** Mensagem para o app (em minutos, arredondado para cima). */
    public static String mensagem(long segundos) {
        long minutos = Math.max(1, (segundos + 59) / 60);
        return "Muitas tentativas em pouco tempo. Por segurança, aguarde "
                + minutos + (minutos == 1 ? " minuto" : " minutos") + " e tente novamente.";
    }
}
