package com.bruno.MyFinances.service.autenticacao;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import com.bruno.MyFinances.models.autenticacao.TokenLogin;
import com.bruno.MyFinances.models.cadastro.TokenConfirmarEmail;
import com.bruno.MyFinances.models.senha.TokenRedefinirSenha;
import com.bruno.MyFinances.repository.autenticacao.TokenLoginRepository;
import com.bruno.MyFinances.repository.cadastro.TokenConfirmarEmailRepository;
import com.bruno.MyFinances.repository.senha.TokenRedefinirSenhaRepository;
import com.bruno.MyFinances.repository.usuario.UsuarioRepository;


/**
 * CriatrToken
 */
@Service
public class Token {

    private final UsuarioRepository usuarioRepositorio;
    private final TokenRedefinirSenhaRepository TokenSRRepositorio;
    private final TokenConfirmarEmailRepository TokenCERepositorio;
    private final TokenLoginRepository tokenLoginRepository;

    public Token(UsuarioRepository usuarioRepositorio, TokenRedefinirSenhaRepository TokenRepositorio, TokenConfirmarEmailRepository TokenCERepositorio, TokenLoginRepository TokenLoginRepositorio) {
        this.usuarioRepositorio = usuarioRepositorio;
        this.TokenSRRepositorio = TokenRepositorio;
        this.TokenCERepositorio = TokenCERepositorio;
        this.tokenLoginRepository = TokenLoginRepositorio;
    }

    private String token;
    private LocalDateTime expiracao;


    public String inserirTokenConfirmarEmail(String emailFormatado) {
         try {
            String token = UUID.randomUUID().toString();
            Long id = usuarioRepositorio.pegarId(emailFormatado);
            expiracao = LocalDateTime.now().plusMinutes(30);
            TokenConfirmarEmail criarToken = new TokenConfirmarEmail(token, id, expiracao, false);
            TokenCERepositorio.save(criarToken);


        } catch (Exception erro) {
            erro.printStackTrace();
        }
       

        return token;
    }
    

    public String criarTokenRedefinirSenha(String emailFormatado) {
        try {
            token = UUID.randomUUID().toString();
            Long id = usuarioRepositorio.pegarId(emailFormatado);
            expiracao = LocalDateTime.now().plusMinutes(30);
            TokenRedefinirSenha criarToken = new TokenRedefinirSenha(token, id, expiracao, false);
            TokenSRRepositorio.save(criarToken);

        } catch (Exception erro) {
            erro.printStackTrace();
        }
       

        return token;
    }

    public String criarTokenConfirmarCadastro(String emailFormatado) {
        try {
            token = UUID.randomUUID().toString();
            Long id = usuarioRepositorio.pegarId(emailFormatado);
            expiracao = LocalDateTime.now().plusMinutes(30);
            TokenConfirmarEmail criarToken = new TokenConfirmarEmail(token, id, expiracao, false);
            TokenCERepositorio.save(criarToken);

        } catch (Exception erro) {
            erro.printStackTrace();
        }
       

        return token;
    }

    public String criarTokenLogin(String emailFormatado) {
        try {
            token = UUID.randomUUID().toString();
            Long id = usuarioRepositorio.pegarId(emailFormatado);
            LocalDateTime criado_em = LocalDateTime.now();
            LocalDateTime ultimo_acesso = LocalDateTime.now();
            LocalDateTime expira_em = LocalDateTime.now().plusDays(30);
            boolean revogado = false;

            TokenLogin criarToken = new TokenLogin(token, criado_em, expira_em, ultimo_acesso, revogado, id);

            tokenLoginRepository.save(criarToken);

        } catch (Exception erro) {
            erro.printStackTrace();
        }
       

        return token;
    }

    private Long fk;
    private String tokenBD;

    // Token válido = existe no banco, não foi revogado e não expirou.
    // Token vazio, inexistente (ex.: conta excluída) ou com dados incompletos
    // responde false — nunca erro 500 — para o app apagar o token salvo e
    // voltar ao login.
    public boolean validarToken(String token) {

        if (token == null || token.isBlank()) {
            return false;
        }

        Optional<TokenLogin> resultado = tokenLoginRepository.dadosTokenLogin(token);

        if (resultado.isEmpty()) {
            return false;
        }

        TokenLogin tokenLogin = resultado.get();
        LocalDateTime expira_em = tokenLogin.getExpiraEm();

        return !tokenLogin.getRevogado()
                && expira_em != null
                && expira_em.isAfter(LocalDateTime.now());
    }


    public String getToken() {
        return token;
    }

    public LocalDateTime getDateTime() {
        return expiracao;
    }

    public String getLink() {
        // TODO Auto-generated method stub
        throw new UnsupportedOperationException("Unimplemented method 'getLink'");
    }
}