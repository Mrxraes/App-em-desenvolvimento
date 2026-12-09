package com.bruno.saldin.dto.relatorio;

import java.math.BigDecimal;
import java.util.List;

/**
 * Resposta de POST /api/resumoCategorias (mês até a data informada).
 *
 * totalEntradas     -> inclui rendimentos de investimentos
 * totalGastos       -> SEM investimentos
 * totalInvestido    -> aportes
 * saldo             -> entradas − gastos − investido
 * categorias        -> total por categoria (entradas, gastos e investimentos)
 * desempenhoMes     -> por tipo de investimento: aplicado × rendido no mês
 * desempenhoTotal   -> o mesmo, acumulado desde o início (qual rende mais)
 */
public class ResumoCategoriasResponse {

    public static class ItemCategoria {
        private final String movimento;
        private final String natureza;
        private final String codigo;
        private final String nome;
        private final String icone;
        private final BigDecimal total;

        public ItemCategoria(String movimento, String natureza, String codigo, String nome, String icone, BigDecimal total) {
            this.movimento = movimento;
            this.natureza = natureza;
            this.codigo = codigo;
            this.nome = nome;
            this.icone = icone;
            this.total = total;
        }

        public String getMovimento() { return movimento; }
        public String getNatureza() { return natureza; }
        public String getCodigo() { return codigo; }
        public String getNome() { return nome; }
        public String getIcone() { return icone; }
        public BigDecimal getTotal() { return total; }
    }

    public static class Desempenho {
        private final String codigo;
        private final String nome;
        private final String icone;
        private final BigDecimal aportado;
        private final BigDecimal rendido;
        // rendido ÷ aportado × 100 (nulo quando nada foi aplicado no período)
        private final BigDecimal rentabilidadePercentual;

        public Desempenho(String codigo, String nome, String icone, BigDecimal aportado, BigDecimal rendido,
                          BigDecimal rentabilidadePercentual) {
            this.codigo = codigo;
            this.nome = nome;
            this.icone = icone;
            this.aportado = aportado;
            this.rendido = rendido;
            this.rentabilidadePercentual = rentabilidadePercentual;
        }

        public String getCodigo() { return codigo; }
        public String getNome() { return nome; }
        public String getIcone() { return icone; }
        public BigDecimal getAportado() { return aportado; }
        public BigDecimal getRendido() { return rendido; }
        public BigDecimal getRentabilidadePercentual() { return rentabilidadePercentual; }
    }

    private final BigDecimal totalEntradas;
    private final BigDecimal totalGastos;
    private final BigDecimal totalInvestido;
    private final BigDecimal saldo;
    private final List<ItemCategoria> categorias;
    private final List<Desempenho> desempenhoMes;
    private final List<Desempenho> desempenhoTotal;

    public ResumoCategoriasResponse(BigDecimal totalEntradas, BigDecimal totalGastos, BigDecimal totalInvestido,
                                    BigDecimal saldo, List<ItemCategoria> categorias,
                                    List<Desempenho> desempenhoMes, List<Desempenho> desempenhoTotal) {
        this.totalEntradas = totalEntradas;
        this.totalGastos = totalGastos;
        this.totalInvestido = totalInvestido;
        this.saldo = saldo;
        this.categorias = categorias;
        this.desempenhoMes = desempenhoMes;
        this.desempenhoTotal = desempenhoTotal;
    }

    public BigDecimal getTotalEntradas() { return totalEntradas; }
    public BigDecimal getTotalGastos() { return totalGastos; }
    public BigDecimal getTotalInvestido() { return totalInvestido; }
    public BigDecimal getSaldo() { return saldo; }
    public List<ItemCategoria> getCategorias() { return categorias; }
    public List<Desempenho> getDesempenhoMes() { return desempenhoMes; }
    public List<Desempenho> getDesempenhoTotal() { return desempenhoTotal; }

    // A PAGAR: despesas futuras do mês (do dia seguinte ao escolhido até o fim). Não fazem parte de totalGastos.
    private BigDecimal totalAPagar = BigDecimal.ZERO;

    public ResumoCategoriasResponse comTotalAPagar(BigDecimal totalAPagar) {
        this.totalAPagar = totalAPagar == null ? BigDecimal.ZERO : totalAPagar;
        return this;
    }

    public BigDecimal getTotalAPagar() { return totalAPagar; }

    // A RECEBER: entradas futuras do mês (do dia seguinte ao escolhido até o fim). Não fazem parte de totalEntradas.
    private BigDecimal totalAReceber = BigDecimal.ZERO;

    public ResumoCategoriasResponse comTotalAReceber(BigDecimal totalAReceber) {
        this.totalAReceber = totalAReceber == null ? BigDecimal.ZERO : totalAReceber;
        return this;
    }

    public BigDecimal getTotalAReceber() { return totalAReceber; }
}
