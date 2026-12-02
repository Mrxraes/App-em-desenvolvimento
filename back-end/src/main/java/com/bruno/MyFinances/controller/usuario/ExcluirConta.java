package com.bruno.MyFinances.controller.usuario;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.bruno.MyFinances.dto.usuario.DadosPessoaisResponseStatus;
import com.bruno.MyFinances.dto.usuario.ExcluirContaRequest;
import com.bruno.MyFinances.dto.usuario.UserRequest;
import com.bruno.MyFinances.service.usuario.ExclusaoContaService;


/**
 * Entrada da API para a exclusão definitiva da conta.
 * Toda a regra fica no ExclusaoContaService.
 */
@RestController
@RequestMapping("/api")
public class ExcluirConta {

    private final ExclusaoContaService exclusaoContaService;

    public ExcluirConta(ExclusaoContaService exclusaoContaService) {
        this.exclusaoContaService = exclusaoContaService;
    }

    // Passo 1: envia o código de 6 dígitos para o e-mail da conta
    @PostMapping("/solicitarExclusaoConta")
    public DadosPessoaisResponseStatus solicitarExclusaoConta(@RequestBody UserRequest request) {
        return exclusaoContaService.solicitarCodigo(request.getToken());
    }

    // Passo 2: valida o código e exclui tudo definitivamente
    @PostMapping("/confirmarExclusaoConta")
    public DadosPessoaisResponseStatus confirmarExclusaoConta(@RequestBody ExcluirContaRequest request) {
        return exclusaoContaService.confirmarExclusao(request.getToken(), request.getCodigo());
    }
}
