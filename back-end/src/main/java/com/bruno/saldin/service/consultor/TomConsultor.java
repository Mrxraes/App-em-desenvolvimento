package com.bruno.saldin.service.consultor;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

import com.bruno.saldin.models.consultor.NivelEmojis;

/**
 * O jeito de falar de cada personalidade do consultor.
 *
 * • Gemini: instrucoesGemini() entra nas instruções (tom, nome e emojis).
 * • Chatbot (botões): os cálculos e listas são os mesmos para todos; aplicarNoChatbot()
 *   coloca a abertura com o nome, o fechamento e os emojis no tom escolhido.
 */
public final class TomConsultor {

    private TomConsultor() {
    }

    /** Assunto da resposta pronta, para a abertura citar o tema. */
    public enum Tema {
        ORCAMENTO("o seu orçamento", "💰"),
        ANALISE("os seus gastos do mês", "📊"),
        RENDA("quanto você precisa ganhar", "💼"),
        RESERVA("a sua reserva de emergência", "🛟"),
        META("a sua meta", "🎯"),
        EDUCACAO("esse assunto", "📚"),
        PAGINA("esta tela", "📱");

        private final String assunto;
        private final String emoji;

        Tema(String assunto, String emoji) {
            this.assunto = assunto;
            this.emoji = emoji;
        }
    }

    // =========================================================
    // GEMINI
    // =========================================================

    /** Bloco de instruções: personalidade, nome e emojis. */
    public static String instrucoesGemini(PerfilConsultor perfil) {
        String tom = switch (perfil.personalidade()) {
            case SERIO -> """
                    • Você é o Consultor Sério: profissional, direto e objetivo. Frases curtas, sem gírias nem
                      brincadeiras. Vá direto ao ponto e termine com a recomendação principal.""";
            case MENINAS -> """
                    • Você é a Consultora das Meninas: descontraída, acolhedora e divertida, como uma amiga que
                      entende de dinheiro. Use expressões leves e bem-humoradas do dia a dia, sem exagero e sem
                      perder a clareza. Acolha sem julgar e fale no feminino sobre você mesma.""";
            case PARCEIRO -> """
                    • Você é o Consultor Parceiro: amigável, próximo e motivador, como alguém que torce pela pessoa.
                      Reconheça o que ela já faz bem e incentive o próximo passo.""";
            case ESTRATEGISTA -> """
                    • Você é o Consultor Estrategista: analítico, inteligente e focado em planejamento. Organize a
                      resposta em diagnóstico, números e próximos passos; mostre prioridades e, quando fizer
                      sentido, proponha um plano com prazos.""";
        };
        String nome = perfil.primeiroNome() == null
                ? "• Você não sabe o nome da pessoa: não invente um nem pergunte."
                : "• A pessoa se chama " + perfil.primeiroNome() + ". Chame-a pelo primeiro nome de vez em quando "
                        + "(por exemplo, no começo da resposta), sem repetir em toda frase.";
        String emojis = switch (perfil.emojis()) {
            case NENHUM -> "• Não use emojis.";
            case POUCO -> "• Use no máximo 1 ou 2 emojis por resposta, só onde combinarem.";
            case MEDIO -> "• Use alguns emojis (de 3 a 5 por resposta) para destacar as ideias principais.";
            case MUITO -> "• Use bastante emojis, em quase todos os itens e frases, sem atrapalhar a leitura dos valores.";
        };
        return """

                PERSONALIDADE (o tom muda, as REGRAS acima continuam valendo)
                """ + tom + "\n" + nome + "\n" + emojis + "\n";
    }

    // =========================================================
    // CHATBOT (respostas prontas dos botões)
    // =========================================================

    private static final Pattern ITEM = Pattern.compile("(?m)^• ");

    /**
     * Abertura (com o nome) + resposta pronta + fechamento, com os emojis escolhidos.
     * Resposta que termina em pergunta (ex.: menu, pedido de dados) fica sem fechamento.
     */
    public static String aplicarNoChatbot(String corpo, Tema tema, PerfilConsultor perfil) {
        NivelEmojis nivel = perfil.emojis();
        boolean pergunta = corpo.stripTrailing().endsWith("?");

        String abertura = abertura(tema, perfil);
        if (nivel != NivelEmojis.NENHUM) {
            abertura = abertura + " " + emojiDaPersonalidade(perfil, 0);
        }

        String texto = corpo;
        if (nivel == NivelEmojis.MUITO) {
            texto = ITEM.matcher(texto).replaceAll(Matcher.quoteReplacement("• " + tema.emoji + " "));
        }

        StringBuilder saida = new StringBuilder(abertura).append("\n\n").append(texto);
        if (!pergunta) {
            String fechamento = fechamento(perfil);
            if (nivel == NivelEmojis.MEDIO || nivel == NivelEmojis.MUITO) {
                fechamento = fechamento + " " + emojiDaPersonalidade(perfil, 1);
            }
            saida.append("\n\n").append(fechamento);
        }
        return saida.toString();
    }

