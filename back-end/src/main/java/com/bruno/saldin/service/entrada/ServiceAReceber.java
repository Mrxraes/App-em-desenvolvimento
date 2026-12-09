package com.bruno.saldin.service.entrada;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import com.bruno.saldin.models.investimento.Investimento;
import com.bruno.saldin.repository.entrada.EntradaAReceberRepository;
import com.bruno.saldin.repository.investimento.InvestimentoAInvestirRepository;
import com.bruno.saldin.service.comum.Pendencias;
import com.bruno.saldin.service.comum.Periodo;
import com.bruno.saldin.service.investimento.InvestimentoService;

/**
 * "A receber": entradas com data POSTERIOR a hoje.
 *
 * Mesma regra de data do "A pagar" (Pendencias): do dia seguinte ao escolhido até o fim do mês.
 * Entra no "Após pendências" da tela Início.
 *
 * Também calcula a ESTIMATIVA de rendimentos do resto do mês. Ela é só
 * informativa: não entra no "A receber" nem no "Após pendências".
 */
@Service
public class ServiceAReceber {

    private final EntradaAReceberRepository repoAReceber;
    private final InvestimentoAInvestirRepository repoInvestimentos;
    private final Clock relogio;

    @Autowired
    public ServiceAReceber(EntradaAReceberRepository repoAReceber,
                           InvestimentoAInvestirRepository repoInvestimentos) {
        this(repoAReceber, repoInvestimentos, Clock.system(Pendencias.FUSO_APP));
    }

    /** Relógio injetável: permite testar a virada do dia sem depender da hora real. */
    ServiceAReceber(EntradaAReceberRepository repoAReceber,
                    InvestimentoAInvestirRepository repoInvestimentos,
                    Clock relogio) {
        this.repoAReceber = repoAReceber;
        this.repoInvestimentos = repoInvestimentos;
        this.relogio = relogio;
    }

    /** Total a receber do dia seguinte ao escolhido até o fim do mês. */
    public BigDecimal totalDoMes(Long idUsuario, LocalDateTime dataReferencia) {
        if (idUsuario == null || dataReferencia == null) {
            return BigDecimal.ZERO;
        }
        return Pendencias.doMesParaTotais(dataReferencia)
                .map(p -> repoAReceber.somarAReceber(idUsuario, p.inicio(), p.fim()))
                .map(total -> total == null ? BigDecimal.ZERO : total)
                .orElse(BigDecimal.ZERO);
    }

    /** Ids das entradas a receber no mês da data (para a lista de Transações). */
    public Set<Long> idsDoMes(Long idUsuario, LocalDateTime dataReferencia) {
        if (idUsuario == null || dataReferencia == null) {
            return Set.of();
        }
        return Pendencias.doMesParaLista(relogio, dataReferencia)
                .<Set<Long>>map(p -> new HashSet<>(repoAReceber.idsAReceber(idUsuario, p.inicio(), p.fim())))
                .orElse(Set.of());
    }

    /**
     * Estimativa do que os investimentos ainda vão render no mês (do dia seguinte ao escolhido até o fim).
     *
     * Para cada aporte feito antes desse período:
     *   rendimento = valor × ((1 + taxa mensal)^(fração do mês) − 1)
     * A fração é o tempo que falta no mês dividido pelo mês inteiro. Se o prazo do
     * aporte acabar antes do fim do mês, conta só até o fim do prazo.
     * Aportes sem taxa ficam de fora. Último dia do mês → zero.
     */
    public BigDecimal rendimentosEstimadosDoMes(Long idUsuario, LocalDateTime dataReferencia) {
        if (idUsuario == null || dataReferencia == null) {
            return BigDecimal.ZERO;
        }
        return Pendencias.doMesParaTotais(dataReferencia)
                .map(p -> estimar(repoInvestimentos.aportesAntesDe(idUsuario, p.inicio()), p))
                .orElse(BigDecimal.ZERO);
    }

    private static BigDecimal estimar(List<Investimento> aportes, Periodo periodo) {
        LocalDateTime inicioMes = periodo.fim().minusMonths(1);
        double segundosDoMes = Duration.between(inicioMes, periodo.fim()).getSeconds();

        BigDecimal total = BigDecimal.ZERO;
        for (Investimento aporte : aportes == null ? List.<Investimento>of() : aportes) {
            Double mensal = InvestimentoService.taxaMensal(aporte.getTaxaPercentual(), aporte.getPeriodoTaxa());
            if (mensal == null || aporte.getValor() == null || aporte.getDataRegistro() == null) {
                continue;
            }

            LocalDateTime fim = periodo.fim();
            if (aporte.getPrazoMeses() != null) {
                LocalDateTime fimDoPrazo = aporte.getDataRegistro().plusMonths(aporte.getPrazoMeses());
                if (fimDoPrazo.isBefore(fim)) {
                    fim = fimDoPrazo;
                }
            }
            if (!fim.isAfter(periodo.inicio())) {
                continue; // prazo já terminou
            }

            double fracao = Duration.between(periodo.inicio(), fim).getSeconds() / segundosDoMes;
            double fator = Math.pow(1 + mensal, fracao) - 1;
            total = total.add(aporte.getValor().multiply(BigDecimal.valueOf(fator), MathContext.DECIMAL64));
        }
        return total.setScale(2, RoundingMode.HALF_EVEN);
    }
}
