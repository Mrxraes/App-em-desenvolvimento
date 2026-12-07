package com.bruno.MyFinances.service.autenticacao;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCrypt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import com.bruno.MyFinances.dto.autenticacao.LoginGoogleResponse;
import com.bruno.MyFinances.models.usuario.Usuario;
import com.bruno.MyFinances.repository.usuario.UsuarioRepository;

/**
 * Regras do login com Google.
 *
 * Fluxo de /api/loginGoogle:
 * 1. Valida o idToken com o Google (assinatura, validade, audiência = Client Web,
 *    e-mail verificado). O idToken nunca é gravado.
 * 2. Procura o usuário pelo google_id.
 *    - Não achou: procura pelo e-mail.
 *        - Achou (cadastro LOCAL): vincula o google_id a essa conta.
 *        - Não achou: cadastra com os dados do Google (provedor GOOGLE, sem senha).
 * 3. Se a conta tem senha -> exige a senha (Google + senha, /api/loginGoogleSenha).
 *    Se não tem          -> gera o token de login do MyFinances.
 */
@Service
public class GoogleAuthService {

    private final UsuarioRepository usuarioRepository;
    private final Token tokenService;
    private final GoogleIdTokenVerifier verificador;

    public GoogleAuthService(
            UsuarioRepository usuarioRepository,
            Token tokenService,
            @Value("${google.client-id.web}") String clientIdWeb
    ) {
        this.usuarioRepository = usuarioRepository;
        this.tokenService = tokenService;

        // As chaves públicas do Google ficam em cache dentro do verificador.
        this.verificador = new GoogleIdTokenVerifier.Builder(
                new NetHttpTransport(),
                GsonFactory.getDefaultInstance()
        )
                .setAudience(List.of(clientIdWeb))
                .build();
    }

    // =====================================================
    // PASSO 1: LOGIN COM GOOGLE
    // =====================================================

    @Transactional
    public LoginGoogleResponse autenticar(String idToken) {

        GoogleIdToken.Payload dados = validarIdToken(idToken);

        if (dados == null) {
            return LoginGoogleResponse.falha("Não foi possível validar sua conta Google. Tente novamente.");
        }

        String googleId = dados.getSubject();
        String email = dados.getEmail().trim().toLowerCase();

        boolean novoCadastro = false;

        // 1) Já entrou com o Google antes?
        Long idUser = usuarioRepository.buscarIdPorGoogleId(googleId);

        if (idUser == null) {

            // 2) Existe cadastro com este e-mail?
            Long idPorEmail = usuarioRepository.pegarId(email);

            if (idPorEmail != null) {

                String googleIdAtual = usuarioRepository.buscarGoogleIdPorId(idPorEmail);

                // E-mail já vinculado a OUTRA conta Google: não sobrescreve.
                if (googleIdAtual != null && !googleIdAtual.equals(googleId)) {
                    return LoginGoogleResponse.falha("Este e-mail já está vinculado a outra conta Google.");
                }

                // Conta que nunca confirmou o e-mail: a senha dela não é confiável
                // (pode ter sido criada por outra pessoa). O Google confirmou que o
                // e-mail pertence a quem está entrando, então a senha é descartada
                // e a conta é ativada.
                usuarioRepository.removerSenhaContaNaoConfirmada(idPorEmail);
                usuarioRepository.usuarioAtivo(idPorEmail);

                usuarioRepository.vincularGoogleId(idPorEmail, googleId);
                idUser = idPorEmail;

            } else {

                // 3) Cadastro novo com os dados do Google
                Usuario novo = new Usuario(
                        primeiroNome(dados, email),
                        sobrenome(dados),
                        email,
                        googleId,
                        LocalDateTime.now()
                );

                idUser = usuarioRepository.save(novo).getId();
                novoCadastro = true;
            }
        }

        // 4) Conta com senha configurada -> Google + senha
        boolean possuiSenha = possuiSenha(idUser);

        if (possuiSenha) {
            return new LoginGoogleResponse(
                    false,
                    "Digite a senha da sua conta para concluir o login.",
                    true,
                    novoCadastro,
                    true,
                    null
            );
        }

        // 5) Somente Google -> gera o token de login
        String token = gerarTokenLogin(idUser);

        if (token == null) {
            return LoginGoogleResponse.falha("Não foi possível concluir o login. Tente novamente.");
        }

        return new LoginGoogleResponse(
                true,
                novoCadastro ? "Conta criada com sucesso!" : "Login realizado com sucesso!",
                false,
                novoCadastro,
                false,
                token
        );
    }

