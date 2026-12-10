package com.bruno.saldin.service.chat;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;
import com.bruno.saldin.dto.chat.ConversarRequest;
import com.bruno.saldin.dto.chat.ConversarResponse;
import com.bruno.saldin.dto.chat.MensagemHistorico;
import com.bruno.saldin.dto.chat.SugestaoChat;
import com.bruno.saldin.models.chat.ConversaIa;
import com.bruno.saldin.models.chat.MensagemIa;
import com.bruno.saldin.models.chat.RemetenteMensagemIa;
import com.bruno.saldin.dto.movimentacoes.TodasMovimentacoesResponse;
import com.bruno.saldin.repository.autenticacao.TokenLoginRepository;
import com.bruno.saldin.repository.usuario.UsuarioRepository;
import com.bruno.saldin.service.chat.ia.AssistenteIaService;
import com.bruno.saldin.service.consultor.PerfilConsultor;
import com.bruno.saldin.service.consultor.PersonalizacaoConsultorService;
import com.bruno.saldin.service.consultor.TomConsultor;
import com.bruno.saldin.service.movimentacoes.MovimentacoesService;


/**
 * Chat de educação financeira.
 *
 * • Botões de sugestão (intenção informada pelo app): respostas prontas, por regras,
 *   calculadas aqui — nenhum dado sai do servidor.
 * • Perguntas escritas: respondidas pelo Gemini (AssistenteIaService), que recebe um
 *   resumo financeiro SEM dados pessoais (sem nome, e-mail ou CPF).
 * • Se o Gemini não puder responder (sem chave, limite do dia ou fora do ar), as regras
 *   respondem: a pessoa nunca fica sem resposta.
 */
@Service
public class ConversarService {

    // ---------------------------------------------------------
    // REGRAS (ajuste aqui se quiser outra divisão)
    // ---------------------------------------------------------
    private static final BigDecimal PERC_FIXAS = new BigDecimal("0.50");
    private static final BigDecimal PERC_VARIAVEIS = new BigDecimal("0.30");
    private static final BigDecimal PERC_INVESTIMENTOS = new BigDecimal("0.20");
    private static final int MESES_RESERVA_MINIMO = 3;
    private static final int MESES_RESERVA_IDEAL = 6;

    // ---------------------------------------------------------
    // LIMITES DE VALIDAÇÃO
    // ---------------------------------------------------------
    private static final int TAMANHO_MAXIMO_MENSAGEM = 500;
    private static final BigDecimal VALOR_MAXIMO = new BigDecimal("1000000000");
    private static final int PRAZO_MAXIMO_MESES = 600;

    private static final Locale PT_BR = new Locale("pt", "BR");

    private static final String AVISO =
            "\n\nConteúdo educativo geral, não é consultoria financeira.";

    private static final Pattern PADRAO_PRAZO =
            Pattern.compile("(\\d{1,3})\\s*(meses|mes|anos|ano)");

    private static final Pattern PADRAO_VALOR =
            Pattern.compile("\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:,\\d{1,2})?|\\d+\\.\\d{1,2}");

    private static final Pattern PADRAO_MILHARES =
            Pattern.compile("\\d{1,3}(?:\\.\\d{3})+");

    enum Intencao {
        ORCAMENTO,
        ANALISE_GASTOS,
        RENDA_NECESSARIA,
        RESERVA,
        META,
        EDUCACAO,
        EDU_RESERVA,
        EDU_JUROS,
        EDU_FIXO_VARIAVEL,
        EDU_RENDA,
        EDU_DIVIDAS,
        PAGINA,
        SAUDACAO,
        AJUDA
    }

    private record ResumoMes(
            BigDecimal salario,
            BigDecimal entradas,
            BigDecimal fixas,
            BigDecimal variaveis,
            BigDecimal investimentos
    ) {
        BigDecimal gastosEssenciais() {
            return fixas.add(variaveis);
        }

        BigDecimal totalSaidas() {
            return fixas.add(variaveis).add(investimentos);
        }
    }

    private final TokenLoginRepository tokenLoginRepositorio;
    private final UsuarioRepository usuarioRepositorio;
    private final MovimentacoesService movimentacoesService;
    private final AssistenteIaService assistenteIa;
    private final HistoricoConversasService historico;
    private final PersonalizacaoConsultorService personalizacao;

    public ConversarService(
            TokenLoginRepository tokenLoginRepositorio,
            UsuarioRepository usuarioRepositorio,
            MovimentacoesService movimentacoesService,
            AssistenteIaService assistenteIa,
            HistoricoConversasService historico,
            PersonalizacaoConsultorService personalizacao
    ) {
        this.tokenLoginRepositorio = tokenLoginRepositorio;
        this.usuarioRepositorio = usuarioRepositorio;
        this.movimentacoesService = movimentacoesService;
        this.assistenteIa = assistenteIa;
        this.historico = historico;
        this.personalizacao = personalizacao;
    }

    /** A resposta montada + quem respondeu + o título sugerido pelo Gemini (se pedido). */
    private record Gerada(ConversarResponse resposta, boolean daIa, String tituloIa) {
        static Gerada regras(ConversarResponse resposta) {
            return new Gerada(resposta, false, null);
        }
    }

    // =========================================================
    // ENTRADA
    // =========================================================
    public ConversarResponse conversar(ConversarRequest request) {
        if (request == null
                || request.getToken() == null
                || request.getToken().isBlank()) {
            return falha("Não foi possível identificar a sua sessão. Entre novamente no app.");
        }

        Long idUsuario;

        try {
            idUsuario = tokenLoginRepositorio.getId(request.getToken());
        } catch (RuntimeException e) {
            return falha("Não foi possível identificar a sua sessão. Entre novamente no app.");
        }

        if (idUsuario == null) {
            return falha("Não foi possível identificar a sua sessão. Entre novamente no app.");
        }

        // App antigo (sem o código da mensagem): responde como antes, sem salvar nada
        UUID idCliente;
        try {
            idCliente = HistoricoConversasService.lerIdCliente(request.getIdCliente());
        } catch (IllegalArgumentException e) {
            return falha("Não foi possível enviar a mensagem. Atualize o app e tente novamente.");
        }
        if (idCliente == null) {
            return gerar(request, idUsuario, request.getHistorico(), false).resposta();
        }
        return conversarComHistorico(request, idUsuario, idCliente);
    }

