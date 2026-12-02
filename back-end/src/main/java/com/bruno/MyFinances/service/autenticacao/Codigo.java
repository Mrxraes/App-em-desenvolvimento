package com.bruno.MyFinances.service.autenticacao;

import java.security.SecureRandom;

import org.springframework.stereotype.Service;
import com.bruno.MyFinances.repository.autenticacao.CodigoTemporarioRepository;


/**
 * Códigos de 6 dígitos enviados por e-mail (login, troca de dados, troca de senha,
 * exclusão de conta).
 *
 * Sem nenhum dado guardado em campos: cada chamada recebe tudo o que precisa.
 * (Antes o último código gerado e o resultado da última verificação ficavam em
 * campos desta classe — compartilhados por todos os usuários do servidor.)
 */
@Service
public class Codigo {

    public static final String FINALIDADE_LOGIN = "AUTENTICACAO";

    /** Resultado da verificação de um código. */
    public enum Resultado {
        /** Código certo, do dono informado, dentro do prazo — e agora marcado como usado. */
        VALIDO,
        /** Código certo, do dono informado, mas com mais de 10 minutos. */
        EXPIRADO,
        /** Código que não pertence a este usuário (errado). Conta para o limite de tentativas. */
        INVALIDO
    }

    // Gerador criptograficamente seguro (Math.random não serve para segredos)
    private static final SecureRandom ALEATORIO = new SecureRandom();

    private final CodigoTemporarioRepository codigoTemporarioRepository;

    public Codigo(CodigoTemporarioRepository codigoTemporarioRepository) {
        this.codigoTemporarioRepository = codigoTemporarioRepository;
    }

    /**
     * Novo código de 6 dígitos (000000 a 999999).
     * Antes: Math.random() * 9 nunca sorteava o dígito 9.
     */
    public String criarCod() {
        return String.format("%06d", ALEATORIO.nextInt(1_000_000));
    }

    /**
     * Confere o código digitado SEMPRE pelo seu dono (idUsuario) — nunca pela data de criação.
     * Se for válido, ele é consumido (não pode ser usado de novo).
     */
    public Resultado verificar(Long idUsuario, String codigoDigitado, String finalidade) {
        String codigo = codigoDigitado == null ? "" : codigoDigitado.trim();

        if (idUsuario == null || !codigo.matches("[0-9]{6}")) {
            return Resultado.INVALIDO;
        }

        if (codigoTemporarioRepository.consumirCodigoValido(idUsuario, codigo, finalidade)) {
            return Resultado.VALIDO;
        }

        return codigoTemporarioRepository.existeCodigoPendente(idUsuario, codigo, finalidade)
                ? Resultado.EXPIRADO
                : Resultado.INVALIDO;
    }
}
