package com.bruno.MyFinances.controller.autenticacao;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bruno.MyFinances.dto.autenticacao.TrocarCodigoLoginRequest;
import com.bruno.MyFinances.dto.autenticacao.TrocarCodigoLoginResponse;
import com.bruno.MyFinances.service.autenticacao.Token;


/**
 * Troca o código de uso único (que veio no link de confirmação de e-mail) por uma sessão.
 *
 * O link leva só esse código, válido por 5 minutos e trocável uma única vez; o token de
 * sessão de verdade só existe nesta resposta (no corpo, nunca na URL). Assim ele não fica
 * no histórico do navegador, em logs de acesso nem em prints da barra de endereço.
 * Mesmo fluxo para o app e para o site.
 */
@RestController
@RequestMapping("/api")
public class TrocarCodigoLogin {

    private final Token tokenService;

    public TrocarCodigoLogin(Token tokenService) {
        this.tokenService = tokenService;
    }

    @PostMapping("/trocarCodigoLogin")
    public TrocarCodigoLoginResponse trocar(@RequestBody TrocarCodigoLoginRequest request) {
        String token = tokenService.trocarCodigoPorSessao(request.getCodigo());
        return new TrocarCodigoLoginResponse(token != null, token);
    }
}
