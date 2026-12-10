package com.bruno.saldin.service.usuario;

import java.math.BigInteger;
import java.time.LocalDateTime;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.interceptor.TransactionAspectSupport;
import com.bruno.saldin.dto.usuario.DadosPessoaisResponseStatus;
import com.bruno.saldin.repository.autenticacao.CodigoTemporarioRepository;
import com.bruno.saldin.repository.autenticacao.TokenLoginRepository;
import com.bruno.saldin.repository.chat.ConversaIaRepository;
import com.bruno.saldin.repository.usuario.UsuarioRepository;
import com.bruno.saldin.service.autenticacao.Codigo;
import com.bruno.saldin.service.autenticacao.Token;
import com.bruno.saldin.service.cache.CacheUsuarioService;
import com.bruno.saldin.service.email.EnviarEmail;


/**
 * Exclusão DEFINITIVA da conta do usuário.
 *
 * 1. solicitarCodigo:    gera um código de 6 dígitos (finalidade EXCLUSAO_CONTA,
 *                        válido por 10 minutos) e envia para o e-mail da conta.
 * 2. confirmarExclusao:  valida o código e apaga, numa ÚNICA transação:
 *                        códigos → tokens → entradas → saídas → investimentos → usuário.
 *                        Se qualquer passo falhar, nada é apagado (rollback).
 *
 * Sem possibilidade de recuperação.
 */
@Service
public class ExclusaoContaService {

    private static final String FINALIDADE = "EXCLUSAO_CONTA";

    private final UsuarioRepository usuarioRepository;
    private final CodigoTemporarioRepository codigoTemporarioRepository;
    private final TokenLoginRepository tokenLoginRepository;
    private final Token tokenService;
    private final Codigo cod;
    private final EnviarEmail enviarEmail;
    private final CacheUsuarioService cacheUsuario;
    private final ConversaIaRepository conversaIaRepository;

    public ExclusaoContaService(
            UsuarioRepository usuarioRepository,
            CodigoTemporarioRepository codigoTemporarioRepository,
            TokenLoginRepository tokenLoginRepository,
            Token tokenService,
            Codigo cod,
            EnviarEmail enviarEmail,
            CacheUsuarioService cacheUsuario,
            ConversaIaRepository conversaIaRepository
    ) {
        this.cacheUsuario = cacheUsuario;
        this.conversaIaRepository = conversaIaRepository;
        this.usuarioRepository = usuarioRepository;
        this.codigoTemporarioRepository = codigoTemporarioRepository;
        this.tokenLoginRepository = tokenLoginRepository;
        this.tokenService = tokenService;
        this.cod = cod;
        this.enviarEmail = enviarEmail;
    }

    // =====================================================
    // PASSO 1: ENVIAR CÓDIGO
    // =====================================================

    @Transactional
    public DadosPessoaisResponseStatus solicitarCodigo(String token) {

        Long idUser = idUsuarioValido(token);

        if (idUser == null) {
            return new DadosPessoaisResponseStatus(false, "Sessão expirada. Entre novamente.");
        }

        String email = usuarioRepository.getEmail(idUser);
        String nome = usuarioRepository.getName(idUser);

        if (email == null) {
            return new DadosPessoaisResponseStatus(false, "Não foi possível localizar os dados da conta.");
        }

        // Um pedido novo invalida os códigos de exclusão anteriores
        codigoTemporarioRepository.excluirCodigosPorFinalidade(idUser, FINALIDADE);

        String codigo = cod.criarCod();

        codigoTemporarioRepository.inserirCod(
                codigo,
                LocalDateTime.now(),
                BigInteger.valueOf(idUser),
                FINALIDADE
        );

        try {
            enviarEmail.enviarEmailExclusaoConta(codigo, email, nome);
        } catch (Exception erro) {
            // Sem e-mail enviado, o código não deve ficar salvo
            TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
            System.out.println("Falha ao enviar e-mail de exclusão de conta: " + erro.getMessage());
            return new DadosPessoaisResponseStatus(false, "Não foi possível enviar o código. Tente novamente.");
        }

        return new DadosPessoaisResponseStatus(true, "Enviamos um código de 6 dígitos para o seu e-mail.");
    }

    // =====================================================
    // PASSO 2: CONFIRMAR E EXCLUIR
    // =====================================================

    @Transactional
    public DadosPessoaisResponseStatus confirmarExclusao(String token, String codigo) {

        Long idUser = idUsuarioValido(token);

        if (idUser == null) {
            return new DadosPessoaisResponseStatus(false, "Sessão expirada. Entre novamente.");
        }

        String codigoLimpo = codigo == null ? "" : codigo.trim();

        if (!codigoLimpo.matches("\\d{6}")) {
            return new DadosPessoaisResponseStatus(false, "Digite o código de 6 dígitos.");
        }

        // Código do próprio usuário, desta finalidade, não usado e dentro dos 10 minutos
        int codigoValido = codigoTemporarioRepository.contarCodigoValido(idUser, codigoLimpo, FINALIDADE);

        if (codigoValido == 0) {
            return new DadosPessoaisResponseStatus(false, "Código inválido ou expirado.");
        }

        String email = usuarioRepository.getEmail(idUser);

        if (email == null) {
            return new DadosPessoaisResponseStatus(false, "Não foi possível localizar os dados da conta.");
        }

        try {

            // Filhos primeiro (chaves estrangeiras)...
            codigoTemporarioRepository.excluirCodigosDoUsuario(idUser);
            usuarioRepository.excluirTokensLoginDoUsuario(idUser);
            usuarioRepository.excluirTokensConfirmarEmailDoUsuario(idUser);
            usuarioRepository.excluirTokensRedefinirSenhaDoUsuario(idUser);
            usuarioRepository.excluirEntradasDoUsuario(idUser);
            usuarioRepository.excluirSaidasDoUsuario(idUser);
            usuarioRepository.excluirInvestimentosDoUsuario(idUser);
            conversaIaRepository.excluirTodasDoUsuario(idUser); // conversas do assistente (mensagens vão junto)

            // ...e por último o usuário (id + e-mail)
            int excluido = usuarioRepository.excluirUsuario(idUser, email);

            if (excluido != 1) {
                TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
                return new DadosPessoaisResponseStatus(false, "Não foi possível excluir a conta. Nada foi apagado.");
            }

        } catch (Exception erro) {
            // Ex.: uma tabela com chave estrangeira não prevista. Desfaz tudo.
            TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
            System.out.println("Falha ao excluir conta " + idUser + ": " + erro.getMessage());
            return new DadosPessoaisResponseStatus(false, "Não foi possível excluir a conta. Nada foi apagado.");
        }

        // Conta excluída: apaga também o que estava no cache (só depois do commit)
        cacheUsuario.limpar(idUser);
        return new DadosPessoaisResponseStatus(true, "Sua conta e todos os seus dados foram excluídos.");
    }

    // Só aceita token de login existente, não revogado e não expirado
    private Long idUsuarioValido(String token) {

        if (!tokenService.validarToken(token)) {
            return null;
        }

        return tokenLoginRepository.getId(token);
    }
}
