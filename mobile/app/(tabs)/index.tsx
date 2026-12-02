import { API_BASE_URL as API_URL } from '@/constants/api';
import { useTheme } from '../../context/ThemeContext';
import type { Tema } from '../../context/ThemeContext';
import { useSessao } from '../../context/SessaoContext';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Dimensions,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import SeletorData from '@/components/SeletorData';
import { useFonts } from '@expo-google-fonts/poppins';
import { useData } from '../../context/DataContext';
import ChatFinanceiro from '../../components/ChatFinanceiro';
import NumeroAnimado from '../../components/NumeroAnimado';
import IconeCategoria from '../../components/IconeCategoria';
import { corDoGrupo, iconeDoGrupo, type NomeIcone } from '../../services/categorias';
import { infoDispositivo } from '../../services/dispositivo';


/* ───────────────────────── TIPOS ───────────────────────── */
type CoresTema = {
  primary: string;
  primaryDark: string;
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  border: string;
  success: string;
  error: string;
};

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
};

/* ───────────────────────── UTILITÁRIOS DE COR ───────────────────────── */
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

function comAlfa(cor: string, alfa: number): string {
  const rgb = paraRgb(cor);
  return rgb ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alfa})` : cor;
}

/** Luminância relativa (WCAG), de 0 (preto) a 1 (branco). */
function luminanciaRelativa(cor: string): number {
  const rgb = paraRgb(cor);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste (WCAG) entre duas cores: de 1 (igual) a 21 (preto x branco). */
function contraste(a: string, b: string): number {
  const la = luminanciaRelativa(a);
  const lb = luminanciaRelativa(b);
  const [claro, escuro] = la > lb ? [la, lb] : [lb, la];
  return (claro + 0.05) / (escuro + 0.05);
}

function misturar(a: string, b: string, t: number): string {
  const ra = paraRgb(a);
  const rb = paraRgb(b);
  if (!ra || !rb) return a;
  const m = ra.map((v, i) => Math.round(v + (rb[i] - v) * t));
  return `rgb(${m[0]},${m[1]},${m[2]})`;
}

/**
 * Se `cor` não for legível sobre os fundos informados, aproxima-a da cor de
 * referência (o texto do tema) aos poucos, até atingir o contraste mínimo.
 */
function garantirContraste(cor: string, fundos: string[], minimo: number, referencia: string): string {
  const ok = (c: string) => fundos.every((f) => contraste(c, f) >= minimo);
  if (ok(cor)) return cor;
  for (let t = 0.15; t <= 1.0001; t += 0.15) {
    const candidata = misturar(cor, referencia, t);
    if (ok(candidata)) return candidata;
  }
  return referencia;
}

/* ───────────────────────── VALIDAÇÃO DO TEMA ───────────────────────── */
const CORES_PADRAO: CoresTema = {
  primary: '#6366F1',
  primaryDark: '#4F46E5',
  background: '#0B0A1A',
  surface: '#15132B',
  text: '#FFFFFF',
  textSecondary: '#A8A4C8',
  border: '#2A2745',
  success: '#34D399',
  error: '#F87171',
};

/**
 * Garante que todas as chaves do tema existam e estejam em formato que a tela entende
 * (#RGB, #RRGGBB, rgb() ou rgba()). Chave inválida usa um valor padrão e avisa no console.
 */
function normalizarCores(bruto: Partial<CoresTema> | undefined): CoresTema {
  const resultado: CoresTema = { ...CORES_PADRAO };
  (Object.keys(CORES_PADRAO) as (keyof CoresTema)[]).forEach((chave) => {
    const valor = bruto?.[chave];
    if (typeof valor === 'string' && paraRgb(valor)) {
      resultado[chave] = valor;
    } else if (__DEV__) {
      console.warn(
        `[HomeScreen] Cor "${chave}" ausente ou em formato não suportado (use #RRGGBB ou rgb()). Usando valor padrão.`,
      );
    }
  });
  return resultado;
}

/* ───────────────────────── PALETA DERIVADA DO TEMA ───────────────────────── */
/** Cores extras que só o tema "colorido" (RainbowColors) possui. */
type Espectro = { violet: string; cyan: string; emerald: string; amber: string; coral: string; pink: string };

