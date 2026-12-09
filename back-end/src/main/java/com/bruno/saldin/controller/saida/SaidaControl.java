package com.bruno.saldin.controller.saida;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.bruno.saldin.dto.saida.SaidaCriadaResponse;
import com.bruno.saldin.dto.saida.SaidaRequest;
import com.bruno.saldin.dto.saida.SaidaResponse;
import com.bruno.saldin.service.saida.CriarSaida;
import com.bruno.saldin.service.saida.ServiceGasto;


/**
 * Entrada da API para gastos. Regras no CriarSaida / ServiceGasto.
 */
@RestController
@RequestMapping("/api")
public class SaidaControl {

    private final CriarSaida criarSaida;
    private final ServiceGasto gasto;

    public SaidaControl(CriarSaida criarSaida, ServiceGasto gasto) {
        this.criarSaida = criarSaida;
        this.gasto = gasto;
    }

    // Investido no mês anterior inteiro (insights de Relatórios)
    @PostMapping("/dadosInvestimentoBefore")
    public SaidaResponse investimentosMonth(@RequestBody SaidaRequest request) {
        String investimentos = gasto.investimentosBeforeMonth(request.getToken(), request.getData()).toPlainString();
        return new SaidaResponse("0", "0", investimentos, "0", "0");
    }

    // Totais do mês: gastos fixos, variáveis, investido e totais
    @PostMapping("/dadosSaida")
    public SaidaResponse consultarGasto(@RequestBody SaidaRequest request) {
        List<BigDecimal> soma = gasto.gastoTotal(request.getToken(), request.getData());

        return new SaidaResponse(
                soma.get(0).toPlainString(),
                soma.get(1).toPlainString(),
                soma.get(2).toPlainString(),
                soma.get(3).toPlainString(),
                String.valueOf(soma.get(4).intValue())
        ).comTotaisSeparados(
                soma.get(5).toPlainString(),
                soma.get(6).toPlainString()
        ).comPorcentagemGastos(
                String.valueOf(soma.get(7).intValue())
        ).comValorAPagar(
                // Cache gravado antes desta versão tem só 8 itens: sem o valor, mostra 0.
                soma.size() > 8 ? soma.get(8).toPlainString() : "0"
        ).comValorAInvestir(
                soma.size() > 9 ? soma.get(9).toPlainString() : "0"
        );
    }

    @PostMapping("/salvarSaida")
    public SaidaCriadaResponse registrarSaidas(@RequestBody SaidaRequest request) {
        return criarSaida.registrar(request);
    }
}
