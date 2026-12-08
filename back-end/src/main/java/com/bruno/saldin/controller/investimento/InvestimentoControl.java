package com.bruno.saldin.controller.investimento;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import com.bruno.saldin.dto.categoria.CategoriasResponse;
import com.bruno.saldin.dto.investimento.AportesPorTipoRequest;
import com.bruno.saldin.dto.investimento.AportesPorTipoResponse;
import com.bruno.saldin.dto.investimento.InvestimentoCriadoResponse;
import com.bruno.saldin.dto.investimento.InvestimentoRequest;
import com.bruno.saldin.dto.investimento.SimulacaoInvestimentoRequest;
import com.bruno.saldin.dto.investimento.SimulacaoInvestimentoResponse;
import com.bruno.saldin.dto.investimento.TaxasReferenciaResponse;
import com.bruno.saldin.dto.relatorio.ResumoCategoriasRequest;
import com.bruno.saldin.dto.relatorio.ResumoCategoriasResponse;
import com.bruno.saldin.service.categoria.CategoriaService;
import com.bruno.saldin.service.investimento.InvestimentoService;
import com.bruno.saldin.service.investimento.TaxaReferenciaService;
import com.bruno.saldin.service.relatorio.ResumoCategoriaService;


/**
 * Categorias, aportes e resumo por categoria.
 */
@RestController
@RequestMapping("/api")
public class InvestimentoControl {

    private final CategoriaService categoriaService;
    private final InvestimentoService investimentoService;
    private final ResumoCategoriaService resumoCategoriaService;
    private final TaxaReferenciaService taxaReferenciaService;

    public InvestimentoControl(CategoriaService categoriaService,
                               InvestimentoService investimentoService,
                               ResumoCategoriaService resumoCategoriaService,
                               TaxaReferenciaService taxaReferenciaService) {
        this.categoriaService = categoriaService;
        this.investimentoService = investimentoService;
        this.resumoCategoriaService = resumoCategoriaService;
        this.taxaReferenciaService = taxaReferenciaService;
    }

    // Árvore de categorias com ícones (o app monta os menus a partir dela)
    @GetMapping("/categorias")
    public CategoriasResponse categorias() {
        return categoriaService.listar();
    }

    // Aporte em investimento (taxa e prazo opcionais → projeção)
    @PostMapping("/salvarInvestimento")
    public InvestimentoCriadoResponse salvarInvestimento(@RequestBody InvestimentoRequest request) {
        return investimentoService.registrar(request);
    }

    // Totais do mês por categoria + desempenho dos investimentos
    @PostMapping("/resumoCategorias")
    public ResumoCategoriasResponse resumoCategorias(@RequestBody ResumoCategoriasRequest request) {
        return resumoCategoriaService.resumo(request.getToken(), request.getData());
    }

    // Selic, CDI, Poupança e IPCA (Banco Central) + referência de cada tipo de investimento
    @GetMapping("/taxasReferencia")
    public TaxasReferenciaResponse taxasReferencia() {
        return taxaReferenciaService.resumo();
    }

    // Prévia da projeção na tela de cadastro (nada é salvo)
    @PostMapping("/simularInvestimento")
    public SimulacaoInvestimentoResponse simularInvestimento(@RequestBody SimulacaoInvestimentoRequest request) {
        return investimentoService.simular(request);
    }

    // Todos os aportes de um tipo de investimento, com a projeção de cada um (detalhe em Relatórios)
    @PostMapping("/aportesPorTipo")
    public AportesPorTipoResponse aportesPorTipo(@RequestBody AportesPorTipoRequest request) {
        return investimentoService.aportesPorTipo(request);
    }
}
