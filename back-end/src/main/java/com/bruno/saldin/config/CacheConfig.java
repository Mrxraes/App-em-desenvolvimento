package com.bruno.saldin.config;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Map;

import org.springframework.boot.autoconfigure.cache.CacheProperties;
import org.springframework.boot.autoconfigure.cache.RedisCacheManagerBuilderCustomizer;
import org.springframework.boot.autoconfigure.data.redis.LettuceClientConfigurationBuilderCustomizer;
import org.springframework.boot.autoconfigure.data.redis.RedisProperties;
import org.springframework.cache.Cache;
import org.springframework.cache.annotation.CachingConfigurer;
import org.springframework.cache.interceptor.CacheErrorHandler;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.serializer.Jackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext.SerializationPair;

import com.bruno.saldin.dto.categoria.CategoriasResponse;
import com.bruno.saldin.dto.investimento.AportesPorTipoResponse;
import com.bruno.saldin.dto.investimento.TaxasReferenciaResponse;
import com.bruno.saldin.dto.movimentacoes.MovimentacaoResponse;
import com.bruno.saldin.dto.movimentacoes.TodasMovimentacoesResponse;
import com.bruno.saldin.dto.relatorio.EvolucaoMensalResponse;
import com.bruno.saldin.dto.relatorio.ResumoCategoriasResponse;
import com.bruno.saldin.dto.saldo.SaldoAnteriorResponse;
import com.fasterxml.jackson.annotation.JsonAutoDetect;
import com.fasterxml.jackson.annotation.PropertyAccessor;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JavaType;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.cfg.ConstructorDetector;
import com.fasterxml.jackson.databind.type.TypeFactory;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.fasterxml.jackson.module.paramnames.ParameterNamesModule;

import io.lettuce.core.ClientOptions;
import io.lettuce.core.SocketOptions;

/**
 * Cache no Redis. Tempo de vida: spring.cache.redis.time-to-live (5 minutos).
 *
 * Etapa 1 — iguais para todos os usuários (anotação @Cacheable):
 *   categorias, taxasReferencia
 *
 * Etapa 2 — dados de cada usuário (CacheUsuarioService):
 *   chave "<cache>::<idUsuario>:<complemento>", ex.: "dadosEntrada::42:2026-12-03".
 *   (saldoAnterior é por mês: "saldoAnterior::42:2026-12")
 *   Sempre que o usuário grava, altera ou exclui algo, todas as chaves dele são apagadas.
 *
 * Cada cache guarda JSON com o tipo da resposta fixo (sem nomes de classe gravados).
 */
@Configuration
public class CacheConfig implements CachingConfigurer {

    // Etapa 1
    public static final String CATEGORIAS = "categorias";
    public static final String TAXAS_REFERENCIA = "taxasReferencia";

    // Etapa 2 (por usuário)
    public static final String DADOS_ENTRADA = "dadosEntrada";
    public static final String DADOS_SAIDA = "dadosSaida";
    public static final String DADOS_INVESTIMENTO_BEFORE = "dadosInvestimentoBefore";
    public static final String QUATRO_MOVIMENTACOES = "quatroMovimentacoes";
    public static final String ALL_MOVIMENTACOES = "allMovimentacoes";
    public static final String RESUMO_CATEGORIAS = "resumoCategorias";
    public static final String EVOLUCAO_MENSAL = "evolucaoMensal";
    public static final String APORTES_POR_TIPO = "aportesPorTipo";
    public static final String SALDO_ANTERIOR = "saldoAnterior";

    /** Caches com dados de um usuário: limpos juntos a cada gravação dele. */
    public static final List<String> CACHES_DO_USUARIO = List.of(
            DADOS_ENTRADA, DADOS_SAIDA, DADOS_INVESTIMENTO_BEFORE,
            QUATRO_MOVIMENTACOES, ALL_MOVIMENTACOES,
            RESUMO_CATEGORIAS, EVOLUCAO_MENSAL, APORTES_POR_TIPO,
            SALDO_ANTERIOR
    );

    private static final Duration TTL_PADRAO = Duration.ofMinutes(5);

