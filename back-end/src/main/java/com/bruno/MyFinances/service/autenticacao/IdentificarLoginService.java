package com.bruno.MyFinances.service.autenticacao;

import java.util.Locale;

import org.springframework.stereotype.Service;

import com.bruno.MyFinances.dto.autenticacao.IdentificarLoginResponse;
import com.bruno.MyFinances.repository.usuario.UsuarioRepository;

/**
 * 1ª ETAPA DO LOGIN: a pessoa digita só o e-mail e o sistema decide o próximo passo.
 *
 *  - Conta do Google SEM senha própria (e ativa) → envia o código e responde CODIGO.
 *  - Qualquer outro caso → SENHA: conta normal, conta do Google COM senha opcional
 *    e também e-mail NÃO cadastrado (para não revelar quais e-mails existem).
 *
 * Depois da senha, o fluxo é o de sempre (POST /login → código → dashboard).
 * Em nenhum caminho se entra sem o código de 6 dígitos.
 */
@Service
public class IdentificarLoginService {

    private final Email validarEmail;
    private final UsuarioRepository repositorio;
    private final LimiteTentativasLoginService limiteTentativas;
    private final CodigoLoginService codigoLogin;

    public IdentificarLoginService(Email validarEmail, UsuarioRepository repositorio,
                                   LimiteTentativasLoginService limiteTentativas, CodigoLoginService codigoLogin) {
        this.validarEmail = validarEmail;
        this.repositorio = repositorio;
        this.limiteTentativas = limiteTentativas;
        this.codigoLogin = codigoLogin;
    }

    public IdentificarLoginResponse identificar(String emailDigitado) throws InterruptedException {
        String email = emailDigitado == null ? "" : emailDigitado.trim().toLowerCase(Locale.ROOT);

        if (email.isEmpty()) {
            return new IdentificarLoginResponse(IdentificarLoginResponse.ERRO, "Digite o seu e-mail.");
        }

        // Formato do e-mail (mesma validação do login e do cadastro)
        validarEmail.validarEmail(email);
        if (!validarEmail.getValida()) {
            return new IdentificarLoginResponse(IdentificarLoginResponse.ERRO, validarEmail.getMensagem());
        }

        // Bloqueado por excesso de tentativas → avisa já na 1ª etapa
        LimiteTentativasLoginService.Situacao situacao = limiteTentativas.verificarLogin(email);
        if (situacao.bloqueado()) {
            return new IdentificarLoginResponse(IdentificarLoginResponse.ERRO,
                    LimiteTentativasLoginService.mensagemBloqueio(situacao.minutosParaLiberar()));
        }

        if (!repositorio.contaGoogleSemSenha(email)) {
            // Conta normal, Google com senha ou e-mail inexistente: todos pedem a senha
            return new IdentificarLoginResponse(IdentificarLoginResponse.SENHA, "");
        }

        // Google sem senha: código direto. Se um código saiu há menos de 30 s,
        // não envia outro (o anterior continua valendo).
        Long id = repositorio.pegarId(email);
        if (id != null && !codigoLogin.enviadoHaPouco(id)) {
            codigoLogin.gerarEEnviar(email);
        }

        return new IdentificarLoginResponse(IdentificarLoginResponse.CODIGO, "");
    }
}
