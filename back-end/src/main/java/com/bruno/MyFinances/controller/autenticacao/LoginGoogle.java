package com.bruno.MyFinances.controller.autenticacao;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.bruno.MyFinances.dto.autenticacao.LoginGoogleRequest;
import com.bruno.MyFinances.dto.autenticacao.LoginGoogleResponse;
import com.bruno.MyFinances.dto.autenticacao.LoginGoogleSenhaRequest;
import com.bruno.MyFinances.service.autenticacao.GoogleAuthService;


/**
 * Entrada da API para o login com Google.
 * Toda a regra fica no GoogleAuthService.
 */
@RestController
@RequestMapping("/api")
public class LoginGoogle {

    private final GoogleAuthService googleAuthService;

    public LoginGoogle(GoogleAuthService googleAuthService) {
        this.googleAuthService = googleAuthService;
    }

    // Passo 1: valida a conta Google, cadastra/vincula se preciso e
    // devolve o token de login OU exigeSenha = true.
    @PostMapping("/loginGoogle")
    public LoginGoogleResponse loginGoogle(@RequestBody LoginGoogleRequest request) {
        return googleAuthService.autenticar(request.getIdToken());
    }

    // Passo 2 (só para contas com senha): Google + senha.
    @PostMapping("/loginGoogleSenha")
    public LoginGoogleResponse loginGoogleSenha(@RequestBody LoginGoogleSenhaRequest request) {
        return googleAuthService.autenticarComSenha(request.getIdToken(), request.getSenha());
    }
}