    @Bean
    public RedisCacheManagerBuilderCustomizer cachesDoSaldin(CacheProperties cacheProperties) {
        Duration ttl = cacheProperties.getRedis().getTimeToLive() != null
                ? cacheProperties.getRedis().getTimeToLive()
                : TTL_PADRAO;

        ObjectMapper json = mapperDoCache();
        TypeFactory tipos = json.getTypeFactory();

        Map<String, JavaType> tipoDeCadaCache = Map.ofEntries(
                Map.entry(CATEGORIAS, tipos.constructType(CategoriasResponse.class)),
                Map.entry(TAXAS_REFERENCIA, tipos.constructType(TaxasReferenciaResponse.class)),
                Map.entry(DADOS_ENTRADA, tipos.constructCollectionType(List.class, BigDecimal.class)),
                Map.entry(DADOS_SAIDA, tipos.constructCollectionType(List.class, BigDecimal.class)),
                Map.entry(DADOS_INVESTIMENTO_BEFORE, tipos.constructType(BigDecimal.class)),
                Map.entry(QUATRO_MOVIMENTACOES, tipos.constructCollectionType(List.class, MovimentacaoResponse.class)),
                Map.entry(ALL_MOVIMENTACOES, tipos.constructCollectionType(List.class, TodasMovimentacoesResponse.class)),
                Map.entry(RESUMO_CATEGORIAS, tipos.constructType(ResumoCategoriasResponse.class)),
                Map.entry(EVOLUCAO_MENSAL, tipos.constructType(EvolucaoMensalResponse.class)),
                Map.entry(APORTES_POR_TIPO, tipos.constructType(AportesPorTipoResponse.class)),
                Map.entry(SALDO_ANTERIOR, tipos.constructType(SaldoAnteriorResponse.class))
        );

        return builder -> tipoDeCadaCache.forEach((nome, tipo) ->
                builder.withCacheConfiguration(nome, configuracao(json, tipo, ttl)));
    }

    /**
     * JSON só do cache (não muda o JSON da API):
     * lê e grava direto nos campos e usa o construtor pelos nomes dos parâmetros,
     * então os DTOs (campos final, sem setters) não precisam de anotações.
     */
    private static ObjectMapper mapperDoCache() {
        return new ObjectMapper()
                .registerModule(new ParameterNamesModule())
                .registerModule(new JavaTimeModule())
                .setConstructorDetector(ConstructorDetector.USE_PROPERTIES_BASED)
                .setVisibility(PropertyAccessor.ALL, JsonAutoDetect.Visibility.NONE)
                .setVisibility(PropertyAccessor.FIELD, JsonAutoDetect.Visibility.ANY)
                .setVisibility(PropertyAccessor.CREATOR, JsonAutoDetect.Visibility.ANY)
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
    }

    /**
     * Redis fora do ar: os comandos falham NA HORA (e o cache segue direto para o banco),
     * em vez de cada leitura/gravação esperar o timeout de 2 s. Sem isto, com o Redis
     * parado, cada consulta com cache levava de 4 a 8 s. A reconexão continua automática.
     */
    @Bean
    public LettuceClientConfigurationBuilderCustomizer redisFalhaRapida(RedisProperties redisProperties) {
        SocketOptions.Builder socket = SocketOptions.builder();
        if (redisProperties.getConnectTimeout() != null) {
            socket.connectTimeout(redisProperties.getConnectTimeout());
        }

        return builder -> builder.clientOptions(ClientOptions.builder()
                .socketOptions(socket.build())
                .autoReconnect(true)
                .disconnectedBehavior(ClientOptions.DisconnectedBehavior.REJECT_COMMANDS)
                .build());
    }

    private static RedisCacheConfiguration configuracao(ObjectMapper json, JavaType tipo, Duration ttl) {
        return RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(ttl)
                .disableCachingNullValues()
                .serializeValuesWith(SerializationPair.fromSerializer(new Jackson2JsonRedisSerializer<>(json, tipo)));
    }

    /**
     * Se o Redis estiver fora do ar (ou um valor salvo não puder ser lido),
     * só registra o erro e segue buscando no banco: o app continua funcionando sem cache.
     */
    @Override
    public CacheErrorHandler errorHandler() {
        return new CacheErrorHandler() {
            @Override
            public void handleCacheGetError(RuntimeException erro, Cache cache, Object chave) {
                avisar("ler", cache, erro);
            }

            @Override
            public void handleCachePutError(RuntimeException erro, Cache cache, Object chave, Object valor) {
                avisar("gravar", cache, erro);
            }

            @Override
            public void handleCacheEvictError(RuntimeException erro, Cache cache, Object chave) {
                avisar("remover", cache, erro);
            }

            @Override
            public void handleCacheClearError(RuntimeException erro, Cache cache) {
                avisar("limpar", cache, erro);
            }

            private void avisar(String acao, Cache cache, RuntimeException erro) {
                System.out.println("Cache " + cache.getName() + ": não foi possível " + acao + " (" + erro.getMessage() + ")");
            }
        };
    }
}
