package com.bruno.MyFinances.controller.relatorio;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.bruno.MyFinances.dto.relatorio.EvolucaoMensalRequest;
import com.bruno.MyFinances.dto.relatorio.EvolucaoMensalResponse;
import com.bruno.MyFinances.service.relatorio.ServiceEvolucaoMensal;


@RestController
@RequestMapping("/api")
public class EvolucaoMensalControl {

    private final ServiceEvolucaoMensal serviceEvolucaoMensal;

    public EvolucaoMensalControl(ServiceEvolucaoMensal serviceEvolucaoMensal) {
        this.serviceEvolucaoMensal = serviceEvolucaoMensal;
    }

    @PostMapping("/evolucaoMensal")
    public EvolucaoMensalResponse evolucaoMensal(@RequestBody EvolucaoMensalRequest request) {
        return serviceEvolucaoMensal.evolucaoMensal(request);
    }
}
