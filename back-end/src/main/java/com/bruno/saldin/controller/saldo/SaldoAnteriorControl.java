package com.bruno.saldin.controller.saldo;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bruno.saldin.dto.movimentacoes.MovimentacaoRequest;
import com.bruno.saldin.dto.saldo.SaldoAnteriorResponse;
import com.bruno.saldin.service.saldo.SaldoAnteriorService;

/** Saldo que sobrou do mês anterior (usado no Início e nos Relatórios). */
@RestController
@RequestMapping("/api")
public class SaldoAnteriorControl {

    private final SaldoAnteriorService saldoAnteriorService;

    public SaldoAnteriorControl(SaldoAnteriorService saldoAnteriorService) {
        this.saldoAnteriorService = saldoAnteriorService;
    }

    @PostMapping("/saldoMesAnterior")
    public SaldoAnteriorResponse saldoMesAnterior(@RequestBody MovimentacaoRequest request) {
        return saldoAnteriorService.consultar(request.getToken(), request.getData());
    }
}
