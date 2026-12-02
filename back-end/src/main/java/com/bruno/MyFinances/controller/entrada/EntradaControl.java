package com.bruno.MyFinances.controller.entrada;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.bruno.MyFinances.dto.entrada.EntradaCriadaResponse;
import com.bruno.MyFinances.dto.entrada.EntradaRequest;
import com.bruno.MyFinances.dto.entrada.EntradaResponse;
import com.bruno.MyFinances.service.entrada.ServiceEntrada;


/**
 * Entrada da API para entradas. Regras no ServiceEntrada.
 */
@RestController
@RequestMapping("/api")
public class EntradaControl {

    private final ServiceEntrada serviceEntradas;

    public EntradaControl(ServiceEntrada serviceEntradas) {
        this.serviceEntradas = serviceEntradas;
    }

    // Totais do mês. Campos mantidos para as telas atuais:
    // valorSalario = entradas fixas · valorExtra = variáveis · valorRendimento = rendimentos
    @PostMapping("/dadosEntrada")
    public EntradaResponse dadosEntrada(@RequestBody EntradaRequest request) {
        List<BigDecimal> soma = serviceEntradas.entradaTotal(request.getToken(), request.getData());

        return new EntradaResponse(
                soma.get(0).toPlainString(),
                soma.get(1).toPlainString(),
                soma.get(2).toPlainString(),
                soma.get(3).toPlainString(),
                String.valueOf(soma.get(4).intValue())
        );
    }

    @PostMapping("/salvarEntrada")
    public EntradaCriadaResponse registrarEntradas(@RequestBody EntradaRequest request) {
        return serviceEntradas.registrar(request);
    }
}
