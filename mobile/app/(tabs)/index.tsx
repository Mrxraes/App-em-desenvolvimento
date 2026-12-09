import { API_BASE_URL as API_URL } from '@/constants/api';
import { useTheme } from '../../context/ThemeContext';
import { useSessao } from '../../context/SessaoContext';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient as Degrade } from 'expo-linear-gradient';
import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import SeletorData from '@/components/SeletorData';
import { useFonts } from '@expo-google-fonts/poppins';
import { useData } from '../../context/DataContext';
import { useAssistente } from '../../context/AssistenteContext';
import NumeroAnimado from '../../components/NumeroAnimado';
import IconeCategoria from '../../components/IconeCategoria';
import BotaoAssistente from '../../components/design/BotaoAssistente';
import Entrada from '../../components/design/Entrada';
import CirculoAnimado from '../../components/design/CirculoAnimado';
import Mescla from '../../components/design/Mescla';
import { comAlfa, criarPaleta, type Paleta } from '../../components/design/paleta';
import { FONTE, LARGURA_CONTEUDO } from '../../components/design/tokens';
import { corAPagar, ICONE_A_PAGAR, ROTULO_A_PAGAR } from '../../components/design/aPagar';
import { COR_A_RECEBER_DESTAQUE, ICONE_A_RECEBER, ROTULO_A_RECEBER } from '../../components/design/aReceber';
import { COR_A_INVESTIR_DESTAQUE, ICONE_A_INVESTIR, ROTULO_A_INVESTIR } from '../../components/design/aInvestir';
import { useLayout, type TipoLayout } from '../../hooks/use-layout';
import { corDoGrupo, iconeDoGrupo, type NomeIcone } from '../../services/categorias';
import { infoDispositivo } from '../../services/dispositivo';


/* ───────────────────────── TIPOS ───────────────────────── */
type Movimentacao = {
  data: string;
  valor: string | number;
  tipo: string;
  tabela: string; // entrada | saida | investimento
  // Categoria (nulos em registros antigos)
  categoria?: string | null;
  categoriaNome?: string | null;
  icone?: string | null;
  natureza?: string | null;
  movimento?: string | null;
};

type ResumoFinanceiro = {
  valorTotal: string | number | null;
  porcentagemDiferenca: string | number | null;
  // Somente em /dadosSaida: gastos e investido separados
  valorTotalGastos?: string | number | null;
  valorTotalInvestido?: string | number | null;
  porcentagemGastos?: string | number | null;
  // Somente em /dadosSaida: despesas futuras do mês (calculadas no back-end)
  valorAPagar?: string | number | null;
  // Somente em /dadosSaida: aportes futuros do mês
  valorAInvestir?: string | number | null;
  // Somente em /dadosEntrada: entradas futuras do mês e estimativa de rendimentos (só informativa)
  valorAReceber?: string | number | null;
  rendimentosEstimados?: string | number | null;
};

/** Cor do ícone de cada movimentação. No tema colorido cada categoria ganha uma cor do espectro. */
function corCategoria(movimento: Movimentacao, P: Paleta): string {
  const semantica = movimento.tabela === 'entrada' ? P.verde : P.vermelho;
  if (!P.colorido) return semantica;
  switch (movimento.tipo) {
    case 'SALARIO': return P.cores.emerald;
    case 'EXTRA': return P.cores.cyan;
    case 'RENDIMENTO':
    case 'RENDIMENTOS':
    case 'INVESTIMENTO':
    case 'INVESTIMENTOS': return P.cores.violet;
    case 'ALIMENTACAO': return P.cores.amber;
    case 'TRANSPORTE': return P.cores.cyan;
    case 'LAZER': return P.cores.pink;
    case 'MORADIA': return P.cores.coral;
    default: return semantica;
  }
}

type Visual = { P: Paleta; styles: ReturnType<typeof criarEstilos>; tipo: TipoLayout };
const VisualContext = createContext<Visual | null>(null);

function useVisual(): Visual {
  const v = useContext(VisualContext);
  if (!v) throw new Error('VisualContext ausente.');
  return v;
}

/* ───────────────────────── FUNÇÕES AUXILIARES ───────────────────────── */
function inicioDoDia(data: Date): number {
  const copia = new Date(data);
  copia.setHours(0, 0, 0, 0);
  return copia.getTime();
}

function formatarDataMovimentacao(dataMovimentacao: string, dataReferencia: Date): string {
  if (!dataMovimentacao) return 'Data indisponível';
  const dataMov = new Date(dataMovimentacao);
  if (Number.isNaN(dataMov.getTime())) return 'Data indisponível';

  const diferenca = Math.round(
    (inicioDoDia(dataReferencia) - inicioDoDia(dataMov)) / (1000 * 60 * 60 * 24),
  );

  if (diferenca === 0) return 'Hoje';
  if (diferenca === 1) return 'Ontem';
  return dataMov.toLocaleDateString('pt-BR');
}

