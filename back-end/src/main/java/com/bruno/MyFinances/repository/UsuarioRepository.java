package com.bruno.MyFinances.repository;

import com.bruno.MyFinances.models.Usuario;

import jakarta.transaction.Transactional;

import java.math.BigInteger;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    // VERIFICA SE E-MAIL EXISTE
    @Query(value = """
        SELECT CASE 
            WHEN EXISTS (SELECT 1 FROM usuario WHERE email = :email ) 
            THEN '1'
            ELSE '0'
        END
            """, nativeQuery = true) 
    String existeEmail(@Param("email") String email);

    // PERGUNTA QUAL É A SENHA
    @Query(value = """ 
        SELECT senha FROM usuario WHERE email = :email;    
        """, nativeQuery = true)
        String consultarSenha(@Param("email") String email);

    // PERGUNTA NOME BASEADO NO E-MAIL DO USUARIO
     @Query(value = """ 
        SELECT nome_primeiro FROM usuario WHERE email = :email;    
        """, nativeQuery = true)
        String consultarNome(@Param("email") String email);

    @Modifying
    @Transactional
    @Query(value = """
        INSERT INTO codigoTemporario (cod, dataCriada, fk_user, finalidade, usado)
        VALUES (:codigo, :dataCriada, :fk_user, :finalidade, 0)
        """, nativeQuery = true)
    int inserirCod(
        @Param("codigo") String codigo,
        @Param("dataCriada") LocalDateTime dataCriada,
        @Param("fk_user") BigInteger fk_user,
        @Param("finalidade") String finalidade
    ); 

    // PEGA O CODIGO DESSA TABELA
    @Query(value = """
            SELECT cod FROM codigoTemporario WHERE cod = :codigo AND dataCriada = :dataCriada
            """, nativeQuery = true)  
    String pegarCod(@Param("codigo") String codigo, @Param("dataCriada") LocalDateTime dataCriada); 

    // Apaga SOMENTE o código de login que acabou de ser validado.
    // (Antes era "DELETE FROM codigoTemporario" sem WHERE, que apagava os
    // códigos de todos os usuários a cada login.)
    @Modifying // Informa ao spring que isso faz uma modificação no banco de dados e não é apenas um select
    @Transactional // Se a operação nao ocorrer da forma correta ele corta tudo
    @Query(value = """
            DELETE FROM codigoTemporario
            WHERE cod = :codigo
            AND dataCriada = :dataCriada
            AND finalidade = 'AUTENTICACAO'
            """, nativeQuery = true)
    int excluirCodigoAutenticacao(
        @Param("codigo") String codigo,
        @Param("dataCriada") LocalDateTime dataCriada
    );

    @Modifying // tudo que altera no banco de dados precisa disso, e não pode retornar string
    @Transactional
    @Query(value = """ 
        UPDATE usuario SET senha = :senha WHERE email = :email;    
        """, nativeQuery = true)
        int mudarSenha(@Param("email") String email, @Param("senha") String senha);

    @Query(value = """
            SELECT id FROM usuario WHERE email = :email
            """, nativeQuery = true)
        Long pegarId(@Param("email") String email);

    
    @Modifying // tudo que altera no banco de dados precisa disso, e não pode retornar string
    @Transactional
    @Query(value = """ 
        UPDATE usuario SET ativo = 1 WHERE id = :id;    
        """, nativeQuery = true)
        int usuarioAtivo(@Param("id") Long id);

    @Query(value = """
            SELECT ativo FROM usuario  WHERE email = :email; 
            """, nativeQuery = true)
    Boolean pegarAtivo(@Param("email") String email);

    @Query(value="""
            SELECT email FROM usuario WHERE id = :id
            """, nativeQuery = true)
    String getEmail(@Param("id") Long id);

    @Query(value="""
            SELECT ativo FROM usuario WHERE email = :email
            """, nativeQuery = true)
    boolean perfilAtivo(@Param("email") String email);

    @Query(value = """
    SELECT nome_primeiro
    FROM usuario
    WHERE id = :id
    """, nativeQuery = true)
String getName(@Param("id") Long id);

        @Query(value = """
    SELECT
        nome_primeiro,
        sobrenome,
        email,
        data_nascimento,
        salario
    FROM usuario
    WHERE id = :id
    """, nativeQuery = true)
