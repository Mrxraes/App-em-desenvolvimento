package com.bruno.saldin.service.chat.ia;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.bruno.saldin.config.HorarioBrasiliaConfig;
import com.bruno.saldin.dto.movimentacoes.TodasMovimentacoesResponse;
import com.bruno.saldin.repository.investimento.InvestimentoRepository;
import com.bruno.saldin.service.movimentacoes.MovimentacoesService;
import com.bruno.saldin.service.saldo.SaldoAnteriorService;

/**
 * Resumo financeiro do usuário enviado ao Gemini junto com a pergunta.
 *
 * PRIVACIDADE: só números, categorias, datas e o nome que a pessoa deu a cada
 * lançamento. Nunca vão nome, sobrenome, e-mail, CPF nem as observações.
 *
 * Os números seguem as mesmas regras das telas:
 *   saldo atual  = sobrou do mês anterior + entradas − gastos − aportes já realizados;
 *   pendências   = lançamentos com data depois de hoje (a receber / a pagar / a investir).
 */
@Service
public class ContextoFinanceiroChat {

    private static final Locale PT_BR = Locale.of("pt", "BR");
    private static final DateTimeFormatter DIA_MES = DateTimeFormatter.ofPattern("dd/MM");
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final int MAX_MOVIMENTACOES = 40;

    private final MovimentacoesService movimentacoesService;
    private final SaldoAnteriorService saldoAnteriorService;
    private final InvestimentoRepository investimentoRepository;
    private final Clock relogio;

    @Autowired
    public ContextoFinanceiroChat(
            MovimentacoesService movimentacoesService,
            SaldoAnteriorService saldoAnteriorService,
            InvestimentoRepository investimentoRepository
    ) {
        this(movimentacoesService, saldoAnteriorService, investimentoRepository, Clock.systemUTC());
    }

    ContextoFinanceiroChat(
            MovimentacoesService movimentacoesService,
            SaldoAnteriorService saldoAnteriorService,
            InvestimentoRepository investimentoRepository,
            Clock relogio
    ) {
        this.movimentacoesService = movimentacoesService;
        this.saldoAnteriorService = saldoAnteriorService;
        this.investimentoRepository = investimentoRepository;
        this.relogio = relogio;
    }

    /** Totais de um conjunto de lançamentos. */
    private static final class Totais {
        BigDecimal entradas = BigDecimal.ZERO;
        BigDecimal gastos = BigDecimal.ZERO;
        BigDecimal investido = BigDecimal.ZERO;

        BigDecimal resultado() {
            return entradas.subtract(gastos).subtract(investido);
        }
    }

