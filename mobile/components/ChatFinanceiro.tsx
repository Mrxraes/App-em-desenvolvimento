// ============================================================
// IMPORTS
// ============================================================

import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { LinearGradient } from 'expo-linear-gradient';

import DocumentosLegais from '@/components/DocumentosLegais';
import PersonalizarConsultor from '@/components/PersonalizarConsultor';
import {
  buscarPreferencias,
  PREFERENCIAS_PADRAO,
  saudacaoChat,
  type PreferenciasConsultor,
} from '@/constants/consultor';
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

/** Quem respondeu (servidor): Gemini (IA) ou Chatbot (respostas prontas). */
type Remetente = 'GEMINI' | 'CHATBOT';

type Mensagem = {
  /** Chave local (só para a lista na tela). */
  id: number;
  autor: 'bot' | 'usuario';
  texto: string;
  /** Id salvo no servidor: permite editar/reenviar a mensagem depois. */
  idServidor?: number;
  /** Código desta mensagem (só do usuário): um reenvio não duplica no servidor. */
  idCliente?: string;
  remetente?: Remetente;
  /** Horário de envio. A saudação inicial não tem. */
  data?: Date;
  sugestoes?: Sugestao[];
  erro?: boolean;
};

type RespostaConversar = {
  sucesso?: boolean;
  resposta?: string;
  proximaIntencao?: string | null;
  sugestoes?: Sugestao[];
  idConversa?: number | null;
  titulo?: string | null;
  remetente?: string | null;
  idMensagemUsuario?: number | null;
  idMensagemResposta?: number | null;
};

type ConversaResumo = { idConversa: number; titulo: string; dataUltimaMensagem: string };

type MensagemSalva = { idMensagem: number; remetente: string; conteudo: string; dataEnvio: string };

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

/** Altura da linha da caixa de mensagem e quantas linhas ela mostra antes de rolar por dentro. */
const ALTURA_LINHA_ENTRADA = 20;
const LINHAS_MAXIMAS_ENTRADA = 5;
/** Altura máxima da caixa: 5 linhas + o espaço de cima e de baixo (10 + 10). */
const ALTURA_MAXIMA_ENTRADA = ALTURA_LINHA_ENTRADA * LINHAS_MAXIMAS_ENTRADA + 20;
// Áudio: o servidor aceita até 1 minuto; aqui a gravação para sozinha nesse ponto
const DURACAO_MAXIMA_AUDIO_MS = 60_000;
const DURACAO_MINIMA_AUDIO_MS = 1_000;

const SUGESTOES_PRINCIPAIS: Sugestao[] = [
  { rotulo: 'Criar orçamento', intencao: 'ORCAMENTO' },
  { rotulo: 'Analisar meus gastos', intencao: 'ANALISE_GASTOS' },
  { rotulo: 'Quanto preciso ganhar?', intencao: 'RENDA_NECESSARIA' },
  { rotulo: 'Reserva de emergência', intencao: 'RESERVA' },
  { rotulo: 'Definir uma meta', intencao: 'META' },
  { rotulo: 'Me ensine a investir', intencao: 'EDUCACAO' },
  { rotulo: 'Sobre esta tela', intencao: 'PAGINA' },
];

const MENSAGEM_INICIAL: Mensagem = {
  id: 0,
  autor: 'bot',
  texto:
    'Olá! Sou o assistente financeiro do Saldin. Pergunte o que quiser sobre o seu dinheiro, como "quanto gastei com mercado?" ou "como monto minha reserva?", ou escolha um assunto abaixo.',
  sugestoes: SUGESTOES_PRINCIPAIS,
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
// TEXTO COM **NEGRITO**, DATAS E IDS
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

const doisDigitos = (n: number) => String(n).padStart(2, '0');

/** 14:05 */
function formatarHora(data: Date): string {
  return `${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}`;
}

/** Lista de conversas: "Hoje, 14:05", "Ontem, 09:12" ou "08/12/2026". */
function formatarDataConversa(data: Date): string {
  const hoje = new Date();
  const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1);
  const mesmoDia = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (mesmoDia(data, hoje)) return `Hoje, ${formatarHora(data)}`;
  if (mesmoDia(data, ontem)) return `Ontem, ${formatarHora(data)}`;
  return `${doisDigitos(data.getDate())}/${doisDigitos(data.getMonth() + 1)}/${data.getFullYear()}`;
}

