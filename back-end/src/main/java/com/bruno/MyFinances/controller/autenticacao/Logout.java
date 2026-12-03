package com.bruno.MyFinances.controller.autenticacao;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bruno.MyFinances.dto.autenticacao.LogoutResponse;
import com.bruno.MyFinances.dto.autenticacao.ValidationTokenLoginRequest;
import com.bruno.MyFinances.service.autenticacao.Token;


/**
 * Encerrar sessão: o app chama ao tocar em "Sair da conta".
 * O token é revogado no servidor e deixa de valer em todas as rotas, na hora —
 * mesmo que alguém tenha copiado o token antes.
 */
@RestController
@RequestMapping("/api")
public class Logout {

    private final Token tokenService;

    public Logout(Token tokenService) {
        this.tokenService = tokenService;
    }

    @PostMapping("/logout")
    public LogoutResponse logout(@RequestBody ValidationTokenLoginRequest request) {
        return new LogoutResponse(tokenService.revogar(request.getToken()));
    }
}
