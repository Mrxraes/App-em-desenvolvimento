package com.bruno.saldin.service.consultor;

import com.bruno.saldin.models.consultor.NivelEmojis;
import com.bruno.saldin.models.consultor.PersonalidadeConsultor;

/**
 * Como o consultor fala com uma pessoa: personalidade, emojis e o primeiro nome
 * (já limpo; null quando não há nome cadastrado).
 */
public record PerfilConsultor(PersonalidadeConsultor personalidade, NivelEmojis emojis, String primeiroNome) {

    /** Quem nunca escolheu: Parceiro, sem emojis. */
    public static final PersonalidadeConsultor PERSONALIDADE_PADRAO = PersonalidadeConsultor.PARCEIRO;
    public static final NivelEmojis EMOJIS_PADRAO = NivelEmojis.NENHUM;

    public static final PerfilConsultor PADRAO = new PerfilConsultor(PERSONALIDADE_PADRAO, EMOJIS_PADRAO, null);

    public PerfilConsultor {
        personalidade = personalidade == null ? PERSONALIDADE_PADRAO : personalidade;
        emojis = emojis == null ? EMOJIS_PADRAO : emojis;
    }

    /** Tamanho máximo do nome usado nas respostas. */
    private static final int TAMANHO_NOME = 30;

    /**
     * Primeira palavra do nome cadastrado, só com letras (o nome vai para as instruções
     * do Gemini: nada de quebras de linha, símbolos ou textos longos).
     */
    public static String primeiroNome(String nomeCadastrado) {
        if (nomeCadastrado == null) {
            return null;
        }
        String primeiro = nomeCadastrado.trim().split("\\s+")[0];
        String limpo = primeiro.replaceAll("[^\\p{L}'\\-]", "");
        if (limpo.isBlank()) {
            return null;
        }
        if (limpo.length() > TAMANHO_NOME) {
            limpo = limpo.substring(0, TAMANHO_NOME);
        }
        // "bruno" / "BRUNO" -> "Bruno"
        return limpo.substring(0, 1).toUpperCase(java.util.Locale.ROOT)
                + limpo.substring(1).toLowerCase(java.util.Locale.ROOT);
    }
}
