package com.bruno.MyFinances.controller.autenticacao;

import java.math.BigInteger;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Locale;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;


import jakarta.servlet.http.HttpServletRequest;
import com.bruno.MyFinances.dto.autenticacao.LoginRequest;
import com.bruno.MyFinances.dto.autenticacao.LoginResponse;
import com.bruno.MyFinances.dto.autenticacao.ReenviarCodigoRequest;
import com.bruno.MyFinances.dto.autenticacao.ReenviarCodigoResponse;
import com.bruno.MyFinances.dto.autenticacao.ValidationRequest;
import com.bruno.MyFinances.dto.autenticacao.ValidationResponse;
import com.bruno.MyFinances.dto.autenticacao.ValidationTokenLoginRequest;
import com.bruno.MyFinances.dto.autenticacao.ValidationTokenLoginResponse;
import com.bruno.MyFinances.models.autenticacao.TipoTentativaLogin;
import com.bruno.MyFinances.repository.autenticacao.CodigoTemporarioRepository;
import com.bruno.MyFinances.repository.usuario.UsuarioRepository;
import com.bruno.MyFinances.service.autenticacao.Codigo;
import com.bruno.MyFinances.service.autenticacao.Email;
import com.bruno.MyFinances.service.autenticacao.LimiteTentativasLoginService;
import com.bruno.MyFinances.service.autenticacao.Token;
import com.bruno.MyFinances.service.email.EnviarEmail;
import com.bruno.MyFinances.service.senha.Password;
import com.bruno.MyFinances.service.senha.PasswordCripto;

/**
 * Login em duas etapas: e-mail + senha (POST /login) e código de 6 dígitos (POST /validarEmail).
 *
 * SEGURANÇA: nenhum dado de login fica guardado em campos desta classe (ela é uma
 * instância única, compartilhada por todas as requisições). Cada requisição traz o
 * e-mail, e o código é conferido SEMPRE pelo seu dono (o usuário daquele e-mail).
 * Antes, o "último e-mail", o "último código" e a "última hora de criação" ficavam em
 * campos: com dois logins ao mesmo tempo um usava o código do outro — e dava para
 * entrar na conta de outra pessoa sabendo só o e-mail dela.
 *
 * Fluxo:
 *  1. /login: senha certa e conta ativa → gera o código, grava para o usuário e envia
 *     por e-mail em segundo plano (a resposta não espera o e-mail).
 *  2. /validarEmail {email, codigo}: confere o código daquele usuário (e o consome).
 *  3. /enviarEmailAutenticacao {email}: reenvio — só para quem passou pela senha nos
 *     últimos 10 minutos e no mínimo 30 s depois do último envio.
 */
@RestController
@RequestMapping("/api")
public class Login {

    private static final long VALIDADE_CODIGO_MINUTOS = 10;
    private static final long INTERVALO_REENVIO_SEGUNDOS = 30;

    private final Email validarEmail;
    private final EnviarEmail enviarEmail;
    private final Password validarSenha;
    private final PasswordCripto senhaMatch;
    private final UsuarioRepository repositorio;
    private final Codigo cod;
    private final Token tokenMethods;
    private final CodigoTemporarioRepository codigoTemporarioRepository;
    private final LimiteTentativasLoginService limiteTentativas;

    public Login(Email validarEmail, EnviarEmail enviarEmail, Password validarSenha, PasswordCripto senhaMatch,
                 UsuarioRepository repositorio, Codigo cod, Token criarToken,
                 CodigoTemporarioRepository codigoTemporarioRepository,
                 LimiteTentativasLoginService limiteTentativas) {
        this.validarEmail = validarEmail;
        this.enviarEmail = enviarEmail;
        this.validarSenha = validarSenha;
        this.senhaMatch = senhaMatch;
        this.repositorio = repositorio;
        this.cod = cod;
        this.tokenMethods = criarToken;
        this.codigoTemporarioRepository = codigoTemporarioRepository;
        this.limiteTentativas = limiteTentativas;
    }

    // =====================================================
    // ETAPA 1 — E-MAIL E SENHA
    // =====================================================

