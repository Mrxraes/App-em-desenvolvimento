package com.bruno.MyFinances.service.autenticacao;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import com.bruno.MyFinances.models.autenticacao.TokenLogin;
import com.bruno.MyFinances.models.cadastro.TokenConfirmarEmail;
import com.bruno.MyFinances.models.senha.TokenRedefinirSenha;
import com.bruno.MyFinances.repository.autenticacao.CodigoTrocaLoginRepository;
import com.bruno.MyFinances.repository.autenticacao.TokenLoginRepository;
import com.bruno.MyFinances.repository.cadastro.TokenConfirmarEmailRepository;
import com.bruno.MyFinances.repository.senha.TokenRedefinirSenhaRepository;
import com.bruno.MyFinances.repository.usuario.UsuarioRepository;


/**
 * Criação, validação e revogação de tokens.
 *
 * Sem nenhum dado guardado em campos: esta classe é uma só para o servidor inteiro
 * (todos os usuários ao mesmo tempo). Antes o último token gerado ficava num campo
 * compartilhado — dois logins simultâneos podiam receber o token um do outro.
 * Agora cada chamada usa só variáveis locais (mesma correção feita nos códigos de 6 dígitos).
 *
 * Token de login:
 *  - 32 bytes aleatórios (256 bits) de um gerador criptograficamente seguro;
 *  - o app recebe o token; o banco guarda SÓ o hash SHA-256 dele. Se o banco vazar,
 *    o hash não serve para entrar no app (não dá para voltar do hash ao token).
 *  - as consultas no TokenLoginRepository calculam o mesmo hash no PostgreSQL.
 */
@Service
public class Token {

    private static final SecureRandom ALEATORIO = new SecureRandom();
    private static final int BYTES_TOKEN_LOGIN = 32;
    private static final Duration VALIDADE_CODIGO_TROCA = Duration.ofMinutes(5);

    private final UsuarioRepository usuarioRepositorio;
    private final TokenRedefinirSenhaRepository tokenSRRepositorio;
    private final TokenConfirmarEmailRepository tokenCERepositorio;
    private final TokenLoginRepository tokenLoginRepository;
    private final CodigoTrocaLoginRepository codigoTrocaLoginRepository;

    public Token(UsuarioRepository usuarioRepositorio,
                 TokenRedefinirSenhaRepository tokenSRRepositorio,
                 TokenConfirmarEmailRepository tokenCERepositorio,
                 TokenLoginRepository tokenLoginRepository,
                 CodigoTrocaLoginRepository codigoTrocaLoginRepository) {
        this.usuarioRepositorio = usuarioRepositorio;
        this.tokenSRRepositorio = tokenSRRepositorio;
        this.tokenCERepositorio = tokenCERepositorio;
        this.tokenLoginRepository = tokenLoginRepository;
        this.codigoTrocaLoginRepository = codigoTrocaLoginRepository;
    }

    // =====================================================
    // TOKENS DE LINK (e-mail): confirmação de cadastro e redefinição de senha
    // UUID aleatório (SecureRandom, 122 bits), válido por 30 minutos e de uso único.
    // =====================================================

    public String inserirTokenConfirmarEmail(String emailFormatado) {
        return criarTokenConfirmarCadastro(emailFormatado);
    }

    public String criarTokenConfirmarCadastro(String emailFormatado) {
        try {
            String token = UUID.randomUUID().toString();
            Long id = usuarioRepositorio.pegarId(emailFormatado);
            LocalDateTime expiracao = LocalDateTime.now().plusMinutes(30);
            tokenCERepositorio.save(new TokenConfirmarEmail(token, id, expiracao, false));
            return token;
        } catch (Exception erro) {
            System.out.println("Não foi possível criar o token de confirmação: " + erro.getClass().getSimpleName());
            return null;
        }
    }

    public String criarTokenRedefinirSenha(String emailFormatado) {
        try {
            String token = UUID.randomUUID().toString();
            Long id = usuarioRepositorio.pegarId(emailFormatado);
            LocalDateTime expiracao = LocalDateTime.now().plusMinutes(30);
            tokenSRRepositorio.save(new TokenRedefinirSenha(token, id, expiracao, false));
            return token;
        } catch (Exception erro) {
            System.out.println("Não foi possível criar o token de redefinição: " + erro.getClass().getSimpleName());
            return null;
        }
    }