    /**
     * Texto com os dados do mês da data escolhida no app.
     *
     * @param salario salário informado em Dados Pessoais (zero = não informado)
     */
    public String montar(Long idUsuario, String token, LocalDateTime dataEscolhida, String tela, BigDecimal salario) {
        LocalDate hoje = LocalDate.now(relogio.withZone(HorarioBrasiliaConfig.FUSO_BRASILIA));
        LocalDateTime data = dataEscolhida != null ? dataEscolhida : hoje.atTime(12, 0);

        List<TodasMovimentacoesResponse> doMes = lista(movimentacoesService.buscarTodasMovimentacoes(token, data));
        List<TodasMovimentacoesResponse> doMesAnterior =
                lista(movimentacoesService.buscarTodasMovimentacoes(token, data.minusMonths(1)));
        BigDecimal sobrouMesAnterior = nz(saldoAnteriorService.consultar(token, data).getSaldoMesAnterior());
        BigDecimal totalInvestido = nz(investimentoRepository.somarPeriodo(
                idUsuario, LocalDate.of(1900, 1, 1).atStartOfDay(), hoje.plusDays(1).atStartOfDay()));

        Totais realizado = new Totais();
        Totais pendente = new Totais();
        Map<String, BigDecimal> gastosPorCategoria = new LinkedHashMap<>();
        Map<String, BigDecimal> entradasPorCategoria = new LinkedHashMap<>();
        Map<String, BigDecimal> aportesPorTipo = new LinkedHashMap<>();

        for (TodasMovimentacoesResponse m : doMes) {
            BigDecimal valor = valor(m);
            boolean ehPendente = m.isAPagar() || m.isAReceber() || m.isAInvestir();
            Totais alvo = ehPendente ? pendente : realizado;

            switch (tabela(m)) {
                case "entrada" -> {
                    alvo.entradas = alvo.entradas.add(valor);
                    if (!ehPendente) somar(entradasPorCategoria, categoria(m), valor);
                }
                case "investimento" -> {
                    alvo.investido = alvo.investido.add(valor);
                    if (!ehPendente) somar(aportesPorTipo, categoria(m), valor);
                }
                default -> {
                    alvo.gastos = alvo.gastos.add(valor);
                    if (!ehPendente) somar(gastosPorCategoria, categoria(m), valor);
                }
            }
        }

        Totais mesAnterior = new Totais();
        for (TodasMovimentacoesResponse m : doMesAnterior) {
            switch (tabela(m)) {
                case "entrada" -> mesAnterior.entradas = mesAnterior.entradas.add(valor(m));
                case "investimento" -> mesAnterior.investido = mesAnterior.investido.add(valor(m));
                default -> mesAnterior.gastos = mesAnterior.gastos.add(valor(m));
            }
        }

        BigDecimal saldoAtual = sobrouMesAnterior.add(realizado.resultado());
        BigDecimal saldoPrevisto = saldoAtual.add(pendente.resultado());
        String nomeMes = nomeMes(data.toLocalDate());
        String nomeMesAnterior = nomeMes(data.toLocalDate().minusMonths(1));

        StringBuilder t = new StringBuilder();
        t.append("Hoje: ").append(hoje.format(DATA)).append(" (")
                .append(hoje.getDayOfWeek().getDisplayName(TextStyle.FULL, PT_BR)).append(").\n");
        t.append("Mês que a pessoa está vendo no app: ").append(nomeMes).append(".\n");
        if (tela != null && !tela.isBlank()) {
            t.append("Tela aberta no app: ").append(tela).append(".\n");
        }
        t.append("Salário informado em Dados Pessoais: ")
                .append(salario != null && salario.signum() > 0 ? moeda(salario) : "não informado").append(".\n\n");

        YearMonth mesVisto = YearMonth.from(data);
        YearMonth mesDeHoje = YearMonth.from(hoje);

        t.append("SALDO DA CONTA\n");
        t.append("• Sobrou do mês anterior: ").append(moeda(sobrouMesAnterior)).append('\n');
        if (mesVisto.isBefore(mesDeHoje)) {
            t.append("• Saldo no fim de ").append(nomeMes).append(" (mês já fechado): ")
                    .append(moeda(saldoPrevisto)).append("\n\n");
        } else if (mesVisto.isAfter(mesDeHoje)) {
            t.append("• Mês futuro: todos os lançamentos dele ainda são previsões.\n");
            t.append("• Saldo previsto no fim de ").append(nomeMes).append(": ")
                    .append(moeda(saldoPrevisto)).append("\n\n");
        } else {
            t.append("• Saldo atual (já inclui o que sobrou do mês anterior): ").append(moeda(saldoAtual)).append('\n');
            t.append("• Saldo previsto no fim do mês, depois das pendências: ")
                    .append(moeda(saldoPrevisto)).append("\n\n");
        }

        t.append(nomeMes.toUpperCase(PT_BR)).append(" — JÁ REALIZADO\n");
        t.append("• Entradas: ").append(moeda(realizado.entradas)).append('\n');
        t.append("• Gastos: ").append(moeda(realizado.gastos)).append('\n');
        t.append("• Investido (aportes): ").append(moeda(realizado.investido)).append('\n');
        t.append("• Sobra do mês, só os lançamentos deste mês (entradas − gastos − investido; NÃO é o saldo da conta): ").append(moeda(realizado.resultado())).append('\n');
        if (salario != null && salario.signum() > 0 && realizado.gastos.signum() > 0) {
            t.append("• Gastos em % do salário: ").append(percentual(realizado.gastos, salario)).append('\n');
        }

        t.append("\nPENDÊNCIAS ATÉ O FIM DE ").append(nomeMes.toUpperCase(PT_BR)).append(" (datas futuras)\n");
        t.append("• A receber: ").append(moeda(pendente.entradas)).append('\n');
        t.append("• A pagar: ").append(moeda(pendente.gastos)).append('\n');
        t.append("• A investir: ").append(moeda(pendente.investido)).append('\n');

        t.append("\nGASTOS POR CATEGORIA (realizados)\n").append(listarCategorias(gastosPorCategoria, realizado.gastos));
        t.append("\nENTRADAS POR CATEGORIA (realizadas)\n").append(listarCategorias(entradasPorCategoria, realizado.entradas));
        t.append("\nAPORTES POR TIPO DE INVESTIMENTO (no mês)\n").append(listarCategorias(aportesPorTipo, realizado.investido));
        t.append("\nTotal já investido (todos os aportes até hoje): ").append(moeda(totalInvestido)).append('\n');

        t.append("\nMÊS ANTERIOR (").append(nomeMesAnterior).append(")\n");
        t.append("• Entradas: ").append(moeda(mesAnterior.entradas))
                .append(" · Gastos: ").append(moeda(mesAnterior.gastos))
                .append(" · Investido: ").append(moeda(mesAnterior.investido))
                .append(" · Sobra do mês: ").append(moeda(mesAnterior.resultado())).append('\n');

        t.append("\nLANÇAMENTOS DE ").append(nomeMes.toUpperCase(PT_BR));
        if (doMes.isEmpty()) {
            t.append("\n• Nenhum lançamento neste mês.\n");
        } else {
            t.append(" (mais recentes primeiro")
                    .append(doMes.size() > MAX_MOVIMENTACOES ? ", só os " + MAX_MOVIMENTACOES + " últimos" : "")
                    .append(")\n");
            doMes.stream()
                    .sorted(Comparator.comparing(
                            (TodasMovimentacoesResponse m) -> m.getDataRegistro() == null ? "" : m.getDataRegistro())
                            .reversed())
                    .limit(MAX_MOVIMENTACOES)
                    .forEach(m -> t.append(linhaLancamento(m)).append('\n'));
        }

        return t.toString();
    }