    // =====================================================
    // PASSO 2: GOOGLE + SENHA
    // =====================================================

    // Não é readOnly: com a senha certa, grava a sessão (INSERT em token_login),
    // e o PostgreSQL recusa gravação numa transação somente leitura.
    @Transactional
    public LoginGoogleResponse autenticarComSenha(String idToken, String senha) {

        GoogleIdToken.Payload dados = validarIdToken(idToken);

        if (dados == null) {
            return LoginGoogleResponse.falha("Sua sessão do Google expirou. Entre com o Google novamente.");
        }

        Long idUser = usuarioRepository.buscarIdPorGoogleId(dados.getSubject());

        if (idUser == null) {
            return LoginGoogleResponse.falha("Conta não encontrada. Entre com o Google novamente.");
        }

        String senhaBanco = usuarioRepository.consultarSenhaPorId(idUser);

        if (senhaBanco != null && !senhaBanco.isBlank()) {

            if (senha == null || senha.isEmpty() || !BCrypt.checkpw(senha.trim(), senhaBanco)) {
                return new LoginGoogleResponse(false, "Senha incorreta.", true, false, true, null);
            }
        }

        String token = gerarTokenLogin(idUser);

        if (token == null) {
            return LoginGoogleResponse.falha("Não foi possível concluir o login. Tente novamente.");
        }

        return new LoginGoogleResponse(true, "Login realizado com sucesso!", false, false, true, token);
    }

    // =====================================================
    // AUXILIARES
    // =====================================================

    /** Retorna os dados do token ou null se ele for inválido, expirado, de outro app ou sem e-mail verificado. */
    private GoogleIdToken.Payload validarIdToken(String idToken) {

        if (idToken == null || idToken.isBlank()) {
            return null;
        }

        try {
            GoogleIdToken token = verificador.verify(idToken);

            if (token == null) {
                return null;
            }

            GoogleIdToken.Payload dados = token.getPayload();

            if (dados.getEmail() == null || !Boolean.TRUE.equals(dados.getEmailVerified())) {
                return null;
            }

            return dados;

        } catch (Exception erro) {
            System.out.println("Falha ao validar idToken do Google: " + erro.getMessage());
            return null;
        }
    }

    private boolean possuiSenha(Long idUser) {
        String senha = usuarioRepository.consultarSenhaPorId(idUser);
        return senha != null && !senha.isBlank();
    }

    // Usa o e-mail salvo no banco (o usuário pode ter alterado o e-mail no MyFinances)
    private String gerarTokenLogin(Long idUser) {
        String emailBanco = usuarioRepository.getEmail(idUser);
        return emailBanco == null ? null : tokenService.criarTokenLogin(emailBanco);
    }

    private String primeiroNome(GoogleIdToken.Payload dados, String email) {
        Object nome = dados.get("given_name");
        if (nome != null && !nome.toString().isBlank()) {
            return nome.toString().trim();
        }
        Object completo = dados.get("name");
        if (completo != null && !completo.toString().isBlank()) {
            return completo.toString().trim().split("\\s+")[0];
        }
        return email.substring(0, email.indexOf('@'));
    }

    private String sobrenome(GoogleIdToken.Payload dados) {
        Object sobrenome = dados.get("family_name");
        return sobrenome == null ? "" : sobrenome.toString().trim();
    }
}