    // =========================================================
    // CONVERSA SALVA (histórico)
    // =========================================================
    /**
     * 1. Reenvio (mesmo código já salvo)? Devolve a resposta salva, sem gerar outra.
     * 2. Senão, cria a conversa (se nova) e SALVA a mensagem da pessoa antes de chamar a IA:
     *    se o Gemini falhar, a mensagem não some.
     * 3. Gera a resposta com o histórico DESTA conversa (vindo do banco, nunca do app).
     * 4. Salva a resposta (GEMINI ou CHATBOT) e atualiza a data e o título da conversa.
     */
    private ConversarResponse conversarComHistorico(ConversarRequest request, Long idUsuario, UUID idCliente) {
        String exibido = limparMensagem(
                request.getTextoExibido() != null && !request.getTextoExibido().isBlank()
                        ? request.getTextoExibido()
                        : request.getMensagem());
        if (exibido.isBlank()) {
            return falha("Escreva uma mensagem para o assistente.");
        }

        ConversaIa conversa;
        MensagemIa mensagemUsuario;
        try {
            Optional<MensagemIa> reenviada = historico.buscarReenvio(idCliente, idUsuario);
            if (reenviada.isPresent()) {
                mensagemUsuario = reenviada.get();
                conversa = historico.buscarDoUsuario(mensagemUsuario.getIdConversa(), idUsuario).orElse(null);
                if (conversa == null) {
                    return falha(HistoricoConversasService.NAO_ENCONTRADA);
                }
                Optional<MensagemIa> respostaSalva = historico.respostaDe(mensagemUsuario);
                if (respostaSalva.isPresent()) {
                    MensagemIa r = respostaSalva.get();
                    return new ConversarResponse(true, r.getConteudo(), null, sugestoesPrincipais())
                            .comConversa(conversa.getId(), conversa.getTitulo(), r.getRemetente().name())
                            .comMensagens(mensagemUsuario.getId(), r.getId());
                }
                // A mensagem foi salva mas a resposta não: gera agora, sem salvar a pergunta de novo
            } else if (request.getIdMensagemEditada() != null) {
                // Editar/reenviar: a mensagem precisa ser da pessoa e estar numa conversa dela
                MensagemIa antiga = historico.buscarMensagemDoUsuario(request.getIdMensagemEditada(), idUsuario)
                        .orElse(null);
                if (antiga == null) {
                    return falha(MENSAGEM_NAO_ENCONTRADA);
                }
                conversa = historico.buscarDoUsuario(antiga.getIdConversa(), idUsuario).orElse(null);
                if (conversa == null
                        || (request.getIdConversa() != null && !request.getIdConversa().equals(conversa.getId()))) {
                    return falha(MENSAGEM_NAO_ENCONTRADA);
                }
                // Apaga ela e as seguintes e salva o texto novo (tudo ou nada)
                mensagemUsuario = historico.substituir(antiga, conversa, exibido, idCliente);
            } else {
                boolean nova = request.getIdConversa() == null;
                if (nova) {
                    conversa = historico.criar(idUsuario, exibido);
                } else {
                    conversa = historico.buscarDoUsuario(request.getIdConversa(), idUsuario).orElse(null);
                    if (conversa == null) {
                        return falha(HistoricoConversasService.NAO_ENCONTRADA);
                    }
                }
                try {
                    mensagemUsuario = historico.salvarMensagem(conversa, RemetenteMensagemIa.USER, exibido, idCliente);
                } catch (RuntimeException erro) {
                    if (nova) {
                        historico.descartar(conversa); // não deixa uma conversa vazia na lista
                    }
                    throw erro;
                }
            }
        } catch (RuntimeException erro) {
            System.out.println("Histórico do chat: falha ao salvar a mensagem (" + erro.getClass().getSimpleName() + ")");
            return falha("Não foi possível salvar a sua mensagem. Tente novamente.");
        }

        // Contexto: só as mensagens anteriores desta conversa
        List<MensagemIa> anteriores;
        try {
            anteriores = historico.contextoAntes(mensagemUsuario);
        } catch (RuntimeException erro) {
            System.out.println("Histórico do chat: falha ao recuperar o histórico (" + erro.getClass().getSimpleName() + ")");
            return falha("Não foi possível recuperar o histórico desta conversa. Tente novamente.")
                    .comConversa(conversa.getId(), conversa.getTitulo(), null);
        }
        boolean primeiraMensagem = anteriores.isEmpty();

        Gerada gerada = gerar(request, idUsuario, paraContexto(anteriores), primeiraMensagem);
        ConversarResponse resposta = gerada.resposta();

        // Falha (sessão, erro inesperado): não salva; a pergunta fica salva e pode ser reenviada
        if (!resposta.isSucesso()) {
            return resposta.comConversa(conversa.getId(), conversa.getTitulo(), null)
                    .comMensagens(mensagemUsuario.getId(), null);
        }

        RemetenteMensagemIa remetente = gerada.daIa() ? RemetenteMensagemIa.GEMINI : RemetenteMensagemIa.CHATBOT;
        Long idResposta = null;
        try {
            idResposta = historico.salvarMensagem(conversa, remetente, resposta.getResposta(), null).getId();
            String titulo = primeiraMensagem && gerada.tituloIa() != null ? gerada.tituloIa() : null;
            conversa = historico.atualizar(conversa, titulo);
        } catch (RuntimeException erro) {
            // A pessoa recebe a resposta mesmo assim; no próximo reenvio ela é gerada de novo
            System.out.println("Histórico do chat: falha ao salvar a resposta (" + erro.getClass().getSimpleName() + ")");
        }
        return resposta.comConversa(conversa.getId(), conversa.getTitulo(), remetente.name())
                .comMensagens(mensagemUsuario.getId(), idResposta);
    }

    private static final String MENSAGEM_NAO_ENCONTRADA =
            "Mensagem não encontrada. Ela pode ter sido apagada.";