    private static String linhaLancamento(TodasMovimentacoesResponse m) {
        String tipo = switch (tabela(m)) {
            case "entrada" -> m.isAReceber() ? "Entrada (a receber)" : "Entrada";
            case "investimento" -> m.isAInvestir() ? "Aporte (a investir)" : "Aporte";
            default -> m.isAPagar() ? "Gasto (a pagar)" : "Gasto";
        };
        return "• " + dia(m.getDataRegistro()) + " · " + tipo + " · " + categoria(m)
                + " · \"" + curto(m.getNome(), 40) + "\" · " + moeda(valor(m));
    }

    private static String listarCategorias(Map<String, BigDecimal> porCategoria, BigDecimal total) {
        if (porCategoria.isEmpty()) {
            return "• Nenhum.\n";
        }
        List<Map.Entry<String, BigDecimal>> ordenadas = new ArrayList<>(porCategoria.entrySet());
        ordenadas.sort(Map.Entry.<String, BigDecimal>comparingByValue().reversed());

        StringBuilder t = new StringBuilder();
        for (Map.Entry<String, BigDecimal> e : ordenadas) {
            t.append("• ").append(e.getKey()).append(": ").append(moeda(e.getValue()))
                    .append(" (").append(percentual(e.getValue(), total)).append(")\n");
        }
        return t.toString();
    }

    // ---------------------------------------------------------
    // Utilitários
    // ---------------------------------------------------------

    private static List<TodasMovimentacoesResponse> lista(List<TodasMovimentacoesResponse> lista) {
        if (lista == null) {
            return List.of();
        }
        return lista.stream().filter(m -> m != null && valor(m).signum() > 0).toList();
    }

    private static void somar(Map<String, BigDecimal> mapa, String chave, BigDecimal valor) {
        mapa.merge(chave, valor, BigDecimal::add);
    }

    private static String tabela(TodasMovimentacoesResponse m) {
        return m.getTabela() == null ? "" : m.getTabela().trim().toLowerCase(Locale.ROOT);
    }

    private static String categoria(TodasMovimentacoesResponse m) {
        String nome = m.getCategoriaNome();
        if (nome == null || nome.isBlank() || "null".equals(nome)) {
            nome = m.getTipo();
        }
        return nome == null || nome.isBlank() || "null".equals(nome) ? "Sem categoria" : nome.trim();
    }

    private static BigDecimal valor(TodasMovimentacoesResponse m) {
        try {
            return m.getValor() == null ? BigDecimal.ZERO : new BigDecimal(m.getValor().trim());
        } catch (NumberFormatException e) {
            return BigDecimal.ZERO;
        }
    }

    private static String dia(String dataRegistro) {
        if (dataRegistro == null || dataRegistro.length() < 10) {
            return "sem data";
        }
        try {
            return LocalDate.parse(dataRegistro.substring(0, 10)).format(DIA_MES);
        } catch (RuntimeException e) {
            return "sem data";
        }
    }

    private static String curto(String texto, int maximo) {
        if (texto == null) {
            return "";
        }
        String limpo = texto.replace('"', '\'').replaceAll("\\s+", " ").trim();
        return limpo.length() > maximo ? limpo.substring(0, maximo) + "…" : limpo;
    }

    private static String nomeMes(LocalDate data) {
        return data.getMonth().getDisplayName(TextStyle.FULL, PT_BR) + " de " + data.getYear();
    }

    private static String percentual(BigDecimal parte, BigDecimal total) {
        if (total == null || total.signum() <= 0) {
            return "0%";
        }
        return parte.multiply(BigDecimal.valueOf(100)).divide(total, 0, RoundingMode.HALF_UP).toPlainString() + "%";
    }

    private static String moeda(BigDecimal valor) {
        return NumberFormat.getCurrencyInstance(PT_BR).format(valor);
    }

    private static BigDecimal nz(BigDecimal valor) {
        return valor == null ? BigDecimal.ZERO : valor;
    }
}
