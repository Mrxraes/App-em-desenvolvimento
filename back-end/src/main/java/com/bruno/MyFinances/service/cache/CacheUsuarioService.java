package com.bruno.MyFinances.service.cache;

import java.util.function.Supplier;

import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import com.bruno.MyFinances.config.CacheConfig;
import com.bruno.MyFinances.repository.cache.CacheRedisRepository;


/**
 * Cache dos dados de cada usuário (etapa 2).
 *
 * Por que não @Cacheable/@CacheEvict aqui:
 *  - a chave precisa do id do usuário, que só existe DEPOIS de ler o token
 *    (e o token não pode entrar na chave: cada login gera um novo);
 *  - ao gravar, é preciso apagar só as chaves DESSE usuário — o @CacheEvict
 *    apaga uma chave exata ou o cache de todo mundo (allEntries).
 *
 * Se o Redis falhar, tudo segue direto no banco (o app nunca para por causa do cache).
 */
@Service
public class CacheUsuarioService {

    private final CacheManager cacheManager;
    private final CacheRedisRepository cacheRedisRepository;

    public CacheUsuarioService(CacheManager cacheManager, CacheRedisRepository cacheRedisRepository) {
        this.cacheManager = cacheManager;
        this.cacheRedisRepository = cacheRedisRepository;
    }

    // =====================================================
    // LEITURA
    // =====================================================

    /**
     * Devolve o valor guardado em "<cache>::<idUsuario>:<complemento>";
     * se não houver, calcula (banco), guarda por 5 minutos e devolve.
     * Sem usuário (token inválido), só calcula: nada é guardado.
     */
    @SuppressWarnings("unchecked")
    public <T> T buscar(String nomeCache, Long idUsuario, String complemento, Supplier<T> calcular) {
        if (idUsuario == null) {
            return calcular.get();
        }

        String chave = idUsuario + ":" + complemento;
        Cache cache = cacheManager.getCache(nomeCache);

        if (cache != null) {
            try {
                Cache.ValueWrapper guardado = cache.get(chave);
                if (guardado != null && guardado.get() != null) {
                    return (T) guardado.get();
                }
            } catch (RuntimeException erro) {
                avisar("ler", nomeCache, erro);
            }
        }

        T valor = calcular.get();

        if (cache != null && valor != null) {
            try {
                cache.put(chave, valor);
            } catch (RuntimeException erro) {
                avisar("gravar", nomeCache, erro);
            }
        }

        return valor;
    }

    // =====================================================
    // LIMPEZA (a cada gravação, alteração ou exclusão)
    // =====================================================

    /**
     * Apaga todo o cache do usuário. Dentro de uma transação, só apaga DEPOIS do commit:
     * senão outra requisição poderia guardar de novo o dado antigo antes de o banco gravar o novo.
     */
    public void limpar(Long idUsuario) {
        if (idUsuario == null) {
            return;
        }

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    apagarChavesDoUsuario(idUsuario);
                }
            });
        } else {
            apagarChavesDoUsuario(idUsuario);
        }
    }

    private void apagarChavesDoUsuario(Long idUsuario) {
        for (String nomeCache : CacheConfig.CACHES_DO_USUARIO) {
            try {
                cacheRedisRepository.apagarPorPadrao(nomeCache + "::" + idUsuario + ":*");
            } catch (RuntimeException erro) {
                avisar("limpar", nomeCache, erro);
            }
        }
    }

    private void avisar(String acao, String nomeCache, RuntimeException erro) {
        System.out.println("Cache " + nomeCache + ": não foi possível " + acao + " (" + erro.getMessage() + ")");
    }
}