List<Object[]> carregarDadosPessoais(@Param("id") Long id);

    // CÓDIGO VALIDO
    @Query(value = """
    SELECT COUNT(*)
    FROM codigoTemporario
    WHERE fk_user = :id
    AND cod = :codigo
    AND usado = 0
    AND finalidade = :finalidade
    AND dataCriada <= GETDATE()
    AND DATEADD(MINUTE, 10, dataCriada) >= GETDATE()
    """, nativeQuery = true)
    int contarCodigoValido(
        @Param("id") Long id,
        @Param("codigo") String codigo,
        @Param("finalidade") String finalidade
    );

    @Modifying
    @Query(value = """
        UPDATE codigoTemporario
        SET usado = 1
        WHERE fk_user = :id
        AND cod = :codigo
        AND usado = 0
        AND finalidade = :finalidade
        """, nativeQuery = true)
    int marcarCodigoComoUsado(
        @Param("id") Long id,
        @Param("codigo") String codigo,
        @Param("finalidade") String finalidade
    );

    // INVALIDAR CÓDIGO UTILIZADO
    @Modifying
    @Query(value = """
        DELETE FROM codigoTemporario
        WHERE fk_user = :fk_user
        AND cod = :codigo
        """, nativeQuery = true)
    int invalidarCodigo(
            @Param("fk_user") Long fk_user,
            @Param("codigo") String codigo
    );

            // ATUALIZAR NOME
        @Modifying
        @Query(value = """
            UPDATE usuario
            SET nome_primeiro = :novoValor
            WHERE id = :idUser
            """, nativeQuery = true)
        int atualizarNome(
                @Param("idUser") Long idUser,
                @Param("novoValor") String novoValor
        );


        // ATUALIZAR SOBRENOME
        @Modifying
        @Query(value = """
            UPDATE usuario
            SET sobrenome = :novoValor
            WHERE id = :idUser
            """, nativeQuery = true)
        int atualizarSobrenome(
                @Param("idUser") Long idUser,
                @Param("novoValor") String novoValor
        );


        // ATUALIZAR EMAIL
        @Modifying
        @Query(value = """
            UPDATE usuario
            SET email = :novoValor
            WHERE id = :idUser
            """, nativeQuery = true)
        int atualizarEmail(
                @Param("idUser") Long idUser,
                @Param("novoValor") String novoValor
        );


        // ATUALIZAR DATA DE NASCIMENTO
        @Modifying
        @Query(value = """
            UPDATE usuario
            SET data_nascimento = :novoValor
            WHERE id = :idUser
            """, nativeQuery = true)
        int atualizarDataNascimento(
                @Param("idUser") Long idUser,
                @Param("novoValor") String novoValor
        );


        // ATUALIZAR SALÁRIO
        @Modifying
        @Query(value = """
            UPDATE usuario
            SET salario = :novoValor
            WHERE id = :idUser
            """, nativeQuery = true)
        int atualizarSalario(
                @Param("idUser") Long idUser,
                @Param("novoValor") String novoValor
        );

        @Query(value = """
        SELECT senha
        FROM usuario
        WHERE id = :id
        """, nativeQuery = true)
    String consultarSenhaPorId(@Param("id") Long id);

    @Modifying
    @Query(value = """
        UPDATE usuario
        SET senha = :senha
        WHERE id = :id
        """, nativeQuery = true)
    int atualizarSenha(
        @Param("id") Long id,
        @Param("senha") String senha
    );

    // =====================================================
    // LOGIN COM GOOGLE
    // =====================================================

    // Busca o usuário pelo ID fixo da conta Google (campo "sub")
    @Query(value = """
        SELECT id
        FROM usuario
        WHERE google_id = :googleId
        """, nativeQuery = true)
    Long buscarIdPorGoogleId(@Param("googleId") String googleId);

    // Google ID já vinculado a este usuário (nulo se nunca entrou com o Google)
    @Query(value = """
        SELECT google_id
        FROM usuario
        WHERE id = :id
        """, nativeQuery = true)
    String buscarGoogleIdPorId(@Param("id") Long id);

    // Vincula a conta Google a um usuário que já existia (cadastro LOCAL).
    // Só grava se ainda não houver outro Google ID vinculado.
    @Modifying
    @Query(value = """
        UPDATE usuario
        SET google_id = :googleId
        WHERE id = :id
        AND google_id IS NULL
        """, nativeQuery = true)
    int vincularGoogleId(
        @Param("id") Long id,
        @Param("googleId") String googleId
    );

    // Remove a senha de uma conta que nunca confirmou o e-mail.
    // Usado ao vincular o Google: a senha de uma conta não confirmada
    // pode ter sido criada por outra pessoa com este e-mail.
    @Modifying
    @Query(value = """
        UPDATE usuario
        SET senha = NULL
        WHERE id = :id
        AND ativo = 0
        """, nativeQuery = true)
    int removerSenhaContaNaoConfirmada(@Param("id") Long id);

    // =====================================================
    // SENHA OPCIONAL (contas Google)
    // =====================================================

    // De onde veio o cadastro: 'LOCAL' ou 'GOOGLE'
    @Query(value = """
        SELECT provedor_login
        FROM usuario
        WHERE id = :id
        """, nativeQuery = true)
    String consultarProvedor(@Param("id") Long id);

    // Define a senha SOMENTE se a conta ainda não tiver uma.
    // (Troca de senha existente continua no fluxo com código por e-mail.)
    @Modifying
    @Query(value = """
        UPDATE usuario
        SET senha = :senha
        WHERE id = :id
        AND senha IS NULL
        """, nativeQuery = true)
    int definirSenhaSeVazia(
        @Param("id") Long id,
        @Param("senha") String senha
    );

    // =====================================================
    // EXCLUSÃO DE CONTA
    // Ordem obrigatória (chaves estrangeiras): primeiro tudo que
    // aponta para o usuário, por último o próprio usuário.
    // Todas rodam dentro da MESMA transação do ExclusaoContaService.
    // =====================================================

    // Invalida códigos anteriores de UM usuário para UMA finalidade
    // (ex.: ao reenviar o código). @Transactional para também funcionar
    // quando chamado fora de um Service transacional (ex.: Login).
    @Modifying
    @Transactional
    @Query(value = """
        DELETE FROM codigoTemporario
        WHERE fk_user = :id
        AND finalidade = :finalidade
        """, nativeQuery = true)
    int excluirCodigosPorFinalidade(
        @Param("id") Long id,
        @Param("finalidade") String finalidade
    );

    // 1) Códigos temporários (todas as finalidades)
    @Modifying
    @Query(value = """
        DELETE FROM codigoTemporario
        WHERE fk_user = :id
        """, nativeQuery = true)
    int excluirCodigosDoUsuario(@Param("id") Long id);

    // 2) Sessões de login
    @Modifying
    @Query(value = """
        DELETE FROM token_login
        WHERE usuario_id = :id
        """, nativeQuery = true)
    int excluirTokensLoginDoUsuario(@Param("id") Long id);

    // 3) Tokens de confirmação de e-mail
    @Modifying
    @Query(value = """
        DELETE FROM token_confirmar_email
        WHERE usuario_id = :id
        """, nativeQuery = true)
    int excluirTokensConfirmarEmailDoUsuario(@Param("id") Long id);

    // 4) Tokens de redefinição de senha
    @Modifying
    @Query(value = """
        DELETE FROM token_redefinir_senha
        WHERE usuario_id = :id
        """, nativeQuery = true)
    int excluirTokensRedefinirSenhaDoUsuario(@Param("id") Long id);

    // 5) Entradas
    @Modifying
    @Query(value = """
        DELETE FROM entrada
        WHERE fk_user = :id
        """, nativeQuery = true)
    int excluirEntradasDoUsuario(@Param("id") Long id);

    // 6) Saídas
    @Modifying
    @Query(value = """
        DELETE FROM saida
        WHERE fk_user = :id
        """, nativeQuery = true)
    int excluirSaidasDoUsuario(@Param("id") Long id);

    // 6b) Investimentos (aportes) — tabela com chave estrangeira para usuario
    @Modifying
    @Query(value = """
        DELETE FROM investimento
        WHERE fk_user = :id
        """, nativeQuery = true)
    int excluirInvestimentosDoUsuario(@Param("id") Long id);

    // 7) Por último, o usuário — filtrado por id E e-mail, para nunca
    //    apagar outra conta por engano.
    @Modifying
    @Query(value = """
        DELETE FROM usuario
        WHERE id = :id
        AND email = :email
        """, nativeQuery = true)
    int excluirUsuario(
        @Param("id") Long id,
        @Param("email") String email
    );

}