/** 0:07 */
function formatarDuracao(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${doisDigitos(s % 60)}`;
}

/** Data vinda do servidor (ISO com fuso); inválida → undefined. */
function lerData(valor?: string | null): Date | undefined {
  if (!valor) return undefined;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Código único da mensagem (UUID v4). */
function gerarIdCliente(): string {
  const cripto = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cripto?.randomUUID) return cripto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Lê o arquivo gravado (file:// no celular, blob: no navegador) como base64 + tipo. */
async function lerAudio(uri: string): Promise<{ base64: string; tipo: string }> {
  const blob = await (await fetch(uri)).blob();
  const base64 = await new Promise<string>((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => {
      const resultado = typeof leitor.result === 'string' ? leitor.result : '';
      resolve(resultado.slice(resultado.indexOf(',') + 1));
    };
    leitor.onerror = () => reject(leitor.error ?? new Error('Falha ao ler o áudio.'));
    leitor.readAsDataURL(blob);
  });
  // O tipo do blob nem sempre vem no celular: deduz pela extensão
  let tipo = blob.type && blob.type.startsWith('audio/') ? blob.type : '';
  if (!tipo) {
    const ext = uri.split('?')[0].split('.').pop()?.toLowerCase();
    tipo = ext === 'webm' ? 'audio/webm' : ext === 'wav' ? 'audio/wav' : 'audio/mp4';
  }
  return { base64, tipo };
}

/** Mensagens salvas → mensagens da tela (a última do assistente ganha os botões de assunto). */
function remontar(salvas: MensagemSalva[], proximoId: () => number): Mensagem[] {
  const lista: Mensagem[] = [{ ...MENSAGEM_INICIAL, sugestoes: undefined }];
  for (const m of salvas) {
    const doUsuario = m.remetente === 'USER';
    lista.push({
      id: proximoId(),
      autor: doUsuario ? 'usuario' : 'bot',
      texto: m.conteudo,
      idServidor: m.idMensagem,
      remetente: doUsuario ? undefined : m.remetente === 'GEMINI' ? 'GEMINI' : 'CHATBOT',
      data: lerData(m.dataEnvio),
    });
  }
  const ultimaDoBot = [...lista].reverse().find((m) => m.autor === 'bot');
  if (ultimaDoBot) ultimaDoBot.sugestoes = SUGESTOES_PRINCIPAIS;
  return lista;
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

  // Conversa atual (null = nova, ainda não salva) e o título dela
  const [idConversa, setIdConversa] = useState<number | null>(null);
  const [titulo, setTitulo] = useState<string | null>(null);

  // Lista de conversas
  // chat | lista de conversas | personalizar o consultor (engrenagem)
  const [painel, setPainel] = useState<'chat' | 'lista' | 'personalizar'>('chat');

  // Personalidade/emojis/nome: usados na saudação (o servidor usa nas respostas)
  const [preferencias, setPreferencias] = useState<PreferenciasConsultor>(PREFERENCIAS_PADRAO);
  const [conversas, setConversas] = useState<ConversaResumo[]>([]);
  const [carregandoLista, setCarregandoLista] = useState(false);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [confirmarExclusao, setConfirmarExclusao] = useState<number | null>(null);
  const [abrindoConversa, setAbrindoConversa] = useState(false);

  // Editar/reenviar: ações abertas num balão e a mensagem sendo editada
  const [acoesDe, setAcoesDe] = useState<number | null>(null);
  const [editando, setEditando] = useState<Mensagem | null>(null);

  // Áudio
  const gravador = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const estadoGravacao = useAudioRecorderState(gravador, 250);
  const [gravando, setGravando] = useState(false);
  const [transcrevendo, setTranscrevendo] = useState(false);
  const [avisoAudio, setAvisoAudio] = useState<string | null>(null);

  const proximoId = useRef(1);
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null);
  const ativo = useRef(true);
  const gravandoRef = useRef(false);
  const inicioGravacao = useRef(0);
  const limiteGravacao = useRef<ReturnType<typeof setTimeout> | null>(null);
  const entrada = useRef<ComponentRef<typeof TextInput>>(null);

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

  const novoId = useCallback(() => proximoId.current++, []);

  const adicionar = useCallback((mensagem: Omit<Mensagem, 'id'>): number => {
    const id = proximoId.current++;
    setMensagens((atuais) => [...atuais, { ...mensagem, id }]);
    return id;
  }, []);

  // =========================================================
  // CONVERSA NOVA / LISTA / ABRIR / EXCLUIR
  // =========================================================

  const novaConversa = useCallback(() => {
    setIdConversa(null);
    setTitulo(null);
    setMensagens([MENSAGEM_INICIAL]);
    setAguardando(null);
    setEditando(null);
    setAcoesDe(null);
    setTexto('');
    setAvisoAudio(null);
    setPainel('chat');
  }, []);

  // Sempre que o chat abre, começa numa conversa nova (as antigas ficam em "Conversas").
  // Ajuste durante o render (padrão do React para reagir à mudança de uma prop).
  const [visivelAntes, setVisivelAntes] = useState(visivel);
  if (visivel !== visivelAntes) {
    setVisivelAntes(visivel);
    if (visivel) novaConversa();
  }

  const postar = useCallback(
    async <T,>(caminho: string, corpo: object): Promise<T> => {
      if (!token) throw new Error('Token de autenticação não encontrado.');
      const resposta = await fetch(`${apiUrl}/api${caminho}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, ...corpo }),
      });
      if (!resposta.ok) throw new Error(`Erro na requisição ${caminho}: HTTP ${resposta.status}`);
      return (await resposta.json()) as T;
    },
    [apiUrl, token],
  );

  const carregarConversas = useCallback(async () => {
    setCarregandoLista(true);
    setErroLista(null);
    try {
      const dados = await postar<{ sucesso?: boolean; mensagem?: string; conversas?: ConversaResumo[] }>(
        '/conversas/listar',
        {},
      );
      if (!ativo.current) return;
      if (dados.sucesso === false) {
        setErroLista(dados.mensagem || 'Não foi possível carregar as suas conversas.');
        return;
      }
      setConversas(Array.isArray(dados.conversas) ? dados.conversas : []);
    } catch (erro) {
      console.error('Erro ao listar conversas:', erro);
      if (ativo.current) setErroLista('Não foi possível carregar as suas conversas. Verifique sua conexão.');
    } finally {
      if (ativo.current) setCarregandoLista(false);
    }
  }, [postar]);

  const abrirLista = useCallback(() => {
    if (enviando || gravando || transcrevendo) return;
    setConfirmarExclusao(null);
    setAcoesDe(null);
    setPainel('lista');
    carregarConversas();
  }, [carregarConversas, enviando, gravando, transcrevendo]);

  const abrirConversa = async (conversa: ConversaResumo) => {
    if (abrindoConversa) return;
    setAbrindoConversa(true);
    setErroLista(null);
    try {
      const dados = await postar<{
        sucesso?: boolean;
        mensagem?: string;
        idConversa?: number;
        titulo?: string;
        mensagens?: MensagemSalva[];
      }>('/conversas/mensagens', { idConversa: conversa.idConversa });
      if (!ativo.current) return;
      if (dados.sucesso === false || !dados.idConversa) {
        setErroLista(dados.mensagem || 'Não foi possível abrir esta conversa.');
        carregarConversas();
        return;
      }
      setIdConversa(dados.idConversa);
      setTitulo(dados.titulo ?? conversa.titulo);
      setMensagens(remontar(Array.isArray(dados.mensagens) ? dados.mensagens : [], novoId));
      setAguardando(null);
      setEditando(null);
      setTexto('');
      setPainel('chat');
    } catch (erro) {
      console.error('Erro ao abrir conversa:', erro);
      if (ativo.current) setErroLista('Não foi possível abrir esta conversa. Verifique sua conexão.');
    } finally {
      if (ativo.current) setAbrindoConversa(false);
    }
  };

  const excluirConversa = async (conversa: ConversaResumo) => {
    setConfirmarExclusao(null);
    try {
      const dados = await postar<{ sucesso?: boolean; mensagem?: string }>('/conversas/excluir', {
        idConversa: conversa.idConversa,
      });
      if (!ativo.current) return;
      if (dados.sucesso === false) {
        setErroLista(dados.mensagem || 'Não foi possível excluir a conversa.');
      }
      // A conversa aberta foi excluída: o chat volta a ser uma conversa nova
      if (idConversa === conversa.idConversa) {
        setIdConversa(null);
        setTitulo(null);
        setMensagens([MENSAGEM_INICIAL]);
      }
      carregarConversas();
    } catch (erro) {
      console.error('Erro ao excluir conversa:', erro);
      if (ativo.current) setErroLista('Não foi possível excluir a conversa. Verifique sua conexão.');
    }
  };

  // =========================================================
  // ENVIAR (nova mensagem, edição ou reenvio)
  // =========================================================

  const enviar = useCallback(
    async ({
      intencao,
      mensagem,
      exibir,
      substituir,
      mesmoCodigo,
    }: {
      intencao: string | null;
      mensagem: string;
      exibir: string;
      /** Editar/reenviar: esta mensagem e as seguintes saem da tela (e do servidor). */
      substituir?: Mensagem;
      /** Reenviar uma mensagem que não chegou a ser confirmada: usa o mesmo código. */
      mesmoCodigo?: boolean;
    }) => {
      if (enviando) return;

      const idCliente = mesmoCodigo && substituir?.idCliente ? substituir.idCliente : gerarIdCliente();
      const novaMensagem: Mensagem = {
        id: proximoId.current++,
        autor: 'usuario',
        texto: exibir,
        idCliente,
        data: new Date(),
      };

      setMensagens((atuais) => {
        if (!substituir) return [...atuais, novaMensagem];
        const corte = atuais.findIndex((m) => m.id === substituir.id);
        return [...(corte >= 0 ? atuais.slice(0, corte) : atuais), novaMensagem];
      });
      setAcoesDe(null);
      setEditando(null);
      if (substituir) setAguardando(null);
      setEnviando(true);

      const corpo = {
        data: dataReferencia,
        pagina,
        intencao,
        mensagem,
        textoExibido: exibir,
        idCliente,
        idConversa,
        // Só o que o servidor já salvou pode ser trocado lá; o resto só sai da tela
        idMensagemEditada: substituir?.idServidor ?? null,
      };

      try {
        // Uma nova tentativa automática se a conexão cair: o mesmo código evita duplicar
        let dados: RespostaConversar;
        try {
          dados = await postar<RespostaConversar>('/conversar', corpo);
        } catch (primeiraFalha) {
          if (!(primeiraFalha instanceof TypeError)) throw primeiraFalha;
          await new Promise((r) => setTimeout(r, 1500));
          dados = await postar<RespostaConversar>('/conversar', corpo);
        }

        if (!ativo.current) return;

        const resposta = typeof dados?.resposta === 'string' ? dados.resposta.trim() : '';
        if (!resposta) {
          throw new Error('Resposta vazia do servidor.');
        }

        if (typeof dados.idConversa === 'number') {
          setIdConversa(dados.idConversa);
          if (dados.titulo) setTitulo(dados.titulo);
        }

        // A pergunta ganhou o id do servidor: já pode ser editada/reenviada
        if (typeof dados.idMensagemUsuario === 'number') {
          const idServidor = dados.idMensagemUsuario;
          setMensagens((atuais) => atuais.map((m) => (m.id === novaMensagem.id ? { ...m, idServidor } : m)));
        }

        setAguardando(
          typeof dados.proximaIntencao === 'string' && dados.proximaIntencao ? dados.proximaIntencao : null,
        );

        adicionar({
          autor: 'bot',
          texto: resposta,
          erro: dados.sucesso === false,
          remetente: dados.remetente === 'GEMINI' ? 'GEMINI' : dados.remetente === 'CHATBOT' ? 'CHATBOT' : undefined,
          idServidor: typeof dados.idMensagemResposta === 'number' ? dados.idMensagemResposta : undefined,
          data: new Date(),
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
            texto: 'Não consegui responder agora. Verifique sua conexão e toque na sua mensagem para reenviar.',
          });
        }
      } finally {
        if (ativo.current) setEnviando(false);
      }
    },
    [adicionar, dataReferencia, enviando, idConversa, pagina, postar],
  );

  const aoTocarSugestao = (sugestao: Sugestao) => {
    enviar({ intencao: sugestao.intencao, mensagem: '', exibir: sugestao.rotulo });
  };

  // No navegador a caixa de várias linhas não cresce sozinha: ajusta a altura
  // ao texto (até 5 linhas; depois rola por dentro). No celular o próprio
  // TextInput cresce até o maxHeight do estilo.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = entrada.current as unknown as HTMLTextAreaElement | null;
    if (!el?.style) return;
    el.style.height = 'auto';
    const altura = el.scrollHeight;
    el.style.height = `${Math.min(altura, ALTURA_MAXIMA_ENTRADA)}px`;
    el.style.overflowY = altura > ALTURA_MAXIMA_ENTRADA ? 'auto' : 'hidden';
  }, [texto, transcrevendo, desktop]);

  const aoEnviarTexto = () => {
    const limpo = texto.trim();
    if (!limpo || enviando) return;

    setTexto('');
    setAvisoAudio(null);
    if (editando) {
      // Texto editado vira pergunta escrita (vai para a IA)
      enviar({ intencao: null, mensagem: limpo, exibir: limpo, substituir: editando });
    } else {
      enviar({ intencao: aguardando, mensagem: limpo, exibir: limpo });
    }
  };

  const iniciarEdicao = (mensagem: Mensagem) => {
    setAcoesDe(null);
    setEditando(mensagem);
    setTexto(mensagem.texto.slice(0, TAMANHO_MAXIMO_MENSAGEM));
  };

  const cancelarEdicao = () => {
    setEditando(null);
    setTexto('');
  };

  const reenviar = (mensagem: Mensagem) => {
    enviar({
      intencao: null,
      mensagem: mensagem.texto,
      exibir: mensagem.texto,
      substituir: mensagem,
      mesmoCodigo: mensagem.idServidor == null,
    });
  };

  // =========================================================
  // ÁUDIO: grava → Gemini transcreve → texto vai para a caixa
  // =========================================================

  const pararGravacao = useCallback(async () => {
    if (!gravandoRef.current) return null;
    gravandoRef.current = false;
    if (limiteGravacao.current) {
      clearTimeout(limiteGravacao.current);
      limiteGravacao.current = null;
    }
    setGravando(false);
    try {
      await gravador.stop();
    } catch (erro) {
      console.error('Erro ao parar a gravação:', erro);
    }
    setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
    return gravador.uri;
  }, [gravador]);

  const iniciarGravacao = async () => {
    if (enviando || transcrevendo || gravandoRef.current) return;
    setAvisoAudio(null);
    try {
      const permissao = await requestRecordingPermissionsAsync();
      if (!permissao.granted) {
        setAvisoAudio('Para enviar áudio, permita o uso do microfone nas configurações.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await gravador.prepareToRecordAsync();
      gravador.record();
      gravandoRef.current = true;
      inicioGravacao.current = Date.now();
      // Limite de 1 minuto: para e transcreve sozinho
      limiteGravacao.current = setTimeout(() => concluirRef.current(), DURACAO_MAXIMA_AUDIO_MS);
      setGravando(true);
    } catch (erro) {
      console.error('Erro ao gravar:', erro);
      setAvisoAudio('Não foi possível usar o microfone agora.');
    }
  };

  const cancelarGravacao = async () => {
    await pararGravacao();
  };

  const concluirGravacao = useCallback(async () => {
    const duracao = Date.now() - inicioGravacao.current;
    const uri = await pararGravacao();
    if (!uri) return;
    if (duracao < DURACAO_MINIMA_AUDIO_MS) {
      setAvisoAudio('O áudio ficou muito curto. Toque no microfone e fale a sua pergunta.');
      return;
    }
    setTranscrevendo(true);
    try {
      const { base64, tipo } = await lerAudio(uri);
      const dados = await postar<{ sucesso?: boolean; mensagem?: string; texto?: string }>(
        '/conversas/transcrever',
        { audioBase64: base64, tipoAudio: tipo },
      );
      if (!ativo.current) return;
      if (dados.sucesso && dados.texto) {
        // Vai para a caixa: a pessoa confere e envia
        setTexto((atual) => (atual.trim() ? `${atual.trim()} ${dados.texto}` : dados.texto!).slice(0, TAMANHO_MAXIMO_MENSAGEM));
      } else {
        setAvisoAudio(dados.mensagem || 'Não consegui entender o áudio. Tente de novo.');
      }
    } catch (erro) {
      console.error('Erro ao transcrever:', erro);
      if (ativo.current) setAvisoAudio('Não consegui enviar o áudio. Verifique sua conexão.');
    } finally {
      if (ativo.current) setTranscrevendo(false);
    }
  }, [pararGravacao, postar]);

  // O temporizador do limite chama sempre a versão mais nova de concluirGravacao
  const concluirRef = useRef(concluirGravacao);
  useEffect(() => {
    concluirRef.current = concluirGravacao;
  }, [concluirGravacao]);

  // Ao abrir o chat: carrega a personalização para a saudação (falhou = saudação padrão)
  useEffect(() => {
    if (!visivel || !token) return;
    let vale = true;
    buscarPreferencias(apiUrl, token)
      .then((p) => {
        if (vale) setPreferencias(p);
      })
      .catch((erro) => console.error('Erro ao carregar a personalização do consultor:', erro));
    return () => {
      vale = false;
    };
  }, [visivel, apiUrl, token]);

  // Fechou o chat gravando: descarta a gravação
  useEffect(() => {
    if (!visivel && gravandoRef.current) {
      pararGravacao();
    }
  }, [visivel, pararGravacao]);

  // =========================================================
  // VISUAL
  // =========================================================

  // No tema colorido, os destaques (balão do usuário, avatar, enviar) usam degradê.
  const gradienteDestaque: [string, string] = [P.cores.violet, P.cores.pink];
  const espectro = ORDEM_ESPECTRO.map((chave) => P.cores[chave]);
  const corTextoUsuario = P.colorido
    ? textoSobre(misturar(P.cores.violet, P.cores.pink, 0.5))
    : textoSobre(P.primaria);
  const corDestaque = P.colorido ? P.cores.violet : P.primaria;
  const temTexto = texto.trim().length > 0;
  const podeEnviar = temTexto && !enviando && !transcrevendo;
  const ocupado = enviando || transcrevendo || gravando;

  // Só os botões da última mensagem do bot ficam ativos (as antigas viram histórico).
  const ultimaDoBot = [...mensagens].reverse().find((m) => m.autor === 'bot')?.id;

  const etiquetaRemetente = (remetente: Remetente) => {
    const gemini = remetente === 'GEMINI';
    const cor = gemini ? (P.colorido ? P.cores.violet : P.primaria) : P.colorido ? P.cores.cyan : P.textoSuave;
    return (
      <View style={[estilos.etiqueta, { borderColor: comAlfa(cor, 0.45), backgroundColor: comAlfa(cor, 0.1) }]}>
        <Ionicons name={gemini ? 'sparkles' : 'chatbubbles-outline'} size={11} color={cor} />
        <Text style={[estilos.etiquetaTexto, { color: cor }]}>{gemini ? 'Gemini' : 'Chatbot'}</Text>
      </View>
    );
  };

  // ───── PAINEL: LISTA DE CONVERSAS ─────
  const listaDeConversas = (
    <ScrollView style={estilos.lista} contentContainerStyle={estilos.listaConteudo} showsVerticalScrollIndicator={false}>
      <Pressable
        onPress={novaConversa}
        style={({ pressed }) => [estilos.itemNova, pressed && estilos.pressionado]}
        accessibilityRole="button"
        accessibilityLabel="Nova conversa"
      >
        <Ionicons name="add" size={20} color={corDestaque} />
        <Text style={[estilos.itemNovaTexto, { color: corDestaque }]}>Nova conversa</Text>
      </Pressable>

      {erroLista && (
        <View style={estilos.avisoLista}>
          <Text style={estilos.avisoListaTexto}>{erroLista}</Text>
          <Pressable onPress={carregarConversas} accessibilityRole="button">
            <Text style={[estilos.linkAcao, { color: corDestaque }]}>Tentar de novo</Text>
          </Pressable>
        </View>
      )}

      {carregandoLista ? (
        <ActivityIndicator style={{ marginTop: 24 }} color={corDestaque} />
      ) : (
        !erroLista &&
        conversas.length === 0 && (
          <Text style={estilos.vazio}>Você ainda não tem conversas salvas. Elas aparecem aqui depois da primeira pergunta.</Text>
        )
      )}

      {!carregandoLista &&
        conversas.map((conversa) => {
          const aberta = idConversa === conversa.idConversa;
          const data = lerData(conversa.dataUltimaMensagem);
          return (
            <View key={conversa.idConversa} style={[estilos.itemConversa, aberta && { borderColor: corDestaque }]}>
              {confirmarExclusao === conversa.idConversa ? (
                <View style={estilos.confirmacao}>
                  <Text style={estilos.confirmacaoTexto} numberOfLines={2}>
                    Excluir “{conversa.titulo}”? As mensagens serão apagadas.
                  </Text>
                  <View style={estilos.confirmacaoBotoes}>
                    <Pressable onPress={() => setConfirmarExclusao(null)} style={estilos.botaoPequeno} accessibilityRole="button">
                      <Text style={estilos.botaoPequenoTexto}>Cancelar</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => excluirConversa(conversa)}
                      style={[estilos.botaoPequeno, { backgroundColor: P.vermelho, borderColor: P.vermelho }]}
                      accessibilityRole="button"
                    >
                      <Text style={[estilos.botaoPequenoTexto, { color: '#FFFFFF' }]}>Excluir</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <>
                  <Pressable
                    onPress={() => abrirConversa(conversa)}
                    disabled={abrindoConversa}
                    style={({ pressed }) => [estilos.itemConversaToque, pressed && estilos.pressionado]}
                    accessibilityRole="button"
                    accessibilityLabel={`Abrir conversa ${conversa.titulo}`}
                  >
                    <Text style={estilos.itemTitulo} numberOfLines={1}>
                      {conversa.titulo}
                    </Text>
                    {data && <Text style={estilos.itemData}>{formatarDataConversa(data)}</Text>}
                  </Pressable>
                  <Pressable
                    onPress={() => setConfirmarExclusao(conversa.idConversa)}
                    style={estilos.botaoLixeira}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={`Excluir conversa ${conversa.titulo}`}
                  >
                    <Ionicons name="trash-outline" size={18} color={P.textoSuave} />
                  </Pressable>
                </>
              )}
            </View>
          );
        })}

      {abrindoConversa && <ActivityIndicator style={{ marginTop: 12 }} color={corDestaque} />}
    </ScrollView>
  );

  // ───── PAINEL: MENSAGENS ─────
  const listaDeMensagens = (
    <ScrollView
      ref={rolagem}
      style={estilos.lista}
      contentContainerStyle={estilos.listaConteudo}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      onContentSizeChange={() => rolagem.current?.scrollToEnd({ animated: true })}
    >
      {mensagens.map((original) => {
        // A mensagem de boas-vindas segue a personalidade e o nome da pessoa
        const mensagem = original.id === MENSAGEM_INICIAL.id ? { ...original, texto: saudacaoChat(preferencias) } : original;
        const doUsuario = mensagem.autor === 'usuario';
        const emEdicao = editando?.id === mensagem.id;

        const estiloBalao = [
          estilos.balao,
          doUsuario ? estilos.balaoUsuario : estilos.balaoBot,
          mensagem.erro && estilos.balaoErro,
          emEdicao && estilos.balaoEditando,
        ];

        const conteudoBalao = (
          <Text style={[estilos.textoBalao, doUsuario && { color: corTextoUsuario }]}>
            {renderizarTexto(mensagem.texto, doUsuario ? estilos.negritoUsuario : estilos.negrito)}
          </Text>
        );

        const balao =
          doUsuario && P.colorido ? (
            <LinearGradient colors={gradienteDestaque} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={estiloBalao}>
              {conteudoBalao}
            </LinearGradient>
          ) : (
            <View style={estiloBalao}>{conteudoBalao}</View>
          );

        return (
          <View key={mensagem.id} style={doUsuario ? estilos.linhaUsuario : estilos.linhaBot}>
            {!doUsuario && mensagem.remetente && etiquetaRemetente(mensagem.remetente)}

            {doUsuario ? (
              // Tocar (ou segurar) a própria mensagem mostra Editar / Reenviar
              <Pressable
                onPress={() => !ocupado && setAcoesDe(acoesDe === mensagem.id ? null : mensagem.id)}
                onLongPress={() => !ocupado && setAcoesDe(mensagem.id)}
                style={estilos.toqueBalao}
                accessibilityRole="button"
                accessibilityLabel="Sua mensagem. Toque para editar ou reenviar."
              >
                {balao}
              </Pressable>
            ) : (
              balao
            )}

            {mensagem.data && (
              <Text style={[estilos.hora, doUsuario && estilos.horaUsuario]}>
                {emEdicao ? 'Editando…' : formatarHora(mensagem.data)}
              </Text>
            )}

            {doUsuario && acoesDe === mensagem.id && !ocupado && (
              <View style={estilos.acoes}>
                <Pressable
                  onPress={() => iniciarEdicao(mensagem)}
                  style={({ pressed }) => [estilos.acao, pressed && estilos.pressionado]}
                  accessibilityRole="button"
                >
                  <Ionicons name="create-outline" size={15} color={corDestaque} />
                  <Text style={[estilos.acaoTexto, { color: corDestaque }]}>Editar</Text>
                </Pressable>
                <Pressable
                  onPress={() => reenviar(mensagem)}
                  style={({ pressed }) => [estilos.acao, pressed && estilos.pressionado]}
                  accessibilityRole="button"
                >
                  <Ionicons name="refresh" size={15} color={corDestaque} />
                  <Text style={[estilos.acaoTexto, { color: corDestaque }]}>Reenviar</Text>
                </Pressable>
              </View>
            )}

            {!doUsuario &&
              mensagem.id === ultimaDoBot &&
              !ocupado &&
              !editando &&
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
  );

  // ───── RODAPÉ: campo, edição e áudio ─────
  const fundoBotaoPrincipal = P.colorido && (
    <LinearGradient colors={gradienteDestaque} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
  );

  const rodape = (
    <>
      {editando && (
        <View style={estilos.faixaEdicao}>
          <Ionicons name="create-outline" size={16} color={corDestaque} />
          <Text style={estilos.faixaEdicaoTexto} numberOfLines={1}>
            Editando mensagem
          </Text>
          <Pressable onPress={cancelarEdicao} hitSlop={8} accessibilityRole="button" accessibilityLabel="Cancelar edição">
            <Text style={[estilos.linkAcao, { color: corDestaque }]}>Cancelar</Text>
          </Pressable>
        </View>
      )}

      {avisoAudio && (
        <Text style={estilos.avisoAudio} onPress={() => setAvisoAudio(null)}>
          {avisoAudio}
        </Text>
      )}

      <View style={estilos.rodape}>
        {gravando ? (
          <>
            <Pressable
              onPress={cancelarGravacao}
              style={estilos.botaoSecundario}
              accessibilityRole="button"
              accessibilityLabel="Descartar áudio"
            >
              <Ionicons name="trash-outline" size={20} color={P.vermelho} />
            </Pressable>
            <View style={[estilos.campo, estilos.campoGravando]}>
              <View style={[estilos.pontoGravando, { backgroundColor: P.vermelho }]} />
              <Text style={estilos.textoGravando}>
                Gravando {formatarDuracao(estadoGravacao.durationMillis ?? 0)} / {formatarDuracao(DURACAO_MAXIMA_AUDIO_MS)}
              </Text>
            </View>
            <Pressable
              onPress={concluirGravacao}
              style={estilos.botaoEnviar}
              accessibilityRole="button"
              accessibilityLabel="Concluir áudio e transcrever"
            >
              {fundoBotaoPrincipal}
              <Ionicons name="checkmark" size={24} color={corTextoUsuario} />
            </Pressable>
          </>
        ) : (
          <>
            <View style={estilos.campo}>
              {transcrevendo ? (
                <View style={estilos.campoTranscrevendo}>
                  <ActivityIndicator size="small" color={corDestaque} />
                  <Text style={estilos.textoGravando}>Transcrevendo o áudio…</Text>
                </View>
              ) : (
                <TextInput
                  ref={entrada}
                  style={estilos.input}
                  multiline
                  scrollEnabled
                  // Navegador: começa com 1 linha (o textarea padrão tem 2). No celular não se usa:
                  // no Android numberOfLines fixaria a altura.
                  numberOfLines={Platform.OS === 'web' ? 1 : undefined}
                  value={texto}
                  onChangeText={setTexto}
                  placeholder={
                    editando ? 'Edite a sua mensagem...' : aguardando ? 'Ex.: 5000 em 10 meses' : 'Escreva ou grave sua pergunta...'
                  }
                  placeholderTextColor={P.textoFraco}
                  selectionColor={corDestaque}
                  keyboardAppearance={P.escuro ? 'dark' : 'light'}
                  maxLength={TAMANHO_MAXIMO_MENSAGEM}
                  returnKeyType="send"
                  // Celular: o botão "enviar" do teclado envia sem fechar o teclado.
                  submitBehavior="submit"
                  onSubmitEditing={Platform.OS === 'web' ? undefined : aoEnviarTexto}
                  // Computador: Enter envia e Shift+Enter pula linha.
                  onKeyPress={
                    Platform.OS === 'web'
                      ? (e) => {
                          const tecla = e.nativeEvent as unknown as { key: string; shiftKey?: boolean; isComposing?: boolean };
                          if (tecla.key === 'Enter' && !tecla.shiftKey && !tecla.isComposing) {
                            e.preventDefault();
                            aoEnviarTexto();
                          }
                        }
                      : undefined
                  }
                  editable={!enviando}
                  autoFocus={!!editando}
                />
              )}
            </View>

            {temTexto || editando ? (
              <Pressable
                onPress={aoEnviarTexto}
                disabled={!podeEnviar}
                style={[estilos.botaoEnviar, !podeEnviar && estilos.botaoEnviarDesativado]}
                accessibilityRole="button"
                accessibilityLabel={editando ? 'Enviar mensagem editada' : 'Enviar mensagem'}
              >
                {fundoBotaoPrincipal}
                <Ionicons name={editando ? 'checkmark' : 'arrow-up'} size={22} color={corTextoUsuario} />
              </Pressable>
            ) : (
              <Pressable
                onPress={iniciarGravacao}
                disabled={enviando || transcrevendo}
                style={[estilos.botaoEnviar, (enviando || transcrevendo) && estilos.botaoEnviarDesativado]}
                accessibilityRole="button"
                accessibilityLabel="Gravar pergunta por áudio"
              >
                {fundoBotaoPrincipal}
                <Ionicons name="mic" size={22} color={corTextoUsuario} />
              </Pressable>
            )}
          </>
        )}
      </View>
    </>
  );

  return (
    <Modal
      visible={visivel}
      // Computador: painel lateral à direita sobre um fundo escurecido.
      // Celular: tela cheia deslizando de baixo.
      transparent={desktop}
      animationType={desktop ? 'fade' : 'slide'}
      onRequestClose={painel !== 'chat' ? () => setPainel('chat') : aoFechar}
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
            {painel !== 'chat' ? (
              <Pressable
                onPress={() => setPainel('chat')}
                style={estilos.botaoFechar}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Voltar para a conversa"
              >
                <Ionicons name="arrow-back" size={22} color={P.texto} />
              </Pressable>
            ) : (
              <Pressable
                onPress={aoFechar}
                style={estilos.botaoFechar}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Fechar conversa"
              >
                <Ionicons name={desktop ? 'close' : 'chevron-down'} size={22} color={P.texto} />
              </Pressable>
            )}

            <View style={estilos.cabecalhoTextos}>
              <Text style={estilos.titulo} numberOfLines={1}>
                {painel === 'lista' ? 'Conversas' : painel === 'personalizar' ? 'Personalizar seu consultor' : 'Consultor financeiro'}
              </Text>
              <Text style={estilos.subtitulo} numberOfLines={1}>
                {painel === 'lista'
                  ? 'Suas conversas salvas'
                  : painel === 'personalizar'
                    ? 'Personalidade e emojis'
                    : (titulo ?? 'Nova conversa')}
              </Text>
            </View>

            {painel === 'chat' && (
              <>
                <Pressable
                  onPress={abrirLista}
                  disabled={ocupado}
                  style={({ pressed }) => [estilos.botaoCabecalho, ocupado && estilos.desativado, pressed && estilos.pressionado]}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Conversas salvas"
                >
                  <Ionicons name="chatbubbles-outline" size={20} color={P.texto} />
                </Pressable>
                <Pressable
                  onPress={novaConversa}
                  disabled={ocupado}
                  style={({ pressed }) => [estilos.botaoCabecalho, ocupado && estilos.desativado, pressed && estilos.pressionado]}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Nova conversa"
                >
                  <Ionicons name="create-outline" size={20} color={P.texto} />
                </Pressable>
                <Pressable
                  onPress={() => {
                    setAcoesDe(null);
                    setPainel('personalizar');
                  }}
                  disabled={ocupado}
                  style={({ pressed }) => [estilos.botaoCabecalho, ocupado && estilos.desativado, pressed && estilos.pressionado]}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Personalizar seu consultor"
                >
                  <Ionicons name="settings-outline" size={20} color={P.texto} />
                </Pressable>
              </>
            )}

            {desktop &&
              (P.colorido ? (
                <LinearGradient colors={gradienteDestaque} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={estilos.avatar}>
                  <Ionicons name="sparkles" size={20} color={corTextoUsuario} />
                </LinearGradient>
              ) : (
                <View style={estilos.avatar}>
                  <Ionicons name="sparkles" size={20} color={P.primaria} />
                </View>
              ))}
          </View>

          {painel === 'lista' ? (
            listaDeConversas
          ) : painel === 'personalizar' ? (
            <PersonalizarConsultor
              P={P}
              apiUrl={apiUrl}
              token={token}
              aoSalvar={(novas) => {
                setPreferencias(novas);
                setPainel('chat');
              }}
            />
          ) : (
            <>
              {listaDeMensagens}

              {/* Transparência: perguntas escritas e áudios vão para a IA do Google */}
              <Text style={estilos.avisoIa}>
                Perguntas escritas e áudios passam pela IA do Google (Gemini) e podem conter erros.{' '}
                <Text style={estilos.avisoIaLink} onPress={() => setPrivacidadeAberta(true)} accessibilityRole="link">
                  Saiba mais
                </Text>
              </Text>

              {rodape}
            </>
          )}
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
      gap: 10,
      paddingHorizontal: 18,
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
    botaoCabecalho: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
    },
    desativado: { opacity: 0.4 },
    pressionado: { opacity: 0.75 },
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
    linhaBot: { alignItems: 'flex-start', gap: 6 },
    linhaUsuario: { alignItems: 'flex-end', gap: 6 },

    /* Balões */
    toqueBalao: { maxWidth: '88%', alignItems: 'flex-end' },
    balao: { maxWidth: '88%', paddingHorizontal: 16, paddingVertical: 12 },
    balaoBot: {
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: P.colorido ? comAlfa(P.cores.violet, 0.3) : P.cartaoBorda,
      borderRadius: 22,
      borderTopLeftRadius: 6,
    },
    balaoUsuario: {
      maxWidth: '100%',
      backgroundColor: corBalaoUsuario,
      borderRadius: 22,
      borderBottomRightRadius: 6,
    },
    balaoErro: { borderColor: P.vermelho },
    balaoEditando: { opacity: 0.55 },
    balaoDigitando: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    textoBalao: { fontFamily: 'PlusJakartaMedium', fontSize: 14, lineHeight: 21, color: P.texto },
    // No colorido, os destaques em **negrito** do consultor ganham cor.
    negrito: {
      fontFamily: 'PlusJakartaBold',
      ...(P.colorido && { color: misturar(P.cores.violet, P.texto, 0.2) }),
    },
    negritoUsuario: { fontFamily: 'PlusJakartaBold' },
    textoDigitando: { fontFamily: 'PlusJakartaMedium', fontSize: 13, color: P.textoSuave },
    hora: { fontFamily: 'PlusJakartaMedium', fontSize: 11, color: P.textoFraco, marginTop: -2, paddingHorizontal: 4 },
    horaUsuario: { textAlign: 'right' },

    /* Quem respondeu */
    etiqueta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 10,
      borderWidth: 1,
    },
    etiquetaTexto: { fontFamily: 'PlusJakartaBold', fontSize: 11 },

    /* Editar / Reenviar */
    acoes: { flexDirection: 'row', gap: 8 },
    acao: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      minHeight: 34,
      paddingHorizontal: 12,
      borderRadius: 17,
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
    },
    acaoTexto: { fontFamily: 'PlusJakartaSemiBold', fontSize: 12 },
    faixaEdicao: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginHorizontal: 22,
      marginTop: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: P.primariaFundo,
    },
    faixaEdicaoTexto: { flex: 1, fontFamily: 'PlusJakartaMedium', fontSize: 12, color: P.textoSuave },
    linkAcao: { fontFamily: 'PlusJakartaBold', fontSize: 13 },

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
    avisoAudio: {
      marginHorizontal: 22,
      marginTop: 8,
      textAlign: 'center',
      fontFamily: 'PlusJakartaSemiBold',
      fontSize: 12,
      color: P.vermelho,
    },

    /* Sugestões */
    sugestoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, maxWidth: '100%', marginTop: 4 },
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

    /* Lista de conversas */
    itemNova: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      minHeight: 48,
      borderRadius: 16,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: P.cartaoBorda,
    },
    itemNovaTexto: { fontFamily: 'PlusJakartaBold', fontSize: 14 },
    itemConversa: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 64,
      borderRadius: 16,
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
      overflow: 'hidden',
    },
    itemConversaToque: { flex: 1, minWidth: 0, paddingVertical: 12, paddingLeft: 16, paddingRight: 8 },
    itemTitulo: { fontFamily: 'PlusJakartaSemiBold', fontSize: 14, color: P.texto },
    itemData: { fontFamily: 'PlusJakartaMedium', fontSize: 12, color: P.textoSuave, marginTop: 3 },
    botaoLixeira: { width: 48, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
    confirmacao: { flex: 1, padding: 14, gap: 10 },
    confirmacaoTexto: { fontFamily: 'PlusJakartaMedium', fontSize: 13, color: P.texto },
    confirmacaoBotoes: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
    botaoPequeno: {
      minHeight: 34,
      paddingHorizontal: 14,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: P.cartaoBorda,
      backgroundColor: P.fundoBase,
    },
    botaoPequenoTexto: { fontFamily: 'PlusJakartaSemiBold', fontSize: 13, color: P.texto },
    vazio: { fontFamily: 'PlusJakartaMedium', fontSize: 13, color: P.textoSuave, textAlign: 'center', marginTop: 24 },
    avisoLista: { alignItems: 'center', gap: 6 },
    avisoListaTexto: { fontFamily: 'PlusJakartaMedium', fontSize: 13, color: P.vermelho, textAlign: 'center' },

    /* Rodapé */
    rodape: {
      flexDirection: 'row',
      // Embaixo: quando a caixa cresce, os botões ficam alinhados à última linha
      alignItems: 'flex-end',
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
    campoGravando: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 10 },
    campoTranscrevendo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    pontoGravando: { width: 10, height: 10, borderRadius: 5 },
    textoGravando: { fontFamily: 'PlusJakartaSemiBold', fontSize: 13, color: P.texto },
    input: {
      fontFamily: 'PlusJakartaMedium',
      fontSize: 14,
      lineHeight: ALTURA_LINHA_ENTRADA,
      color: P.texto,
      paddingTop: 10,
      paddingBottom: 10,
      maxHeight: ALTURA_MAXIMA_ENTRADA,
      textAlignVertical: 'center',
    },
    botaoSecundario: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
      marginBottom: 4,
    },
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
