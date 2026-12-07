package com.bruno.MyFinances.service.autenticacao;

import java.math.BigInteger;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

import org.springframework.stereotype.Service;

import com.bruno.MyFinances.repository.autenticacao.CodigoTemporarioRepository;
import com.bruno.MyFinances.repository.usuario.UsuarioRepository;
import com.bruno.MyFinances.service.email.EnviarEmail;

/**
 * Código de 6 dígitos do LOGIN: gera, grava para o dono e envia por e-mail.
 *
 * Usado por:
 *  - POST /login (senha certa → código);
 *  - POST /identificarLogin (conta do Google sem senha → código direto);
 *  - POST /enviarEmailAutenticacao (reenvio).
 */
@Service
public class CodigoLoginService {

    /** Intervalo mínimo entre dois envios de código para o mesmo usuário. */
    public static final long INTERVALO_REENVIO_SEGUNDOS = 30;

    private final UsuarioRepository repositorio;
    private final CodigoTemporarioRepository codigoTemporarioRepository;
    private final Codigo cod;
    private final EnviarEmail enviarEmail;

    public CodigoLoginService(UsuarioRepository repositorio, CodigoTemporarioRepository codigoTemporarioRepository,
                              Codigo cod, EnviarEmail enviarEmail) {
        this.repositorio = repositorio;
        this.codigoTemporarioRepository = codigoTemporarioRepository;
        this.cod = cod;
        this.enviarEmail = enviarEmail;
    }

    /** Gera um código novo para o usuário (apagando os anteriores dele) e envia em segundo plano. */
    public void gerarEEnviar(String email) {
        Long id = repositorio.pegarId(email);
        if (id == null) {
            return;
        }
        String primeiroNome = repositorio.consultarNome(email);

        // Invalida só os códigos de login anteriores DESTE usuário
        codigoTemporarioRepository.excluirCodigosPorFinalidade(id, Codigo.FINALIDADE_LOGIN);

        String codigo = cod.criarCod();
        codigoTemporarioRepository.inserirCod(codigo, LocalDateTime.now().truncatedTo(ChronoUnit.MICROS),
                BigInteger.valueOf(id), Codigo.FINALIDADE_LOGIN);

        enviarEmail.enviarEmailAutenticacao(codigo, email, "login", primeiroNome); // @Async
    }

    /**
     * true se um código foi enviado a este usuário há menos de 30 segundos
     * (aí não se envia outro: o anterior continua valendo).
     */
    public boolean enviadoHaPouco(Long idUsuario) {
        LocalDateTime ultimo = codigoTemporarioRepository.ultimoCodigoPendente(idUsuario, Codigo.FINALIDADE_LOGIN);
        return ultimo != null && ultimo.plusSeconds(INTERVALO_REENVIO_SEGUNDOS).isAfter(LocalDateTime.now());
    }
}
