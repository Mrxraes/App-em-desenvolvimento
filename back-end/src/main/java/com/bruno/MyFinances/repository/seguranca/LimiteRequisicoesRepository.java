package com.bruno.MyFinances.repository.seguranca;

import java.time.Duration;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Repository;


/**
 * Contadores de requisições no Redis (compartilhados pelos 3 backends).
 *
 * Janela fixa: a 1ª requisição cria a chave com validade = janela; as seguintes só somam.
 * Quando a chave expira, a contagem recomeça do zero.
 */
@Repository
public class LimiteRequisicoesRepository {

    private final StringRedisTemplate redis;

    public LimiteRequisicoesRepository(StringRedisTemplate redis) {
        this.redis = redis;
    }

    /** Soma 1 ao contador e devolve o total dentro da janela atual. */
    public long somar(String chave, Duration janela) {
        // Cria com validade só se ainda não existir (NX): a janela não é renovada a cada chamada
        redis.opsForValue().setIfAbsent(chave, "0", janela);
        Long total = redis.opsForValue().increment(chave);
        return total == null ? 0 : total;
    }

    /** Segundos até a janela acabar (para o cabeçalho Retry-After). */
    public long segundosRestantes(String chave) {
        Long segundos = redis.getExpire(chave);
        return segundos == null || segundos < 0 ? 0 : segundos;
    }
}
