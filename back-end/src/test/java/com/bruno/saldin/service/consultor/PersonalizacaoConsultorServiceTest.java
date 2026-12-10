package com.bruno.saldin.service.consultor;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import com.bruno.saldin.dto.consultor.PreferenciasConsultorRequest;
import com.bruno.saldin.dto.consultor.PreferenciasConsultorResponse;
import com.bruno.saldin.models.consultor.NivelEmojis;
import com.bruno.saldin.models.consultor.PersonalidadeConsultor;
import com.bruno.saldin.models.consultor.PreferenciasConsultor;
import com.bruno.saldin.repository.autenticacao.TokenLoginRepository;
import com.bruno.saldin.repository.consultor.PreferenciasConsultorRepository;
import com.bruno.saldin.repository.usuario.UsuarioRepository;

/** Buscar/salvar pelo token e o perfil usado pelo chat. */
class PersonalizacaoConsultorServiceTest {

    private final TokenLoginRepository tokens = mock(TokenLoginRepository.class);
    private final PreferenciasConsultorRepository preferencias = mock(PreferenciasConsultorRepository.class);
    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final PersonalizacaoConsultorService servico =
            new PersonalizacaoConsultorService(tokens, preferencias, usuarios);

    @BeforeEach
    void preparar() {
        when(tokens.getId("token")).thenReturn(7L);
        when(usuarios.consultarNomePorId(7L)).thenReturn("bruno yano");
        when(preferencias.findById(7L)).thenReturn(Optional.empty());
    }

    private static PreferenciasConsultorRequest pedido(String token, String personalidade, String emojis) {
        PreferenciasConsultorRequest r = new PreferenciasConsultorRequest();
        r.setToken(token);
        r.setPersonalidade(personalidade);
        r.setEmojis(emojis);
        return r;
    }

    @Test
    void semEscolhaDevolveOPadraoComONome() {
        PreferenciasConsultorResponse r = servico.buscar(pedido("token", null, null));
        assertTrue(r.sucesso());
        assertEquals("PARCEIRO", r.personalidade());
        assertEquals("NENHUM", r.emojis());
        assertEquals("Bruno", r.primeiroNome());
    }

    @Test
    void salvaParaOUsuarioDoToken() {
        PreferenciasConsultorResponse r = servico.salvar(pedido("token", "estrategista", "MEDIO"));
        assertTrue(r.sucesso());
        ArgumentCaptor<PreferenciasConsultor> salvo = ArgumentCaptor.forClass(PreferenciasConsultor.class);
        verify(preferencias).save(salvo.capture());
        assertEquals(7L, salvo.getValue().getIdUsuario());
        assertEquals(PersonalidadeConsultor.ESTRATEGISTA, salvo.getValue().getPersonalidade());
        assertEquals(NivelEmojis.MEDIO, salvo.getValue().getEmojis());
    }

    @Test
    void alteraAEscolhaExistente() {
        PreferenciasConsultor atual = new PreferenciasConsultor(7L, PersonalidadeConsultor.SERIO, NivelEmojis.NENHUM,
                OffsetDateTime.now());
        when(preferencias.findById(7L)).thenReturn(Optional.of(atual));
        servico.salvar(pedido("token", "MENINAS", "MUITO"));
        assertEquals(PersonalidadeConsultor.MENINAS, atual.getPersonalidade());
        assertEquals(NivelEmojis.MUITO, atual.getEmojis());
        verify(preferencias).save(atual);
    }

    @Test
    void recusaValorInvalidoOuSemSessao() {
        assertFalse(servico.salvar(pedido("token", "PIRATA", "POUCO")).sucesso());
        assertFalse(servico.salvar(pedido("token", "SERIO", null)).sucesso());
        assertFalse(servico.salvar(pedido("", "SERIO", "POUCO")).sucesso());
        when(tokens.getId("outro")).thenReturn(null);
        assertFalse(servico.buscar(pedido("outro", null, null)).sucesso());
        verify(preferencias, never()).save(any());
    }

    @Test
    void chatUsaOPadraoSeOBancoFalhar() {
        when(preferencias.findById(7L)).thenThrow(new RuntimeException("fora do ar"));
        PerfilConsultor p = servico.perfilDo(7L);
        assertEquals(PersonalidadeConsultor.PARCEIRO, p.personalidade());
        assertNull(p.primeiroNome());
    }
}
