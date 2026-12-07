package com.bruno.MyFinances.repository.autenticacao;


import java.time.LocalDateTime;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;


import jakarta.transaction.Transactional;
import com.bruno.MyFinances.models.autenticacao.TokenLogin;


/**
 * Sessões de login (tabela token_login).
 *
 * A coluna "token" guarda só o HASH SHA-256 do token (nunca o token em si).
 * Todas as consultas recebem o token enviado pelo app e calculam o hash no
 * PostgreSQL — o mesmo cálculo do Token.hash() no Java:
 *     encode(sha256(convert_to(:token, 'UTF8')), 'hex')
 */
public interface TokenLoginRepository extends JpaRepository<TokenLogin, Long> {

        /**
         * Dono de uma sessão VÁLIDA: não revogada e dentro do prazo.
         * Token revogado (logout), vencido ou inexistente → null, e as rotas que usam
         * este método deixam de enxergar os dados do usuário.
         * O "agora" vem do Java (o mesmo relógio que gravou expira_em), e não do
         * LOCALTIMESTAMP do banco: no Neon a conexão fica em UTC e o Java em
         * America/Sao_Paulo, e a sessão vencia 3 horas antes do previsto.
         */
        default Long getId(String token) {
                return getIdValidoEm(token, LocalDateTime.now());
        }

        @Query(value="""
                SELECT usuario_id FROM token_login
                WHERE token = encode(sha256(convert_to(:token, 'UTF8')), 'hex')
                  AND revogado = FALSE
                  AND expira_em > :agora
                """, nativeQuery = true
        )
        Long getIdValidoEm(@Param("token") String token, @Param("agora") LocalDateTime agora);

        /** Encerra a sessão (logout). Devolve quantas linhas mudaram (0 = token desconhecido). */
        @Modifying
        @Transactional
        @Query(value="""
                UPDATE token_login SET revogado = TRUE
                WHERE token = encode(sha256(convert_to(:token, 'UTF8')), 'hex')
                  AND revogado = FALSE
                """, nativeQuery = true
        )
        int revogar(@Param("token") String token);

        /**
         * Encerra TODAS as sessões de um usuário (usado quando a senha muda:
         * quem tinha a senha antiga não continua logado em nenhum aparelho).
         */
        @Modifying
        @Transactional
        @Query(value="""
                UPDATE token_login SET revogado = TRUE
                WHERE usuario_id = :usuarioId
                  AND revogado = FALSE
                """, nativeQuery = true
        )
        int revogarTodasDoUsuario(@Param("usuarioId") Long usuarioId);

        @Query(value = """
                SELECT * FROM token_login
                WHERE token = encode(sha256(convert_to(:token, 'UTF8')), 'hex')
                """, nativeQuery = true
        )
        Optional<TokenLogin> dadosTokenLogin(@Param("token") String token);

}
