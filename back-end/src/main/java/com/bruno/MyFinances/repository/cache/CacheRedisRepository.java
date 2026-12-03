package com.bruno.MyFinances.repository.cache;

import java.util.ArrayList;
import java.util.List;

import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Repository;


/**
 * Acesso direto às chaves do Redis.
 * Usado para apagar o cache de UM usuário (o @CacheEvict só sabe apagar
 * uma chave exata ou o cache inteiro de todos os usuários).
 */
@Repository
public class CacheRedisRepository {

    private static final int LOTE = 500;

    private final StringRedisTemplate redis;

    public CacheRedisRepository(StringRedisTemplate redis) {
        this.redis = redis;
    }

    /**
     * Apaga as chaves que casam com o padrão (ex.: "dadosEntrada::42:*").
     * Usa SCAN (não KEYS) para não travar o Redis; devolve quantas foram apagadas.
     */
    public long apagarPorPadrao(String padrao) {
        ScanOptions opcoes = ScanOptions.scanOptions().match(padrao).count(LOTE).build();
        List<String> chaves = new ArrayList<>();
        long apagadas = 0;

        try (Cursor<String> cursor = redis.scan(opcoes)) {
            while (cursor.hasNext()) {
                chaves.add(cursor.next());
                if (chaves.size() >= LOTE) {
                    apagadas += apagar(chaves);
                }
            }
        }

        return apagadas + apagar(chaves);
    }

    private long apagar(List<String> chaves) {
        if (chaves.isEmpty()) {
            return 0;
        }
        Long total = redis.delete(chaves);
        chaves.clear();
        return total == null ? 0 : total;
    }
}
