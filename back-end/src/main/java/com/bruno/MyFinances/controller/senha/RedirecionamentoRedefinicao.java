package com.bruno.MyFinances.controller.senha;

import java.time.LocalDateTime;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

import com.bruno.MyFinances.config.DestinoFrontend;

import jakarta.servlet.http.HttpServletRequest;
import com.bruno.MyFinances.repository.cadastro.TokenConfirmarEmailRepository;
import com.bruno.MyFinances.repository.senha.TokenRedefinirSenhaRepository;
import com.bruno.MyFinances.repository.usuario.UsuarioRepository;
import com.bruno.MyFinances.service.autenticacao.Token;

/**
 * Links enviados por e-mail (confirmação de cadastro e redefinição de senha).
 * Em ambos, o usuário é identificado pelo token do link, consultado no banco.
 */
@Controller
@RequestMapping("/api")
public class RedirecionamentoRedefinicao {

    private final TokenRedefinirSenhaRepository TokenRepositorio;
    private final UsuarioRepository UsuarioRepositorio;
    private final TokenConfirmarEmailRepository tokenCE;
    private final Token criarToken;
    private final DestinoFrontend destino; // app no celular, site no computador

    public RedirecionamentoRedefinicao(TokenRedefinirSenhaRepository Token, UsuarioRepository UsuarioRepositorio,
            TokenConfirmarEmailRepository tokenCE, Token criarToken, DestinoFrontend destino) {
        this.TokenRepositorio = Token;
        this.UsuarioRepositorio = UsuarioRepositorio;
        this.tokenCE = tokenCE;
        this.criarToken = criarToken;
        this.destino = destino;
    }

    // =========================================================
    // LINK DO E-MAIL: REDEFINIÇÃO DE SENHA
    // =========================================================
    // O dono do link é descoberto pelo próprio token (consulta no banco),
    // e não por um e-mail guardado em memória no servidor.
    @GetMapping("/redirecionamentoRedefinition")
    public String redirecionamentoRedefinition(@RequestParam String token, HttpServletRequest request) {

        // 1. O token existe?
        String tokenBd = TokenRepositorio.getToken(token);
        if (tokenBd == null || !tokenBd.equals(token)) {
            return destino.redirecionar(request, "/login?mensagemErro=Token%20nao%20corresponde");
        }

        // 2. Ainda é válido? (não expirou e não foi usado)
        LocalDateTime expiracao = TokenRepositorio.getDate(token);
        boolean usado = Boolean.TRUE.equals(TokenRepositorio.getUsado(token));
        if (usado || expiracao == null || !LocalDateTime.now().isBefore(expiracao)) {
            return destino.redirecionar(request, "/login?mensagemErro=Token%20expirado");
        }

        // 3. O token pertence a um usuário cadastrado?
        String emailDono = TokenRepositorio.pegarEmailToken(token);
        if (emailDono == null || UsuarioRepositorio.pegarId(emailDono) == null) {
            return destino.redirecionar(request, "/login?mensagemErro=Algo%20inesperado%20aconteceu");
        }

        // Tudo certo: abre a tela de nova senha. A troca em si (/redefinirSenha)
        // também é feita a partir do token.
        return destino.redirecionar(request, "/redefinir-senha?token=" + token);
    }

    // =========================================================
    // LINK DO E-MAIL: CONFIRMAÇÃO DE CADASTRO
    // =========================================================
    // O token do link identifica de quem é a conta. É ele que decide qual
    // usuário é ativado — nunca o último e-mail que passou pelo servidor.
    @GetMapping("/redirecionamentoConfirmMail")
    public String redirecionamentoConfirmMail(@RequestParam String token, @RequestParam String loginSucedido, HttpServletRequest request) {

        // 1. O token existe?
        String tokenBd = tokenCE.getToken(token);
        if (tokenBd == null || !tokenBd.equals(token)) {
            return destino.redirecionar(request, "/login?mensagemErro=Token%20nao%20corresponde");
        }

        // 2. Ainda é válido? (não expirou e não foi usado)
        LocalDateTime expiracao = tokenCE.getDate(token);
        boolean usado = Boolean.TRUE.equals(tokenCE.getUsado(token));
        if (usado || expiracao == null || !LocalDateTime.now().isBefore(expiracao)) {
            return destino.redirecionar(request, "/login?mensagemErro=Token%20expirado");
        }

        // 3. Quem é o dono deste token?
        String emailDono = tokenCE.pegarEmailToken(token);
        Long idUsuario = emailDono == null ? null : UsuarioRepositorio.pegarId(emailDono);
        if (idUsuario == null) {
            return destino.redirecionar(request, "/login?mensagemErro=Algo%20inesperado%20aconteceu");
        }

        // 4. Marca o token como usado e ativa exatamente esse usuário.
        try {
            tokenCE.usadoTrue(token);
            UsuarioRepositorio.usuarioAtivo(idUsuario);

            if ("true".equals(loginSucedido)) {
                // Veio do login: já entra direto. O link leva só um código de uso único
                // (5 min); o app/site troca por uma sessão em POST /api/trocarCodigoLogin.
                // O token de sessão nunca aparece na URL.
                String codigoLogin = criarToken.criarCodigoTrocaLogin(emailDono);
                if (codigoLogin != null) {
                    return destino.redirecionar(request, "/login?codigoLogin=" + codigoLogin);
                }
                // Sem Redis não dá para criar o código: conta ativada, entra pelo login normal.
            }

            // Veio do cadastro: volta ao login com a mensagem de sucesso.
            return destino.redirecionar(request, "/login?sucessoCadastro=true");

        } catch (Exception e) {
            e.printStackTrace();
            System.out.println("Não foi possível ativar o usuário de id " + idUsuario + ".");
            return destino.redirecionar(request, "/login?mensagemErro=Algo%20inesperado%20aconteceu");
        }
    }
}