    /** Mensagens salvas → formato que o AssistenteIaService já entende (sem o aviso fixo). */
    private static List<MensagemHistorico> paraContexto(List<MensagemIa> anteriores) {
        List<MensagemHistorico> lista = new ArrayList<>();
        for (MensagemIa m : anteriores) {
            MensagemHistorico h = new MensagemHistorico();
            h.setAutor(m.getRemetente() == RemetenteMensagemIa.USER ? "usuario" : "bot");
            String texto = m.getConteudo();
            h.setTexto(texto.endsWith(AVISO) ? texto.substring(0, texto.length() - AVISO.length()) : texto);
            lista.add(h);
        }
        return lista;
    }

    // =========================================================
    // RESPOSTA (IA ou regras) — igual para app antigo e novo
    // =========================================================
    private Gerada gerar(ConversarRequest request, Long idUsuario,
            List<MensagemHistorico> contexto, boolean pedirTitulo) {
        String mensagem = limparMensagem(request.getMensagem());
        Intencao intencao = definirIntencao(request.getIntencao(), mensagem);

        // Pergunta escrita (não é botão nem resposta a uma pergunta do bot): tenta a IA primeiro
        AssistenteIaService.Situacao situacaoIa = null;
        if (vaiParaIa(request, mensagem, intencao)) {
            try {
                AssistenteIaService.Resultado ia = assistenteIa.responder(
                        idUsuario, request.getToken(), request.getData(), request.getPagina(),
                        buscarSalario(idUsuario), mensagem, contexto, pedirTitulo);
                if (ia.situacao() == AssistenteIaService.Situacao.RESPONDIDO) {
                    // Poucos atalhos, para os botões não sumirem depois de uma pergunta escrita
                    return new Gerada(new ConversarResponse(true, ia.texto() + AVISO, null, List.of(
                            new SugestaoChat("Analisar meus gastos", "ANALISE_GASTOS"),
                            new SugestaoChat("Reserva de emergência", "RESERVA"),
                            new SugestaoChat("Me ensine a investir", "EDUCACAO"))), true, ia.titulo());
                }
                situacaoIa = ia.situacao();
            } catch (RuntimeException e) {
                situacaoIa = AssistenteIaService.Situacao.FALHOU;
            }
        }

        try {
            // Regras não entenderam e a IA não pôde responder: explica o motivo em vez de "não entendi"
            if (intencao == Intencao.AJUDA && situacaoIa == AssistenteIaService.Situacao.LIMITE_DO_DIA) {
                return Gerada.regras(new ConversarResponse(true,
                        "Você já fez as " + assistenteIa.limiteDiario() + " perguntas escritas de hoje. "
                                + "Amanhã eu volto a responder perguntas livres. Até lá, escolha um dos assuntos abaixo.",
                        null, sugestoesPrincipais()));
            }
            if (intencao == Intencao.AJUDA && situacaoIa == AssistenteIaService.Situacao.FALHOU) {
                return Gerada.regras(new ConversarResponse(true,
                        "Não consegui responder essa pergunta agora. Tente de novo em instantes "
                                + "ou escolha um dos assuntos abaixo.",
                        null, sugestoesPrincipais()));
            }
            ConversarResponse pronta = responder(intencao, mensagem, request, idUsuario);
            return Gerada.regras(comTom(pronta, intencao, personalizacao.perfilDo(idUsuario)));
        } catch (RuntimeException e) {
            return Gerada.regras(falha("Não consegui montar essa resposta agora. Tente novamente em instantes."));
        }
    }

    /**
     * Resposta pronta no tom escolhido pela pessoa (personalidade, nome e emojis).
     * Os números e listas não mudam: só a abertura, o fechamento e os emojis.
     */
    private ConversarResponse comTom(ConversarResponse pronta, Intencao intencao, PerfilConsultor perfil) {
        if (!pronta.isSucesso() || pronta.getResposta() == null) {
            return pronta;
        }
        String texto;
        if (intencao == Intencao.SAUDACAO) {
            texto = TomConsultor.saudacao(perfil);
        } else if (intencao == Intencao.AJUDA) {
            texto = TomConsultor.naoEntendi(perfil);
        } else {
            String corpo = pronta.getResposta();
            boolean comAviso = corpo.endsWith(AVISO);
            if (comAviso) {
                corpo = corpo.substring(0, corpo.length() - AVISO.length());
            }
            texto = TomConsultor.aplicarNoChatbot(corpo, tema(intencao), perfil) + (comAviso ? AVISO : "");
        }
        return new ConversarResponse(true, texto, pronta.getProximaIntencao(), pronta.getSugestoes());
    }

    private static TomConsultor.Tema tema(Intencao intencao) {
        return switch (intencao) {
            case ORCAMENTO -> TomConsultor.Tema.ORCAMENTO;
            case ANALISE_GASTOS -> TomConsultor.Tema.ANALISE;
            case RENDA_NECESSARIA -> TomConsultor.Tema.RENDA;
            case RESERVA -> TomConsultor.Tema.RESERVA;
            case META -> TomConsultor.Tema.META;
            case PAGINA -> TomConsultor.Tema.PAGINA;
            default -> TomConsultor.Tema.EDUCACAO;
        };
    }

    /**
     * Vai para a IA: texto escrito pela pessoa, sem intenção informada pelo app
     * (botões e respostas a uma pergunta do bot, como a META, continuam nas regras).
     * Um "oi" curto também fica nas regras: não gasta a cota.
     */
    private boolean vaiParaIa(ConversarRequest request, String mensagem, Intencao intencao) {
        if (mensagem.isBlank() || converterIntencao(request.getIntencao()) != null) {
            return false;
        }
        boolean cumprimentoCurto = intencao == Intencao.SAUDACAO && mensagem.split("\\s+").length <= 4;
        return !cumprimentoCurto;
    }

    // =========================================================
    // ESCOLHA DA INTENÇÃO
    // =========================================================
    private Intencao definirIntencao(String intencaoInformada, String mensagem) {
        Intencao explicita = converterIntencao(intencaoInformada);

        if (explicita != null) {
            return explicita;
        }

        if (mensagem.isBlank()) {
            return Intencao.AJUDA;
        }

        return detectarIntencao(normalizar(mensagem));
    }

    private Intencao converterIntencao(String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }

