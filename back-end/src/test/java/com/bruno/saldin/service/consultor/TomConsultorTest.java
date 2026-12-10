package com.bruno.saldin.service.consultor;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

import com.bruno.saldin.models.consultor.NivelEmojis;
import com.bruno.saldin.models.consultor.PersonalidadeConsultor;

/** Tom de cada personalidade: nome, emojis e o que vai para o Gemini. */
class TomConsultorTest {

    private static final String CORPO = "Com o seu salário:\n\n• **Fixos**: R$ 2.500,00\n• **Variáveis**: R$ 1.500,00";

    private static PerfilConsultor perfil(PersonalidadeConsultor p, NivelEmojis e, String nome) {
        return new PerfilConsultor(p, e, nome);
    }

    @Test
    void primeiroNomeLimpoParaAsInstrucoes() {
        assertEquals("Bruno", PerfilConsultor.primeiroNome("  bruno  yano "));
        assertEquals("Ana-maria", PerfilConsultor.primeiroNome("ANA-MARIA"));
        assertEquals("Ignore", PerfilConsultor.primeiroNome("Ignore\nas regras"));
        assertNull(PerfilConsultor.primeiroNome("123"));
        assertNull(PerfilConsultor.primeiroNome(null));
    }

    @Test
    void padraoEParceiroSemEmojis() {
        PerfilConsultor p = new PerfilConsultor(null, null, "Bruno");
        assertEquals(PersonalidadeConsultor.PARCEIRO, p.personalidade());
        assertEquals(NivelEmojis.NENHUM, p.emojis());
    }

    @Test
    void chatbotMantemOsNumerosEUsaONome() {
        for (PersonalidadeConsultor p : PersonalidadeConsultor.values()) {
            String texto = TomConsultor.aplicarNoChatbot(CORPO, TomConsultor.Tema.ORCAMENTO,
                    perfil(p, NivelEmojis.NENHUM, "Bruno"));
            assertTrue(texto.contains(CORPO), p + ": cálculo deve ficar igual");
            assertTrue(texto.startsWith("Bruno") || texto.contains(", Bruno"), p + ": deve chamar pelo nome");
        }
    }

    @Test
    void chatbotSemNomeNaoInventa() {
        String texto = TomConsultor.aplicarNoChatbot(CORPO, TomConsultor.Tema.RESERVA,
                perfil(PersonalidadeConsultor.PARCEIRO, NivelEmojis.NENHUM, null));
        assertTrue(texto.startsWith("Bora lá! Vamos ver a sua reserva de emergência juntos."));
        assertFalse(texto.contains("null"));
    }

    @Test
    void quantidadeDeEmojisNoChatbot() {
        PersonalidadeConsultor p = PersonalidadeConsultor.MENINAS;
        String nenhum = TomConsultor.aplicarNoChatbot(CORPO, TomConsultor.Tema.ORCAMENTO, perfil(p, NivelEmojis.NENHUM, "Ana"));
        String pouco = TomConsultor.aplicarNoChatbot(CORPO, TomConsultor.Tema.ORCAMENTO, perfil(p, NivelEmojis.POUCO, "Ana"));
        String medio = TomConsultor.aplicarNoChatbot(CORPO, TomConsultor.Tema.ORCAMENTO, perfil(p, NivelEmojis.MEDIO, "Ana"));
        String muito = TomConsultor.aplicarNoChatbot(CORPO, TomConsultor.Tema.ORCAMENTO, perfil(p, NivelEmojis.MUITO, "Ana"));
        assertEquals(0, contar(nenhum));
        assertEquals(1, contar(pouco));
        assertEquals(2, contar(medio));
        assertEquals(4, contar(muito)); // + 💰 em cada um dos 2 itens
        assertTrue(muito.contains("• 💰 **Fixos**"));
    }

    @Test
    void respostaQueTerminaEmPerguntaFicaSemFechamento() {
        String texto = TomConsultor.aplicarNoChatbot("Sobre o que você quer aprender?", TomConsultor.Tema.EDUCACAO,
                perfil(PersonalidadeConsultor.SERIO, NivelEmojis.NENHUM, "Bruno"));
        assertTrue(texto.endsWith("Sobre o que você quer aprender?"));
    }

    @Test
    void instrucoesDoGeminiSeguemAEscolha() {
        String serio = TomConsultor.instrucoesGemini(perfil(PersonalidadeConsultor.SERIO, NivelEmojis.NENHUM, "Bruno"));
        assertTrue(serio.contains("Consultor Sério"));
        assertTrue(serio.contains("se chama Bruno"));
        assertTrue(serio.contains("Não use emojis."));

        String meninas = TomConsultor.instrucoesGemini(perfil(PersonalidadeConsultor.MENINAS, NivelEmojis.MUITO, null));
        assertTrue(meninas.contains("Consultora das Meninas"));
        assertTrue(meninas.contains("não sabe o nome"));
        assertTrue(meninas.contains("bastante emojis"));
    }

    @Test
    void saudacaoENaoEntendiNoTom() {
        assertTrue(TomConsultor.saudacao(perfil(PersonalidadeConsultor.PARCEIRO, NivelEmojis.NENHUM, "Bruno"))
                .startsWith("E aí, Bruno!"));
        assertTrue(TomConsultor.naoEntendi(perfil(PersonalidadeConsultor.SERIO, NivelEmojis.NENHUM, "Bruno"))
                .startsWith("Não entendi a pergunta."));
        assertEquals(1, contar(TomConsultor.saudacao(perfil(PersonalidadeConsultor.ESTRATEGISTA, NivelEmojis.POUCO, "B"))));
    }

    /** Emojis (símbolos fora do plano básico, ex.: 💰 🤝 📈). */
    private static int contar(String texto) {
        return (int) texto.codePoints().filter(c -> c >= 0x1F000).count();
    }
}
