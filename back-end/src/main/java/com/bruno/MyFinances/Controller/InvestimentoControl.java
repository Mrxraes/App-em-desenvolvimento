package com.bruno.MyFinances.Controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bruno.MyFinances.dto.AportesPorTipoRequest;
import com.bruno.MyFinances.dto.AportesPorTipoResponse;
import com.bruno.MyFinances.dto.CategoriasResponse;
import com.bruno.MyFinances.dto.InvestimentoCriadoResponse;
import com.bruno.MyFinances.dto.InvestimentoRequest;
import com.bruno.MyFinances.dto.ResumoCategoriasRequest;
import com.bruno.MyFinances.dto.ResumoCategoriasResponse;
import com.bruno.MyFinances.dto.SimulacaoInvestimentoRequest;
import com.bruno.MyFinances.dto.SimulacaoInvestimentoResponse;
import com.bruno.MyFinances.dto.TaxasReferenciaResponse;
import com.bruno.MyFinances.service.CategoriaService;
import com.bruno.MyFinances.service.InvestimentoService;
import com.bruno.MyFinances.service.ResumoCategoriaService;
import com.bruno.MyFinances.service.TaxaReferenciaService;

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
