package com.bruno.saldin.controller.consultor;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bruno.saldin.dto.consultor.PreferenciasConsultorRequest;
import com.bruno.saldin.dto.consultor.PreferenciasConsultorResponse;
import com.bruno.saldin.service.consultor.PersonalizacaoConsultorService;

/**
 * Tela "Personalizar seu consultor" (Configurações e engrenagem do chat).
 * POST com o token no corpo, como o resto do chat.
 */
@RestController
@RequestMapping("/api/consultor/preferencias")
public class PersonalizacaoConsultorControl {

    private final PersonalizacaoConsultorService personalizacao;

    public PersonalizacaoConsultorControl(PersonalizacaoConsultorService personalizacao) {
        this.personalizacao = personalizacao;
    }

    @PostMapping
    public PreferenciasConsultorResponse buscar(@RequestBody PreferenciasConsultorRequest request) {
        return personalizacao.buscar(request);
    }

    @PostMapping("/salvar")
    public PreferenciasConsultorResponse salvar(@RequestBody PreferenciasConsultorRequest request) {
        return personalizacao.salvar(request);
    }
}