function formatarDinheiro(valor: string | number | null | undefined): string {
  const numero = Number(valor ?? 0);
  return (Number.isFinite(numero) ? numero : 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatarPorcentagem(fracao: number): string {
  const pct = fracao * 100;
  if (pct > 0 && pct < 1) return '<1%';
  return `${Math.round(pct)}%`;
}

function formatarCategoria(tipo: string): string {
  const categorias: Record<string, string> = {
    EXTRA: 'Extra',
    SALARIO: 'Salário',
    RENDIMENTO: 'Rendimento',
    RENDIMENTOS: 'Rendimento',
    FIXO: 'Fixo',
    FIXA: 'Fixo',
    VARIAVEL: 'Variável',
    INVESTIMENTO: 'Investimento',
    INVESTIMENTOS: 'Investimento',
    ALIMENTACAO: 'Alimentação',
    TRANSPORTE: 'Transporte',
    LAZER: 'Lazer',
    MORADIA: 'Moradia',
  };
  return categorias[tipo] ?? 'Indefinido';
}

function obterIconeMovimentacao(movimento: Movimentacao): keyof typeof Ionicons.glyphMap {
  if (movimento.tabela === 'entrada') {
    switch (movimento.tipo) {
      case 'SALARIO': return 'briefcase-outline';
      case 'EXTRA': return 'cash-outline';
      case 'RENDIMENTO':
      case 'RENDIMENTOS': return 'trending-up-outline';
      default: return 'add-circle-outline';
    }
  }

  switch (movimento.tipo) {
    case 'ALIMENTACAO': return 'restaurant-outline';
    case 'TRANSPORTE': return 'car-outline';
    case 'LAZER': return 'game-controller-outline';
    case 'MORADIA': return 'home-outline';
    case 'INVESTIMENTO':
    case 'INVESTIMENTOS': return 'trending-up-outline';
    default: return 'remove-circle-outline';
  }
}

/**
 * Entrada subindo = bom. Saída subindo = ruim.
 * `bom` é null quando não houve variação.
 */
function obterVariacao(porcentagem: string, tipo: 'entrada' | 'saida') {
  const valor = Number(porcentagem.replace('%', '').replace(',', '.'));
  if (!Number.isFinite(valor) || valor === 0) {
    return { bom: null as boolean | null, icone: 'remove-outline' as const };
  }
  return {
    bom: tipo === 'entrada' ? valor > 0 : valor < 0,
    icone: valor > 0 ? ('arrow-up' as const) : ('arrow-down' as const),
  };
}

/** Usa o relógio do celular: madrugada e noite = boa noite. */
function saudacaoPorHorario(): string {
  const hora = new Date().getHours();
  if (hora < 5) return 'Boa noite';
  if (hora < 12) return 'Bom dia';
  if (hora < 18) return 'Boa tarde';
  return 'Boa noite';
}

function nomeDoMes(data: Date): string {
  const texto = data.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/* ───────────────────────── FUNDO: BRILHO SUAVE ───────────────────────── */
function FundoBrilho() {
  const { P } = useVisual();
  const { width } = useWindowDimensions();
  const [respiro] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(respiro, { toValue: 1, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(respiro, { toValue: 0, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [respiro]);

  const opacidade = respiro.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={{ opacity: opacidade }}>
        <Svg width={width} height={640}>
          <Defs>
            {P.blobs.map((b, i) => (
              <RadialGradient key={i} id={`brilho${i}`} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry}>
                <Stop offset="0" stopColor={b.cor} stopOpacity={b.op} />
                <Stop offset="0.55" stopColor={b.cor} stopOpacity={b.op * 0.35} />
                <Stop offset="1" stopColor={P.fundoBase} stopOpacity="0" />
              </RadialGradient>
            ))}
          </Defs>
          {P.blobs.map((_, i) => (
            <Rect key={i} x={0} y={0} width={width} height={640} fill={`url(#brilho${i})`} />
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
}

/* ───────────────────────── CARTÃO ───────────────────────── */
function Cartao({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { styles } = useVisual();
  return <View style={[styles.cartao, style]}>{children}</View>;
}

function TituloCartao({ titulo, subtitulo, acao }: { titulo: string; subtitulo?: string; acao?: ReactNode }) {
  const { styles } = useVisual();
  return (
    <View style={styles.cartaoCabecalho}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.cartaoTitulo}>{titulo}</Text>
        {subtitulo ? <Text style={styles.cartaoSubtitulo}>{subtitulo}</Text> : null}
      </View>
      {acao}
    </View>
  );
}

/* ───────────────────────── ANEL COM PONTO DE LUZ ───────────────────────── */

/**
 * Gira um elemento do SVG em volta de (cx, cy).
 * - Celular: rotation + origin.
 * - Web: o react-native-svg converte `origin` no atributo "transform-origin", que o React
 *   rejeita; então usamos o transform padrão do SVG, rotate(ângulo cx cy), que faz o mesmo giro.
 */
function girarEmVolta(angulo: number, cx: number, cy: number) {
  return Platform.OS === 'web'
    ? { transform: `rotate(${angulo} ${cx} ${cy})` }
    : { rotation: angulo, origin: `${cx}, ${cy}` };
}

/**
 * Um único traço luminoso: mostra quanto do que entrou já foi usado.
 * Na entrada da tela uma faísca percorre o anel e o desenha; ao terminar,
 * o ponto de luz fica parado na ponta. Com várias cores (tema colorido) o traço
 * é desenhado em trechos, um por cor.
 */
function AnelLuz({
  fracao,
  cores,
  progresso,
  titulo,
  texto,
  tamanho = 236,
  espessura = 10,
}: {
  fracao: number;
  cores: string[];
  progresso: Animated.Value;
  titulo: string;
  texto: string;
  tamanho?: number;
  espessura?: number;
}) {
  const { P, styles } = useVisual();
  const centro = tamanho / 2;
  const folga = Math.round(tamanho * 0.085); // espaço para o brilho
  const raio = (tamanho - espessura - folga) / 2;
  const circunferencia = 2 * Math.PI * raio;
  const fracaoSegura = Math.min(Math.max(fracao, 0), 1);
  const temArco = fracaoSegura > 0.001;
  const total = Math.max(fracaoSegura * circunferencia, 0.5);
  const escala = tamanho / 236;

  const n = Math.max(cores.length, 1);
  const pecas = cores.map((cor, i) => ({
    cor,
    i,
    inicio: i / n,
    fim: (i + 1) / n,
    comprimento: total / n + (i < n - 1 ? 0.6 : 0), // leve sobreposição evita fresta entre trechos
    rotacao: -90 + fracaoSegura * 360 * (i / n),
    ponta: i === 0 || i === n - 1 ? ('round' as const) : ('butt' as const),
  }));

  const corPonto = cores[cores.length - 1] ?? P.primaria;

  const giro = progresso.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${fracaoSegura * 360}deg`] });
  const visivelPonto = progresso.interpolate({ inputRange: [0, 0.02], outputRange: [0, 1], extrapolate: 'clamp' });
  const opacidadeBrilho = progresso.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 0.75] });
  const opacidadeCentro = progresso.interpolate({ inputRange: [0.3, 0.9], outputRange: [0, 1], extrapolate: 'clamp' });

  const deslocamento = (p: (typeof pecas)[number]) =>
    progresso.interpolate({ inputRange: [p.inicio, p.fim], outputRange: [p.comprimento, 0], extrapolate: 'clamp' });
  const visivel = (p: (typeof pecas)[number]) =>
    progresso.interpolate({ inputRange: [p.inicio, p.inicio + 0.01], outputRange: [0, 1], extrapolate: 'clamp' });

  const intensidadeBrilho = P.escuro ? 0.3 : 0.16;

  return (
    <View
      style={{ width: tamanho, height: tamanho, alignItems: 'center', justifyContent: 'center' }}
      accessible
      accessibilityLabel={`${titulo} ${texto}`}
    >
      {temArco && (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: opacidadeBrilho }]}>
          <Svg width={tamanho} height={tamanho}>
            {pecas.map((p) => (
              <CirculoAnimado
                key={`brilho-${p.i}`}
                cx={centro}
                cy={centro}
                r={raio}
                stroke={p.cor}
                strokeWidth={espessura + 16 * escala}
                strokeLinecap={p.ponta}
                fill="none"
                opacity={intensidadeBrilho}
                strokeDasharray={`${p.comprimento} ${circunferencia}`}
                strokeDashoffset={deslocamento(p)}
                {...girarEmVolta(p.rotacao, centro, centro)}
              />
            ))}
          </Svg>
        </Animated.View>
      )}

      <Svg width={tamanho} height={tamanho}>
        <Circle cx={centro} cy={centro} r={raio} stroke={P.trilho} strokeWidth={espessura} fill="none" />
        {temArco &&
          pecas.map((p) => (
            <CirculoAnimado
              key={`peca-${p.i}`}
              cx={centro}
              cy={centro}
              r={raio}
              stroke={p.cor}
              strokeWidth={espessura}
              strokeLinecap={p.ponta}
              fill="none"
              opacity={visivel(p)}
              strokeDasharray={`${p.comprimento} ${circunferencia}`}
              strokeDashoffset={deslocamento(p)}
              {...girarEmVolta(p.rotacao, centro, centro)}
            />
          ))}
      </Svg>

      {/* ponto de luz: viaja pelo anel e fica na ponta */}
      {temArco && (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { opacity: visivelPonto, transform: [{ rotate: giro }] }]}
        >
          <Svg width={tamanho} height={tamanho}>
            <Circle cx={centro} cy={centro - raio} r={17 * escala} fill={corPonto} opacity={P.escuro ? 0.3 : 0.2} />
            <Circle cx={centro} cy={centro - raio} r={Math.max(5, 8 * escala)} fill="#FFFFFF" stroke={corPonto} strokeWidth={3} />
          </Svg>
        </Animated.View>
      )}

      <Animated.View style={[styles.anelCentro, { width: tamanho * 0.6, opacity: temArco ? opacidadeCentro : 1 }]}>
        <Text style={[styles.anelTitulo, { fontSize: Math.round(46 * escala) }]}>{titulo}</Text>
        <Text style={[styles.anelTexto, { fontSize: escala < 0.7 ? 11 : 13 }]}>{texto}</Text>
      </Animated.View>
    </View>
  );
}

/* ───────────────────────── TELA ───────────────────────── */
export default function HomeScreen() {
  // `Colors` precisa vir daqui para a tela acompanhar a paleta escolhida pelo usuário.
  const { tema, Colors, carregarTema, carregando: carregandoTema } = useTheme();
  const { data, setData } = useData();
  const { abrirAssistente } = useAssistente();
  const { tipo } = useLayout();
  const desktop = tipo === 'desktop';
  const celular = tipo === 'celular';

  const P = useMemo(() => criarPaleta(Colors, tema), [Colors, tema]);
  const styles = useMemo(() => criarEstilos(P, tipo), [P, tipo]);
  const visual = useMemo(() => ({ P, styles, tipo }), [P, styles, tipo]);

  // O token vem só da sessão (memória + armazenamento seguro), nunca da URL.
  const sessao = useSessao();

  const tokenAtual = sessao.token ?? undefined;

  const [nameUser, setNameUser] = useState('');
  const [entradasValorTotal, setEntradasValorTotal] = useState('0');
  const [porcentagemEntradaMonth, setPorcentagemEntradaMonth] = useState('0');
  const [saidasValorTotal, setSaidasValorTotal] = useState('0');
  const [porcentagemSaidaMonth, setPorcentagemSaidaMonth] = useState('0');
  const [gastosValorTotal, setGastosValorTotal] = useState('0');
  const [investidoValorTotal, setInvestidoValorTotal] = useState('0');
  const [aPagarValorTotal, setAPagarValorTotal] = useState('0');
  const [aReceberValorTotal, setAReceberValorTotal] = useState('0');
  const [aInvestirValorTotal, setAInvestirValorTotal] = useState('0');
  const [rendimentosEstimadosValor, setRendimentosEstimadosValor] = useState('0');
  const [saldoMesAnteriorValor, setSaldoMesAnteriorValor] = useState('0');
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([]);
  const [mostrarPicker, setMostrarPicker] = useState(false);
  const [ocultarValores, setOcultarValores] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  // 0 → 1: quanto do anel já foi desenhado.
  const [progresso] = useState(() => new Animated.Value(0));
  const [tick, setTick] = useState(0);

  const [fontsLoaded] = useFonts({
    PlusJakartaExtraLight: require('../../assets/fonts/PlusJakartaSans-ExtraLight.ttf'),
    PlusJakartaMedium: require('../../assets/fonts/PlusJakartaSans-Medium.ttf'),
    PlusJakartaBold: require('../../assets/fonts/PlusJakartaSans-Bold.ttf'),
    PlusJakartaSemiBold: require('../../assets/fonts/PlusJakartaSans-SemiBold.ttf'),
    PlusJakartaExtraLignItalic: require('../../assets/fonts/PlusJakartaSans-ExtraLightItalic.ttf'),
  });

  const dataReferencia = useMemo(
    () => (data instanceof Date && !Number.isNaN(data.getTime()) ? data : new Date()),
    [data],
  );

  const entradas = Number(entradasValorTotal) || 0;
  // Tudo que saiu da conta (gastos + investido): usado só no saldo.
  const saidas = Number(saidasValorTotal) || 0;
  // Investimento não é gasto: os dois aparecem separados.
  const gastos = Number(gastosValorTotal) || 0;
  const investido = Number(investidoValorTotal) || 0;
  // A pagar: despesas futuras do mês. Não entram em "gastos" nem no saldo (o back-end já separa).
  const aPagar = Number(aPagarValorTotal) || 0;
  // A receber / A investir: entradas e aportes futuros do mês (o back-end já separa dos realizados).
  const aReceber = Number(aReceberValorTotal) || 0;
  const aInvestir = Number(aInvestirValorTotal) || 0;
  // Estimativa do que os investimentos ainda rendem no mês: só informativa, não entra em nenhuma conta.
  const rendimentosEstimados = Number(rendimentosEstimadosValor) || 0;
  // Saldo que sobrou do mês anterior (o back-end soma tudo até o dia 1): passa para este mês,
  // como o saldo de uma conta no banco. Pode ser negativo se o mês anterior fechou no vermelho.
  const saldoMesAnterior = Number(saldoMesAnteriorValor) || 0;
  const saldoAtual = saldoMesAnterior + entradas - saidas;
  const saldoPositivo = saldoAtual >= 0;
  // Dia escolhido depois de hoje: o saldo mostrado é uma previsão para aquele dia (só muda o rótulo).
  const diaEscolhido = new Date(dataReferencia.getFullYear(), dataReferencia.getMonth(), dataReferencia.getDate());
  const hojeInicio = new Date();
  hojeInicio.setHours(0, 0, 0, 0);
  const rotuloSaldo =
    diaEscolhido.getTime() > hojeInicio.getTime()
      ? `Saldo previsto em ${dataReferencia.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`
      : 'Saldo atual';

  const semDados = entradas === 0 && saidas === 0;
  // Anel: quanto das entradas foi GASTO (o que foi investido não conta como gasto).
  const base = Math.max(entradas, gastos);
  const fracaoGasto = base > 0 ? gastos / base : 0;
  const coresAnel =
    fracaoGasto >= 0.9 ? [P.vermelho] : fracaoGasto >= 0.7 ? [P.amarelo] : P.colorido ? P.espectro : [P.primaria];

  const requisicaoPost = useCallback(
    async <T,>(endpoint: string): Promise<T> => {
      if (!tokenAtual) throw new Error('Token de autenticação não encontrado.');

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: tokenAtual, data: dataReferencia }),
      });

      if (!response.ok) {
        throw new Error(`Erro na requisição ${endpoint}: HTTP ${response.status}`);
      }
      return response.json() as Promise<T>;
    },
    [tokenAtual, dataReferencia],
  );

  const getName = useCallback(async () => {
    if (!tokenAtual) return;

    const response = await fetch(`${API_URL}/api/getNameUser`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: tokenAtual }),
    });

    if (!response.ok) throw new Error('Não foi possível carregar o usuário.');
    const resposta = await response.json();
    setNameUser(resposta.nome ?? '');
  }, [tokenAtual]);

  const carregarDashboard = useCallback(async () => {
    if (!tokenAtual) {
      setErro('Não foi possível identificar sua sessão.');
      return;
    }

    setCarregando(true);
    setErro('');
    try {
      const [resEntradas, resSaidas, movimentos, resSaldoAnterior] = await Promise.all([
        requisicaoPost<ResumoFinanceiro>('/api/dadosEntrada'),
        requisicaoPost<ResumoFinanceiro>('/api/dadosSaida'),
        requisicaoPost<Movimentacao[]>('/api/quatroMovimentacoes'),
        // Se falhar, o Início continua com o saldo só do mês (sem o que sobrou do anterior)
        requisicaoPost<{ saldoMesAnterior?: number | string | null }>('/api/saldoMesAnterior').catch(() => null),
      ]);

      setSaldoMesAnteriorValor(String(resSaldoAnterior?.saldoMesAnterior ?? 0));

      setEntradasValorTotal(String(resEntradas.valorTotal ?? 0));
      setPorcentagemEntradaMonth(String(resEntradas.porcentagemDiferenca ?? 0));
      setSaidasValorTotal(String(resSaidas.valorTotal ?? 0));
      setGastosValorTotal(String(resSaidas.valorTotalGastos ?? resSaidas.valorTotal ?? 0));
      setInvestidoValorTotal(String(resSaidas.valorTotalInvestido ?? 0));
      setAPagarValorTotal(String(resSaidas.valorAPagar ?? 0));
      setAInvestirValorTotal(String(resSaidas.valorAInvestir ?? 0));
      setAReceberValorTotal(String(resEntradas.valorAReceber ?? 0));
      setRendimentosEstimadosValor(String(resEntradas.rendimentosEstimados ?? 0));
      setPorcentagemSaidaMonth(String(resSaidas.porcentagemGastos ?? resSaidas.porcentagemDiferenca ?? 0));
      setMovimentacoes(Array.isArray(movimentos) ? movimentos : []);
    } catch (error) {
      console.error('Erro ao carregar dashboard:', error);
      setErro('Não foi possível atualizar os dados financeiros.');
    } finally {
      setCarregando(false);
      setTick((t) => t + 1); // dados prontos → desenha o anel
    }
  }, [tokenAtual, requisicaoPost]);

  /* ───── Animação do anel: roda sempre que os dados terminam de carregar ───── */
  useEffect(() => {
    if (tick === 0) return;
    let ativo = true;

    AccessibilityInfo.isReduceMotionEnabled().then((reduzir) => {
      if (!ativo) return;
      progresso.stopAnimation();
      if (reduzir) {
        progresso.setValue(1);
        return;
      }
      progresso.setValue(0);
      Animated.timing(progresso, {
        toValue: 1,
        duration: 1000,
        easing: Easing.bezier(0.2, 0.9, 0.1, 1), // começa rápido, como um raio
        useNativeDriver: false, // strokeDashoffset não roda no driver nativo
      }).start();
    });

    return () => {
      ativo = false;
    };
  }, [tick, progresso]);

  useEffect(() => {
    if (tokenAtual) {
      carregarTema().catch((error) => console.error('Erro ao carregar tema:', error));
    }
  }, [tokenAtual, carregarTema]);

  useEffect(() => {
    getName().catch((error) => console.error('Erro ao buscar nome:', error));
  }, [getName]);

  /* ───── Aviso de "login realizado" (dispositivo + IP), uma vez por login ─────
     Só roda quando a pessoa ACABOU de entrar (não ao reabrir o app com a sessão salva).
     A requisição não é aguardada: o servidor responde na hora e envia o e-mail em
     segundo plano, então nada aqui atrasa a tela. */
  const { loginRecente, confirmarAvisoLogin } = sessao;

  useEffect(() => {
    if (!loginRecente || !tokenAtual) return;

    confirmarAvisoLogin();

    fetch(`${API_URL}/api/notificarLogin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: tokenAtual, ...infoDispositivo() }),
    }).catch((erro) => console.warn('Não foi possível registrar o aviso de login:', erro));
  }, [loginRecente, tokenAtual, confirmarAvisoLogin]);

  // Ao entrar na tela (ou mudar a data): zera o anel e busca os dados.
  useFocusEffect(
    useCallback(() => {
      progresso.setValue(0);
      carregarDashboard();
    }, [carregarDashboard, progresso]),
  );

  /* ───── Navegação ───── */
  function adicionarDespesa() {
    router.push({ pathname: '/Add', params: { escolha: 'DESPESA' } });
  }

  function adicionarReceita() {
    router.push({ pathname: '/Add', params: { escolha: 'RECEITA' } });
  }

  function verTodasMovimentacoes() {
    router.push('/Transacoes');
  }

  function relatorios() {
    router.push('/Relatorios');
  }

  function gerenciarTransacoes() {
    router.push({ pathname: '/Transacoes', params: { modoGerenciamento: 'true' } });
  }

  function selecionarData(event: { type: string }, selectedDate?: Date) {
    setMostrarPicker(false);
    if (event.type === 'set' && selectedDate) setData(selectedDate);
  }

  if (!fontsLoaded || carregandoTema) {
    return (
      <View style={[styles.container, styles.loadingScreen]}>
        <ActivityIndicator size="large" color={P.primaria} />
      </View>
    );
  }

  const mostrarPercentual = (valor: string) => `${valor}${valor.includes('%') ? '' : '%'}`;

  const tituloAnel = semDados ? '—' : ocultarValores ? '••%' : formatarPorcentagem(fracaoGasto);
  const textoAnel = semDados ? 'sem dados' : 'usado';
  const D = P.sobreDestaque;

  const acoes = [
    { rotulo: 'Nova receita', descricao: 'Registrar uma entrada', icone: 'add-circle-outline' as const, cor: P.verde, onPress: adicionarReceita },
    { rotulo: 'Nova despesa', descricao: 'Registrar um gasto', icone: 'remove-circle-outline' as const, cor: P.vermelho, onPress: adicionarDespesa },
    { rotulo: 'Transações', descricao: 'Editar ou excluir', icone: 'swap-vertical-outline' as const, cor: P.corTransacoes, onPress: gerenciarTransacoes },
    { rotulo: 'Relatórios', descricao: 'Ver análises', icone: 'bar-chart-outline' as const, cor: P.corRelatorios, onPress: relatorios },
  ];

  /* ═════════════ BLOCOS ═════════════ */

  const seletorData = (
    <Pressable
      onPress={() => setMostrarPicker(true)}
      style={({ pressed }) => [styles.seletorData, pressed && { opacity: 0.8 }]}
      accessibilityRole="button"
      accessibilityLabel="Alterar data de referência"
    >
      <Ionicons name="calendar-outline" size={16} color={P.textoSuave} />
      <Text style={styles.seletorDataTexto}>{dataReferencia.toLocaleDateString('pt-BR')}</Text>
      <Ionicons name="chevron-down" size={15} color={P.textoSuave} />
    </Pressable>
  );

  const cabecalho = (
    <View style={styles.topo}>
      <View style={styles.topoTextos}>
        <Text style={styles.sobretitulo}>{celular ? '' : 'Visão geral · '}{nomeDoMes(dataReferencia)}</Text>
        <Text style={styles.titulo} numberOfLines={1}>
          {saudacaoPorHorario()}, {nameUser || 'Usuário'}
        </Text>
      </View>
      {seletorData}
    </View>
  );

  const estatistica = (
    rotulo: string,
    valor: number,
    rodape: ReactNode,
    ultima = false,
  ) =>
    celular ? (
      // Celular: uma linha por estatística (nome e variação à esquerda, valor
      // inteiro à direita), em vez de três colunas espremidas.
      <View style={[styles.estatLinha, !ultima && styles.estatLinhaDivisor]}>
        <View style={styles.estatLinhaEsquerda}>
          <Text style={styles.estatRotulo} numberOfLines={1}>{rotulo}</Text>
          {rodape}
        </View>
        <Text style={styles.estatLinhaValor} numberOfLines={1} adjustsFontSizeToFit>
          <NumeroAnimado valor={valor} formatar={formatarDinheiro} oculto={ocultarValores} textoOculto="R$ ••••" />
        </Text>
      </View>
    ) : (
    <View style={[styles.estat, !ultima && styles.estatDivisor]}>
      <Text style={styles.estatRotulo} numberOfLines={1}>{rotulo}</Text>
      <Text style={styles.estatValor} numberOfLines={1} adjustsFontSizeToFit>
        <NumeroAnimado valor={valor} formatar={formatarDinheiro} oculto={ocultarValores} textoOculto="R$ ••••" />
      </Text>
      {rodape}
    </View>
  );

  const chipVariacao = (porcentagem: string, tipoVar: 'entrada' | 'saida') => {
    const v = obterVariacao(porcentagem, tipoVar);
    const cor = v.bom === null ? D.suave : v.bom ? D.verde : D.vermelho;
    return (
      <View style={styles.chip}>
        <Ionicons name={v.icone} size={11} color={cor} />
        <Text style={[styles.chipTexto, { color: cor }]}>{mostrarPercentual(porcentagem)}</Text>
      </View>
    );
  };

  // Pendências do mês (de amanhã até o fim do mês), cada uma logo abaixo do seu total:
  // A receber → Entradas · A pagar → Gastos · A investir → Investido.
  // O cartão de saldo é sempre escuro: usa o tom claro de cada cor.
  const indicadorPendencia = (
    rotulo: string,
    icone: NomeIcone,
    cor: string,
    valor: number,
    ultima = false,
  ) => {
    const valorAnimado = (
      <NumeroAnimado valor={valor} formatar={formatarDinheiro} oculto={ocultarValores} textoOculto="R$ ••••" />
    );
    return celular ? (
      // Celular: uma linha própria, logo abaixo da linha do total
      <View style={[styles.estatLinha, !ultima && styles.estatLinhaDivisor]}>
        <View style={styles.estatLinhaEsquerda}>
          <Ionicons name={icone} size={14} color={cor} />
          <Text style={[styles.estatRotulo, { color: cor }]} numberOfLines={1}>{rotulo}</Text>
          <Text style={styles.aPagarDica} numberOfLines={1}>até o fim do mês</Text>
        </View>
        <Text style={[styles.estatLinhaValor, { color: cor }]} numberOfLines={1} adjustsFontSizeToFit>
          {valorAnimado}
        </Text>
      </View>
    ) : (
      // Tablet e computador: embaixo do valor do total, na mesma coluna
      <View style={styles.aPagarColuna}>
        <Ionicons name={icone} size={13} color={cor} />
        <Text style={[styles.aPagarColunaTexto, { color: cor }]} numberOfLines={1}>
          {rotulo} {valorAnimado}
        </Text>
      </View>
    );
  };
  const indicadorAReceber = indicadorPendencia(ROTULO_A_RECEBER, ICONE_A_RECEBER, COR_A_RECEBER_DESTAQUE, aReceber);
  const indicadorAPagar = indicadorPendencia(ROTULO_A_PAGAR, ICONE_A_PAGAR, corAPagar(true), aPagar);
  const indicadorAInvestir = indicadorPendencia(ROTULO_A_INVESTIR, ICONE_A_INVESTIR, COR_A_INVESTIR_DESTAQUE, aInvestir, true);

  // Estimativa de rendimentos: informação à parte, logo abaixo do "A receber" (não entra em nenhuma conta)
  const valorRendimentos = (
    <NumeroAnimado valor={rendimentosEstimados} formatar={formatarDinheiro} oculto={ocultarValores} textoOculto="R$ ••••" />
  );
  const indicadorRendimentos =
    rendimentosEstimados <= 0 ? null : celular ? (
      <View style={[styles.estatLinha, styles.estatLinhaDivisor]}>
        <View style={styles.estatLinhaEsquerda}>
          <Ionicons name="trending-up-outline" size={14} color={D.suave} />
          <Text style={styles.aPagarDica} numberOfLines={1}>Rendimentos estimados</Text>
        </View>
        <Text style={styles.rendimentosValor} numberOfLines={1} adjustsFontSizeToFit>≈ {valorRendimentos}</Text>
      </View>
    ) : (
      <View style={styles.aPagarColuna}>
        <Ionicons name="trending-up-outline" size={13} color={D.suave} />
        <Text style={styles.aPagarDica} numberOfLines={2}>
          ≈ {valorRendimentos} em rendimentos estimados
        </Text>
      </View>
    );

  // Como fica o saldo depois de tudo o que ainda vai acontecer no mês
  // (só aparece se houver pendências). Rendimentos estimados não entram.
  const saldoAposPendencias = saldoAtual + aReceber - aPagar - aInvestir;
  // Há saldo para mostrar mesmo num mês ainda sem movimentações, se sobrou algo do anterior
  const temSaldo = !semDados || saldoMesAnterior !== 0;
  const mostrarAposPendencias = temSaldo && (aPagar > 0 || aReceber > 0 || aInvestir > 0);
  const valorMesAnteriorTexto = ocultarValores ? 'R$ ••••' : formatarDinheiro(Math.abs(saldoMesAnterior));
  const legendaSaldo =
    saldoMesAnterior > 0
      ? `Inclui ${valorMesAnteriorTexto} que sobrou do mês anterior`
      : saldoMesAnterior < 0
        ? `Já desconta ${valorMesAnteriorTexto} que faltou no mês anterior`
        : 'Entradas menos gastos e investimentos do mês';
  const valorSaldo = (
    <>
      <Text style={styles.saldoValor} numberOfLines={1} adjustsFontSizeToFit>
        <NumeroAnimado valor={saldoAtual} formatar={formatarDinheiro} oculto={ocultarValores} textoOculto="R$ ••••" />
      </Text>
      <View style={styles.saldoLegendaLinha}>
        {saldoMesAnterior !== 0 && (
          <Ionicons name="return-down-forward-outline" size={13} color={D.suave} />
        )}
        <Text style={styles.saldoLegenda}>{legendaSaldo}</Text>
      </View>
    </>
  );
  const blocoAposPendencias = (
    <View style={styles.aposPendencias}>
      <View style={styles.aposPendenciasRotuloLinha}>
        <Ionicons name="calendar-clear-outline" size={13} color={D.suave} />
        <Text style={styles.aposPendenciasRotulo} numberOfLines={1}>
          {celular ? 'Após pendências' : 'Após as pendências do mês'}
        </Text>
      </View>
      <Text
        style={[styles.aposPendenciasValor, saldoAposPendencias < 0 && { color: D.vermelho }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        <NumeroAnimado valor={saldoAposPendencias} formatar={formatarDinheiro} oculto={ocultarValores} textoOculto="R$ ••••" />
      </Text>
    </View>
  );

  const cartaoSaldo = (
    <View style={styles.saldo}>
      <Degrade colors={P.destaque} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {/* luz suave no canto, como nas referências */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="luzSaldo" cx="100%" cy="0%" rx="70%" ry="90%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.2" />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#luzSaldo)" />
        </Svg>
      </View>

      <View style={styles.saldoTopo}>
        <View style={styles.saldoRotuloLinha}>
          <Text style={styles.saldoRotulo} numberOfLines={1}>{rotuloSaldo}</Text>
          <Pressable
            onPress={() => setOcultarValores((v) => !v)}
            hitSlop={12}
            style={styles.botaoOlho}
            accessibilityRole="button"
            accessibilityLabel={ocultarValores ? 'Mostrar valores' : 'Ocultar valores'}
          >
            <Ionicons name={ocultarValores ? 'eye-off-outline' : 'eye-outline'} size={16} color={D.texto} />
          </Pressable>
        </View>
        {temSaldo && (
          <View style={styles.status}>
            <Ionicons name={saldoPositivo ? 'arrow-up' : 'arrow-down'} size={13} color={saldoPositivo ? D.verde : D.vermelho} />
            <Text style={[styles.statusTexto, { color: saldoPositivo ? D.verde : D.vermelho }]}>
              {saldoPositivo ? 'No azul' : 'No vermelho'}
            </Text>
          </View>
        )}
      </View>

      {celular ? (
        <>
          {valorSaldo}
          {mostrarAposPendencias && blocoAposPendencias}
        </>
      ) : (
        // Tablet e computador: saldo à esquerda, "após pagar pendências" no canto direito
        <View style={styles.saldoLinhaValor}>
          <View style={styles.saldoColunaValor}>{valorSaldo}</View>
          {mostrarAposPendencias && blocoAposPendencias}
        </View>
      )}

      <View style={styles.estats}>
        {estatistica(
          'Entradas',
          entradas,
          celular ? (
            chipVariacao(porcentagemEntradaMonth, 'entrada')
          ) : (
            <>
              {chipVariacao(porcentagemEntradaMonth, 'entrada')}
              {indicadorAReceber}
              {indicadorRendimentos}
            </>
          ),
        )}
        {celular && indicadorAReceber}
        {celular && indicadorRendimentos}
        {estatistica(
          'Gastos',
          gastos,
          celular ? (
            chipVariacao(porcentagemSaidaMonth, 'saida')
          ) : (
            <>
              {chipVariacao(porcentagemSaidaMonth, 'saida')}
              {indicadorAPagar}
            </>
          ),
        )}
        {celular && indicadorAPagar}
        {estatistica(
          'Investido',
          investido,
          <>
            <View style={styles.chip}>
              <Ionicons name="rocket-outline" size={11} color={D.suave} />
              <Text style={[styles.chipTexto, { color: D.suave }]}>no mês</Text>
            </View>
            {!celular && indicadorAInvestir}
          </>,
          !celular,
        )}
        {celular && indicadorAInvestir}
      </View>
      <Text style={styles.saldoRodape}>Variação em relação ao mês anterior</Text>
    </View>
  );

  const faixasAnel = [
    { cor: P.colorido ? P.cores.violet : P.primaria, texto: 'até 70%' },
    { cor: P.amarelo, texto: '70% a 90%' },
    { cor: P.vermelho, texto: 'acima de 90%' },
  ];

  const legendaAnel = (
    <View style={celular ? styles.anelLegendaLateral : styles.anelLegenda}>
      <Text style={styles.anelResumo}>
        <Text style={styles.anelResumoForte}>{ocultarValores ? 'R$ ••••' : formatarDinheiro(gastos)}</Text>
        {' gastos de '}
        <Text style={styles.anelResumoForte}>{ocultarValores ? 'R$ ••••' : formatarDinheiro(entradas)}</Text>
      </Text>
      <View style={[styles.faixas, celular && { justifyContent: 'flex-start' }]}>
        {faixasAnel.map((f) => (
          <View key={f.texto} style={styles.faixa}>
            <View style={[styles.faixaPonto, { backgroundColor: f.cor }]} />
            <Text style={styles.faixaTexto}>{f.texto}</Text>
          </View>
        ))}
      </View>
    </View>
  );

  const cartaoAnel = (
    <Cartao style={styles.cartaoCheio}>
      <TituloCartao titulo="Uso das entradas" subtitulo="Quanto do que entrou já foi gasto" />
      {celular ? (
        <View style={styles.anelLinha}>
          <AnelLuz fracao={fracaoGasto} cores={coresAnel} progresso={progresso} titulo={tituloAnel} texto={textoAnel} tamanho={128} espessura={8} />
          {legendaAnel}
        </View>
      ) : (
        <View style={styles.anelColuna}>
          <AnelLuz
            fracao={fracaoGasto}
            cores={coresAnel}
            progresso={progresso}
            titulo={tituloAnel}
            texto={textoAnel}
            tamanho={desktop ? 196 : 176}
            espessura={desktop ? 10 : 9}
          />
          {legendaAnel}
        </View>
      )}
    </Cartao>
  );

  const cartaoAtalhos = (
    <Cartao style={styles.cartaoCheio}>
      <TituloCartao titulo="Atalhos" />
      <View style={styles.gradeAcoes}>
        {acoes.map((acao, i) => (
          <Pressable
            key={acao.rotulo}
            style={({ pressed }) => [styles.acao, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}
            onPress={acao.onPress}
            accessibilityRole="button"
            accessibilityLabel={acao.rotulo}
          >
            {P.colorido && <Mescla id={`acao${i}`} cores={[acao.cor, P.cores.pink]} opacidade={0.08} />}
            <View style={[styles.acaoIcone, { backgroundColor: comAlfa(acao.cor, 0.14) }]}>
              <Ionicons name={acao.icone} size={20} color={acao.cor} />
            </View>
            <View style={celular ? { flex: 1, minWidth: 0 } : { width: '100%' }}>
              <Text style={styles.acaoTexto} numberOfLines={celular ? 1 : 2}>{acao.rotulo}</Text>
              <Text style={styles.acaoDescricao} numberOfLines={celular ? 1 : 2}>{acao.descricao}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </Cartao>
  );

  const listaRecentes =
    carregando && movimentacoes.length === 0 ? (
      <View style={styles.estadoContainer}>
        <ActivityIndicator size="small" color={P.primaria} />
        <Text style={styles.estadoTexto}>Carregando...</Text>
      </View>
    ) : erro && movimentacoes.length === 0 ? (
      <View style={styles.estadoContainer}>
        <Ionicons name="cloud-offline-outline" size={28} color={P.textoSuave} />
        <Text style={styles.estadoTexto}>{erro}</Text>
        <Pressable onPress={carregarDashboard} style={styles.botaoTentar}>
          <Text style={styles.botaoTentarTexto}>Tentar novamente</Text>
        </Pressable>
      </View>
    ) : movimentacoes.length === 0 ? (
      <View style={styles.estadoContainer}>
        <Ionicons name="receipt-outline" size={30} color={P.textoSuave} />
        <Text style={styles.estadoTitulo}>Nenhuma movimentação</Text>
        <Text style={styles.estadoTexto}>Suas entradas e gastos aparecerão aqui.</Text>
      </View>
    ) : (
      movimentacoes.slice(0, 4).map((movimento, index, lista) => {
        const ehEntrada = movimento.tabela === 'entrada';
        const ehInvestimento = movimento.tabela === 'investimento';
        const cor = ehInvestimento ? P.cores.violet : ehEntrada ? P.verde : P.vermelho;
        const temCategoria = !!movimento.categoria && !!movimento.icone;
        // Registros antigos (sem categoria) usam o visual anterior
        const corIcone = temCategoria
          ? corDoGrupo(movimento.movimento, movimento.natureza, P.cores)
          : corCategoria(movimento, P);
        const categoria = temCategoria ? (movimento.categoriaNome ?? '') : formatarCategoria(movimento.tipo);
        const titulo = !categoria || categoria === 'Indefinido'
          ? (ehInvestimento ? 'Investimento' : ehEntrada ? 'Entrada' : 'Saída')
          : categoria;
        const rotuloTipo = ehInvestimento ? 'Investimento' : ehEntrada ? 'Entrada' : 'Gasto';
        return (
          <View
            key={`${movimento.data}-${movimento.tipo}-${index}`}
            style={[styles.linhaMov, index < lista.length - 1 && styles.linhaMovBorda]}
          >
            {temCategoria ? (
              <IconeCategoria
                icone={movimento.icone as NomeIcone}
                cor={corIcone}
                tamanho={40}
                iconeGrupo={iconeDoGrupo(movimento.movimento, movimento.natureza)}
                corFundo={P.fundoBase}
              />
            ) : (
              <View style={[styles.movIcone, { backgroundColor: comAlfa(corIcone, 0.14) }]}>
                {P.colorido && <Mescla id={`iconeMov${index}`} cores={[corIcone, P.cores.pink]} opacidade={0.22} />}
                <Ionicons name={obterIconeMovimentacao(movimento)} size={20} color={corIcone} />
              </View>
            )}

            <View style={styles.movInfo}>
              <Text style={styles.movNome} numberOfLines={1}>
                {titulo}
              </Text>
              <Text style={styles.movData} numberOfLines={1}>
                {rotuloTipo} · {formatarDataMovimentacao(movimento.data, dataReferencia)}
              </Text>
            </View>

            <Text style={[styles.movValor, { color: cor }]} numberOfLines={1} adjustsFontSizeToFit>
              {ehInvestimento ? '' : ehEntrada ? '+ ' : '- '}
              <NumeroAnimado valor={movimento.valor} formatar={formatarDinheiro} oculto={ocultarValores} textoOculto="R$ ••••" />
            </Text>
          </View>
        );
      })
    );

  const cartaoRecentes = (
    <Cartao style={styles.cartaoCheio}>
      <TituloCartao
        titulo="Recentes"
        subtitulo="Últimas movimentações"
        acao={
          <Pressable onPress={verTodasMovimentacoes} style={styles.verTodas} hitSlop={8} accessibilityRole="button">
            <Text style={styles.verTodasTexto}>Ver todas</Text>
            <Ionicons name="chevron-forward" color={P.primaria} size={15} />
          </Pressable>
        }
      />
      <View>{listaRecentes}</View>
    </Cartao>
  );

  /* ═════════════ ORGANIZAÇÃO POR TAMANHO DE TELA ═════════════ */
  let corpo: ReactNode;
  if (desktop) {
    corpo = (
      <>
        <Entrada ordem={0}>{cabecalho}</Entrada>
        <View style={styles.linha}>
          <Entrada ordem={1} style={styles.colunaLarga}>{cartaoSaldo}</Entrada>
          <Entrada ordem={2} style={styles.colunaEstreita}>{cartaoAnel}</Entrada>
        </View>
        <View style={styles.linha}>
          <Entrada ordem={3} style={styles.colunaLarga}>{cartaoRecentes}</Entrada>
          <Entrada ordem={4} style={styles.colunaEstreita}>{cartaoAtalhos}</Entrada>
        </View>
      </>
    );
  } else if (tipo === 'tablet') {
    corpo = (
      <>
        <Entrada ordem={0}>
          <BotaoAssistente P={P} pagina="inicio" onPress={() => abrirAssistente('inicio')} />
        </Entrada>
        <Entrada ordem={1}>{cabecalho}</Entrada>
        <Entrada ordem={2}>{cartaoSaldo}</Entrada>
        <View style={styles.linha}>
          <Entrada ordem={3} style={styles.colunaMetade}>{cartaoAnel}</Entrada>
          <Entrada ordem={4} style={styles.colunaMetade}>{cartaoAtalhos}</Entrada>
        </View>
        <Entrada ordem={5}>{cartaoRecentes}</Entrada>
      </>
    );
  } else {
    corpo = (
      <>
        <Entrada ordem={0}>
          <BotaoAssistente P={P} pagina="inicio" onPress={() => abrirAssistente('inicio')} compacto />
        </Entrada>
        <Entrada ordem={1}>{cabecalho}</Entrada>
        <Entrada ordem={2}>{cartaoSaldo}</Entrada>
        <Entrada ordem={3}>{cartaoAnel}</Entrada>
        <Entrada ordem={4}>{cartaoAtalhos}</Entrada>
        <Entrada ordem={5}>{cartaoRecentes}</Entrada>
      </>
    );
  }

  return (
    <VisualContext.Provider value={visual}>
      <View style={styles.container}>
        <FundoBrilho />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {corpo}

          {mostrarPicker && (
            <SeletorData
              value={dataReferencia}
              mode="date"
              display="default"
              onChange={selecionarData}
              // Sem limite: escolher um dia futuro mostra como o saldo estará naquele dia
              // (o back-end soma o realizado até a data e as pendências depois dela).
            />
          )}
        </ScrollView>
      </View>
    </VisualContext.Provider>
  );
}

/* ───────────────────────── ESTILOS (gerados a partir da paleta e do tamanho da tela) ───────────────────────── */
function criarEstilos(P: Paleta, tipo: TipoLayout) {
  const desktop = tipo === 'desktop';
  const celular = tipo === 'celular';
  const D = P.sobreDestaque;
  const vao = desktop ? 18 : 14;

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: P.fundoBase },
    loadingScreen: { alignItems: 'center', justifyContent: 'center' },
    scrollContent: {
      width: '100%',
      maxWidth: desktop ? LARGURA_CONTEUDO.desktop : tipo === 'tablet' ? LARGURA_CONTEUDO.tablet : undefined,
      alignSelf: 'center',
      paddingHorizontal: desktop ? 24 : celular ? 18 : 28,
      paddingTop: desktop ? 28 : celular ? 54 : 40,
      paddingBottom: 48,
      gap: vao,
    },

    /* Grade */
    linha: { flexDirection: 'row', alignItems: 'stretch', gap: vao },
    colunaLarga: { flex: 7, minWidth: 0 },
    colunaEstreita: { flex: 5, minWidth: 0 },
    colunaMetade: { flex: 1, minWidth: 0 },

    /* Cartões */
    cartao: {
      borderRadius: 24,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
      backgroundColor: P.cartaoFundo,
      overflow: 'hidden',
      padding: celular ? 16 : 20,
      ...(P.escuro
        ? {}
        : { shadowColor: '#000000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 2 }),
    },
    cartaoCheio: { flex: 1 },
    cartaoCabecalho: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 12 },
    cartaoTitulo: { fontFamily: FONTE.negrito, fontSize: 16, color: P.texto, letterSpacing: -0.2 },
    cartaoSubtitulo: { fontFamily: FONTE.regular, fontSize: 12.5, color: P.textoSuave, marginTop: 2 },

    /* Cabeçalho */
    topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: celular ? 6 : 0 },
    topoTextos: { flex: 1, minWidth: 0 },
    sobretitulo: {
      fontFamily: FONTE.negrito,
      fontSize: 11.5,
      letterSpacing: 0.9,
      textTransform: 'uppercase',
      color: P.primaria,
    },
    titulo: {
      fontFamily: FONTE.negrito,
      fontSize: desktop ? 30 : celular ? 22 : 26,
      letterSpacing: -0.6,
      color: P.texto,
      marginTop: 4,
    },
    seletorData: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      minHeight: 44,
      paddingHorizontal: celular ? 12 : 16,
      borderRadius: 22,
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
    },
    seletorDataTexto: { fontFamily: FONTE.semi, fontSize: 13.5, color: P.texto },

    /* Saldo (cartão de destaque) */
    saldo: {
      flex: 1,
      borderRadius: 26,
      overflow: 'hidden',
      padding: desktop ? 26 : celular ? 18 : 22,
      justifyContent: 'space-between',
      shadowColor: P.destaque[1],
      shadowOpacity: P.escuro ? 0.35 : 0.28,
      shadowRadius: 22,
      shadowOffset: { width: 0, height: 10 },
      elevation: 6,
    },
    saldoTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    saldoRotuloLinha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    saldoRotulo: { fontFamily: FONTE.semi, fontSize: 14, color: D.suave },
    botaoOlho: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: D.fundoSuave,
    },
    status: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      height: 26,
      borderRadius: 13,
      backgroundColor: D.fundoSuave,
    },
    statusTexto: { fontFamily: FONTE.negrito, fontSize: 12 },
    saldoValor: {
      fontFamily: FONTE.negrito,
      fontSize: desktop ? 54 : celular ? 38 : 46,
      letterSpacing: desktop ? -1.6 : -1,
      color: D.texto,
      marginTop: desktop ? 14 : 10,
      maxWidth: '100%',
    },
    saldoLegendaLinha: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
    saldoLegenda: { flexShrink: 1, fontFamily: FONTE.regular, fontSize: 12.5, color: D.suave },
    saldoLinhaValor: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 },
    saldoColunaValor: { flex: 1, minWidth: 0 },
    // Celular: linha compacta abaixo do saldo · tablet/computador: bloco no canto direito
    aposPendencias: celular
      ? {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginTop: 12,
          paddingVertical: 8,
          paddingHorizontal: 12,
          borderRadius: 12,
          backgroundColor: 'rgba(255,255,255,0.10)',
        }
      : {
          alignItems: 'flex-end',
          paddingVertical: 10,
          paddingHorizontal: 14,
          borderRadius: 14,
          backgroundColor: 'rgba(255,255,255,0.10)',
          maxWidth: '45%',
        },
    aposPendenciasRotuloLinha: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
    aposPendenciasRotulo: { fontFamily: FONTE.semi, fontSize: 12, color: D.suave, flexShrink: 1 },
    aposPendenciasValor: {
      fontFamily: FONTE.negrito,
      fontSize: celular ? 15 : 20,
      color: D.texto,
      marginTop: celular ? 0 : 4,
      flexShrink: 0,
    },

    estats: {
      flexDirection: celular ? 'column' : 'row',
      marginTop: desktop ? 26 : 18,
      paddingTop: desktop ? 18 : 14,
      borderTopWidth: 1,
      borderTopColor: D.divisor,
    },
    estat: { flex: 1, minWidth: 0, paddingRight: celular ? 8 : 12 },
    estatDivisor: { borderRightWidth: 1, borderRightColor: D.divisor, marginRight: celular ? 10 : 16 },
    estatRotulo: { fontFamily: FONTE.semi, fontSize: 12, color: D.suave },
    estatValor: {
      fontFamily: FONTE.negrito,
      fontSize: desktop ? 20 : celular ? 15 : 18,
      letterSpacing: -0.3,
      color: D.texto,
      marginTop: 4,
      maxWidth: '100%',
    },
    estatLinha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
    estatLinhaDivisor: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: D.divisor },
    estatLinhaEsquerda: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
    estatLinhaValor: { fontFamily: FONTE.negrito, fontSize: 16, letterSpacing: -0.3, color: D.texto, maxWidth: '60%' },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: celular ? 'center' : 'flex-start',
      gap: 3,
      marginTop: celular ? 0 : 6,
      paddingHorizontal: 7,
      height: 20,
      borderRadius: 6,
      backgroundColor: D.fundoSuave,
    },
    chipTexto: { fontFamily: FONTE.negrito, fontSize: 11 },
    /* A pagar */
    aPagarDica: { fontFamily: FONTE.regular, fontSize: 11, color: D.suave, flexShrink: 1 },
    aPagarColuna: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
    aPagarColunaTexto: { fontFamily: FONTE.negrito, fontSize: 12, flexShrink: 1 },
    rendimentosValor: { fontFamily: FONTE.semi, fontSize: 13, color: D.suave, maxWidth: '50%' },
    saldoRodape: { fontFamily: FONTE.regular, fontSize: 11.5, color: D.suave, marginTop: 14 },

    /* Anel */
    anelColuna: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingTop: 4 },
    anelLinha: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    anelCentro: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
    anelTitulo: { fontFamily: P.fonteNumero, color: P.texto },
    anelTexto: { fontFamily: FONTE.regular, color: P.textoSuave, marginTop: 2 },
    anelLegenda: { alignItems: 'center', gap: 10 },
    anelLegendaLateral: { flex: 1, minWidth: 0, gap: 10 },
    anelResumo: { fontFamily: FONTE.regular, fontSize: 13, color: P.textoSuave, textAlign: celular ? 'left' : 'center' },
    anelResumoForte: { fontFamily: FONTE.negrito, color: P.texto },
    faixas: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 12, rowGap: 6 },
    faixa: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    faixaPonto: { width: 8, height: 8, borderRadius: 3 },
    faixaTexto: { fontFamily: FONTE.regular, fontSize: 11.5, color: P.textoSuave },

    /* Atalhos */
    // Celular: botões em linha (ícone + texto). Tablet/computador: blocos
    // (ícone em cima, texto embaixo) que crescem até ocupar a altura do cartão,
    // sem sobrar espaço vazio ao lado do cartão vizinho.
    gradeAcoes: {
      flex: 1,
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      alignContent: celular ? 'flex-start' : 'stretch',
    },
    acao: {
      flexGrow: 1,
      flexBasis: celular ? '46%' : '45%',
      flexDirection: celular ? 'row' : 'column',
      alignItems: celular ? 'center' : 'flex-start',
      justifyContent: celular ? 'flex-start' : 'space-between',
      gap: 10,
      minHeight: celular ? 60 : 96,
      paddingHorizontal: celular ? 12 : 14,
      paddingVertical: celular ? 10 : 14,
      borderRadius: 16,
      backgroundColor: P.campoFundo,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
      overflow: 'hidden',
    },
    acaoIcone: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    acaoTexto: { fontFamily: FONTE.negrito, fontSize: 13.5, color: P.texto },
    acaoDescricao: { fontFamily: FONTE.regular, fontSize: 11.5, color: P.textoSuave, marginTop: 1 },

    /* Recentes */
    verTodas: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 28 },
    verTodasTexto: { fontFamily: FONTE.semi, fontSize: 13.5, color: P.primaria },
    linhaMov: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10 },
    linhaMovBorda: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: P.divisor },
    movIcone: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    movInfo: { flex: 1, minWidth: 0 },
    movNome: { fontFamily: FONTE.semi, fontSize: 14.5, color: P.texto },
    movData: { fontFamily: FONTE.regular, fontSize: 12, color: P.textoSuave, marginTop: 2 },
    movValor: { maxWidth: '42%', fontFamily: FONTE.negrito, fontSize: 14.5, textAlign: 'right' },

    /* Estados vazios / erro */
    estadoContainer: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 20 },
    estadoTitulo: { fontFamily: FONTE.negrito, color: P.texto, fontSize: 15 },
    estadoTexto: { fontFamily: FONTE.regular, color: P.textoSuave, fontSize: 13, textAlign: 'center', paddingHorizontal: 20 },
    botaoTentar: { marginTop: 4, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 18, backgroundColor: P.primariaFundo },
    botaoTentarTexto: { fontFamily: FONTE.negrito, fontSize: 13, color: P.primaria },
  });
}