const ESPECTRO_PADRAO: Espectro = {
  violet: '#8B5CF6',
  cyan: '#06B6D4',
  emerald: '#10B981',
  amber: '#F59E0B',
  coral: '#F43F5E',
  pink: '#EC4899',
};

/**
 * Recebe o NOME do tema escolhido pelo usuário ('claro' | 'escuro' | 'colorido') e as cores dele.
 *
 * - O nome decide a identidade: no 'colorido' entram as cores extras (violet, cyan, emerald...).
 * - A luminância garante legibilidade: "escuro" aqui significa texto mais claro que o fundo
 *   (cartões translúcidos e brilho); caso contrário, cartões sólidos com borda fina e sombra leve.
 * - Textos e cores de destaque passam por checagem de contraste e são ajustados se ficarem apagados.
 */
function criarPaleta(bruto: CoresTema & Partial<Espectro> & { warning?: string }, tema: Tema) {
  const base = normalizarCores(bruto);
  const fundo = base.background;
  const escuro = luminanciaRelativa(base.text) > luminanciaRelativa(fundo);
  const colorido = tema === 'colorido';

  // Cartões sólidos (tema claro/colorido) também servem de fundo para o texto.
  const fundosDeTexto = escuro ? [fundo] : [fundo, base.surface];

  const texto =
    contraste(base.text, fundo) >= 4.5
      ? base.text
      : contraste('#FFFFFF', fundo) >= contraste('#000000', fundo)
        ? '#FFFFFF'
        : '#000000';

  const textoSuave = garantirContraste(base.textSecondary, fundosDeTexto, 4.5, texto);
  const textoFraco = garantirContraste(base.textSecondary, fundosDeTexto, 3.2, texto);
  const primaria = garantirContraste(base.primary, fundosDeTexto, 3, texto);
  const verde = garantirContraste(base.success, fundosDeTexto, 3, texto);
  const vermelho = garantirContraste(base.error, fundosDeTexto, 3, texto);
  // Amarelo de "atenção" vem do tema (Colors.warning) e é usado como está, sem misturar
  // com o texto (a mistura deixava o tom apagado nos temas claros).
  const alertaTema = typeof bruto?.warning === 'string' && paraRgb(bruto.warning) ? bruto.warning : null;
  const amarelo = alertaTema ?? '#FBBF24';

  // Espectro do tema colorido (com valores padrão se alguma cor faltar).
  const cores = {} as Espectro;
  (Object.keys(ESPECTRO_PADRAO) as (keyof Espectro)[]).forEach((chave) => {
    const valor = bruto?.[chave];
    const valida = typeof valor === 'string' && paraRgb(valor) ? valor : null;
    if (colorido && !valida && __DEV__) {
      console.warn(`[HomeScreen] Tema colorido sem a cor "${chave}". Usando valor padrão.`);
    }
    cores[chave] = garantirContraste(valida ?? ESPECTRO_PADRAO[chave], fundosDeTexto, 2.4, texto);
  });
  const espectro = [cores.violet, cores.cyan, cores.emerald, cores.amber, cores.coral, cores.pink];

  // Se a cor primária quase não se distingue do fundo, o brilho usa a cor do texto.
  const corBrilho = contraste(primaria, fundo) >= 1.6 ? primaria : texto;

  // Manchas de luz do fundo: uma só cor nos temas claro/escuro; várias no colorido.
  const blobs = colorido
    ? [
        { cor: cores.violet, cx: '58%', cy: '22%', rx: '80%', ry: '38%', op: 0.26 },
        { cor: cores.cyan, cx: '0%', cy: '44%', rx: '62%', ry: '28%', op: 0.18 },
        { cor: cores.pink, cx: '100%', cy: '12%', rx: '58%', ry: '26%', op: 0.18 },
      ]
    : [
        { cor: corBrilho, cx: '58%', cy: '30%', rx: '80%', ry: '46%', op: escuro ? 0.5 : 0.1 },
        { cor: corBrilho, cx: '8%', cy: '6%', rx: '60%', ry: '28%', op: escuro ? 0.3 : 0.06 },
      ];

  const bordaClara = contraste(base.border, base.surface) >= 1.1 ? base.border : comAlfa(texto, 0.14);

  if (__DEV__) {
    console.log('[HomeScreen] Tema aplicado:', {
      tema,
      textoClaroSobreFundoEscuro: escuro,
      contrasteTexto: Number(contraste(texto, fundo).toFixed(1)),
      contrastePrimaria: Number(contraste(primaria, fundo).toFixed(1)),
    });
  }

  return {
    tema,
    colorido,
    escuro,
    fundoBase: fundo,
    texto,
    textoSuave,
    textoFraco,
    divisor: comAlfa(texto, escuro ? 0.12 : 0.1),
    botaoSuave: comAlfa(texto, 0.07),
    trilho: comAlfa(texto, escuro ? 0.12 : 0.09),

    cartaoFundo: escuro ? comAlfa(texto, 0.06) : base.surface,
    cartaoBorda: escuro ? comAlfa(texto, 0.12) : bordaClara,

    primaria,
    primariaFundo: comAlfa(primaria, 0.16),

    verde,
    verdeFundo: comAlfa(verde, 0.14),
    vermelho,
    vermelhoFundo: comAlfa(vermelho, 0.14),
    amarelo,

    cores,
    espectro,
    blobs,
    corBrilho,
    corTransacoes: colorido ? cores.cyan : primaria,
    corRelatorios: colorido ? cores.violet : primaria,

    // Degradês discretos usados só no tema colorido.
    mesclaEspectro: espectro,
    mesclaResumo: [cores.emerald, cores.cyan, cores.coral],

    // Números grandes: fino quando há contraste de sobra; mais firme nos demais casos.
    fonteNumero: escuro && contraste(texto, fundo) >= 7 ? 'PlusJakartaExtraLight' : 'PlusJakartaMedium',
  };
}