    // =====================================================
    // TOKEN DE LOGIN (sessão de 30 dias)
    // =====================================================

    /** Cria uma sessão e devolve o token para o app (o banco guarda só o hash). */
    public String criarTokenLogin(String emailFormatado) {
        try {
            return criarSessao(usuarioRepositorio.pegarId(emailFormatado));
        } catch (Exception erro) {
            System.out.println("Não foi possível criar a sessão: " + erro.getClass().getSimpleName());
            return null;
        }
    }

    private String criarSessao(Long idUsuario) {
        if (idUsuario == null) {
            throw new IllegalArgumentException("usuário inexistente");
        }
        String token = gerarAleatorio();
        LocalDateTime agora = LocalDateTime.now();
        tokenLoginRepository.save(new TokenLogin(hash(token), agora, agora.plusDays(30), agora, false, idUsuario));
        return token;
    }

    // =====================================================
    // CÓDIGO DE TROCA (link de confirmação de e-mail → sessão)
    // =====================================================
    // O link leva um código de uso único, que o app/site troca por uma sessão em
    // POST /api/trocarCodigoLogin. O token de sessão nunca aparece numa URL.

    /**
     * Cria o código de troca para o usuário. Devolve null se o Redis estiver fora:
     * nesse caso quem chamou manda o usuário para o login normal.
     */
    public String criarCodigoTrocaLogin(String emailFormatado) {
        try {
            Long id = usuarioRepositorio.pegarId(emailFormatado);
            if (id == null) {
                return null;
            }
            String codigo = gerarAleatorio();
            codigoTrocaLoginRepository.salvar(hash(codigo), id, VALIDADE_CODIGO_TROCA);
            return codigo;
        } catch (Exception erro) {
            System.out.println("Não foi possível criar o código de troca: " + erro.getClass().getSimpleName());
            return null;
        }
    }

    /** Consome o código (uma vez só) e cria a sessão. Código inválido/usado/vencido → null. */
    public String trocarCodigoPorSessao(String codigo) {
        if (codigo == null || codigo.isBlank() || codigo.length() > 100) {
            return null;
        }
        try {
            Long id = codigoTrocaLoginRepository.consumir(hash(codigo));
            return id == null ? null : criarSessao(id);
        } catch (Exception erro) {
            System.out.println("Não foi possível trocar o código de login: " + erro.getClass().getSimpleName());
            return null;
        }
    }

    /**
     * Token válido = existe no banco, não foi revogado e não expirou.
     * Token vazio, inexistente (ex.: conta excluída) ou com dados incompletos
     * responde false — nunca erro 500 — para o app apagar o token salvo e
     * voltar ao login.
     */
    public boolean validarToken(String token) {
        if (token == null || token.isBlank()) {
            return false;
        }

        Optional<TokenLogin> resultado = tokenLoginRepository.dadosTokenLogin(token);
        if (resultado.isEmpty()) {
            return false;
        }

        TokenLogin tokenLogin = resultado.get();
        LocalDateTime expiraEm = tokenLogin.getExpiraEm();

        return !tokenLogin.getRevogado()
                && expiraEm != null
                && expiraEm.isAfter(LocalDateTime.now());
    }

    /** Encerra a sessão (logout): o token deixa de valer em todas as rotas, na hora. */
    public boolean revogar(String token) {
        if (token == null || token.isBlank()) {
            return false;
        }
        return tokenLoginRepository.revogar(token) > 0;
    }

    // =====================================================
    // AUXILIARES
    // =====================================================

    /** 32 bytes aleatórios em Base64 próprio para URL (43 caracteres, sem "=", "+" ou "/"). */
    private static String gerarAleatorio() {
        byte[] bytes = new byte[BYTES_TOKEN_LOGIN];
        ALEATORIO.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /**
     * SHA-256 em hexadecimal minúsculo — igual ao que o PostgreSQL calcula com
     * encode(sha256(convert_to(token, 'UTF8')), 'hex') nas consultas do repositório.
     */
    static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException erro) {
            throw new IllegalStateException("SHA-256 indisponível", erro);
        }
    }
}
