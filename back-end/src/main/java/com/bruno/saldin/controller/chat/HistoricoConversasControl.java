package com.bruno.saldin.controller.chat;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bruno.saldin.dto.chat.ConversaRequest;
import com.bruno.saldin.dto.chat.ListaConversasResponse;
import com.bruno.saldin.dto.chat.MensagensConversaResponse;
import com.bruno.saldin.dto.chat.StatusConversaResponse;
import com.bruno.saldin.dto.chat.TranscreverRequest;
import com.bruno.saldin.dto.chat.TranscreverResponse;
import com.bruno.saldin.service.chat.HistoricoConversasService;
import com.bruno.saldin.service.chat.TranscricaoService;

/**
 * Histórico do assistente. POST com o token no corpo, como o /api/conversar
 * (o token não vai na URL). Enviar mensagem continua em /api/conversar.
 */
@RestController
@RequestMapping("/api/conversas")
public class HistoricoConversasControl {

    private final HistoricoConversasService historico;
    private final TranscricaoService transcricao;

    public HistoricoConversasControl(HistoricoConversasService historico, TranscricaoService transcricao) {
        this.historico = historico;
        this.transcricao = transcricao;
    }

    /** Pergunta falada: devolve o texto para a caixa de mensagem (nada é salvo). */
    @PostMapping("/transcrever")
    public TranscreverResponse transcrever(@RequestBody TranscreverRequest request) {
        return transcricao.transcrever(request);
    }

    @PostMapping("/listar")
    public ListaConversasResponse listar(@RequestBody ConversaRequest request) {
        return historico.listar(request);
    }

    @PostMapping("/mensagens")
    public MensagensConversaResponse mensagens(@RequestBody ConversaRequest request) {
        return historico.mensagens(request);
    }

    @PostMapping("/excluir")
    public StatusConversaResponse excluir(@RequestBody ConversaRequest request) {
        return historico.excluir(request);
    }
}
