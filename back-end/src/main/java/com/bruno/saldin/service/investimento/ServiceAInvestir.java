package com.bruno.saldin.service.investimento;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import com.bruno.saldin.repository.investimento.InvestimentoAInvestirRepository;
import com.bruno.saldin.service.comum.Pendencias;

/**
 * "A investir": aportes com data POSTERIOR a hoje (agendados).
 *
 * Mesma regra de data do "A pagar" (Pendencias): de amanhã até o fim do mês.
 * Não entram no total "Investido" do mês; são descontados no "Após pendências".
 */
@Service
public class ServiceAInvestir {

    private final InvestimentoAInvestirRepository repoAInvestir;
    private final Clock relogio;

    @Autowired
    public ServiceAInvestir(InvestimentoAInvestirRepository repoAInvestir) {
        this(repoAInvestir, Clock.system(Pendencias.FUSO_APP));
    }

    /** Relógio injetável: permite testar a virada do dia sem depender da hora real. */
    ServiceAInvestir(InvestimentoAInvestirRepository repoAInvestir, Clock relogio) {
        this.repoAInvestir = repoAInvestir;
        this.relogio = relogio;
    }

    /** Total a investir no mês da data de referência: de amanhã até o fim do mês. */
    public BigDecimal totalDoMes(Long idUsuario, LocalDateTime dataReferencia) {
        if (idUsuario == null || dataReferencia == null) {
            return BigDecimal.ZERO;
        }
        return Pendencias.doMesParaTotais(relogio, dataReferencia)
                .map(p -> repoAInvestir.somarAInvestir(idUsuario, p.inicio(), p.fim()))
                .map(total -> total == null ? BigDecimal.ZERO : total)
                .orElse(BigDecimal.ZERO);
    }

    /** Ids dos aportes a investir no mês da data (para a lista de Transações). */
    public Set<Long> idsDoMes(Long idUsuario, LocalDateTime dataReferencia) {
        if (idUsuario == null || dataReferencia == null) {
            return Set.of();
        }
        return Pendencias.doMesParaLista(relogio, dataReferencia)
                .<Set<Long>>map(p -> new HashSet<>(repoAInvestir.idsAInvestir(idUsuario, p.inicio(), p.fim())))
                .orElse(Set.of());
    }
}