type Paleta = ReturnType<typeof criarPaleta>;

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

type Visual = { P: Paleta; styles: ReturnType<typeof criarEstilos> };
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

/** Entrada subindo = bom (verde). Saída subindo = ruim (vermelho). */
function obterEstiloVariacao(porcentagem: string, tipo: 'entrada' | 'saida', P: Paleta) {
  const valor = Number(porcentagem.replace('%', '').replace(',', '.'));

  if (!Number.isFinite(valor) || valor === 0) {
    return { cor: P.textoSuave, icone: 'remove-outline' as const };
  }

  const bom = tipo === 'entrada' ? valor > 0 : valor < 0;
  return {
    cor: bom ? P.verde : P.vermelho,
    icone: valor > 0 ? ('arrow-up' as const) : ('arrow-down' as const),
  };
}

/** Usa o relógio do celular: madrugada e noite = boa noite. */
function saudacaoPorHorario(): string {
  const hora = new Date().getHours();
  if (hora < 5) return 'Boa noite,';
  if (hora < 12) return 'Bom dia,';
  if (hora < 18) return 'Boa tarde,';
  return 'Boa noite,';
}

/* ───────────────────────── FUNDO: BRILHO SUAVE ───────────────────────── */
function FundoBrilho() {
  const { P } = useVisual();
  const { width } = Dimensions.get('window');
  const respiro = useRef(new Animated.Value(0)).current;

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

/* ───────────────────────── MESCLA (degradê discreto do tema colorido) ───────────────────────── */
/**
 * Degradê que preenche o elemento pai (que deve ter overflow: 'hidden' e borderRadius).
 * Só use quando P.colorido for verdadeiro. O `id` precisa ser único para cada degradê na tela.
 */
function Mescla({
  id,
  cores,
  opacidade = 1,
  direcao = 'diagonal',
}: {
  id: string;
  cores: string[];
  opacidade?: number;
  direcao?: 'horizontal' | 'diagonal';
}) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2={direcao === 'diagonal' ? '1' : '0'}>
            {cores.map((cor, i) => (
              <Stop
                key={i}
                offset={cores.length > 1 ? i / (cores.length - 1) : 0}
                stopColor={cor}
                stopOpacity={opacidade}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/* ───────────────────────── ANEL COM PONTO DE LUZ ───────────────────────── */
const CirculoAnimado = Animated.createAnimatedComponent(Circle);

/**
 * Gira um elemento do SVG em volta de (cx, cy).
 * - Celular: rotation + origin (como sempre foi).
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
  const raio = (tamanho - espessura - 20) / 2; // sobra espaço para o brilho
  const circunferencia = 2 * Math.PI * raio;
  const fracaoSegura = Math.min(Math.max(fracao, 0), 1);
  const temArco = fracaoSegura > 0.001;
  const total = Math.max(fracaoSegura * circunferencia, 0.5);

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
                strokeWidth={espessura + 16}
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
            <Circle cx={centro} cy={centro - raio} r={17} fill={corPonto} opacity={P.escuro ? 0.3 : 0.2} />
            <Circle cx={centro} cy={centro - raio} r={8} fill="#FFFFFF" stroke={corPonto} strokeWidth={3} />
          </Svg>
        </Animated.View>
      )}

      <Animated.View style={[styles.anelCentro, { opacity: temArco ? opacidadeCentro : 1 }]}>
        <Text style={styles.anelTitulo}>{titulo}</Text>
        <Text style={styles.anelTexto}>{texto}</Text>
      </Animated.View>
    </View>
  );
}

/* ───────────────────────── TELA ───────────────────────── */
export default function HomeScreen() {
  // `Colors` precisa vir daqui para a tela acompanhar a paleta escolhida pelo usuário.
  const { tema, Colors, carregarTema, carregando: carregandoTema } = useTheme();
  const { data, setData } = useData();

  const P = useMemo(() => criarPaleta(Colors, tema), [Colors, tema]);
  const styles = useMemo(() => criarEstilos(P), [P]);
  const visual = useMemo(() => ({ P, styles }), [P, styles]);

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
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([]);
  const [mostrarPicker, setMostrarPicker] = useState(false);
  const [ocultarValores, setOcultarValores] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [chatAberto, setChatAberto] = useState(false);

  // 0 → 1: quanto do anel já foi desenhado.
  const progresso = useRef(new Animated.Value(0)).current;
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
  const saldoAtual = entradas - saidas;
  const saldoPositivo = saldoAtual >= 0;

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
      const [resEntradas, resSaidas, movimentos] = await Promise.all([
        requisicaoPost<ResumoFinanceiro>('/api/dadosEntrada'),
        requisicaoPost<ResumoFinanceiro>('/api/dadosSaida'),
        requisicaoPost<Movimentacao[]>('/api/quatroMovimentacoes'),
      ]);

      setEntradasValorTotal(String(resEntradas.valorTotal ?? 0));
      setPorcentagemEntradaMonth(String(resEntradas.porcentagemDiferenca ?? 0));
      setSaidasValorTotal(String(resSaidas.valorTotal ?? 0));
      setGastosValorTotal(String(resSaidas.valorTotalGastos ?? resSaidas.valorTotal ?? 0));
      setInvestidoValorTotal(String(resSaidas.valorTotalInvestido ?? 0));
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

  const entradaVariacao = obterEstiloVariacao(porcentagemEntradaMonth, 'entrada', P);
  const saidaVariacao = obterEstiloVariacao(porcentagemSaidaMonth, 'saida', P);
  const mostrarPercentual = (valor: string) => `${valor}${valor.includes('%') ? '' : '%'}`;

  const tituloAnel = semDados ? '—' : ocultarValores ? '••%' : formatarPorcentagem(fracaoGasto);
  const textoAnel = semDados ? 'sem dados' : 'usado';

  const acoes = [
    { rotulo: 'Nova receita', icone: 'add-circle-outline' as const, cor: P.verde, onPress: adicionarReceita },
    { rotulo: 'Nova despesa', icone: 'remove-circle-outline' as const, cor: P.vermelho, onPress: adicionarDespesa },
    { rotulo: 'Transações', icone: 'swap-vertical-outline' as const, cor: P.corTransacoes, onPress: gerenciarTransacoes },
    { rotulo: 'Relatórios', icone: 'bar-chart-outline' as const, cor: P.corRelatorios, onPress: relatorios },
  ];

  return (
    <VisualContext.Provider value={visual}>
      <View style={styles.container}>
        <FundoBrilho />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {/* ───── CONSULTOR FINANCEIRO (abre o chat) ───── */}
          <Pressable
            style={styles.botaoConsultor}
            onPress={() => setChatAberto(true)}
            accessibilityRole="button"
            accessibilityLabel="Conversar com o consultor financeiro"
          >
            {P.colorido && <Mescla id="botaoConsultor" cores={[P.cores.violet, P.cores.pink]} opacidade={0.12} direcao="horizontal" />}
            <View style={styles.botaoConsultorIcone}>
              <Ionicons name="sparkles" size={18} color={P.primaria} />
            </View>
            <Text style={styles.botaoConsultorTexto} numberOfLines={1}>
              Converse com seu consultor financeiro
            </Text>
            <Ionicons name="chevron-forward" size={18} color={P.textoSuave} />
          </Pressable>

          {/* ───── TOPO: saudação + data ───── */}
          <View style={styles.topo}>
            <View style={styles.topoTextos}>
              <Text style={styles.saudacao}>{saudacaoPorHorario()}</Text>
              <Text style={styles.nomeUsuario} numberOfLines={1}>
                {nameUser || 'Usuário'}
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => setMostrarPicker(true)}
              style={styles.seletorData}
              accessibilityRole="button"
              accessibilityLabel="Alterar data de referência"
            >
              <Text style={styles.seletorDataTexto}>{dataReferencia.toLocaleDateString('pt-BR')}</Text>
              <Ionicons name="chevron-down" size={15} color={P.textoSuave} />
            </TouchableOpacity>
          </View>

          {mostrarPicker && (
            <SeletorData
              value={dataReferencia}
              mode="date"
              display="default"
              onChange={selecionarData}
              maximumDate={new Date()}
            />
          )}

          {/* ───── SALDO ───── */}
          <View style={styles.hero}>
            <View style={styles.heroRotuloLinha}>
              <Text style={styles.heroRotulo}>Saldo atual</Text>
              <Pressable
                onPress={() => setOcultarValores((v) => !v)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={ocultarValores ? 'Mostrar valores' : 'Ocultar valores'}
              >
                <Ionicons name={ocultarValores ? 'eye-off-outline' : 'eye-outline'} size={18} color={P.textoSuave} />
              </Pressable>
            </View>

            <Text style={styles.heroValor} numberOfLines={1} adjustsFontSizeToFit>
              <NumeroAnimado valor={saldoAtual} formatar={formatarDinheiro} oculto={ocultarValores} textoOculto="R$ ••••" />
            </Text>

            {!semDados && (
              <View style={styles.heroStatus}>
                <Ionicons
                  name={saldoPositivo ? 'arrow-up' : 'arrow-down'}
                  size={15}
                  color={saldoPositivo ? P.verde : P.vermelho}
                />
                <Text style={[styles.heroStatusTexto, { color: saldoPositivo ? P.verde : P.vermelho }]}>
                  {saldoPositivo ? 'No azul' : 'No vermelho'}
                </Text>
              </View>
            )}

            {/* detalhe colorido: barrinha de espectro sob o saldo */}
            {P.colorido && (
              <View style={styles.heroBarra}>
                <Mescla id="barraSaldo" cores={P.mesclaEspectro} direcao="horizontal" />
              </View>
            )}
          </View>

          {/* ───── ANEL ───── */}
          <View style={styles.anelArea}>
            <AnelLuz fracao={fracaoGasto} cores={coresAnel} progresso={progresso} titulo={tituloAnel} texto={textoAnel} />
          </View>

          {/* ───── ENTRADAS | GASTOS ───── */}
          <Cartao style={styles.resumo}>
            {P.colorido && (
              <>
                <Mescla id="lavagemResumo" cores={P.mesclaResumo} opacidade={0.08} direcao="horizontal" />
                <View style={styles.faixa}>
                  <Mescla id="faixaResumo" cores={P.mesclaEspectro} direcao="horizontal" />
                </View>
              </>
            )}

            <View style={styles.resumoColuna}>
              <Text style={styles.resumoRotulo}>Entradas</Text>
              <Text style={styles.resumoValor} numberOfLines={1} adjustsFontSizeToFit>
                <NumeroAnimado valor={entradas} formatar={formatarDinheiro} oculto={ocultarValores} textoOculto="R$ ••••" />
              </Text>
              <View style={styles.variacao}>
                <Ionicons name={entradaVariacao.icone} size={12} color={entradaVariacao.cor} />
                <Text style={[styles.variacaoTexto, { color: entradaVariacao.cor }]}>
                  {mostrarPercentual(porcentagemEntradaMonth)}
                </Text>
              </View>
            </View>

            <View style={styles.resumoDivisor} />

            <View style={styles.resumoColuna}>
              <Text style={styles.resumoRotulo}>Gastos</Text>
              <Text style={styles.resumoValor} numberOfLines={1} adjustsFontSizeToFit>
                <NumeroAnimado valor={gastos} formatar={formatarDinheiro} oculto={ocultarValores} textoOculto="R$ ••••" />
              </Text>
              <View style={styles.variacao}>
                <Ionicons name={saidaVariacao.icone} size={12} color={saidaVariacao.cor} />
                <Text style={[styles.variacaoTexto, { color: saidaVariacao.cor }]}>
                  {mostrarPercentual(porcentagemSaidaMonth)}
                </Text>
              </View>
            </View>

            <View style={styles.resumoDivisor} />

            {/* Investido: separado dos gastos */}
            <View style={styles.resumoColuna}>
              <Text style={styles.resumoRotulo}>Investido</Text>
              <Text style={[styles.resumoValor, { color: P.cores.violet }]} numberOfLines={1} adjustsFontSizeToFit>
                <NumeroAnimado valor={investido} formatar={formatarDinheiro} oculto={ocultarValores} textoOculto="R$ ••••" />
              </Text>
              <View style={styles.variacao}>
                <Ionicons name="rocket-outline" size={12} color={P.cores.violet} />
                <Text style={[styles.variacaoTexto, { color: P.cores.violet }]}>no mês</Text>
              </View>
            </View>
          </Cartao>
          <Text style={styles.legendaResumo}>Variação em relação ao mês anterior</Text>

          {/* ───── AÇÕES ───── */}
          <View style={styles.gradeAcoes}>
            {acoes.map((acao, i) => (
              <TouchableOpacity
                key={acao.rotulo}
                style={styles.acao}
                onPress={acao.onPress}
                accessibilityRole="button"
                accessibilityLabel={acao.rotulo}
              >
                {P.colorido && <Mescla id={`acao${i}`} cores={[acao.cor, P.cores.pink]} opacidade={0.1} />}
                <Ionicons name={acao.icone} size={22} color={acao.cor} />
                <Text style={styles.acaoTexto}>{acao.rotulo}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* ───── RECENTES ───── */}
          <View style={styles.secaoCabecalho}>
            <Text style={styles.secaoTitulo}>Recentes</Text>
            <Pressable onPress={verTodasMovimentacoes} style={styles.verTodas} hitSlop={8}>
              <Text style={styles.verTodasTexto}>Ver todas</Text>
              <Ionicons name="chevron-forward" color={P.primaria} size={15} />
            </Pressable>
          </View>

          <Cartao style={styles.listaCartao}>
            {carregando && movimentacoes.length === 0 ? (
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
                      <Text style={styles.movData}>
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
            )}
          </Cartao>
        </ScrollView>

        <ChatFinanceiro
          visivel={chatAberto}
          aoFechar={() => setChatAberto(false)}
          P={P}
          apiUrl={API_URL}
          token={tokenAtual}
          dataReferencia={dataReferencia}
          pagina="inicio"
        />
      </View>
    </VisualContext.Provider>
  );
}

/* ───────────────────────── ESTILOS (gerados a partir da paleta do tema) ───────────────────────── */
function criarEstilos(P: Paleta) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: P.fundoBase },
    loadingScreen: { alignItems: 'center', justifyContent: 'center' },
    // No computador o conteúdo fica centralizado com largura máxima (no celular não muda nada).
    scrollContent: { paddingHorizontal: 22, paddingTop: 58, paddingBottom: 48, width: '100%', maxWidth: 960, alignSelf: 'center' },

    cartao: {
      borderRadius: 28,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
      backgroundColor: P.cartaoFundo,
      overflow: 'hidden',
      ...(P.escuro
        ? {}
        : { shadowColor: '#000000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 2 }),
    },

    /* Detalhes coloridos (só no tema colorido) */
    faixa: { position: 'absolute', top: 0, left: 0, right: 0, height: 3 },

    /* Botão do consultor financeiro (chat) */
    botaoConsultor: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 52,
      paddingLeft: 8,
      paddingRight: 16,
      marginBottom: 22,
      borderRadius: 26,
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
      overflow: 'hidden',
    },
    botaoConsultorIcone: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: P.primariaFundo },
    botaoConsultorTexto: { flex: 1, fontFamily: 'PlusJakartaSemiBold', fontSize: 14, color: P.textoSuave },

    /* Topo */
    topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    topoTextos: { flex: 1, minWidth: 0 },
    saudacao: { fontFamily: 'PlusJakartaMedium', fontSize: 14, color: P.textoSuave },
    nomeUsuario: { fontFamily: 'PlusJakartaBold', fontSize: 22, color: P.texto, marginTop: 2 },
    seletorData: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 44,
      paddingHorizontal: 18,
      borderRadius: 22,
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
    },
    seletorDataTexto: { fontFamily: 'PlusJakartaMedium', fontSize: 14, color: P.texto },

    /* Saldo */
    hero: { alignItems: 'center', marginTop: 44 },
    heroRotuloLinha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    heroRotulo: { fontFamily: 'PlusJakartaMedium', fontSize: 15, color: P.textoSuave },
    heroValor: { fontFamily: P.fonteNumero, fontSize: 54, color: P.texto, marginTop: 6, maxWidth: '100%' },
    heroStatus: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
    heroStatusTexto: { fontFamily: 'PlusJakartaSemiBold', fontSize: 14 },
    heroBarra: { width: 56, height: 3, borderRadius: 2, marginTop: 14, overflow: 'hidden' },

    /* Anel */
    anelArea: { alignItems: 'center', marginTop: 16 },
    anelCentro: { position: 'absolute', alignItems: 'center', justifyContent: 'center', width: 130 },
    anelTitulo: { fontFamily: P.fonteNumero, fontSize: 46, color: P.texto },
    anelTexto: { fontFamily: 'PlusJakartaMedium', fontSize: 13, color: P.textoSuave, marginTop: 2 },

    /* Entradas | Gastos */
    resumo: { flexDirection: 'row', alignItems: 'stretch', marginTop: 12, paddingVertical: 20, paddingHorizontal: 8 },
    resumoColuna: { flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 8 },
    resumoDivisor: { width: StyleSheet.hairlineWidth, backgroundColor: P.divisor, marginVertical: 4 },
    resumoRotulo: { fontFamily: 'PlusJakartaMedium', fontSize: 13, color: P.textoSuave },
    resumoValor: { fontFamily: 'PlusJakartaSemiBold', fontSize: 20, color: P.texto, marginTop: 6, maxWidth: '100%' },
    variacao: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
    variacaoTexto: { fontFamily: 'PlusJakartaSemiBold', fontSize: 13 },
    legendaResumo: { fontFamily: 'PlusJakartaMedium', fontSize: 12, color: P.textoFraco, textAlign: 'center', marginTop: 10 },

    /* Ações */
    gradeAcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 28 },
    acao: {
      flexGrow: 1,
      flexBasis: '45%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      minHeight: 56,
      paddingHorizontal: 12,
      borderRadius: 28,
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
      overflow: 'hidden',
    },
    acaoTexto: { fontFamily: 'PlusJakartaSemiBold', fontSize: 14, color: P.texto },

    /* Recentes */
    secaoCabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 32, marginBottom: 12 },
    secaoTitulo: { fontFamily: 'PlusJakartaBold', fontSize: 18, color: P.texto },
    verTodas: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    verTodasTexto: { fontFamily: 'PlusJakartaSemiBold', fontSize: 14, color: P.primaria },
    listaCartao: { paddingHorizontal: 18, paddingVertical: 4 },
    linhaMov: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 12 },
    linhaMovBorda: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: P.divisor },
    movIcone: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    movInfo: { flex: 1, minWidth: 0 },
    movNome: { fontFamily: 'PlusJakartaSemiBold', fontSize: 15, color: P.texto },
    movData: { fontFamily: 'PlusJakartaMedium', fontSize: 12, color: P.textoSuave, marginTop: 2 },
    movValor: { maxWidth: '40%', fontFamily: 'PlusJakartaBold', fontSize: 15, textAlign: 'right' },

    /* Estados vazios / erro */
    estadoContainer: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 20 },
    estadoTitulo: { fontFamily: 'PlusJakartaBold', color: P.texto, fontSize: 15 },
    estadoTexto: { fontFamily: 'PlusJakartaMedium', color: P.textoSuave, fontSize: 13, textAlign: 'center', paddingHorizontal: 20 },
    botaoTentar: { marginTop: 4, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 18, backgroundColor: P.primariaFundo },
    botaoTentarTexto: { fontFamily: 'PlusJakartaBold', fontSize: 13, color: P.primaria },
  });
}