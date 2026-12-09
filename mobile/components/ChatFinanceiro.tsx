// ============================================================
// IMPORTS
// ============================================================

import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import DocumentosLegais from '@/components/DocumentosLegais';
import { useDesktop } from '@/hooks/use-desktop';
import { ComponentProps, ComponentRef, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

// ============================================================
// TIPOS
// ============================================================

/**
 * Só o que o chat usa da paleta `P` das telas (criarPaleta).
 * A paleta completa de qualquer tela é aceita aqui.
 */
export type PaletaChat = {
  colorido: boolean;
  escuro: boolean;
  fundoBase: string;
  texto: string;
  textoSuave: string;
  textoFraco: string;
  divisor: string;
  cartaoFundo: string;
  cartaoBorda: string;
  primaria: string;
  primariaFundo: string;
  vermelho: string;
  /** Espectro do tema colorido (nos outros temas existe, mas não é usado). */
  cores: { violet: string; cyan: string; emerald: string; amber: string; coral: string; pink: string };
};

type CorEspectro = keyof PaletaChat['cores'];
type NomeIcone = ComponentProps<typeof Ionicons>['name'];

type Sugestao = { rotulo: string; intencao: string };

type Mensagem = {
  id: number;
  autor: 'bot' | 'usuario';
  texto: string;
  sugestoes?: Sugestao[];
  erro?: boolean;
};

type RespostaConversar = {
  sucesso?: boolean;
  resposta?: string;
  proximaIntencao?: string | null;
  sugestoes?: Sugestao[];
};

type Props = {
  visivel: boolean;
  aoFechar: () => void;
  P: PaletaChat;
  /** Ex.: 'http://192.168.15.6:8080' (sem /api no fim). */
  apiUrl: string;
  token?: string;
  dataReferencia: Date;
  /** Identifica a tela para o chat explicar "Sobre esta tela". */
  pagina: string;
};

// ============================================================
// CONSTANTES
// ============================================================

// Igual ao limite do back-end (ConversarService)
const TAMANHO_MAXIMO_MENSAGEM = 500;
// Mensagens anteriores enviadas junto com a pergunta (o back-end usa até 10)
const MAX_HISTORICO = 10;

const MENSAGEM_INICIAL: Mensagem = {
  id: 0,
  autor: 'bot',
  texto:
    'Olá! Sou o assistente financeiro do Saldin. Pergunte o que quiser sobre o seu dinheiro, como "quanto gastei com mercado?" ou "como monto minha reserva?", ou escolha um assunto abaixo.',
  sugestoes: [
    { rotulo: 'Criar orçamento', intencao: 'ORCAMENTO' },
    { rotulo: 'Analisar meus gastos', intencao: 'ANALISE_GASTOS' },
    { rotulo: 'Quanto preciso ganhar?', intencao: 'RENDA_NECESSARIA' },
    { rotulo: 'Reserva de emergência', intencao: 'RESERVA' },
    { rotulo: 'Definir uma meta', intencao: 'META' },
    { rotulo: 'Me ensine a investir', intencao: 'EDUCACAO' },
    { rotulo: 'Sobre esta tela', intencao: 'PAGINA' },
  ],
};

// ============================================================
// UTILITÁRIOS DE COR (mesmo padrão das telas)
// ============================================================

function paraRgb(cor: string): [number, number, number] | null {
  const c = (cor ?? '').trim();
  if (c.startsWith('#')) {
    let h = c.slice(1);
    if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join('');
    if (h.length >= 6) {
      const n = parseInt(h.slice(0, 6), 16);
      if (!Number.isNaN(n)) return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    return null;
  }
  const m = c.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function luminanciaRelativa(cor: string): number {
  const rgb = paraRgb(cor);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string): number {
  const la = luminanciaRelativa(a);
  const lb = luminanciaRelativa(b);
  const [claro, escuro] = la > lb ? [la, lb] : [lb, la];
  return (claro + 0.05) / (escuro + 0.05);
}

/** Texto branco ou preto, o que ficar mais legível sobre `fundo`. */
function textoSobre(fundo: string): string {
  return contraste('#FFFFFF', fundo) >= contraste('#000000', fundo) ? '#FFFFFF' : '#000000';
}

function comAlfa(cor: string, alfa: number): string {
  const rgb = paraRgb(cor);
  return rgb ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alfa})` : cor;
}

/** Mistura `a` com `b` (t = 0 → só a; t = 1 → só b). */
function misturar(a: string, b: string, t: number): string {
  const ra = paraRgb(a);
  const rb = paraRgb(b);
  if (!ra || !rb) return a;
  const m = ra.map((v, i) => Math.round(v + (rb[i] - v) * t));
  return `rgb(${m[0]},${m[1]},${m[2]})`;
}

// ============================================================
// VISUAL DAS SUGESTÕES (ícone + cor do espectro por assunto)
// ============================================================

const ORDEM_ESPECTRO: CorEspectro[] = ['violet', 'cyan', 'emerald', 'amber', 'coral', 'pink'];

const VISUAL_INTENCAO: Record<string, { cor: CorEspectro; icone: NomeIcone }> = {
  ORCAMENTO: { cor: 'emerald', icone: 'wallet-outline' },
  ANALISE_GASTOS: { cor: 'cyan', icone: 'analytics-outline' },
  RENDA_NECESSARIA: { cor: 'amber', icone: 'cash-outline' },
  RESERVA: { cor: 'coral', icone: 'shield-checkmark-outline' },
  META: { cor: 'pink', icone: 'flag-outline' },
  EDUCACAO: { cor: 'violet', icone: 'school-outline' },
  PAGINA: { cor: 'cyan', icone: 'information-circle-outline' },
};

/**
 * Cor e ícone de uma sugestão. No tema colorido cada assunto tem a sua cor;
 * assuntos novos vindos do servidor recebem uma cor do espectro pela posição.
 */
function visualSugestao(sugestao: Sugestao, indice: number, P: PaletaChat): { cor: string; icone: NomeIcone } {
  const visual = VISUAL_INTENCAO[sugestao.intencao];
  const icone = visual?.icone ?? 'chatbubble-ellipses-outline';
  if (!P.colorido) return { cor: P.primaria, icone };
  const chave = visual?.cor ?? ORDEM_ESPECTRO[indice % ORDEM_ESPECTRO.length];
  return { cor: P.cores[chave] ?? P.primaria, icone };
}

// ============================================================
// TEXTO COM **NEGRITO**
// ============================================================

function renderizarTexto(texto: string, estiloNegrito: object): ReactNode[] {
  return texto.split(/\*\*(.+?)\*\*/g).map((parte, i) =>
    i % 2 === 1 ? (
      <Text key={i} style={estiloNegrito}>
        {parte}
      </Text>
    ) : (
      parte
    ),
  );
}

// ============================================================
// COMPONENTE
// ============================================================

export default function ChatFinanceiro({
  visivel,
  aoFechar,
  P,
  apiUrl,
  token,
  dataReferencia,
  pagina,
}: Props) {
  const estilos = useMemo(() => criarEstilos(P), [P]);
  const desktop = useDesktop();

  const [mensagens, setMensagens] = useState<Mensagem[]>([MENSAGEM_INICIAL]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [privacidadeAberta, setPrivacidadeAberta] = useState(false);

  // Assunto que o bot está esperando (ex.: META pedindo "5000 em 10 meses").
  const [aguardando, setAguardando] = useState<string | null>(null);

  const proximoId = useRef(1);
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null);
  const ativo = useRef(true);

  useEffect(() => {
    ativo.current = true;
    return () => {
      ativo.current = false;
    };
  }, []);

  // Ao abrir o teclado, rola até a última mensagem para ela continuar visível.
  useEffect(() => {
    const evento = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const inscricao = Keyboard.addListener(evento, () => {
      setTimeout(() => rolagem.current?.scrollToEnd({ animated: true }), 50);
    });
    return () => inscricao.remove();
  }, []);

  const adicionar = useCallback((mensagem: Omit<Mensagem, 'id'>) => {
    setMensagens((atuais) => [...atuais, { ...mensagem, id: proximoId.current++ }]);
  }, []);

  const enviar = useCallback(
    async (intencao: string | null, mensagem: string, exibir: string) => {
      if (enviando) return;

      // Últimas mensagens (sem a saudação inicial e sem avisos de erro): o assistente lembra a conversa
      const historico = mensagens
        .filter((m) => m.id !== MENSAGEM_INICIAL.id && !m.erro && m.texto.trim())
        .slice(-MAX_HISTORICO)
        .map((m) => ({ autor: m.autor, texto: m.texto.slice(0, 1500) }));

      adicionar({ autor: 'usuario', texto: exibir });
      setEnviando(true);

      try {
        if (!token) {
          throw new Error('Token de autenticação não encontrado.');
        }

        const response = await fetch(`${apiUrl}/api/conversar`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token,
            data: dataReferencia,
            pagina,
            intencao,
            mensagem,
            historico,
          }),
        });

        if (!response.ok) {
          throw new Error(`Erro na requisição /api/conversar: HTTP ${response.status}`);
        }

        const dados: RespostaConversar = await response.json();

        if (!ativo.current) return;

        const resposta = typeof dados?.resposta === 'string' ? dados.resposta.trim() : '';

        if (!resposta) {
          throw new Error('Resposta vazia do servidor.');
        }

        setAguardando(
          typeof dados.proximaIntencao === 'string' && dados.proximaIntencao ? dados.proximaIntencao : null,
        );

        adicionar({
          autor: 'bot',
          texto: resposta,
          erro: dados.sucesso === false,
          sugestoes: Array.isArray(dados.sugestoes)
            ? dados.sugestoes.filter((s) => s && typeof s.rotulo === 'string' && typeof s.intencao === 'string')
            : [],
        });
      } catch (erro) {
        console.error('Erro no chat:', erro);

        if (ativo.current) {
          setAguardando(null);
          adicionar({
            autor: 'bot',
            erro: true,
            texto: 'Não consegui responder agora. Verifique sua conexão e tente novamente.',
          });
        }
      } finally {
        if (ativo.current) setEnviando(false);
      }
    },
    [adicionar, apiUrl, dataReferencia, enviando, mensagens, pagina, token],
  );

  const aoTocarSugestao = (sugestao: Sugestao) => {
    enviar(sugestao.intencao, '', sugestao.rotulo);
  };

  const aoEnviarTexto = () => {
    const limpo = texto.trim();
    if (!limpo || enviando) return;

    setTexto('');
    enviar(aguardando, limpo, limpo);
  };

  // No tema colorido, os destaques (balão do usuário, avatar, enviar) usam degradê.
  const gradienteDestaque: [string, string] = [P.cores.violet, P.cores.pink];
  const espectro = ORDEM_ESPECTRO.map((chave) => P.cores[chave]);
  const corTextoUsuario = P.colorido
    ? textoSobre(misturar(P.cores.violet, P.cores.pink, 0.5))
    : textoSobre(P.primaria);
  const podeEnviar = texto.trim().length > 0 && !enviando;

  // Só os botões da última mensagem do bot ficam ativos (as antigas viram histórico).
  const ultimaDoBot = [...mensagens].reverse().find((m) => m.autor === 'bot')?.id;

  return (
    <Modal
      visible={visivel}
      // Computador: painel lateral à direita sobre um fundo escurecido.
      // Celular: tela cheia deslizando de baixo.
      transparent={desktop}
      animationType={desktop ? 'fade' : 'slide'}
      onRequestClose={aoFechar}
      statusBarTranslucent
    >
      <View style={desktop ? estilos.fundoDesktop : estilos.teclado}>
      {desktop && (
        <Pressable style={estilos.teclado} onPress={aoFechar} accessibilityLabel="Fechar conversa" />
      )}
      {/* Computador: só o estilo do painel (sem o flex: 1 da tela cheia, que esticaria o painel). */}
      <View style={desktop ? estilos.painelDesktop : estilos.container}>
        {/* Tema colorido: brilhos suaves no topo + faixa de espectro */}
        {P.colorido && (
          <>
            <View pointerEvents="none" style={[estilos.brilho, estilos.brilhoEsquerda]} />
            <View pointerEvents="none" style={[estilos.brilho, estilos.brilhoDireita]} />
            <LinearGradient
              colors={espectro as [string, string, ...string[]]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={estilos.faixa}
            />
          </>
        )}

        <KeyboardAvoidingView
          style={estilos.teclado}
          // Mesma técnica do cadastro: a tela encolhe quando o teclado abre,
          // então o campo de mensagem sobe junto e nunca fica coberto.
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* ───── CABEÇALHO ───── */}
          <View style={[estilos.cabecalho, desktop && estilos.cabecalhoDesktop]}>
            <Pressable
              onPress={aoFechar}
              style={estilos.botaoFechar}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Fechar conversa"
            >
              <Ionicons name={desktop ? 'close' : 'chevron-down'} size={22} color={P.texto} />
            </Pressable>

            <View style={estilos.cabecalhoTextos}>
              <Text style={estilos.titulo} numberOfLines={1}>
                Consultor financeiro
              </Text>
              <Text style={estilos.subtitulo} numberOfLines={1}>
                Educação financeira
              </Text>
            </View>

            {P.colorido ? (
              <LinearGradient
                colors={gradienteDestaque}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={estilos.avatar}
              >
                <Ionicons name="sparkles" size={20} color={corTextoUsuario} />
              </LinearGradient>
            ) : (
              <View style={estilos.avatar}>
                <Ionicons name="sparkles" size={20} color={P.primaria} />
              </View>
            )}
          </View>

          {/* ───── MENSAGENS ───── */}
          <ScrollView
            ref={rolagem}
            style={estilos.lista}
            contentContainerStyle={estilos.listaConteudo}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => rolagem.current?.scrollToEnd({ animated: true })}
          >
            {mensagens.map((mensagem) => {
              const doUsuario = mensagem.autor === 'usuario';

              const estiloBalao = [
                estilos.balao,
                doUsuario ? estilos.balaoUsuario : estilos.balaoBot,
                mensagem.erro && estilos.balaoErro,
              ];

              const conteudoBalao = (
                <Text style={[estilos.textoBalao, doUsuario && { color: corTextoUsuario }]}>
                  {renderizarTexto(mensagem.texto, doUsuario ? estilos.negritoUsuario : estilos.negrito)}
                </Text>
              );

              return (
                <View key={mensagem.id} style={doUsuario ? estilos.linhaUsuario : estilos.linhaBot}>
                  {doUsuario && P.colorido ? (
                    <LinearGradient
                      colors={gradienteDestaque}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={estiloBalao}
                    >
                      {conteudoBalao}
                    </LinearGradient>
                  ) : (
                    <View style={estiloBalao}>{conteudoBalao}</View>
                  )}

                  {!doUsuario &&
                    mensagem.id === ultimaDoBot &&
                    !enviando &&
                    !!mensagem.sugestoes?.length && (
                      <View style={estilos.sugestoes}>
                        {mensagem.sugestoes.map((sugestao, indice) => {
                          const { cor, icone } = visualSugestao(sugestao, indice, P);
                          const corTexto = P.colorido ? misturar(cor, P.texto, 0.3) : P.primaria;

                          return (
                            <Pressable
                              key={`${sugestao.intencao}-${sugestao.rotulo}`}
                              style={({ pressed }) => [
                                estilos.sugestao,
                                P.colorido && {
                                  backgroundColor: comAlfa(cor, P.escuro ? 0.16 : 0.1),
                                  borderColor: comAlfa(cor, 0.45),
                                },
                                pressed && estilos.sugestaoPressionada,
                              ]}
                              onPress={() => aoTocarSugestao(sugestao)}
                              accessibilityRole="button"
                              accessibilityLabel={sugestao.rotulo}
                            >
                              <Ionicons name={icone} size={16} color={cor} />
                              <Text style={[estilos.sugestaoTexto, { color: corTexto }]}>{sugestao.rotulo}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                </View>
              );
            })}

            {enviando && (
              <View style={estilos.linhaBot}>
                <View style={[estilos.balao, estilos.balaoBot, estilos.balaoDigitando]}>
                  <ActivityIndicator size="small" color={P.colorido ? P.cores.cyan : P.primaria} />
                  <Text style={estilos.textoDigitando}>Pensando...</Text>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Transparência: perguntas escritas vão para a IA do Google */}
          <Text style={estilos.avisoIa}>
            Perguntas escritas são respondidas por IA (Google Gemini) e podem conter erros.{' '}
            <Text style={estilos.avisoIaLink} onPress={() => setPrivacidadeAberta(true)} accessibilityRole="link">
              Saiba mais
            </Text>
          </Text>

          {/* ───── CAMPO DE MENSAGEM ───── */}
          <View style={estilos.rodape}>
            <View style={estilos.campo}>
              <TextInput
                style={estilos.input}
                value={texto}
                onChangeText={setTexto}
                placeholder={aguardando ? 'Ex.: 5000 em 10 meses' : 'Escreva sua pergunta...'}
                placeholderTextColor={P.textoFraco}
                selectionColor={P.colorido ? P.cores.violet : P.primaria}
                keyboardAppearance={P.escuro ? 'dark' : 'light'}
                maxLength={TAMANHO_MAXIMO_MENSAGEM}
                returnKeyType="send"
                onSubmitEditing={aoEnviarTexto}
                blurOnSubmit={false}
                editable={!enviando}
              />
            </View>

            <Pressable
              onPress={aoEnviarTexto}
              disabled={!podeEnviar}
              style={[estilos.botaoEnviar, !podeEnviar && estilos.botaoEnviarDesativado]}
              accessibilityRole="button"
              accessibilityLabel="Enviar mensagem"
            >
              {P.colorido && (
                <LinearGradient
                  colors={gradienteDestaque}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
              )}
              <Ionicons name="arrow-up" size={22} color={corTextoUsuario} />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
      </View>

      {/* Dentro do Modal do chat: abre por cima dele */}
      <DocumentosLegais visivel={privacidadeAberta} aoFechar={() => setPrivacidadeAberta(false)} P={P} />
    </Modal>
  );
}

// ============================================================
// ESTILOS (gerados a partir da paleta do tema)
// ============================================================

function criarEstilos(P: PaletaChat) {
  const corBalaoUsuario = P.colorido ? P.cores.violet : P.primaria;

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: P.fundoBase },
    teclado: { flex: 1 },

    /* Computador: painel lateral */
    fundoDesktop: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.45)' },
    // Sem a propriedade "flex": na web, flex: 0 vira "flex: 0 1 0%" e a base 0% anula a
    // largura — o painel sumia e só o fundo escuro aparecia. Aqui tudo é explícito.
    painelDesktop: {
      flexGrow: 0,
      flexShrink: 0,
      flexBasis: 440,
      width: 440,
      maxWidth: '100%',
      alignSelf: 'stretch',
      backgroundColor: P.fundoBase,
      overflow: 'hidden',
      borderLeftWidth: 1,
      borderLeftColor: P.cartaoBorda,
      shadowColor: '#000000',
      shadowOpacity: 0.3,
      shadowRadius: 24,
      shadowOffset: { width: -6, height: 0 },
    },
    cabecalhoDesktop: { paddingTop: 24 },

    /* Detalhes do tema colorido */
    faixa: { position: 'absolute', top: 0, left: 0, right: 0, height: 3, zIndex: 1 },
    brilho: { position: 'absolute', width: 260, height: 260, borderRadius: 130 },
    brilhoEsquerda: { top: -150, left: -110, backgroundColor: comAlfa(P.cores.cyan, P.escuro ? 0.16 : 0.12) },
    brilhoDireita: { top: -130, right: -120, backgroundColor: comAlfa(P.cores.pink, P.escuro ? 0.16 : 0.12) },

    /* Cabeçalho */
    cabecalho: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 22,
      paddingTop: 58,
      paddingBottom: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: P.divisor,
    },
    botaoFechar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
    },
    cabecalhoTextos: { flex: 1, minWidth: 0 },
    titulo: { fontFamily: 'PlusJakartaBold', fontSize: 18, color: P.texto },
    subtitulo: { fontFamily: 'PlusJakartaMedium', fontSize: 12, color: P.textoSuave, marginTop: 2 },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: P.primariaFundo,
    },

    /* Lista */
    lista: { flex: 1 },
    listaConteudo: { paddingHorizontal: 22, paddingVertical: 18, gap: 14 },
    linhaBot: { alignItems: 'flex-start', gap: 10 },
    linhaUsuario: { alignItems: 'flex-end' },

    /* Balões */
    balao: { maxWidth: '88%', paddingHorizontal: 16, paddingVertical: 12 },
    balaoBot: {
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: P.colorido ? comAlfa(P.cores.violet, 0.3) : P.cartaoBorda,
      borderRadius: 22,
      borderTopLeftRadius: 6,
    },
    balaoUsuario: {
      backgroundColor: corBalaoUsuario,
      borderRadius: 22,
      borderBottomRightRadius: 6,
    },
    balaoErro: { borderColor: P.vermelho },
    balaoDigitando: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    textoBalao: { fontFamily: 'PlusJakartaMedium', fontSize: 14, lineHeight: 21, color: P.texto },
    // No colorido, os destaques em **negrito** do consultor ganham cor.
    negrito: {
      fontFamily: 'PlusJakartaBold',
      ...(P.colorido && { color: misturar(P.cores.violet, P.texto, 0.2) }),
    },
    negritoUsuario: { fontFamily: 'PlusJakartaBold' },
    textoDigitando: { fontFamily: 'PlusJakartaMedium', fontSize: 13, color: P.textoSuave },

    /* Aviso da IA, acima do campo de mensagem */
    avisoIa: {
      paddingHorizontal: 16,
      paddingTop: 6,
      textAlign: 'center',
      fontFamily: 'PlusJakartaMedium',
      fontSize: 11,
      lineHeight: 15,
      color: P.textoFraco,
    },
    avisoIaLink: { fontFamily: 'PlusJakartaBold', color: P.colorido ? P.cores.violet : P.primaria, textDecorationLine: 'underline' },

    /* Sugestões */
    sugestoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, maxWidth: '100%' },
    sugestao: {
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingHorizontal: 16,
      borderRadius: 20,
      backgroundColor: P.primariaFundo,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
    },
    sugestaoPressionada: { opacity: 0.75, transform: [{ scale: 0.97 }] },
    sugestaoTexto: { fontFamily: 'PlusJakartaSemiBold', fontSize: 13, color: P.primaria },

    /* Rodapé */
    rodape: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 22,
      paddingTop: 10,
      paddingBottom: Platform.OS === 'ios' ? 30 : 18,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: P.divisor,
    },
    campo: {
      flex: 1,
      minHeight: 52,
      justifyContent: 'center',
      paddingHorizontal: 18,
      borderRadius: 26,
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
    },
    input: { fontFamily: 'PlusJakartaMedium', fontSize: 14, color: P.texto, paddingVertical: 10 },
    botaoEnviar: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      backgroundColor: P.primaria,
    },
    botaoEnviarDesativado: { opacity: 0.4 },
  });
}
