package com.bruno.saldin.service.consultor;

import java.time.OffsetDateTime;
import java.util.Locale;

import org.springframework.stereotype.Service;

import com.bruno.saldin.config.HorarioBrasiliaConfig;
import com.bruno.saldin.dto.consultor.PreferenciasConsultorRequest;
import com.bruno.saldin.dto.consultor.PreferenciasConsultorResponse;
import com.bruno.saldin.models.consultor.NivelEmojis;
import com.bruno.saldin.models.consultor.PersonalidadeConsultor;
import com.bruno.saldin.models.consultor.PreferenciasConsultor;
import com.bruno.saldin.repository.autenticacao.TokenLoginRepository;
import com.bruno.saldin.repository.consultor.PreferenciasConsultorRepository;
import com.bruno.saldin.repository.usuario.UsuarioRepository;

/**
 * Personalização do consultor financeiro: personalidade + quantidade de emojis.
 *
 * • A tela "Personalizar seu consultor" busca e salva pelo token (o usuário vem SEMPRE dele).
 * • O chat (Gemini e chatbot) usa perfilDo() para saber o tom e o primeiro nome da pessoa.
 */
@Service
public class PersonalizacaoConsultorService {

    static final String SEM_SESSAO = "Não foi possível identificar a sua sessão. Entre novamente no app.";

    private final TokenLoginRepository tokenLoginRepositorio;
    private final PreferenciasConsultorRepository preferencias;
    private final UsuarioRepository usuarios;

    public PersonalizacaoConsultorService(
            TokenLoginRepository tokenLoginRepositorio,
            PreferenciasConsultorRepository preferencias,
            UsuarioRepository usuarios
    ) {
        this.tokenLoginRepositorio = tokenLoginRepositorio;
        this.preferencias = preferencias;
        this.usuarios = usuarios;
    }

    // =========================================================
    // TELA DO APP
    // =========================================================

    public PreferenciasConsultorResponse buscar(PreferenciasConsultorRequest request) {
        Long idUsuario = usuarioDoToken(request);
        if (idUsuario == null) {
            return PreferenciasConsultorResponse.falha(SEM_SESSAO);
        }
        try {
            return resposta(perfilDo(idUsuario), null);
        } catch (RuntimeException erro) {
            registrar("carregar", erro);
            return PreferenciasConsultorResponse.falha("Não foi possível carregar a personalização. Tente novamente.");
        }
    }

    public PreferenciasConsultorResponse salvar(PreferenciasConsultorRequest request) {
        Long idUsuario = usuarioDoToken(request);
        if (idUsuario == null) {
            return PreferenciasConsultorResponse.falha(SEM_SESSAO);
        }
        PersonalidadeConsultor personalidade = ler(PersonalidadeConsultor.class, request.getPersonalidade());
        NivelEmojis emojis = ler(NivelEmojis.class, request.getEmojis());
        if (personalidade == null || emojis == null) {
            return PreferenciasConsultorResponse.falha("Escolha uma personalidade e a quantidade de emojis.");
        }
        try {
            OffsetDateTime agora = OffsetDateTime.now(HorarioBrasiliaConfig.FUSO_BRASILIA);
            PreferenciasConsultor atual = preferencias.findById(idUsuario).orElse(null);
            if (atual == null) {
                atual = new PreferenciasConsultor(idUsuario, personalidade, emojis, agora);
            } else {
                atual.alterar(personalidade, emojis, agora);
            }
            preferencias.save(atual);
            return resposta(new PerfilConsultor(personalidade, emojis, nomeDo(idUsuario)), "Personalização salva.");
        } catch (RuntimeException erro) {
            registrar("salvar", erro);
            return PreferenciasConsultorResponse.falha("Não foi possível salvar a personalização. Tente novamente.");
        }
    }

    // =========================================================
    // USADO PELO CHAT
    // =========================================================

    /** Nunca falha: sem escolha ou com erro, usa o padrão (o chat não pode parar por isso). */
    public PerfilConsultor perfilDo(Long idUsuario) {
        if (idUsuario == null) {
            return PerfilConsultor.PADRAO;
        }
        try {
            PreferenciasConsultor p = preferencias.findById(idUsuario).orElse(null);
            String nome = nomeDo(idUsuario);
            return p == null
                    ? new PerfilConsultor(null, null, nome)
                    : new PerfilConsultor(p.getPersonalidade(), p.getEmojis(), nome);
        } catch (RuntimeException erro) {
            registrar("ler", erro);
            return PerfilConsultor.PADRAO;
        }
    }

    // =========================================================
    // AUXILIARES
    // =========================================================

    private String nomeDo(Long idUsuario) {
        return PerfilConsultor.primeiroNome(usuarios.consultarNomePorId(idUsuario));
    }

    private static PreferenciasConsultorResponse resposta(PerfilConsultor perfil, String mensagem) {
        return new PreferenciasConsultorResponse(true, mensagem,
                perfil.personalidade().name(), perfil.emojis().name(), perfil.primeiroNome());
    }

    private static <E extends Enum<E>> E ler(Class<E> tipo, String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        try {
            return Enum.valueOf(tipo, valor.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private Long usuarioDoToken(PreferenciasConsultorRequest request) {
        if (request == null || request.getToken() == null || request.getToken().isBlank()) {
            return null;
        }
        try {
            return tokenLoginRepositorio.getId(request.getToken());
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static void registrar(String acao, RuntimeException erro) {
        System.out.println("Consultor: falha ao " + acao + " a personalização (" + erro.getClass().getSimpleName() + ")");
    }
}
