package com.bruno.MyFinances.repository.autenticacao;

import java.time.Duration;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Repository;


/**
 * Códigos de troca de login (uso único), guardados no Redis.
 *
 * Chave: "troca-login:" + hash SHA-256 do código → id do usuário, com validade curta.
 * O código em si nunca é gravado. O Redis é compartilhado pelos 3 backends, então o
 * código criado num backend pode ser trocado em qualquer outro.
 */
@Repository
public class CodigoTrocaLoginRepository {

    private static final String PREFIXO = "troca-login:";

    private final StringRedisTemplate redis;

    public CodigoTrocaLoginRepository(StringRedisTemplate redis) {
        this.redis = redis;
    }

    public void salvar(String hashCodigo, Long idUsuario, Duration validade) {
        redis.opsForValue().set(PREFIXO + hashCodigo, String.valueOf(idUsuario), validade);
    }

    /**
     * Lê E apaga numa única operação (GETDEL): duas trocas ao mesmo tempo com o mesmo
     * código não conseguem as duas — só a primeira recebe o id; a outra recebe null.
     */
    public Long consumir(String hashCodigo) {
        String valor = redis.opsForValue().getAndDelete(PREFIXO + hashCodigo);
        return valor == null ? null : Long.valueOf(valor);
    }
}
