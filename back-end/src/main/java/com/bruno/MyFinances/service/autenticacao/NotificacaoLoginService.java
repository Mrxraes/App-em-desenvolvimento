package com.bruno.MyFinances.service.autenticacao;

import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Service;
import com.bruno.MyFinances.dto.autenticacao.NotificarLoginRequest;
import com.bruno.MyFinances.repository.autenticacao.TokenLoginRepository;
import com.bruno.MyFinances.repository.usuario.UsuarioRepository;
import com.bruno.MyFinances.service.email.EnviarEmail;


/**
 * Aviso por e-mail de "login realizado", com o dispositivo e o IP do acesso.
 *
 * Chamado pela tela inicial do app logo depois do login (POST /api/notificarLogin).
 * O e-mail é enviado em segundo plano (EnviarEmail.enviarEntradaSucedida é @Async):
 * este método só monta os dados e retorna na hora.
 */
@Service
public class NotificacaoLoginService {

    private static final int TAMANHO_MAXIMO = 80;

    // Sessões (tokens) que já geraram o aviso: um login = um e-mail,
    // mesmo que a tela inicial chame de novo. (Some ao reiniciar o servidor.)
    private final Set<String> sessoesNotificadas = ConcurrentHashMap.newKeySet();

    private final Token tokenService;
    private final TokenLoginRepository tokenLoginRepository;
    private final UsuarioRepository usuarioRepository;
    private final EnviarEmail enviarEmail;

    public NotificacaoLoginService(Token tokenService,
                                   TokenLoginRepository tokenLoginRepository,
                                   UsuarioRepository usuarioRepository,
                                   EnviarEmail enviarEmail) {
        this.tokenService = tokenService;
        this.tokenLoginRepository = tokenLoginRepository;
        this.usuarioRepository = usuarioRepository;
        this.enviarEmail = enviarEmail;
    }

    /**
     * @param ip        IP de quem fez a requisição (já resolvido pelo controller)
     * @param userAgent cabeçalho User-Agent da requisição (complementa os dados do app)
     * @return true se o aviso foi agendado; false se o token é inválido ou já foi avisado
     */
    public boolean notificar(NotificarLoginRequest request, String ip, String userAgent) {
        if (request == null || request.getToken() == null || !tokenService.validarToken(request.getToken())) {
            return false;
        }

        if (!sessoesNotificadas.add(request.getToken())) {
            return false; // este login já foi avisado
        }

        Long idUsuario = tokenLoginRepository.getId(request.getToken());
        String email = usuarioRepository.getEmail(idUsuario);
        String nome = usuarioRepository.getName(idUsuario);

        if (email == null) {
            return false;
        }

        String dispositivo = descreverDispositivo(request, userAgent);
        String ipExibido = ip == null || ip.isBlank() ? "Não identificado" : ip;

        // Segundo plano: retorna imediatamente
        enviarEmail.enviarEntradaSucedida(email, "login", nome, dispositivo, ipExibido);
        return true;
    }

    // =====================================================
    // DISPOSITIVO
    // =====================================================

    /**
     * Ex.: "Galaxy do Bruno — Samsung SM-S911B (Android 14)"
     *      "iPhone (iOS 18.1)"
     *      "Chrome no Windows"
     * Usa o que o app informou; se faltar, tenta o User-Agent da requisição.
     */
    String descreverDispositivo(NotificarLoginRequest r, String userAgent) {
        String plataforma = limpar(r.getPlataforma()).toLowerCase(Locale.ROOT);
        String sistema = limpar(r.getSistema());
        String modelo = limpar(r.getModelo());
        String nome = limpar(r.getNomeDispositivo());
        String navegador = limpar(r.getNavegador());

        if ("web".equals(plataforma)) {
            String nav = navegador.isEmpty() ? navegadorDoUserAgent(userAgent) : navegador;
            String so = sistema.isEmpty() ? sistemaDoUserAgent(userAgent) : sistema;
            return (nav.isEmpty() ? "Navegador" : nav) + (so.isEmpty() ? "" : " no " + so) + " (versão web)";
        }

        String aparelho = modelo.isEmpty()
                ? ("ios".equals(plataforma) ? "iPhone/iPad" : "android".equals(plataforma) ? "Celular Android" : "")
                : modelo;
        if (aparelho.isEmpty()) {
            aparelho = sistemaDoUserAgent(userAgent);
        }

        StringBuilder descricao = new StringBuilder();
        if (!nome.isEmpty() && !nome.equalsIgnoreCase(aparelho)) {
            descricao.append(nome).append(" — ");
        }
        descricao.append(aparelho.isEmpty() ? "Desconhecido" : aparelho);
        if (!sistema.isEmpty()) {
            descricao.append(" (").append(sistema).append(")");
        }
        return descricao.toString();
    }

    private static String navegadorDoUserAgent(String ua) {
        if (ua == null) return "";
        if (ua.contains("Edg/")) return "Edge";
        if (ua.contains("OPR/") || ua.contains("Opera")) return "Opera";
        if (ua.contains("Firefox/")) return "Firefox";
        if (ua.contains("Chrome/")) return "Chrome";
        if (ua.contains("Safari/")) return "Safari";
        return "";
    }

    private static String sistemaDoUserAgent(String ua) {
        if (ua == null) return "";
        if (ua.contains("Windows")) return "Windows";
        if (ua.contains("Android")) return "Android";
        if (ua.contains("iPhone") || ua.contains("iPad") || ua.contains("Darwin")) return "iOS";
        if (ua.contains("Mac OS X") || ua.contains("Macintosh")) return "macOS";
        if (ua.contains("Linux")) return "Linux";
        return "";
    }

    /** Texto vindo do app: sem quebras de linha e com tamanho limitado (vai para um e-mail). */
    private static String limpar(String valor) {
        if (valor == null) return "";
        String limpo = valor.replaceAll("[\\r\\n\\t]+", " ").trim();
        return limpo.length() > TAMANHO_MAXIMO ? limpo.substring(0, TAMANHO_MAXIMO) : limpo;
    }
}