    @PostMapping("/login")
    public LoginResponse questoesLogin(@RequestBody LoginRequest request, HttpServletRequest http) throws InterruptedException {

        // Tudo local: nada desta requisição é visto por outra
        String emailFormatado = normalizar(request.getEmail());
        String senhaFormatada = request.getSenha() == null ? "" : request.getSenha().trim();
        String mensagem = "";
        boolean passarPag = false;
        boolean senhaIguais = false;
        Integer tentativasRestantes = null;

        // LIMITE DE TENTATIVAS: bloqueado → responde na hora, sem conferir a senha
        LimiteTentativasLoginService.Situacao situacao = limiteTentativas.verificarLogin(emailFormatado);
        if (situacao.bloqueado()) {
            return new LoginResponse(false,
                    LimiteTentativasLoginService.mensagemBloqueio(situacao.minutosParaLiberar()), false)
                    .comLimite(true, 0, situacao.minutosParaLiberar());
        }

        validarEmail.validarEmail(emailFormatado);
        boolean condicaoEmail = validarEmail.getValida();
        String emailExiste = validarEmail.getEmailExiste();
        if (!condicaoEmail) {
            mensagem = validarEmail.getMensagem();
        }

        boolean condicaoSenha = validarSenha.validaSenha(senhaFormatada);
        if (condicaoSenha && "1".equals(emailExiste)) {
            senhaIguais = senhaMatch.macthSenha(senhaFormatada, emailFormatado);
        }
        if (!condicaoSenha) {
            mensagem += "\n" + validarSenha.getMensagem();
        }

        if ("1".equals(emailExiste) && senhaIguais) {
            passarPag = true;
            // Senha certa: zera as falhas de senha deste e-mail
            limiteTentativas.limpar(emailFormatado, TipoTentativaLogin.SENHA);
        } else if (emailFormatado.isEmpty() || senhaFormatada.isEmpty()) {
            mensagem = "E-mail e senha não podem ser vazios.";
        } else if (!condicaoSenha) {
            mensagem = validarSenha.getMensagem();
        } else {
            // Falha de verdade (senha errada / e-mail que não corresponde): conta para o limite.
            // Erros de preenchimento (campo vazio, formato) acima NÃO contam.
            tentativasRestantes = limiteTentativas.registrarFalha(emailFormatado, ipDaRequisicao(http), TipoTentativaLogin.SENHA);

            if (tentativasRestantes == 0) {
                long minutos = LimiteTentativasLoginService.BLOQUEIO.toMinutes();
                return new LoginResponse(false,
                        "A senha está incorreta ou o e-mail não corresponde. Você errou "
                                + LimiteTentativasLoginService.MAXIMO_FALHAS
                                + " vezes: por segurança, aguarde " + minutos + " minutos para tentar novamente.",
                        false)
                        .comLimite(true, 0, minutos);
            }

            mensagem = "A senha está incorreta ou o e-mail não corresponde. "
                    + LimiteTentativasLoginService.mensagemRestantes(tentativasRestantes);
        }

        boolean perfilAtivo = "1".equals(emailExiste) && repositorio.perfilAtivo(emailFormatado);

        // Senha certa e conta ativa: já gera e envia o código (o app vai para a tela do código)
        if (passarPag && perfilAtivo) {
            gerarEEnviarCodigo(emailFormatado);
        }

        return new LoginResponse(passarPag, mensagem, perfilAtivo)
                .comLimite(false, tentativasRestantes, 0);
    }

    // =====================================================
    // ETAPA 2 — CÓDIGO DE 6 DÍGITOS
    // =====================================================

    @PostMapping("/validarEmail") // confere o código de 6 dígitos
    public ValidationResponse validarEmail(@RequestBody ValidationRequest request, HttpServletRequest http) {

        String email = normalizar(request.getEmail());

        // LIMITE DE TENTATIVAS DO CÓDIGO: 5 erros em 30 min → 30 min de espera
        LimiteTentativasLoginService.Situacao situacao = limiteTentativas.verificar(email, TipoTentativaLogin.CODIGO);
        if (situacao.bloqueado()) {
            return new ValidationResponse(false,
                    LimiteTentativasLoginService.mensagemBloqueio(situacao.minutosParaLiberar()), false, null)
                    .comLimite(true, 0, situacao.minutosParaLiberar());
        }

        // Dono do código: o usuário deste e-mail (null se não existir → código inválido)
        Long idUsuario = email.isEmpty() ? null : repositorio.pegarId(email);
        Codigo.Resultado resultado = cod.verificar(idUsuario, request.getCodigo(), Codigo.FINALIDADE_LOGIN);

        if (resultado == Codigo.Resultado.EXPIRADO) {
            return new ValidationResponse(false, "Código expirado! Solicite um novo código.", false, null)
                    .comLimite(false, null, 0);
        }

        if (resultado == Codigo.Resultado.INVALIDO) {
            int tentativasRestantes = limiteTentativas.registrarFalha(email, ipDaRequisicao(http), TipoTentativaLogin.CODIGO);

            if (tentativasRestantes == 0) {
                long minutos = LimiteTentativasLoginService.BLOQUEIO.toMinutes();
                return new ValidationResponse(false,
                        "Código inválido. Você errou " + LimiteTentativasLoginService.MAXIMO_FALHAS
                                + " vezes: por segurança, aguarde " + minutos + " minutos para tentar novamente.",
                        false, null)
                        .comLimite(true, 0, minutos);
            }

            return new ValidationResponse(false,
                    "Código inválido. " + LimiteTentativasLoginService.mensagemRestantes(tentativasRestantes),
                    false, null)
                    .comLimite(false, tentativasRestantes, 0);
        }

        // VÁLIDO: o código já foi consumido. Zera os erros e limpa códigos antigos deste usuário.
        limiteTentativas.limpar(email, TipoTentativaLogin.CODIGO);
        codigoTemporarioRepository.excluirCodigosPorFinalidade(idUsuario, Codigo.FINALIDADE_LOGIN);

        boolean perfilAtivo = Boolean.TRUE.equals(repositorio.pegarAtivo(email));
        // Token de sessão criado para o DONO do código (nunca para "o último e-mail")
        String token = perfilAtivo ? tokenMethods.criarTokenLogin(email) : null;

        return new ValidationResponse(true, "Login bem sucedido!", perfilAtivo, token)
                .comLimite(false, null, 0);
    }