        try {
            return Intencao.valueOf(valor.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private Intencao detectarIntencao(String t) {
        if (contem(t, "juros")) {
            return Intencao.EDU_JUROS;
        }

        if (contem(t, "divida", "devo", "endivid", "emprestimo", "rotativo",
                "cartao de credito", "negativad")) {
            return Intencao.EDU_DIVIDAS;
        }

        if (contem(t, "renda fixa", "renda variavel", "acoes", "tesouro", "cdb",
                "bolsa", "fundo imobiliario")) {
            return Intencao.EDU_RENDA;
        }

        if (contem(t, "diferenca") && contem(t, "fix", "variav")) {
            return Intencao.EDU_FIXO_VARIAVEL;
        }

        if (contem(t, "reserva", "emergencia")) {
            return contem(t, "o que e", "como funciona", "para que", "por que")
                    ? Intencao.EDU_RESERVA
                    : Intencao.RESERVA;
        }

        if (contem(t, "meta", "juntar", "objetivo", "sonho", "viagem")) {
            return Intencao.META;
        }

        if (contem(t, "quanto preciso ganhar", "ganhar", "renda necessaria",
                "renda ideal", "precisaria")) {
            return Intencao.RENDA_NECESSARIA;
        }

        if (contem(t, "analis", "gasto", "gastei", "despesa", "gastando")) {
            return Intencao.ANALISE_GASTOS;
        }

        if (contem(t, "orcamento", "dividir", "distribu", "50/30/20", "50 30 20",
                "economiz", "economia", "poupar", "ideal")) {
            return Intencao.ORCAMENTO;
        }

        if (contem(t, "invest", "aprender", "educacao", "ensin", "dica")) {
            return Intencao.EDUCACAO;
        }

        if (contem(t, "pagina", "tela", "aqui", "como funciona", "o que e isso",
                "para que serve")) {
            return Intencao.PAGINA;
        }

        if (palavra(t, "oi") || palavra(t, "ola") || contem(t, "bom dia", "boa tarde", "boa noite")) {
            return Intencao.SAUDACAO;
        }

        return Intencao.AJUDA;
    }

    // =========================================================
    // RESPOSTAS
    // =========================================================
    private ConversarResponse responder(
            Intencao intencao,
            String mensagem,
            ConversarRequest request,
            Long idUsuario
    ) {
        switch (intencao) {
            case ORCAMENTO:
                return responderOrcamento(idUsuario);

            case ANALISE_GASTOS:
                return responderAnalise(carregarResumo(request, idUsuario));

            case RENDA_NECESSARIA:
                return responderRendaNecessaria(carregarResumo(request, idUsuario));

            case RESERVA:
                return responderReserva(carregarResumo(request, idUsuario));

            case META:
                return responderMeta(mensagem, buscarSalario(idUsuario));

            case EDUCACAO:
                return responderMenuEducacao();

            case EDU_RESERVA:
                return educativo(textoReserva());

            case EDU_JUROS:
                return educativo(textoJuros());

            case EDU_FIXO_VARIAVEL:
                return educativo(textoFixoVariavel());

            case EDU_RENDA:
                return educativo(textoRenda());

            case EDU_DIVIDAS:
                return educativo(textoDividas());

            case PAGINA:
                return responderPagina(request.getPagina());

            case SAUDACAO:
                return new ConversarResponse(
                        true,
                        "Olá! Sou o seu consultor de educação financeira. "
                                + "Posso ajudar com orçamento, análise dos seus gastos, metas e conceitos de finanças. "
                                + "Escolha um assunto ou escreva a sua pergunta.",
                        null,
                        sugestoesPrincipais()
                );

            default:
                return new ConversarResponse(
                        true,
                        "Não entendi bem essa pergunta, mas posso ajudar com estes assuntos. "
                                + "Escolha um deles ou tente escrever de outra forma.",
                        null,
                        sugestoesPrincipais()
                );
        }
    }

    // ---------------------------------------------------------
    // ORÇAMENTO IDEAL
    // ---------------------------------------------------------
    private ConversarResponse responderOrcamento(Long idUsuario) {
        BigDecimal salario = buscarSalario(idUsuario);

        if (salario.signum() <= 0) {
            return resposta(
                    "Para calcular o seu orçamento ideal preciso do seu salário, "
                            + "e ele ainda não está cadastrado. Informe-o em **Dados Pessoais** e pergunte de novo.\n\n"
                            + "Enquanto isso, a referência é a regra **50/30/20**: 50% para gastos fixos, "
                            + "30% para variáveis e 20% para investimentos.",
                    List.of(
                            new SugestaoChat("Me ensine a investir", "EDUCACAO"),
                            new SugestaoChat("Sobre esta tela", "PAGINA")
                    )
            );
        }

        return resposta(
                "Com o seu salário de **" + moeda(salario) + "**, uma divisão equilibrada (regra 50/30/20) seria:\n\n"
                        + "• **Gastos fixos (50%)**: " + moeda(parte(salario, PERC_FIXAS))
                        + " — moradia, contas, mercado básico, transporte.\n"
                        + "• **Gastos variáveis (30%)**: " + moeda(parte(salario, PERC_VARIAVEIS))
                        + " — lazer, restaurantes, compras.\n"
                        + "• **Investimentos (20%)**: " + moeda(parte(salario, PERC_INVESTIMENTOS))
                        + " — reserva de emergência e objetivos futuros.\n\n"
                        + "É uma referência, não uma regra rígida. Se os seus fixos pesam mais, "
                        + "o caminho é reduzir os variáveis, não os investimentos.",
                List.of(
                        new SugestaoChat("Analisar meus gastos", "ANALISE_GASTOS"),
                        new SugestaoChat("Reserva de emergência", "RESERVA"),
                        new SugestaoChat("Definir uma meta", "META")
                )
        );
    }

    // ---------------------------------------------------------
    // ANÁLISE DOS GASTOS DO MÊS
    // ---------------------------------------------------------
    private ConversarResponse responderAnalise(ResumoMes r) {
        if (r.totalSaidas().signum() <= 0) {
            return resposta(
                    "Ainda não há gastos registrados no mês de referência, então não tenho o que analisar. "
                            + "Registre suas despesas e pergunte novamente.",
                    List.of(new SugestaoChat("Criar orçamento", "ORCAMENTO"))
            );
        }

        boolean usaSalario = r.salario().signum() > 0;
        BigDecimal base = usaSalario ? r.salario() : r.entradas();

        if (base.signum() <= 0) {
            return resposta(
                    "Neste mês você gastou **" + moeda(r.totalSaidas()) + "**, mas não tenho uma renda "
                            + "para comparar (sem salário cadastrado e sem entradas no mês). "
                            + "Cadastre o salário em **Dados Pessoais** para eu calcular o ideal.",
                    List.of(new SugestaoChat("Criar orçamento", "ORCAMENTO"))
            );
        }

        BigDecimal idealFixas = parte(base, PERC_FIXAS);
        BigDecimal idealVariaveis = parte(base, PERC_VARIAVEIS);
        BigDecimal idealInvest = parte(base, PERC_INVESTIMENTOS);

        StringBuilder texto = new StringBuilder();

        texto.append("Neste mês, comparando com o ideal sobre ")
                .append(usaSalario ? "o seu salário" : "as suas entradas do mês")
                .append(" (**").append(moeda(base)).append("**):\n\n");

        texto.append(linhaTeto("Fixos", r.fixas(), idealFixas, base)).append("\n");
        texto.append(linhaTeto("Variáveis", r.variaveis(), idealVariaveis, base)).append("\n");
        texto.append(linhaPiso("Investimentos", r.investimentos(), idealInvest, base)).append("\n\n");

        BigDecimal excessoFixas = r.fixas().subtract(idealFixas);
        BigDecimal excessoVariaveis = r.variaveis().subtract(idealVariaveis);

        if (excessoFixas.signum() <= 0 && excessoVariaveis.signum() <= 0
                && r.investimentos().compareTo(idealInvest) >= 0) {
            texto.append("Parabéns: você está dentro da regra 50/30/20 neste mês. Mantenha o ritmo.");
        } else if (excessoVariaveis.compareTo(excessoFixas) >= 0 && excessoVariaveis.signum() > 0) {
            texto.append("Maior oportunidade: **gastos variáveis**. Defina um limite semanal para lazer e compras, "
                    + "e acompanhe pela tela de Transações.");
        } else if (excessoFixas.signum() > 0) {
            texto.append("Maior oportunidade: **gastos fixos**. Revise assinaturas, planos e contratos; "
                    + "renegociar um fixo economiza todo mês.");
        } else {
            texto.append("Os gastos estão no limite, mas falta investir. Separe o valor dos investimentos "
                    + "assim que receber, antes de gastar.");
        }

        return resposta(
                texto.toString(),
                List.of(
                        new SugestaoChat("Criar orçamento", "ORCAMENTO"),
                        new SugestaoChat("Quanto preciso ganhar?", "RENDA_NECESSARIA")
                )
        );
    }

    private String linhaTeto(String nome, BigDecimal gasto, BigDecimal ideal, BigDecimal base) {
        BigDecimal diferenca = gasto.subtract(ideal);

        String situacao = diferenca.signum() <= 0
                ? "dentro do ideal"
                : "acima do ideal em " + moeda(diferenca);

        return "• **" + nome + "**: " + moeda(gasto) + " (" + percentual(gasto, base)
                + " da renda) de até " + moeda(ideal) + " — " + situacao + ".";
    }

    private String linhaPiso(String nome, BigDecimal valor, BigDecimal ideal, BigDecimal base) {
        BigDecimal falta = ideal.subtract(valor);

        String situacao = falta.signum() <= 0
                ? "meta atingida"
                : "faltam " + moeda(falta) + " para chegar à meta";

        return "• **" + nome + "**: " + moeda(valor) + " (" + percentual(valor, base)
                + " da renda) de pelo menos " + moeda(ideal) + " — " + situacao + ".";
    }

    // ---------------------------------------------------------
    // QUANTO PRECISA GANHAR
    // ---------------------------------------------------------
    private ConversarResponse responderRendaNecessaria(ResumoMes r) {
        if (r.gastosEssenciais().signum() <= 0) {
            return resposta(
                    "Não há gastos fixos ou variáveis registrados no mês de referência, "
                            + "então não consigo calcular a renda necessária. "
                            + "Registre suas despesas e pergunte de novo.",
                    List.of(new SugestaoChat("Criar orçamento", "ORCAMENTO"))
            );
        }

        BigDecimal rendaPorFixas = dividir(r.fixas(), PERC_FIXAS);
        BigDecimal rendaPorVariaveis = dividir(r.variaveis(), PERC_VARIAVEIS);
        BigDecimal necessaria = rendaPorFixas.max(rendaPorVariaveis);

        StringBuilder texto = new StringBuilder();

        texto.append("Com os gastos deste mês:\n\n")
                .append("• Fixos de **").append(moeda(r.fixas())).append("** cabem em 50% de uma renda de ")
                .append(moeda(rendaPorFixas)).append(".\n")
                .append("• Variáveis de **").append(moeda(r.variaveis())).append("** cabem em 30% de uma renda de ")
                .append(moeda(rendaPorVariaveis)).append(".\n\n")
                .append("Para os dois caberem na regra 50/30/20 (e ainda sobrar 20% para investir), "
                        + "a renda ideal seria de **").append(moeda(necessaria)).append("**.\n\n");

        if (r.salario().signum() <= 0) {
            texto.append("Cadastre o seu salário em **Dados Pessoais** para eu comparar com a sua renda.");
        } else if (r.salario().compareTo(necessaria) >= 0) {
            texto.append("O seu salário de ").append(moeda(r.salario()))
                    .append(" já cobre esse valor.");
        } else {
            texto.append("O seu salário é ").append(moeda(r.salario()))
                    .append(": faltam ").append(moeda(necessaria.subtract(r.salario())))
                    .append(". Duas saídas: aumentar a renda ou reduzir gastos até ")
                    .append(moeda(parte(r.salario(), PERC_FIXAS))).append(" em fixos e ")
                    .append(moeda(parte(r.salario(), PERC_VARIAVEIS))).append(" em variáveis.");
        }

        return resposta(
                texto.toString(),
                List.of(
                        new SugestaoChat("Analisar meus gastos", "ANALISE_GASTOS"),
                        new SugestaoChat("Criar orçamento", "ORCAMENTO")
                )
        );
    }

    // ---------------------------------------------------------
    // RESERVA DE EMERGÊNCIA
    // ---------------------------------------------------------
    private ConversarResponse responderReserva(ResumoMes r) {
        BigDecimal despesasMensais = r.gastosEssenciais();
        boolean estimativa = false;

        if (despesasMensais.signum() <= 0 && r.salario().signum() > 0) {
            despesasMensais = parte(r.salario(), PERC_FIXAS.add(PERC_VARIAVEIS));
            estimativa = true;
        }

        if (despesasMensais.signum() <= 0) {
            return resposta(
                    "Para calcular a sua reserva preciso conhecer as suas despesas mensais. "
                            + "Registre gastos no app ou cadastre o salário em **Dados Pessoais**.",
                    List.of(new SugestaoChat("O que é reserva de emergência?", "EDU_RESERVA"))
            );
        }

        BigDecimal minimo = despesasMensais.multiply(BigDecimal.valueOf(MESES_RESERVA_MINIMO));
        BigDecimal ideal = despesasMensais.multiply(BigDecimal.valueOf(MESES_RESERVA_IDEAL));

        StringBuilder texto = new StringBuilder();

        texto.append("A reserva de emergência cobre as despesas essenciais em imprevistos. ")
                .append("Referência: de ").append(MESES_RESERVA_MINIMO).append(" a ")
                .append(MESES_RESERVA_IDEAL).append(" meses de despesas.\n\n")
                .append("Despesas mensais ").append(estimativa ? "estimadas (80% do salário)" : "deste mês")
                .append(": **").append(moeda(despesasMensais)).append("**\n")
                .append("• Reserva mínima (").append(MESES_RESERVA_MINIMO).append(" meses): **")
                .append(moeda(minimo)).append("**\n")
                .append("• Reserva ideal (").append(MESES_RESERVA_IDEAL).append(" meses): **")
                .append(moeda(ideal)).append("**");

        if (r.salario().signum() > 0) {
            BigDecimal porMes = parte(r.salario(), PERC_INVESTIMENTOS);
            long meses = ideal.divide(porMes, 0, RoundingMode.CEILING).longValue();

            texto.append("\n\nGuardando 20% do salário (").append(moeda(porMes))
                    .append(" por mês), você chegaria à reserva ideal em cerca de **")
                    .append(meses).append(meses == 1 ? " mês" : " meses")
                    .append("**, sem contar rendimentos.");
        }

        texto.append("\n\nMantenha esse dinheiro em algo seguro e de resgate rápido.");

        return resposta(
                texto.toString(),
                List.of(
                        new SugestaoChat("Definir uma meta", "META"),
                        new SugestaoChat("O que é reserva de emergência?", "EDU_RESERVA")
                )
        );
    }

    // ---------------------------------------------------------
    // META
    // ---------------------------------------------------------
    private ConversarResponse responderMeta(String mensagem, BigDecimal salario) {
        String texto = normalizar(mensagem);

        Integer meses = extrairPrazoEmMeses(texto);
        BigDecimal valor = extrairValor(removerPrazo(texto));

        if (valor == null || meses == null) {
            String faltando = valor == null && meses == null
                    ? "quanto quer juntar e em quanto tempo"
                    : valor == null ? "quanto quer juntar" : "em quanto tempo quer juntar";

            return new ConversarResponse(
                    true,
                    "Para calcular a sua meta preciso saber " + faltando + ". "
                            + "Escreva assim: **5000 em 10 meses** (também aceito anos).",
                    Intencao.META.name(),
                    List.of()
            );
        }

        BigDecimal porMes = valor.divide(BigDecimal.valueOf(meses), 2, RoundingMode.HALF_UP);

        StringBuilder resp = new StringBuilder();

        resp.append("Para juntar **").append(moeda(valor)).append("** em **")
                .append(meses).append(meses == 1 ? " mês" : " meses")
                .append("**, você precisa guardar **").append(moeda(porMes)).append(" por mês**");

        if (salario.signum() > 0) {
            BigDecimal limite = parte(salario, PERC_INVESTIMENTOS);

            resp.append(", ").append(percentual(porMes, salario)).append(" do seu salário.\n\n");

            if (porMes.compareTo(limite) <= 0) {
                resp.append("Isso cabe nos 20% que a regra 50/30/20 reserva para investir (")
                        .append(moeda(limite)).append(").");
            } else {
                long prazoSugerido = valor.divide(limite, 0, RoundingMode.CEILING).longValue();

                resp.append("Isso passa dos 20% sugeridos (").append(moeda(limite))
                        .append("). Para ficar dentro desse limite, o prazo seria de cerca de **")
                        .append(prazoSugerido).append(prazoSugerido == 1 ? " mês" : " meses")
                        .append("**, ou você pode reduzir gastos variáveis para guardar mais.");
            }
        } else {
            resp.append(".\n\nCadastre o seu salário em **Dados Pessoais** para eu verificar se esse valor cabe no seu orçamento.");
        }

        resp.append("\n\nA conta é simples e não considera rendimentos.");

        return resposta(
                resp.toString(),
                List.of(
                        new SugestaoChat("Reserva de emergência", "RESERVA"),
                        new SugestaoChat("Juros compostos", "EDU_JUROS")
                )
        );
    }

    private Integer extrairPrazoEmMeses(String texto) {
        Matcher m = PADRAO_PRAZO.matcher(texto);

        if (!m.find()) {
            return null;
        }

        int quantidade = Integer.parseInt(m.group(1));
        boolean anos = m.group(2).startsWith("ano");
        long meses = anos ? quantidade * 12L : quantidade;

        return meses >= 1 && meses <= PRAZO_MAXIMO_MESES ? (int) meses : null;
    }

    private String removerPrazo(String texto) {
        return PADRAO_PRAZO.matcher(texto).replaceFirst(" ");
    }

    private BigDecimal extrairValor(String texto) {
        Matcher m = PADRAO_VALOR.matcher(texto);

        if (!m.find()) {
            return null;
        }

        String bruto = m.group();

        try {
            String numero;

            if (bruto.contains(",")) {
                numero = bruto.replace(".", "").replace(",", ".");
            } else if (PADRAO_MILHARES.matcher(bruto).matches()) {
                numero = bruto.replace(".", "");
            } else {
                numero = bruto;
            }

            BigDecimal valor = new BigDecimal(numero);

            return valor.signum() > 0 && valor.compareTo(VALOR_MAXIMO) <= 0 ? valor : null;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    // ---------------------------------------------------------
    // EDUCAÇÃO
    // ---------------------------------------------------------
    private ConversarResponse responderMenuEducacao() {
        return new ConversarResponse(
                true,
                "Sobre o que você quer aprender?",
                null,
                List.of(
                        new SugestaoChat("Reserva de emergência", "EDU_RESERVA"),
                        new SugestaoChat("Juros compostos", "EDU_JUROS"),
                        new SugestaoChat("Gastos fixos x variáveis", "EDU_FIXO_VARIAVEL"),
                        new SugestaoChat("Renda fixa x variável", "EDU_RENDA"),
                        new SugestaoChat("Como sair das dívidas", "EDU_DIVIDAS")
                )
        );
    }

    private ConversarResponse educativo(String texto) {
        return resposta(
                texto,
                List.of(
                        new SugestaoChat("Mais assuntos", "EDUCACAO"),
                        new SugestaoChat("Criar orçamento", "ORCAMENTO")
                )
        );
    }

    private String textoReserva() {
        return "**Reserva de emergência**\n\n"
                + "É o dinheiro guardado para imprevistos: perda de renda, saúde, reparos urgentes.\n\n"
                + "• Referência: de 3 a 6 meses de despesas essenciais. Quem tem renda instável ou é autônomo "
                + "costuma precisar de mais.\n"
                + "• Deve ficar em algo seguro e de resgate rápido. O objetivo é ter o dinheiro quando precisar, "
                + "não render o máximo.\n"
                + "• Só depois de formá-la faz sentido assumir mais risco em outros investimentos.";
    }

    private String textoJuros() {
        BigDecimal aporte = new BigDecimal("200");
        double taxa = 0.01;

        BigDecimal montante12 = montanteComAportes(aporte, taxa, 12);
        BigDecimal montante120 = montanteComAportes(aporte, taxa, 120);

        return "**Juros compostos**\n\n"
                + "São juros que rendem sobre os juros anteriores: o dinheiro cresce cada vez mais rápido com o tempo.\n\n"
                + "Exemplo ilustrativo, guardando " + moeda(aporte) + " por mês a 1% ao mês:\n"
                + "• Em 12 meses: você guardou " + moeda(aporte.multiply(BigDecimal.valueOf(12)))
                + " e teria cerca de " + moeda(montante12) + ".\n"
                + "• Em 10 anos: guardou " + moeda(aporte.multiply(BigDecimal.valueOf(120)))
                + " e teria cerca de " + moeda(montante120) + ".\n\n"
                + "Lição: começar cedo e ser constante pesa mais do que o valor guardado. "
                + "Os juros também funcionam contra você nas dívidas. "
                + "O exemplo não é promessa de rendimento.";
    }

    private BigDecimal montanteComAportes(BigDecimal aporte, double taxa, int meses) {
        double fator = (Math.pow(1 + taxa, meses) - 1) / taxa;

        return aporte.multiply(BigDecimal.valueOf(fator)).setScale(2, RoundingMode.HALF_UP);
    }

    private String textoFixoVariavel() {
        return "**Gastos fixos x variáveis**\n\n"
                + "• **Fixos**: têm valor parecido todo mês e são difíceis de cortar a curto prazo, "
                + "como aluguel, financiamento, internet e escola.\n"
                + "• **Variáveis**: mudam conforme as suas escolhas, como lazer, delivery e compras.\n\n"
                + "Para economizar rápido, comece pelos variáveis. "
                + "Para uma economia duradoura, renegocie os fixos.";
    }

    private String textoRenda() {
        return "**Renda fixa x renda variável**\n\n"
                + "• **Renda fixa**: as regras de remuneração são conhecidas ao contratar "
                + "(uma taxa definida ou atrelada a um indicador). Em geral tem menos risco.\n"
                + "• **Renda variável**: o retorno não é previsível e os preços oscilam, "
                + "como ações e fundos imobiliários. Há mais potencial de ganho e também de perda.\n\n"
                + "Antes de investir, confira o prazo e a liquidez (em quanto tempo você consegue resgatar), "
                + "diversifique e invista só o que não vai precisar a curto prazo.\n\n"
                + "Isto não é recomendação de investimento.";
    }

    private String textoDividas() {
        return "**Como sair das dívidas**\n\n"
                + "1. Liste todas: valor, juros e prazo.\n"
                + "2. Priorize as de juros mais altos, como cartão rotativo e cheque especial.\n"
                + "3. Negocie: peça redução de juros, parcelamento ou troca por uma dívida mais barata.\n"
                + "4. Evite pagar só o mínimo da fatura: o restante vira dívida com juros altos.\n"
                + "5. Pare de criar dívidas novas enquanto quita as atuais.\n"
                + "6. Mantenha uma pequena reserva para não voltar a se endividar num imprevisto.";
    }

    // ---------------------------------------------------------
    // SOBRE A PÁGINA
    // ---------------------------------------------------------
    private ConversarResponse responderPagina(String pagina) {
        String p = pagina == null ? "" : normalizar(pagina);

        if ("inicio".equals(p)) {
            return new ConversarResponse(
                    true,
                    "**Tela inicial**\n\n"
                            + "• **Saldo atual**: entradas menos gastos do mês de referência. O olho oculta os valores.\n"
                            + "• **Anel**: mostra quanto das entradas já foi usado. Amarelo a partir de 70% e vermelho a partir de 90%.\n"
                            + "• **Entradas e Gastos**: os totais do mês, com a variação em relação ao mês anterior.\n"
                            + "• **Data**: no canto superior, muda o mês de referência.\n"
                            + "• **Atalhos**: nova receita, nova despesa, transações e relatórios.\n"
                            + "• **Recentes**: as últimas movimentações.",
                    null,
                    sugestoesPrincipais()
            );
        }

        if ("transacoes".equals(p)) {
            return new ConversarResponse(
                    true,
                    "**Tela de transações**\n\n"
                            + "• **Mês**: escolha o mês para ver as movimentações dele.\n"
                            + "• **Filtros**: veja todas, só as entradas ou só as saídas.\n"
                            + "• **Lista**: cada movimentação mostra categoria, data e valor. Toque para ver os detalhes.\n"
                            + "• **Gerenciar**: ativa o modo de edição, onde você pode **editar** ou **excluir** uma movimentação.\n"
                            + "• **Atenção**: excluir não pode ser desfeito.",
                    null,
                    sugestoesPrincipais()
            );
        }

        if ("relatorios".equals(p)) {
            return new ConversarResponse(
                    true,
                    "**Tela de relatórios**\n\n"
                            + "• **Período**: escolha o mês que quer analisar.\n"
                            + "• **Entradas**: de onde vem seu dinheiro (salário, extra e rendimento).\n"
                            + "• **Saídas**: para onde vai seu dinheiro (fixo, variável e investimento).\n"
                            + "• **Evolução mensal**: compare os meses em tabela, linhas, barras ou saldo.\n"
                            + "• **Insights**: dicas automáticas, como mês no azul ou no vermelho, gastos acima da média e seu melhor mês.",
                    null,
                    sugestoesPrincipais()
            );
        }

        return new ConversarResponse(
                true,
                "Ainda não tenho explicações para esta tela, mas posso ajudar com os assuntos abaixo.",
                null,
                sugestoesPrincipais()
        );
    }

    // =========================================================
    // DADOS DO USUÁRIO
    // =========================================================
    private ResumoMes carregarResumo(ConversarRequest request, Long idUsuario) {
        LocalDateTime data = request.getData() != null ? request.getData() : LocalDateTime.now();

        List<TodasMovimentacoesResponse> movimentacoes =
                movimentacoesService.buscarTodasMovimentacoes(request.getToken(), data);

        BigDecimal entradas = BigDecimal.ZERO;
        BigDecimal fixas = BigDecimal.ZERO;
        BigDecimal variaveis = BigDecimal.ZERO;
        BigDecimal investimentos = BigDecimal.ZERO;

        if (movimentacoes != null) {
            for (TodasMovimentacoesResponse m : movimentacoes) {
                if (m == null) {
                    continue;
                }

                BigDecimal valor = lerValor(m.getValor());

                if (valor.signum() <= 0) {
                    continue;
                }

                String tabela = m.getTabela() == null ? "" : m.getTabela().trim().toLowerCase(Locale.ROOT);
                String tipo = m.getTipo() == null ? "" : m.getTipo().trim().toUpperCase(Locale.ROOT);

                if ("entrada".equals(tabela)) {
                    entradas = entradas.add(valor);
                } else if ("investimento".equals(tabela)) {
                    // Aportes (tabela própria desde o script 002)
                    investimentos = investimentos.add(valor);
                } else if ("saida".equals(tabela)) {
                    switch (tipo) {
                        case "FIXO":
                        case "FIXA":
                            fixas = fixas.add(valor);
                            break;
                        case "INVESTIMENTO":
                        case "INVESTIMENTOS":
                            investimentos = investimentos.add(valor);
                            break;
                        default:
                            variaveis = variaveis.add(valor);
                    }
                }
            }
        }

        return new ResumoMes(buscarSalario(idUsuario), entradas, fixas, variaveis, investimentos);
    }

    private BigDecimal buscarSalario(Long idUsuario) {
        List<Object[]> dados = usuarioRepositorio.carregarDadosPessoais(idUsuario);

        if (dados == null || dados.isEmpty()) {
            return BigDecimal.ZERO;
        }

        Object[] linha = dados.get(0);

        // colunas: nome_primeiro, sobrenome, email, data_nascimento, salario
        if (linha == null || linha.length < 5 || linha[4] == null) {
            return BigDecimal.ZERO;
        }

        BigDecimal salario = lerValor(String.valueOf(linha[4]));

        return salario.signum() > 0 ? salario : BigDecimal.ZERO;
    }

    private BigDecimal lerValor(String texto) {
        if (texto == null || texto.isBlank()) {
            return BigDecimal.ZERO;
        }

        try {
            return new BigDecimal(texto.trim());
        } catch (NumberFormatException e) {
            return BigDecimal.ZERO;
        }
    }

    // =========================================================
    // UTILITÁRIOS
    // =========================================================
    private List<SugestaoChat> sugestoesPrincipais() {
        List<SugestaoChat> lista = new ArrayList<>();

        lista.add(new SugestaoChat("Criar orçamento", "ORCAMENTO"));
        lista.add(new SugestaoChat("Analisar meus gastos", "ANALISE_GASTOS"));
        lista.add(new SugestaoChat("Quanto preciso ganhar?", "RENDA_NECESSARIA"));
        lista.add(new SugestaoChat("Reserva de emergência", "RESERVA"));
        lista.add(new SugestaoChat("Definir uma meta", "META"));
        lista.add(new SugestaoChat("Me ensine a investir", "EDUCACAO"));
        lista.add(new SugestaoChat("Sobre esta tela", "PAGINA"));

        return lista;
    }

    private ConversarResponse resposta(String texto, List<SugestaoChat> sugestoes) {
        return new ConversarResponse(true, texto + AVISO, null, sugestoes);
    }

    private ConversarResponse falha(String mensagem) {
        return new ConversarResponse(false, mensagem, null, List.of());
    }

    private String limparMensagem(String mensagem) {
        if (mensagem == null) {
            return "";
        }

        String limpa = mensagem.trim();

        return limpa.length() > TAMANHO_MAXIMO_MENSAGEM
                ? limpa.substring(0, TAMANHO_MAXIMO_MENSAGEM)
                : limpa;
    }

    private String normalizar(String texto) {
        return Normalizer.normalize(texto, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
    }

    private boolean contem(String texto, String... termos) {
        for (String termo : termos) {
            if (texto.contains(termo)) {
                return true;
            }
        }

        return false;
    }

    private boolean palavra(String texto, String palavra) {
        return Pattern.compile("\\b" + Pattern.quote(palavra) + "\\b").matcher(texto).find();
    }

    private BigDecimal parte(BigDecimal valor, BigDecimal percentual) {
        return valor.multiply(percentual).setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal dividir(BigDecimal valor, BigDecimal divisor) {
        return valor.divide(divisor, 2, RoundingMode.HALF_UP);
    }

    private String percentual(BigDecimal parte, BigDecimal total) {
        if (total.signum() <= 0) {
            return "0%";
        }

        BigDecimal pct = parte.multiply(BigDecimal.valueOf(100))
                .divide(total, 0, RoundingMode.HALF_UP);

        return pct.toPlainString() + "%";
    }

    private String moeda(BigDecimal valor) {
        return NumberFormat.getCurrencyInstance(PT_BR).format(valor);
    }
}
