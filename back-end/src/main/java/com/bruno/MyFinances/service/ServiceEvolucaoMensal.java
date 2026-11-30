package com.bruno.MyFinances.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.bruno.MyFinances.dto.EvolucaoMensalItemResponse;
import com.bruno.MyFinances.dto.EvolucaoMensalRequest;
import com.bruno.MyFinances.dto.EvolucaoMensalResponse;
import com.bruno.MyFinances.models.Entrada;
import com.bruno.MyFinances.models.Saida;
import com.bruno.MyFinances.repository.EntradaRepository;
import com.bruno.MyFinances.repository.SaidaRepository;
import com.bruno.MyFinances.repository.TokenLoginRepository;

@Service
public class ServiceEvolucaoMensal {

    private final EntradaRepository repoEntrada;
    private final SaidaRepository repoSaida;
    private final TokenLoginRepository tokenLoginRepositorio;

    public ServiceEvolucaoMensal(EntradaRepository repoEntrada,
                                 SaidaRepository repoSaida,
                                 TokenLoginRepository tokenLoginRepositorio) {
        this.repoEntrada = repoEntrada;
        this.repoSaida = repoSaida;
        this.tokenLoginRepositorio = tokenLoginRepositorio;
    }

    public EvolucaoMensalResponse evolucaoMensal(EvolucaoMensalRequest request) {

        // 1. Validação
        if (request == null
                || request.getToken() == null
                || request.getToken().isBlank()
                || request.getData() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Token e data são obrigatórios.");
        }

        // 2. Usuário identificado pelo token
        Long id = tokenLoginRepositorio.getId(request.getToken());
        if (id == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sessão inválida.");
        }

        // 3. Intervalo: 01/01 do ano até o 1º dia do mês seguinte (exclusivo)
        LocalDateTime data = request.getData();
        LocalDateTime dataInicial = LocalDate.of(data.getYear(), 1, 1).atStartOfDay();
        LocalDateTime dataFinal = YearMonth.from(data).plusMonths(1).atDay(1).atStartOfDay();

        // 4. Consultas independentes
        List<Entrada> entradasBanco = repoEntrada.selectEvolucaoMensal(id, dataInicial, dataFinal);
        List<Saida> saidasBanco = repoSaida.selectEvolucaoMensal(id, dataInicial, dataFinal);

        // 5. Dois ArrayLists independentes (nunca null)
        ArrayList<EvolucaoMensalItemResponse> listaEntradas = new ArrayList<>();
        ArrayList<EvolucaoMensalItemResponse> listaSaidas = new ArrayList<>();

        if (entradasBanco != null) {
            for (Entrada e : entradasBanco) {
                listaEntradas.add(new EvolucaoMensalItemResponse(
                        e.getNome(), e.getDataRegistro(), e.getTipo(), e.getValor(), e.getObs()));
            }
        }

        if (saidasBanco != null) {
            for (Saida s : saidasBanco) {
                listaSaidas.add(new EvolucaoMensalItemResponse(
                        s.getNome(), s.getDataRegistro(), s.getTipo(), s.getValor(), s.getObs()));
            }
        }

        return new EvolucaoMensalResponse(listaEntradas, listaSaidas);
    }
}