    /** "Oi" curto (sem passar pela IA). */
    public static String saudacao(PerfilConsultor perfil) {
        String nome = perfil.primeiroNome();
        String texto = switch (perfil.personalidade()) {
            case SERIO -> (nome == null ? "Olá." : "Olá, " + nome + ".")
                    + " Sou o seu consultor financeiro. Posso calcular o seu orçamento, analisar os seus gastos, "
                    + "planejar metas e explicar conceitos de finanças. Escolha um assunto ou escreva a sua pergunta.";
            case MENINAS -> (nome == null ? "Oiê!" : "Oiê, " + nome + "!")
                    + " Que bom te ver por aqui! Bora deixar esse dinheiro organizadinho? Posso montar o seu "
                    + "orçamento, olhar os seus gastos, planejar uma meta ou te explicar qualquer coisa de finanças. "
                    + "Escolhe um assunto ou me conta o que você quer saber.";
            case PARCEIRO -> (nome == null ? "E aí!" : "E aí, " + nome + "!")
                    + " Bora organizar o seu dinheiro juntos? Posso ajudar com orçamento, análise dos seus gastos, "
                    + "metas e conceitos de finanças. Escolhe um assunto ou escreve a sua pergunta.";
            case ESTRATEGISTA -> (nome == null ? "Olá!" : "Olá, " + nome + "!")
                    + " Vamos pensar o seu dinheiro com estratégia: diagnóstico, números e plano. Posso calcular o "
                    + "seu orçamento, analisar os gastos, planejar metas e explicar conceitos. Escolha um assunto "
                    + "ou escreva a sua pergunta.";
        };
        return comEmoji(texto, perfil);
    }

    /** Pergunta que as regras não entenderam (e a IA não respondeu). */
    public static String naoEntendi(PerfilConsultor perfil) {
        String nome = perfil.primeiroNome();
        String texto = switch (perfil.personalidade()) {
            case SERIO -> "Não entendi a pergunta. Escolha um dos assuntos abaixo ou escreva de outra forma.";
            case MENINAS -> (nome == null ? "Ih," : "Ih, " + nome + ",")
                    + " essa eu não peguei! Escolhe um dos assuntos aqui embaixo ou me pergunta de outro jeito.";
            case PARCEIRO -> (nome == null ? "Opa," : "Opa, " + nome + ",")
                    + " não entendi bem essa. Escolhe um dos assuntos abaixo ou tenta escrever de outro jeito, "
                    + "que a gente resolve.";
            case ESTRATEGISTA -> "Não consegui identificar o objetivo da pergunta. Escolha um dos assuntos abaixo "
                    + "ou reformule com mais detalhes (valor, prazo, categoria).";
        };
        return comEmoji(texto, perfil);
    }

    private static String abertura(Tema tema, PerfilConsultor perfil) {
        String nome = perfil.primeiroNome();
        return switch (perfil.personalidade()) {
            case SERIO -> (nome == null ? "Segue" : nome + ", segue") + " a análise sobre " + tema.assunto + ".";
            case MENINAS -> (nome == null ? "Vem cá" : "Vem cá, " + nome + ",")
                    + " que eu te conto tudo sobre " + tema.assunto + "!";
            case PARCEIRO -> (nome == null ? "Bora lá!" : "Bora lá, " + nome + "!")
                    + " Vamos ver " + tema.assunto + " juntos.";
            case ESTRATEGISTA -> (nome == null ? "Vamos" : nome + ", vamos")
                    + " analisar " + tema.assunto + " com método: números primeiro, decisões depois.";
        };
    }

    private static String fechamento(PerfilConsultor perfil) {
        return switch (perfil.personalidade()) {
            case SERIO -> "Se precisar de outro cálculo, é só pedir.";
            case MENINAS -> "Você consegue, viu? Qualquer coisa, me chama!";
            case PARCEIRO -> "Tamo junto nessa: cada passo conta!";
            case ESTRATEGISTA -> "Próximo passo: transforme esses números em um plano e acompanhe todo mês.";
        };
    }

    private static String comEmoji(String texto, PerfilConsultor perfil) {
        return perfil.emojis() == NivelEmojis.NENHUM ? texto : texto + " " + emojiDaPersonalidade(perfil, 0);
    }

    private static String emojiDaPersonalidade(PerfilConsultor perfil, int posicao) {
        String[] emojis = switch (perfil.personalidade()) {
            case SERIO -> new String[] { "📌", "✅" };
            case MENINAS -> new String[] { "💅", "💖" };
            case PARCEIRO -> new String[] { "🤝", "💪" };
            case ESTRATEGISTA -> new String[] { "🧠", "📈" };
        };
        return emojis[posicao];
    }
}