    // =====================================================
    // REENVIO DO CÓDIGO
    // =====================================================

    @PostMapping("/enviarEmailAutenticacao") // reenvia o código de 6 dígitos
    public ReenviarCodigoResponse reenviarCodigo(@RequestBody(required = false) ReenviarCodigoRequest request) {

        String email = normalizar(request == null ? null : request.getEmail());
        Long idUsuario = email.isEmpty() ? null : repositorio.pegarId(email);

        if (idUsuario == null) {
            return new ReenviarCodigoResponse(false, "Faça login novamente para receber um novo código.");
        }

        LimiteTentativasLoginService.Situacao situacao = limiteTentativas.verificarLogin(email);
        if (situacao.bloqueado()) {
            return new ReenviarCodigoResponse(false,
                    LimiteTentativasLoginService.mensagemBloqueio(situacao.minutosParaLiberar()));
        }

        // Só reenvia para quem passou pela senha há pouco: precisa existir um código
        // pendente DESTE usuário gerado nos últimos 10 minutos (a data só mede prazo).
        LocalDateTime ultimo = codigoTemporarioRepository.ultimoCodigoPendente(idUsuario, Codigo.FINALIDADE_LOGIN);
        LocalDateTime agora = LocalDateTime.now();

        if (ultimo == null || ultimo.plusMinutes(VALIDADE_CODIGO_MINUTOS).isBefore(agora)) {
            return new ReenviarCodigoResponse(false, "Faça login novamente para receber um novo código.");
        }
        if (ultimo.plusSeconds(INTERVALO_REENVIO_SEGUNDOS).isAfter(agora)) {
            return new ReenviarCodigoResponse(false, "Aguarde alguns segundos para pedir um novo código.");
        }

        gerarEEnviarCodigo(email);
        return new ReenviarCodigoResponse(true, "Enviamos um novo código para o seu e-mail.");
    }

    @PostMapping("/validarTokenLogin")
    public ValidationTokenLoginResponse validarTokenLogin(@RequestBody ValidationTokenLoginRequest request) {
        return new ValidationTokenLoginResponse(tokenMethods.validarToken(request.getToken()));
    }

    // =====================================================
    // AUXILIARES
    // =====================================================

    /** Gera um código novo para o usuário (apagando os anteriores dele) e envia em segundo plano. */
    private void gerarEEnviarCodigo(String email) {
        Long id = repositorio.pegarId(email);
        if (id == null) {
            return;
        }
        String primeiroNome = repositorio.consultarNome(email);

        // Invalida só os códigos de login anteriores DESTE usuário
        codigoTemporarioRepository.excluirCodigosPorFinalidade(id, Codigo.FINALIDADE_LOGIN);

        String codigo = cod.criarCod();
        codigoTemporarioRepository.inserirCod(codigo, LocalDateTime.now().truncatedTo(ChronoUnit.MICROS),
                BigInteger.valueOf(id), Codigo.FINALIDADE_LOGIN);

        enviarEmail.enviarEmailAutenticacao(codigo, email, "login", primeiroNome); // @Async
    }

    private static String normalizar(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    /** IP de quem chamou (considera proxy/túnel, que informa o IP original no X-Forwarded-For). */
    private static String ipDaRequisicao(HttpServletRequest http) {
        String encaminhado = http.getHeader("X-Forwarded-For");
        if (encaminhado != null && !encaminhado.isBlank()) {
            return encaminhado.split(",")[0].trim();
        }
        return http.getRemoteAddr();
    }
}
