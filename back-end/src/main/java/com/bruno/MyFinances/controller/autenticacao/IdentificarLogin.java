package com.bruno.MyFinances.controller.autenticacao;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bruno.MyFinances.dto.autenticacao.IdentificarLoginRequest;
import com.bruno.MyFinances.dto.autenticacao.IdentificarLoginResponse;
import com.bruno.MyFinances.service.autenticacao.IdentificarLoginService;

/**
 * 1ª etapa do login: recebe só o e-mail e diz ao app o próximo passo
 * (SENHA, CODIGO ou ERRO). Toda a regra fica no IdentificarLoginService.
 */
@RestController
@RequestMapping("/api")
public class IdentificarLogin {

    private final IdentificarLoginService identificarLoginService;

    public IdentificarLogin(IdentificarLoginService identificarLoginService) {
        this.identificarLoginService = identificarLoginService;
    }

    @PostMapping("/identificarLogin")
    public IdentificarLoginResponse identificar(@RequestBody(required = false) IdentificarLoginRequest request)
            throws InterruptedException {
        return identificarLoginService.identificar(request == null ? null : request.getEmail());
    }
}
