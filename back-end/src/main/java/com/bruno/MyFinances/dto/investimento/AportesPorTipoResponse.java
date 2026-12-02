package com.bruno.MyFinances.dto.investimento;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Resposta de POST /api/aportesPorTipo: todos os aportes de um tipo de investimento
 * (mais recente primeiro), cada um com a sua projeção quando houver taxa.
 *
 * Aporte.origemTaxa     -> USUARIO | REFERENCIA | null (sem taxa → sem projeção)
 * Aporte.prazoInformado -> false quando a projeção usou o prazo padrão (12 meses)
 * Aporte.dataFimProjecao-> data do aporte + prazo da projeção
 */
public class AportesPorTipoResponse {

    public static class Aporte {
        private final Long id;
        private final String nome;
        private final BigDecimal valor;
        private final LocalDate dataRegistro;
        private final BigDecimal taxaPercentual;
        private final String periodoTaxa;
        private final String origemTaxa;
        private final boolean prazoInformado;
        private final InvestimentoCriadoResponse.Projecao projecao;
        private final LocalDate dataFimProjecao;

        public Aporte(Long id, String nome, BigDecimal valor, LocalDate dataRegistro, BigDecimal taxaPercentual,
                      String periodoTaxa, String origemTaxa, boolean prazoInformado,
                      InvestimentoCriadoResponse.Projecao projecao, LocalDate dataFimProjecao) {
            this.id = id;
            this.nome = nome;
            this.valor = valor;
            this.dataRegistro = dataRegistro;
            this.taxaPercentual = taxaPercentual;
            this.periodoTaxa = periodoTaxa;
            this.origemTaxa = origemTaxa;
            this.prazoInformado = prazoInformado;
            this.projecao = projecao;
            this.dataFimProjecao = dataFimProjecao;
        }

        public Long getId() { return id; }
        public String getNome() { return nome; }
        public BigDecimal getValor() { return valor; }
        public LocalDate getDataRegistro() { return dataRegistro; }
        public BigDecimal getTaxaPercentual() { return taxaPercentual; }
        public String getPeriodoTaxa() { return periodoTaxa; }
        public String getOrigemTaxa() { return origemTaxa; }
        public boolean isPrazoInformado() { return prazoInformado; }
        public InvestimentoCriadoResponse.Projecao getProjecao() { return projecao; }
        public LocalDate getDataFimProjecao() { return dataFimProjecao; }
    }

    /**
     * "Tudo junto": todos os aportes somados numa mesma data final (hoje + meses).
     *
     * Pela taxa de cada aporte (nulos se nenhum aporte tem taxa):
     *   cada aporte rende pela sua própria taxa desde a data em que foi feito;
     *   aportes sem taxa ficam de fora (contados em aportesSemTaxa).
     * Comparação 100% do CDI (nulos se o CDI ainda não foi obtido):
     *   TODOS os aportes, como se estivessem juntos rendendo 100% do CDI atual.
     */
    public static class ProjecaoConjunta {
        private final int meses;
        private final LocalDate dataFim;
        private final BigDecimal valorAplicado;
        private final BigDecimal valorFinal;
        private final BigDecimal rendimento;
        private final int aportesConsiderados;
        private final int aportesSemTaxa;
        private final BigDecimal valorAplicadoTotal;
        private final BigDecimal valorFinalCdi;
        private final BigDecimal rendimentoCdi;

        public ProjecaoConjunta(int meses, LocalDate dataFim, BigDecimal valorAplicado, BigDecimal valorFinal,
                                BigDecimal rendimento, int aportesConsiderados, int aportesSemTaxa,
                                BigDecimal valorAplicadoTotal, BigDecimal valorFinalCdi, BigDecimal rendimentoCdi) {
            this.meses = meses;
            this.dataFim = dataFim;
            this.valorAplicado = valorAplicado;
            this.valorFinal = valorFinal;
            this.rendimento = rendimento;
            this.aportesConsiderados = aportesConsiderados;
            this.aportesSemTaxa = aportesSemTaxa;
            this.valorAplicadoTotal = valorAplicadoTotal;
            this.valorFinalCdi = valorFinalCdi;
            this.rendimentoCdi = rendimentoCdi;
        }

        public int getMeses() { return meses; }
        public LocalDate getDataFim() { return dataFim; }
        public BigDecimal getValorAplicado() { return valorAplicado; }
        public BigDecimal getValorFinal() { return valorFinal; }
        public BigDecimal getRendimento() { return rendimento; }
        public int getAportesConsiderados() { return aportesConsiderados; }
        public int getAportesSemTaxa() { return aportesSemTaxa; }
        public BigDecimal getValorAplicadoTotal() { return valorAplicadoTotal; }
        public BigDecimal getValorFinalCdi() { return valorFinalCdi; }
        public BigDecimal getRendimentoCdi() { return rendimentoCdi; }
    }

    private final boolean sucesso;
    private final String mensagem;
    private final List<Aporte> aportes;
    private final List<ProjecaoConjunta> projecoesConjuntas; // 6, 12 e 24 meses
    private final BigDecimal taxaCdiAnual;                   // % ao ano usado na comparação (null sem CDI)
    private final LocalDate dataCdi;                         // data do valor do CDI no Banco Central

    public AportesPorTipoResponse(boolean sucesso, String mensagem, List<Aporte> aportes,
                                  List<ProjecaoConjunta> projecoesConjuntas,
                                  BigDecimal taxaCdiAnual, LocalDate dataCdi) {
        this.sucesso = sucesso;
        this.mensagem = mensagem;
        this.aportes = aportes;
        this.projecoesConjuntas = projecoesConjuntas;
        this.taxaCdiAnual = taxaCdiAnual;
        this.dataCdi = dataCdi;
    }

    public static AportesPorTipoResponse falha(String mensagem) {
        return new AportesPorTipoResponse(false, mensagem, List.of(), List.of(), null, null);
    }

    public boolean isSucesso() { return sucesso; }
    public String getMensagem() { return mensagem; }
    public List<Aporte> getAportes() { return aportes; }
    public List<ProjecaoConjunta> getProjecoesConjuntas() { return projecoesConjuntas; }
    public BigDecimal getTaxaCdiAnual() { return taxaCdiAnual; }
    public LocalDate getDataCdi() { return dataCdi; }
}
