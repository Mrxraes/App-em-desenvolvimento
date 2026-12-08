package com.bruno.saldin.controller.movimentacoes;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.bruno.saldin.dto.movimentacoes.AlterarMovimentacaoRequest;
import com.bruno.saldin.dto.movimentacoes.MovimentacaoRequest;
import com.bruno.saldin.dto.movimentacoes.MovimentacaoResponse;
import com.bruno.saldin.dto.movimentacoes.OperacaoMovimentacaoResponse;
import com.bruno.saldin.dto.movimentacoes.RemoverMovimentacaoRequest;
import com.bruno.saldin.dto.movimentacoes.TodasMovimentacoesResponse;
import com.bruno.saldin.service.movimentacoes.MovimentacoesService;



@RestController
@RequestMapping("/api")
public class Movimentacoes {

    private final MovimentacoesService moveService;

    public Movimentacoes(MovimentacoesService moveService) {
        this.moveService = moveService;
    }

    @PostMapping("/quatroMovimentacoes")
    public List<MovimentacaoResponse> fourMove(@RequestBody MovimentacaoRequest request) {


        String token = request.getToken();
        LocalDateTime data = request.getData();
        return moveService.quatroMove(token, data);
    }

    @PostMapping("/allMovimentacoes")
    public List<TodasMovimentacoesResponse> allMove(@RequestBody MovimentacaoRequest request) {

        String token = request.getToken();
        LocalDateTime data = request.getData();
        return moveService.buscarTodasMovimentacoes(token, data);
    }

    @PostMapping("/removerMovimentacao")
    public OperacaoMovimentacaoResponse removerMovimentacao(
            @RequestBody RemoverMovimentacaoRequest request
    ) {
        return moveService.removerMovimentacao(request);
    }

    @PostMapping("/alterarMovimentacao")
    public OperacaoMovimentacaoResponse alterarMovimentacao(
            @RequestBody AlterarMovimentacaoRequest request
    ) {
        return moveService.alterarMovimentacao(request);
    }
}
