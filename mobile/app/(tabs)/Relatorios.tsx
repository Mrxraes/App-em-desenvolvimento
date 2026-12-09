import { API_BASE_URL as API_URL } from '@/constants/api';
import { useData } from "@/context/DataContext";
import { useTheme } from "@/context/ThemeContext";
import type { Tema } from "@/context/ThemeContext";
import BotaoAssistente from "@/components/design/BotaoAssistente";
import CirculoAnimado from "@/components/design/CirculoAnimado";
import { usePaleta } from "@/components/design/paleta";
import { FONTE, LARGURA_CONTEUDO } from "@/components/design/tokens";
import { corAPagar, ICONE_A_PAGAR, ROTULO_A_PAGAR } from "@/components/design/aPagar";
import { corAReceber, ICONE_A_RECEBER, ROTULO_A_RECEBER } from "@/components/design/aReceber";
import { useAssistente } from "@/context/AssistenteContext";
import { useLayout, type TipoLayout } from "@/hooks/use-layout";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import {
    ReactNode,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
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
} from "react-native";
import Svg, {
    Circle,
    Defs,
    Line,
    LinearGradient,
    Path,
    RadialGradient,
    Rect,
    Stop,
    Text as SvgText,
} from "react-native-svg";
import SeletorData from "@/components/SeletorData";
import { useFonts } from "@expo-google-fonts/poppins";
import * as Armazenamento from "@/services/armazenamento";
import IconeCategoria from "@/components/IconeCategoria";
import { corDoGrupo, iconeDoGrupo, type NomeIcone } from "@/services/categorias";

/* ───────────────────────── TIPOS ───────────────────────── */
type MovimentoEvolucao = {
    nome: string;
    dataRegistro: string | number[];
    tipo: string;
    valor: string | number | null;
    obs: string;
};

type EvolucaoMensalDados = {
    entradas: MovimentoEvolucao[];
    saidas: MovimentoEvolucao[]; // gastos + investimentos (compatibilidade)
    investimentos?: MovimentoEvolucao[]; // só os aportes
};

type LinhaEvolucao = {
    mes: string;
    entradas: number;
    gastos: number; // sem investimentos
    investido: number;
    saidas: number; // gastos + investido
    saldo: number; // resultado do mês: entradas − gastos − investido
    // Saldo da conta no fim do mês: o que sobrou do mês anterior + resultado do mês
    sobrouMesAnterior: number;
    saldoFinal: number;
};

/** Total de uma categoria no período (POST /api/resumoCategorias). */
type ItemCategoria = {
    movimento: "ENTRADA" | "GASTO" | "INVESTIMENTO";
    natureza: "FIXA" | "VARIAVEL" | null;
    codigo: string;
    nome: string;
    icone: string;
    total: number | string;
};

/** Aplicado × rendido por tipo de investimento. */
type Desempenho = {
    codigo: string;
    nome: string;
    icone: string;
    aportado: number | string;
    rendido: number | string;
    rentabilidadePercentual: number | string | null;
};

/** Data vinda do back-end: "2026-11-10" ou [2026, 11, 10]. */
type DataServidor = string | number[] | null;

/** Um aporte com a sua projeção (POST /api/aportesPorTipo). */
type AporteDetalhe = {
    id: number;
    nome: string;
    valor: number | string;
    dataRegistro: DataServidor;
    taxaPercentual: number | string | null;
    periodoTaxa: "MES" | "ANO" | null;
    origemTaxa: "USUARIO" | "REFERENCIA" | null;
    prazoInformado: boolean;
    projecao: {
        valorAplicado: number | string;
        valorFinal: number | string;
        rendimento: number | string;
        prazoMeses: number;
    } | null;
    dataFimProjecao: DataServidor;
};

/** Todos os aportes somados numa mesma data final (hoje + meses). */
type ProjecaoConjunta = {
    meses: number;
    dataFim: DataServidor;
    // Pela taxa de cada aporte (nulos se nenhum aporte tem taxa)
    valorAplicado: number | string | null;
    valorFinal: number | string | null;
    rendimento: number | string | null;
    aportesConsiderados: number;
    aportesSemTaxa: number;
    // Todos os aportes juntos a 100% do CDI (nulos sem CDI)
    valorAplicadoTotal: number | string;
    valorFinalCdi: number | string | null;
    rendimentoCdi: number | string | null;
};

type EstadoAportes = {
    carregando: boolean;
    erro: string;
    lista: AporteDetalhe[];
    conjuntas: ProjecaoConjunta[];
    taxaCdiAnual: number | string | null;
    dataCdi: DataServidor;
};

const ESTADO_APORTES_VAZIO: Omit<EstadoAportes, "carregando" | "erro"> = {
    lista: [],
    conjuntas: [],
    taxaCdiAnual: null,
    dataCdi: null,
};

type ResumoCategorias = {
    totalEntradas: number | string;
    totalGastos: number | string;
    totalInvestido: number | string;
    saldo: number | string;
    categorias: ItemCategoria[];
    desempenhoMes: Desempenho[];
    desempenhoTotal: Desempenho[];
    // Despesas futuras do mês (de amanhã até o fim), calculadas no back-end. Não fazem parte de totalGastos.
    totalAPagar?: number | string;
    // Entradas futuras do mês (de amanhã até o fim), já separadas pelo back-end
    totalAReceber?: number | string;
};

type ModoVisao = "tabela" | "linhas" | "barras" | "saldo";

type TomInsight = "bom" | "alerta" | "ruim" | "neutro";

type Insight = {
    id: string;
    icone: keyof typeof Ionicons.glyphMap;
    tom: TomInsight;
    titulo: string;
    texto: string;
    destaque?: string;
};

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

/** Cores extras que só o tema "colorido" (RainbowColors) possui. */
type Espectro = {
    violet: string;
    cyan: string;
    emerald: string;
    amber: string;
    coral: string;
    pink: string;
};


const MESES_ABREV = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const MESES_LONGO = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

const MODOS_VISAO: { id: ModoVisao; rotulo: string; icone: keyof typeof Ionicons.glyphMap }[] = [
    { id: "tabela", rotulo: "Tabela", icone: "grid-outline" },
    { id: "linhas", rotulo: "Linhas", icone: "trending-up-outline" },
    { id: "barras", rotulo: "Barras", icone: "bar-chart-outline" },
    { id: "saldo", rotulo: "Resultado", icone: "pulse-outline" },
];

const CHAVE_VISAO = "visaoEvolucao";

/** Mês (0-11) lido direto do texto/array, sem new Date(), para não sofrer deslocamento de fuso. */
function mesDoRegistro(dataRegistro: string | number[]): number {
    if (Array.isArray(dataRegistro)) return Number(dataRegistro[1]) - 1;
    return Number(String(dataRegistro).substring(5, 7)) - 1;
}

/* ───────────────────────── FORMATAÇÕES ───────────────────────── */
function formatarData(date: Date): string {
    const month = date.toLocaleDateString("pt-br", { month: "long" });
    return month.charAt(0).toUpperCase() + month.slice(1) + " " + date.getFullYear();
}

function formatarDinheiro(valor: string | number | null | undefined): string {
    const numero = Number(valor ?? 0);
    return (Number.isFinite(numero) ? numero : 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

/** "2026-11-10" ou [2026, 11, 10] → Date local (sem fuso). */
function dataDoServidor(valor: DataServidor): Date | null {
    if (!valor) return null;
    const [a, m, d] = Array.isArray(valor) ? valor : String(valor).slice(0, 10).split("-").map(Number);
    if (!a || !m || !d) return null;
    return new Date(a, m - 1, d);
}

/** Date → "10/11/2026" */
function formatarDataCurta(data: Date | null): string {
    return data ? data.toLocaleDateString("pt-BR") : "—";
}

/** 1.5 → "1,50" */
function formatarTaxa(valor: number | string | null): string {
    return Number(valor ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 1.250 → "1,3 mil" · 2.000.000 → "2 mi" */
function compacto(n: number): string {
    const a = Math.abs(n);
    const sinal = n < 0 ? "-" : "";
    const limpar = (s: string) => s.replace(",0", "");
    if (a >= 1_000_000) return `${sinal}${limpar((a / 1_000_000).toFixed(1).replace(".", ","))} mi`;
    if (a >= 1000) {
        return `${sinal}${limpar((a / 1000).toFixed(a >= 10000 ? 0 : 1).replace(".", ","))} mil`;
    }
    return `${sinal}${Math.round(a)}`;
}

/** Arredonda para cima até um número "redondo": 1, 2, 2.5, 5 ou 10 × 10^k. */
function passoBonito(v: number): number {
    if (v <= 0) return 1;
    const exp = Math.pow(10, Math.floor(Math.log10(v)));
    const f = v / exp;
    const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return nf * exp;
}

/** Curva suave que passa por todos os pontos, sem "estourar" acima ou abaixo deles. */
function caminhoSuave(pts: { x: number; y: number }[]): string {
    if (pts.length === 0) return "";
    let d = `M${pts[0].x},${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const cx = (a.x + b.x) / 2;
        d += ` C${cx},${a.y} ${cx},${b.y} ${b.x},${b.y}`;
    }
    return d;
}

/* ───────────────────────── VALIDAÇÃO DO TEMA ───────────────────────── */
const TEMAS_VALIDOS: Tema[] = ["claro", "escuro", "colorido"];

/** Ausente, nulo ou inválido → "escuro". */
function validarTema(tema: unknown): Tema {
    return TEMAS_VALIDOS.includes(tema as Tema) ? (tema as Tema) : "escuro";
}

/* ───────────────────────── UTILITÁRIOS DE COR ───────────────────────── */
function paraRgb(cor: string): [number, number, number] | null {
    const c = (cor ?? "").trim();
    if (c.startsWith("#")) {
        let h = c.slice(1);
        if (h.length === 3 || h.length === 4) {
            h = h.split("").map((x) => x + x).join("");
        }
        if (h.length >= 6) {
            const n = parseInt(h.slice(0, 6), 16);
            if (!Number.isNaN(n)) {
                return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
            }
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

function misturar(a: string, b: string, t: number): string {
    const ra = paraRgb(a);
    const rb = paraRgb(b);
    if (!ra || !rb) return a;
    const m = ra.map((v, i) => Math.round(v + (rb[i] - v) * t));
    return `rgb(${m[0]},${m[1]},${m[2]})`;
}

function garantirContraste(
    cor: string,
    fundos: string[],
    minimo: number,
    referencia: string
): string {
    const ok = (c: string) => fundos.every((f) => contraste(c, f) >= minimo);
    if (ok(cor)) return cor;
    for (let t = 0.15; t <= 1.0001; t += 0.15) {
        const candidata = misturar(cor, referencia, t);
        if (ok(candidata)) return candidata;
    }
    return referencia;
}

/* ───────────────────────── PALETA DERIVADA DO TEMA ───────────────────────── */
const CORES_PADRAO: CoresTema = {
    primary: "#6366F1",
    primaryDark: "#4F46E5",
    background: "#0B0A1A",
    surface: "#15132B",
    text: "#FFFFFF",
    textSecondary: "#A8A4C8",
    border: "#2A2745",
    success: "#34D399",
    error: "#F87171",
};

const ESPECTRO_PADRAO: Espectro = {
    violet: "#8B5CF6",
    cyan: "#06B6D4",
    emerald: "#10B981",
    amber: "#F59E0B",
    coral: "#F43F5E",
    pink: "#EC4899",
};

function normalizarCores(bruto: Partial<CoresTema> | undefined): CoresTema {
    const resultado: CoresTema = { ...CORES_PADRAO };
    (Object.keys(CORES_PADRAO) as (keyof CoresTema)[]).forEach((chave) => {
        const valor = bruto?.[chave];
        if (typeof valor === "string" && paraRgb(valor)) {
            resultado[chave] = valor;
        } else if (__DEV__) {
            console.warn(
                `[Relatorios] Cor "${chave}" ausente ou em formato não suportado. Usando valor padrão.`
            );
        }
    });
    return resultado;
}

/**
 * Mesma lógica da Home e de Transações: o NOME do tema decide a identidade
 * (no 'colorido' entram as cores extras) e a luminância decide a legibilidade.
 */
function criarPaleta(bruto: CoresTema & Partial<Espectro> & { warning?: string }, tema: Tema) {
    const base = normalizarCores(bruto);
    const fundo = base.background;
    const escuro = luminanciaRelativa(base.text) > luminanciaRelativa(fundo);
    const colorido = tema === "colorido";

    const fundosDeTexto = escuro ? [fundo] : [fundo, base.surface];

    const texto =
        contraste(base.text, fundo) >= 4.5
            ? base.text
            : contraste("#FFFFFF", fundo) >= contraste("#000000", fundo)
              ? "#FFFFFF"
              : "#000000";

    const textoSuave = garantirContraste(base.textSecondary, fundosDeTexto, 4.5, texto);
    const textoFraco = garantirContraste(base.textSecondary, fundosDeTexto, 3.2, texto);
    const primaria = garantirContraste(base.primary, fundosDeTexto, 3, texto);
    const verde = garantirContraste(base.success, fundosDeTexto, 3, texto);
    const vermelho = garantirContraste(base.error, fundosDeTexto, 3, texto);
    // Amarelo de "atenção" vem do tema (Colors.warning) e é usado como está, sem misturar
    // com o texto (a mistura deixava o tom apagado nos temas claros).
    const alertaTema = typeof bruto?.warning === "string" && paraRgb(bruto.warning) ? bruto.warning : null;
    const amarelo = alertaTema ?? "#FBBF24";

    const cores = {} as Espectro;
    (Object.keys(ESPECTRO_PADRAO) as (keyof Espectro)[]).forEach((chave) => {
        const valor = bruto?.[chave];
        const valida = typeof valor === "string" && paraRgb(valor) ? valor : null;
        if (colorido && !valida && __DEV__) {
            console.warn(`[Relatorios] Tema colorido sem a cor "${chave}". Usando valor padrão.`);
        }
        cores[chave] = garantirContraste(valida ?? ESPECTRO_PADRAO[chave], fundosDeTexto, 2.4, texto);
    });

    const ajustar = (cor: string) => garantirContraste(cor, fundosDeTexto, 3, texto);

    const corBrilho = contraste(primaria, fundo) >= 1.6 ? primaria : texto;

    const blobs = colorido
        ? [
              { cor: cores.violet, cx: "58%", cy: "22%", rx: "80%", ry: "38%", op: 0.26 },
              { cor: cores.cyan, cx: "0%", cy: "44%", rx: "62%", ry: "28%", op: 0.18 },
              { cor: cores.pink, cx: "100%", cy: "12%", rx: "58%", ry: "26%", op: 0.18 },
          ]
        : [
              { cor: corBrilho, cx: "58%", cy: "30%", rx: "80%", ry: "46%", op: escuro ? 0.5 : 0.1 },
              { cor: corBrilho, cx: "8%", cy: "6%", rx: "60%", ry: "28%", op: escuro ? 0.3 : 0.06 },
          ];

    const bordaClara = contraste(base.border, base.surface) >= 1.1 ? base.border : comAlfa(texto, 0.14);

    const categoriasEntrada = colorido
        ? [cores.emerald, cores.cyan, cores.violet]
        : [verde, ajustar("#1476FD"), ajustar("#6C35F3")];

    const categoriasSaida = colorido
        ? [cores.coral, cores.amber, cores.pink]
        : [vermelho, ajustar("#FA982F"), ajustar("#7D47D7")];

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
        vermelho,
        vermelhoFundo: comAlfa(vermelho, 0.14),
        amarelo,

        // Cores semânticas usadas na evolução e nos insights.
        corEntrada: colorido ? cores.emerald : verde,
        corSaida: colorido ? cores.coral : vermelho,
        corSaldo: colorido ? cores.violet : primaria,
        corNeutra: colorido ? cores.cyan : primaria,

        cores,
        blobs,
        corBrilho,
        corPeriodo: colorido ? cores.cyan : primaria,

        categoriasEntrada,
        categoriasSaida,

        // Degradês discretos usados só no tema colorido.
        mesclaEspectro: [cores.violet, cores.cyan, cores.emerald, cores.amber, cores.coral, cores.pink],
        mesclaEntradas: [cores.emerald, cores.cyan, cores.violet],
        mesclaSaidas: [cores.coral, cores.amber, cores.pink],

        fonteNumero:
            escuro && contraste(texto, fundo) >= 7 ? "PlusJakartaExtraLight" : "PlusJakartaMedium",
    };
}

type Paleta = ReturnType<typeof criarPaleta>;
type Estilos = ReturnType<typeof criarEstilos>;

/* ───────────────────────── INSIGHTS ───────────────────────── */
type EntradaInsights = {
    linhas: LinhaEvolucao[];
    movSaidas: MovimentoEvolucao[];
    resumo: ResumoCategorias | null;
    investimentoAnterior: number;
};

const numero = (v: string | number | null | undefined) => {
    const n = Number(v ?? 0);
    return Number.isFinite(n) ? n : 0;
};

const pct = (parte: number, total: number) => (total > 0 ? (parte / total) * 100 : 0);

/**
 * Gera os insights em ordem de importância.
 * - Mês a mês: evolução (mês cheio), já separando gastos e investimentos.
 * - Categorias e investimentos: resumo do período selecionado (/api/resumoCategorias).
 */
function gerarInsights(p: EntradaInsights): Insight[] {
    const lista: Insight[] = [];
    const { linhas } = p;
    if (linhas.length === 0) return lista;

    const i = linhas.length - 1;
    const atual = linhas[i];
    const anterior = i > 0 ? linhas[i - 1] : null;
    const mes = MESES_LONGO[i];
    const mesAnterior = MESES_LONGO[(i + 11) % 12];
    const temMovimento = (l: LinhaEvolucao) => l.entradas !== 0 || l.saidas !== 0;

    const cats = p.resumo?.categorias ?? [];
    const entradasCat = cats.filter((c) => c.movimento === "ENTRADA" && numero(c.total) > 0);
    const gastosCat = cats.filter((c) => c.movimento === "GASTO" && numero(c.total) > 0);
    const totalEntradas = numero(p.resumo?.totalEntradas);
    const totalGastos = numero(p.resumo?.totalGastos);
    const totalInvestido = numero(p.resumo?.totalInvestido);

    /* 1. Saldo do mês (entradas − gastos − investido) */
    if (temMovimento(atual)) {
        if (atual.saldo > 0) {
            lista.push({
                id: "saldo",
                icone: "wallet-outline",
                tom: "bom",
                titulo: `${mes} está no azul`,
                texto: atual.investido > 0
                    ? "Mesmo depois de gastar e investir, ainda sobrou dinheiro."
                    : "Você gastou menos do que recebeu neste mês.",
                destaque: `+ ${formatarDinheiro(atual.saldo)}`,
            });
        } else if (atual.saldo < 0) {
            const soInvestimento = atual.entradas - atual.gastos >= 0;
            lista.push({
                id: "saldo",
                icone: "alert-circle-outline",
                tom: soInvestimento ? "alerta" : "ruim",
                titulo: `${mes} está no vermelho`,
                texto: soInvestimento
                    ? "Seus gastos couberam na renda, mas você investiu mais do que sobrou."
                    : "Você gastou mais do que recebeu neste mês.",
                destaque: `- ${formatarDinheiro(Math.abs(atual.saldo))}`,
            });
        } else {
            lista.push({
                id: "saldo",
                icone: "swap-vertical-outline",
                tom: "neutro",
                titulo: "Mês equilibrado",
                texto: "Tudo o que entrou foi gasto ou investido.",
            });
        }
    }

    /* 2. Quanto da renda foi guardado ou investido */
    if (atual.entradas > 0 && atual.entradas - atual.gastos > 0) {
        const taxa = pct(atual.entradas - atual.gastos, atual.entradas);
        lista.push({
            id: "poupanca",
            icone: "leaf-outline",
            tom: taxa >= 20 ? "bom" : "neutro",
            titulo: taxa >= 20 ? "Ótima taxa de poupança" : "Quanto você guardou",
            texto:
                taxa >= 20
                    ? "Você guardou ou investiu uma boa parte do que recebeu."
                    : "Uma meta comum é guardar ou investir 20% da renda.",
            destaque: `${taxa.toFixed(0)}%`,
        });
    }

    /* 3. Gastos (sem investimentos) x mês anterior */
    if (anterior && anterior.gastos > 0) {
        const variacao = ((atual.gastos - anterior.gastos) / anterior.gastos) * 100;
        if (Math.abs(variacao) < 1) {
            lista.push({
                id: "gastos-mes",
                icone: "remove-outline",
                tom: "neutro",
                titulo: "Gastos estáveis",
                texto: `Seus gastos ficaram iguais aos de ${mesAnterior}.`,
            });
        } else {
            lista.push({
                id: "gastos-mes",
                icone: variacao > 0 ? "trending-up" : "trending-down",
                tom: variacao > 0 ? "alerta" : "bom",
                titulo: variacao > 0 ? "Seus gastos subiram" : "Seus gastos diminuíram",
                texto: `Em comparação com ${mesAnterior} (investimentos não entram nessa conta).`,
                destaque: `${variacao > 0 ? "+" : ""}${variacao.toFixed(0)}%`,
            });
        }
    }

    /* 4. Maior categoria de gasto */
    if (gastosCat.length > 0 && totalGastos > 0) {
        const maior = gastosCat.reduce((a, b) => (numero(b.total) > numero(a.total) ? b : a));
        const parte = pct(numero(maior.total), totalGastos);
        const ehOutros = maior.codigo.startsWith("OUTROS");
        lista.push({
            id: "cat-gasto",
            icone: (maior.icone as keyof typeof Ionicons.glyphMap) || "pie-chart-outline",
            tom: parte >= 40 && !ehOutros ? "alerta" : "neutro",
            titulo: ehOutros
                ? "Boa parte dos gastos está em “Outros”"
                : `${maior.nome} é seu maior gasto`,
            texto: ehOutros
                ? "Classifique esses gastos em categorias para entender melhor para onde vai seu dinheiro."
                : parte >= 40
                    ? `Representa quase metade dos seus gastos. ${maior.natureza === "VARIAVEL" ? "Como é variável, dá para ajustar." : "Vale revisar esse custo fixo."}`
                    : "É a categoria que mais pesa nos seus gastos deste período.",
            destaque: `${parte.toFixed(0)}%`,
        });
    }

    /* 5. Gastos fixos x renda (regra 50/30/20) */
    const fixos = gastosCat.filter((c) => c.natureza === "FIXA").reduce((s, c) => s + numero(c.total), 0);
    if (fixos > 0 && totalEntradas > 0) {
        const parte = pct(fixos, totalEntradas);
        if (parte > 50) {
            lista.push({
                id: "fixos-renda",
                icone: "calendar-outline",
                tom: "alerta",
                titulo: "Gastos fixos pesam na renda",
                texto: "Uma referência saudável é manter os gastos fixos em até 50% do que você recebe.",
                destaque: `${parte.toFixed(0)}%`,
            });
        } else if (parte <= 35) {
            lista.push({
                id: "fixos-renda",
                icone: "calendar-outline",
                tom: "bom",
                titulo: "Gastos fixos sob controle",
                texto: "Seus compromissos fixos ocupam uma parte confortável da sua renda.",
                destaque: `${parte.toFixed(0)}%`,
            });
        }
    }

    /* 6. Principal fonte de renda (e concentração) */
    if (entradasCat.length > 0 && totalEntradas > 0) {
        const maior = entradasCat.reduce((a, b) => (numero(b.total) > numero(a.total) ? b : a));
        const parte = pct(numero(maior.total), totalEntradas);
        lista.push({
            id: "fonte-renda",
            icone: (maior.icone as keyof typeof Ionicons.glyphMap) || "cash-outline",
            tom: "neutro",
            titulo: `Principal fonte de renda: ${maior.nome}`,
            texto: parte >= 85 && entradasCat.length === 1
                ? "Quase toda a sua renda vem de uma só fonte. Ter outras fontes deixa suas finanças mais seguras."
                : "É quem mais pesa nas suas entradas deste período.",
            destaque: `${parte.toFixed(0)}%`,
        });
    }

    /* 7. Quanto da renda foi investido */
    if (totalInvestido > 0 && totalEntradas > 0) {
        const parte = pct(totalInvestido, totalEntradas);
        lista.push({
            id: "invest-renda",
            icone: "rocket-outline",
            tom: parte >= 10 ? "bom" : "neutro",
            titulo: parte >= 10 ? "Você está investindo bem" : "Parte da renda foi investida",
            texto: parte >= 10
                ? "Investir 10% ou mais da renda ajuda a construir patrimônio."
                : "Aumentar aos poucos o quanto você investe faz diferença no longo prazo.",
            destaque: `${parte.toFixed(0)}%`,
        });
    }

    /* 8. Investimentos x mês anterior */
    const investAnt = p.investimentoAnterior;
    if (totalInvestido === 0 && investAnt > 0) {
        lista.push({
            id: "invest",
            icone: "analytics-outline",
            tom: "alerta",
            titulo: "Você não investiu neste período",
            texto: `Em ${mesAnterior} você investiu ${formatarDinheiro(investAnt)}.`,
        });
    } else if (investAnt === 0 && totalInvestido > 0) {
        lista.push({
            id: "invest",
            icone: "analytics-outline",
            tom: "bom",
            titulo: "Você voltou a investir",
            texto: `Você investiu ${formatarDinheiro(totalInvestido)} neste período.`,
        });
    } else if (totalInvestido > 0 && investAnt > 0) {
        const dif = ((totalInvestido - investAnt) / investAnt) * 100;
        if (Math.abs(dif) >= 1) {
            lista.push({
                id: "invest",
                icone: "analytics-outline",
                tom: dif > 0 ? "bom" : "alerta",
                titulo: dif > 0 ? "Você investiu mais" : "Você investiu menos",
                texto: `Em comparação com ${mesAnterior}.`,
                destaque: `${dif > 0 ? "+" : ""}${dif.toFixed(0)}%`,
            });
        }
    }

    /* 9. Rendimentos: o que rendeu e qual investimento rende mais */
    const rendidoMes = (p.resumo?.desempenhoMes ?? []).reduce((s, d) => s + numero(d.rendido), 0);
    if (rendidoMes > 0) {
        lista.push({
            id: "rendeu",
            icone: "trending-up-outline",
            tom: "bom",
            titulo: "Seus investimentos renderam",
            texto: "Valor que entrou na sua conta vindo de investimentos neste período.",
            destaque: `+ ${formatarDinheiro(rendidoMes)}`,
        });
    }

    const comRentabilidade = (p.resumo?.desempenhoTotal ?? []).filter(
        (d) => d.rentabilidadePercentual !== null && numero(d.rentabilidadePercentual) > 0
    );
    if (comRentabilidade.length > 0) {
        const melhor = comRentabilidade.reduce((a, b) =>
            numero(b.rentabilidadePercentual) > numero(a.rentabilidadePercentual) ? b : a
        );
        lista.push({
            id: "melhor-invest",
            icone: (melhor.icone as keyof typeof Ionicons.glyphMap) || "trophy-outline",
            tom: "bom",
            titulo: `${melhor.nome} é o que mais rende`,
            texto: `Rendeu ${formatarDinheiro(melhor.rendido)} sobre ${formatarDinheiro(melhor.aportado)} aplicados, desde o início.`,
            destaque: `+${numero(melhor.rentabilidadePercentual).toFixed(1).replace(".", ",")}%`,
        });
    } else if (totalInvestido > 0 || (p.resumo?.desempenhoTotal ?? []).some((d) => numero(d.aportado) > 0)) {
        lista.push({
            id: "dica-rendimento",
            icone: "sparkles-outline",
            tom: "neutro",
            titulo: "Descubra qual investimento rende mais",
            texto: "Quando um investimento render, lance uma Receita em “Rendimentos de Investimentos” dizendo qual rendeu. O Saldin compara para você.",
        });
    }

    /* 10. Gastos x média dos meses anteriores */
    const anteriores = linhas.slice(0, i).filter((l) => l.gastos > 0);
    if (anteriores.length >= 2 && atual.gastos > 0) {
        const media = anteriores.reduce((s, l) => s + l.gastos, 0) / anteriores.length;
        const dif = ((atual.gastos - media) / media) * 100;
        if (Math.abs(dif) >= 10) {
            lista.push({
                id: "media",
                icone: "speedometer-outline",
                tom: dif > 0 ? "alerta" : "bom",
                titulo: dif > 0 ? "Gastos acima da sua média" : "Gastos abaixo da sua média",
                texto: `Você costuma gastar ${formatarDinheiro(media)} por mês.`,
                destaque: `${dif > 0 ? "+" : ""}${dif.toFixed(0)}%`,
            });
        }
    }

    /* 11. Entradas x mês anterior */
    if (anterior && anterior.entradas > 0) {
        const variacao = ((atual.entradas - anterior.entradas) / anterior.entradas) * 100;
        if (Math.abs(variacao) >= 1) {
            lista.push({
                id: "entradas-mes",
                icone: variacao > 0 ? "arrow-up-circle-outline" : "arrow-down-circle-outline",
                tom: variacao > 0 ? "bom" : "alerta",
                titulo: variacao > 0 ? "Você recebeu mais" : "Você recebeu menos",
                texto: `Suas entradas em comparação com ${mesAnterior}.`,
                destaque: `${variacao > 0 ? "+" : ""}${variacao.toFixed(0)}%`,
            });
        }
    }

    /* 12. Maior gasto individual do mês (sem investimentos) */
    const gastosDoMes = p.movSaidas.filter(
        (m) =>
            mesDoRegistro(m.dataRegistro) === i &&
            Number(m.valor ?? 0) > 0 &&
            !String(m.tipo ?? "").toUpperCase().startsWith("INVESTIMENTO")
    );
    if (gastosDoMes.length > 0 && atual.gastos > 0) {
        const maior = gastosDoMes.reduce((a, b) => (Number(b.valor) > Number(a.valor) ? b : a));
        lista.push({
            id: "maior-gasto",
            icone: "receipt-outline",
            tom: "neutro",
            titulo: `Maior gasto: ${maior.nome || "Saída"}`,
            texto: `Representa ${pct(Number(maior.valor), atual.gastos).toFixed(0)}% dos seus gastos do mês.`,
            destaque: formatarDinheiro(maior.valor),
        });
    }

    /* 13. Melhor mês do ano */
    const comMovimento = linhas.map((l, idx) => ({ l, idx })).filter((x) => temMovimento(x.l));
    if (comMovimento.length >= 2) {
        const melhor = comMovimento.reduce((a, b) => (b.l.saldo > a.l.saldo ? b : a));
        if (melhor.l.saldo > 0) {
            lista.push({
                id: "melhor-mes",
                icone: "medal-outline",
                tom: melhor.idx === i ? "bom" : "neutro",
                titulo: melhor.idx === i ? "Seu melhor mês do ano" : `Seu melhor mês foi ${MESES_LONGO[melhor.idx]}`,
                texto: melhor.idx === i
                    ? "Nenhum outro mês teve saldo maior até agora."
                    : "É o mês com o maior saldo do ano até agora.",
                destaque: formatarDinheiro(melhor.l.saldo),
            });
        }
    }

    /* 14. Sequência no azul */
    let sequencia = 0;
    for (let k = i; k >= 0; k--) {
        if (temMovimento(linhas[k]) && linhas[k].saldo > 0) sequencia += 1;
        else break;
    }
    if (sequencia >= 2) {
        lista.push({
            id: "sequencia",
            icone: "flame-outline",
            tom: "bom",
            titulo: `${sequencia} meses seguidos no azul`,
            texto: `De ${MESES_LONGO[i - sequencia + 1]} a ${mes} sobrou dinheiro depois de gastar e investir.`,
        });
    }

    return lista;
}

/* ───────────────────────── COMPONENTES VISUAIS ───────────────────────── */
function FundoBrilho({ P }: { P: Paleta }) {
    const { width } = Dimensions.get("window");
    const respiro = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(respiro, { toValue: 1, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
                Animated.timing(respiro, { toValue: 0, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            ])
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
                            <RadialGradient key={i} id={`brilhoR${i}`} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry}>
                                <Stop offset="0" stopColor={b.cor} stopOpacity={b.op} />
                                <Stop offset="0.55" stopColor={b.cor} stopOpacity={b.op * 0.35} />
                                <Stop offset="1" stopColor={P.fundoBase} stopOpacity="0" />
                            </RadialGradient>
                        ))}
                    </Defs>
                    {P.blobs.map((_, i) => (
                        <Rect key={i} x={0} y={0} width={width} height={640} fill={`url(#brilhoR${i})`} />
                    ))}
                </Svg>
            </Animated.View>
        </View>
    );
}

function Cartao({
    children,
    style,
    estilos,
}: {
    children: ReactNode;
    style?: StyleProp<ViewStyle>;
    estilos: Estilos;
}) {
    return <View style={[estilos.cartao, style]}>{children}</View>;
}

/**
 * Degradê que preenche o elemento pai (que deve ter overflow: 'hidden' e borderRadius).
 * Só use quando P.colorido for verdadeiro. O `id` precisa ser único para cada degradê na tela.
 */
function Mescla({
    id,
    cores,
    opacidade = 1,
    direcao = "diagonal",
}: {
    id: string;
    cores: string[];
    opacidade?: number;
    direcao?: "horizontal" | "diagonal";
}) {
    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
                <Defs>
                    <LinearGradient id={id} x1="0" y1="0" x2="1" y2={direcao === "diagonal" ? "1" : "0"}>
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

/* ───────────────────────── ANEL DE LUZ POR CATEGORIAS ───────────────────────── */

/**
 * Gira um elemento do SVG em volta de (cx, cy).
 * - Celular: rotation + origin (como sempre foi).
 * - Web: o react-native-svg converte `origin` no atributo "transform-origin", que o React
 *   rejeita; então usamos o transform padrão do SVG, rotate(ângulo cx cy), que faz o mesmo giro.
 */
function girarEmVolta(angulo: number, cx: number, cy: number) {
    return Platform.OS === "web"
        ? { transform: `rotate(${angulo} ${cx} ${cy})` }
        : { rotation: angulo, origin: `${cx}, ${cy}` };
}

type Segmento = { nome: string; valor: number; cor: string };

/**
 * Mesmo anel luminoso da Home, mas dividido em trechos: um por categoria.
 * Na entrada (e a cada mudança de dados) uma faísca percorre o anel e desenha cada trecho.
 */
function AnelCategorias({
    segmentos,
    total,
    P,
    estilos,
    tamanho = 214,
    espessura = 14,
    mostrarCentro = true,
    compacto = false,
    centroTitulo,
    centroTexto,
}: {
    segmentos: Segmento[];
    total: number;
    P: Paleta;
    estilos: Estilos;
    tamanho?: number;
    espessura?: number;
    /** false: o anel externo da rosca dupla não desenha o texto central. */
    mostrarCentro?: boolean;
    /** Texto central menor (anel interno). */
    compacto?: boolean;
    /** Substitui o texto central padrão (maior categoria deste anel). */
    centroTitulo?: string;
    centroTexto?: string;
}) {
    const progresso = useRef(new Animated.Value(0)).current;

    const centro = tamanho / 2;
    const raio = (tamanho - espessura - 22) / 2; // sobra espaço para o brilho
    const circunferencia = 2 * Math.PI * raio;

    const validos = total > 0 ? segmentos.filter((s) => s.valor > 0) : [];
    const brutas = validos.map((s) => s.valor / total);
    const somaBruta = brutas.reduce((a, b) => a + b, 0);
    const fator = somaBruta > 1 ? 1 / somaBruta : 1; // nunca passa de uma volta
    const fracoes = brutas.map((f) => f * fator);
    const somaFr = fracoes.reduce((a, b) => a + b, 0);
    const temArco = somaFr > 0.001;

    // Com mais de um trecho, deixa uma frestinha visível entre eles.
    const folga = validos.length > 1 ? espessura + 3 : 0;

    let acumulado = 0;
    const pecas = validos.map((s, i) => {
        const inicioFr = acumulado;
        acumulado += fracoes[i];
        const comprimentoTotal = fracoes[i] * circunferencia;
        const comprimento = Math.max(comprimentoTotal - folga, 0.5);
        return {
            cor: s.cor,
            i,
            ini: somaFr > 0 ? inicioFr / somaFr : 0,
            fim: somaFr > 0 ? acumulado / somaFr : 1,
            comprimento,
            rotacao: -90 + inicioFr * 360 + ((folga / 2) / circunferencia) * 360,
        };
    });

    const corPonto = pecas.length > 0 ? pecas[pecas.length - 1].cor : P.primaria;
    const assinatura = pecas.map((p) => `${p.cor}:${p.comprimento.toFixed(1)}`).join("|");

    useEffect(() => {
        let ativo = true;

        AccessibilityInfo.isReduceMotionEnabled().then((reduzir) => {
            if (!ativo) return;
            progresso.stopAnimation();
            if (reduzir || !temArco) {
                progresso.setValue(1);
                return;
            }
            progresso.setValue(0);
            Animated.timing(progresso, {
                toValue: 1,
                duration: 1000,
                easing: Easing.bezier(0.2, 0.9, 0.1, 1),
                useNativeDriver: false, // strokeDashoffset não roda no driver nativo
            }).start();
        });

        return () => {
            ativo = false;
            progresso.stopAnimation();
        };
    }, [assinatura, temArco, progresso]);

    const deslocamento = (p: (typeof pecas)[number]) =>
        progresso.interpolate({
            inputRange: [p.ini, Math.max(p.fim, p.ini + 0.001)],
            outputRange: [p.comprimento, 0],
            extrapolate: "clamp",
        });
    const visivel = (p: (typeof pecas)[number]) =>
        progresso.interpolate({
            inputRange: [p.ini, p.ini + 0.01],
            outputRange: [0, 1],
            extrapolate: "clamp",
        });

    const giro = progresso.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${somaFr * 360}deg`] });
    const opacidadePonto = progresso.interpolate({
        inputRange: [0, 0.02, 0.85, 1],
        outputRange: [0, 1, 1, 0],
        extrapolate: "clamp",
    });
    const opacidadeBrilho = progresso.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 0.75] });
    const opacidadeCentro = progresso.interpolate({
        inputRange: [0.3, 0.9],
        outputRange: [0, 1],
        extrapolate: "clamp",
    });

    const intensidadeBrilho = P.escuro ? 0.3 : 0.16;

    // Texto do centro: a categoria que mais pesa.
    const maior = validos.length > 0 ? validos.reduce((a, b) => (b.valor > a.valor ? b : a)) : null;
    const pctMaior = maior ? (maior.valor / total) * 100 : 0;
    const titulo = centroTitulo ?? (maior ? (pctMaior > 0 && pctMaior < 1 ? "<1%" : `${Math.round(pctMaior)}%`) : "—");
    const texto = centroTexto ?? (maior ? maior.nome : "sem dados");

    return (
        <View
            style={{ width: tamanho, height: tamanho, alignItems: "center", justifyContent: "center" }}
            accessible
            accessibilityLabel={
                maior
                    ? validos
                          .map((s) => `${s.nome} ${Math.round((s.valor / total) * 100)}%`)
                          .join(", ")
                    : "Sem dados neste período"
            }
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
                                strokeLinecap="round"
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
                            strokeLinecap="round"
                            fill="none"
                            opacity={visivel(p)}
                            strokeDasharray={`${p.comprimento} ${circunferencia}`}
                            strokeDashoffset={deslocamento(p)}
                            {...girarEmVolta(p.rotacao, centro, centro)}
                        />
                    ))}
            </Svg>

            {/* ponto de luz: percorre o anel e some ao terminar */}
            {temArco && (
                <Animated.View
                    pointerEvents="none"
                    style={[StyleSheet.absoluteFill, { opacity: opacidadePonto, transform: [{ rotate: giro }] }]}
                >
                    <Svg width={tamanho} height={tamanho}>
                        <Circle cx={centro} cy={centro - raio} r={17} fill={corPonto} opacity={P.escuro ? 0.3 : 0.2} />
                        <Circle cx={centro} cy={centro - raio} r={8} fill="#FFFFFF" stroke={corPonto} strokeWidth={3} />
                    </Svg>
                </Animated.View>
            )}

            {mostrarCentro && (
                <Animated.View
                    style={[estilos.anelCentro, compacto && estilos.anelCentroCompacto, { opacity: temArco ? opacidadeCentro : 1 }]}
                >
                    <Text style={[estilos.anelTitulo, compacto && estilos.anelTituloCompacto]} numberOfLines={1} adjustsFontSizeToFit>
                        {titulo}
                    </Text>
                    <Text style={[estilos.anelTexto, compacto && estilos.anelTextoCompacto]} numberOfLines={2}>
                        {texto}
                    </Text>
                </Animated.View>
            )}
        </View>
    );
}

/* ───────────────────────── GRÁFICOS DA EVOLUÇÃO MENSAL ───────────────────────── */
function GraficoEvolucao({
    linhas,
    modo,
    selecionado,
    onSelecionar,
    P,
}: {
    linhas: LinhaEvolucao[];
    modo: Exclude<ModoVisao, "tabela">;
    selecionado: number;
    onSelecionar: (indice: number) => void;
    P: Paleta;
}) {
    const [largura, setLargura] = useState(0);

    const altura = 214;
    const pad = { t: 14, r: 8, b: 28, l: 46 };
    const n = linhas.length;

    const series: { chave: "saldo" | "entradas" | "gastos" | "investido"; cor: string; area: string }[] =
        modo === "saldo"
            ? [{ chave: "saldo", cor: P.corSaldo, area: "" }]
            : [
                  { chave: "entradas", cor: P.corEntrada, area: "url(#areaEntradas)" },
                  { chave: "gastos", cor: P.corSaida, area: "url(#areaSaidas)" },
                  { chave: "investido", cor: P.cores.violet, area: "url(#areaInvest)" },
              ];

    // Escala vertical com números "redondos".
    const valores = series.flatMap((s) => linhas.map((l) => l[s.chave]));
    const maxV = Math.max(0, ...valores);
    const minV = Math.min(0, ...valores);
    let passo = passoBonito((maxV - minV) / 4);
    let hi = Math.ceil(maxV / passo) * passo;
    let lo = Math.floor(minV / passo) * passo;
    if (hi === lo) {
        hi = 1;
        lo = 0;
        passo = 1;
    }
    const quantidadeTicks = Math.round((hi - lo) / passo);
    const ticks = Array.from({ length: quantidadeTicks + 1 }, (_, k) => lo + k * passo);

    const innerW = Math.max(largura - pad.l - pad.r, 1);
    const innerH = altura - pad.t - pad.b;
    const slot = innerW / n;
    const xCentro = (i: number) => pad.l + slot * (i + 0.5);
    const y = (v: number) => pad.t + ((hi - v) / (hi - lo)) * innerH;
    const yZero = y(0);

    const fonteMes = n > 8 ? 9 : 10;
    const larguraBarra = Math.min(slot * 0.24, 11);

    return (
        <View
            style={{ height: altura }}
            onLayout={(e) => setLargura(e.nativeEvent.layout.width)}
            accessible
            accessibilityLabel={`Gráfico de ${modo} da evolução mensal`}
        >
            {largura > 0 && (
                <Svg width={largura} height={altura}>
                    <Defs>
                        <LinearGradient id="areaEntradas" x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0" stopColor={P.corEntrada} stopOpacity={0.26} />
                            <Stop offset="1" stopColor={P.corEntrada} stopOpacity={0} />
                        </LinearGradient>
                        <LinearGradient id="areaSaidas" x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0" stopColor={P.corSaida} stopOpacity={0.22} />
                            <Stop offset="1" stopColor={P.corSaida} stopOpacity={0} />
                        </LinearGradient>
                        <LinearGradient id="areaInvest" x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0" stopColor={P.cores.violet} stopOpacity={0.16} />
                            <Stop offset="1" stopColor={P.cores.violet} stopOpacity={0} />
                        </LinearGradient>
                    </Defs>

                    {/* mês selecionado */}
                    <Rect
                        x={pad.l + slot * selecionado + 1}
                        y={pad.t - 6}
                        width={Math.max(slot - 2, 1)}
                        height={innerH + 12}
                        rx={10}
                        fill={comAlfa(P.texto, 0.07)}
                    />

                    {/* grade e valores do eixo */}
                    {ticks.map((t, k) => (
                        <Line
                            key={`g${k}`}
                            x1={pad.l}
                            x2={largura - pad.r}
                            y1={y(t)}
                            y2={y(t)}
                            stroke={P.divisor}
                            strokeWidth={StyleSheet.hairlineWidth}
                        />
                    ))}
                    {ticks.map((t, k) => (
                        <SvgText
                            key={`l${k}`}
                            x={pad.l - 7}
                            y={y(t) + 3}
                            fontSize={9}
                            fontFamily="PlusJakartaMedium"
                            fill={P.textoFraco}
                            textAnchor="end"
                        >
                            {compacto(t)}
                        </SvgText>
                    ))}

                    {lo < 0 && (
                        <Line
                            x1={pad.l}
                            x2={largura - pad.r}
                            y1={yZero}
                            y2={yZero}
                            stroke={P.textoFraco}
                            strokeWidth={1}
                            opacity={0.6}
                        />
                    )}

                    {/* BARRAS */}
                    {modo === "barras" &&
                        linhas.map((l, i) => {
                            const barras = [
                                { v: l.entradas, cor: P.corEntrada, dx: -larguraBarra * 1.5 - 1.5 },
                                { v: l.gastos, cor: P.corSaida, dx: -larguraBarra / 2 },
                                { v: l.investido, cor: P.cores.violet, dx: larguraBarra / 2 + 1.5 },
                            ];
                            return barras.map((b, k) => {
                                if (b.v === 0) return null;
                                const yv = y(b.v);
                                const h = Math.max(Math.abs(yZero - yv), 2);
                                return (
                                    <Rect
                                        key={`b${i}-${k}`}
                                        x={xCentro(i) + b.dx}
                                        y={b.v >= 0 ? yZero - h : yZero}
                                        width={larguraBarra}
                                        height={h}
                                        rx={4}
                                        fill={b.cor}
                                        opacity={i === selecionado ? 1 : 0.75}
                                    />
                                );
                            });
                        })}

                    {/* LINHAS (entradas e saídas) */}
                    {modo === "linhas" &&
                        series.map((s) => {
                            const pts = linhas.map((l, i) => ({ x: xCentro(i), y: y(l[s.chave]) }));
                            return (
                                <Path
                                    key={`a-${s.chave}`}
                                    d={
                                        pts.length > 1
                                            ? `${caminhoSuave(pts)} L${pts[pts.length - 1].x},${yZero} L${pts[0].x},${yZero} Z`
                                            : ""
                                    }
                                    fill={s.area}
                                />
                            );
                        })}
                    {modo === "linhas" &&
                        series.map((s) => {
                            const pts = linhas.map((l, i) => ({ x: xCentro(i), y: y(l[s.chave]) }));
                            return (
                                <Path
                                    key={`p-${s.chave}`}
                                    d={pts.length > 1 ? caminhoSuave(pts) : ""}
                                    stroke={s.cor}
                                    strokeWidth={2.5}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    fill="none"
                                />
                            );
                        })}
                    {modo === "linhas" &&
                        series.map((s) =>
                            linhas.map((l, i) => (
                                <Circle
                                    key={`d-${s.chave}-${i}`}
                                    cx={xCentro(i)}
                                    cy={y(l[s.chave])}
                                    r={i === selecionado ? 5 : 3}
                                    fill={s.cor}
                                    stroke={i === selecionado ? P.fundoBase : "none"}
                                    strokeWidth={2}
                                />
                            ))
                        )}

                    {/* SALDO */}
                    {modo === "saldo" && (() => {
                        const pts = linhas.map((l, i) => ({ x: xCentro(i), y: y(l.saldo) }));
                        return (
                            <>
                                {pts.length > 1 && (
                                    <Path
                                        d={`${caminhoSuave(pts)} L${pts[pts.length - 1].x},${yZero} L${pts[0].x},${yZero} Z`}
                                        fill={comAlfa(P.corSaldo, 0.14)}
                                    />
                                )}
                                {pts.length > 1 && (
                                    <Path
                                        d={caminhoSuave(pts)}
                                        stroke={P.corSaldo}
                                        strokeWidth={2.5}
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        fill="none"
                                    />
                                )}
                                {linhas.map((l, i) => (
                                    <Circle
                                        key={`s${i}`}
                                        cx={pts[i].x}
                                        cy={pts[i].y}
                                        r={i === selecionado ? 5.5 : 3.5}
                                        fill={l.saldo >= 0 ? P.corEntrada : P.corSaida}
                                        stroke={i === selecionado ? P.fundoBase : "none"}
                                        strokeWidth={2}
                                    />
                                ))}
                            </>
                        );
                    })()}

                    {/* meses */}
                    {linhas.map((l, i) => (
                        <SvgText
                            key={`m${i}`}
                            x={xCentro(i)}
                            y={altura - 9}
                            fontSize={fonteMes}
                            fontFamily={i === selecionado ? "PlusJakartaBold" : "PlusJakartaMedium"}
                            fill={i === selecionado ? P.texto : P.textoSuave}
                            textAnchor="middle"
                        >
                            {l.mes}
                        </SvgText>
                    ))}

                    {/* toque: escolhe o mês (celular). Na web, ver as áreas clicáveis abaixo. */}
                    {Platform.OS !== "web" &&
                        linhas.map((_, i) => (
                            <Rect
                                key={`t${i}`}
                                x={pad.l + slot * i}
                                y={0}
                                width={slot}
                                height={altura}
                                fill="transparent"
                                onPress={() => onSelecionar(i)}
                            />
                        ))}
                </Svg>
            )}

            {/* Web: o onPress dentro do SVG vira eventos de toque que o navegador não conhece
                (aviso "onResponderTerminate"). Aqui usamos áreas clicáveis normais por cima de cada mês. */}
            {largura > 0 &&
                Platform.OS === "web" &&
                linhas.map((l, i) => (
                    <Pressable
                        key={`tw${i}`}
                        onPress={() => onSelecionar(i)}
                        accessibilityRole="button"
                        accessibilityLabel={`Selecionar ${l.mes}`}
                        style={{
                            position: "absolute",
                            left: pad.l + slot * i,
                            top: 0,
                            width: slot,
                            height: altura,
                        }}
                    />
                ))}
        </View>
    );
}

/* ───────────────────────── TELA ───────────────────────── */
export default function Relatorios() {

    // O contexto entrega o nome do tema e a paleta; a tela valida o nome
    // e deriva toda a aparência dele. Mudou o tema → useMemo recalcula tudo.
    const { tema, Colors, carregando: carregandoTema } = useTheme();
    const temaAtivo = validarTema(tema);

    const P = useMemo(() => criarPaleta(Colors, temaAtivo), [Colors, temaAtivo]);
    const { tipo: tipoLayout } = useLayout();
    const desktop = tipoLayout === "desktop";
    const celular = tipoLayout === "celular";
    const styles = useMemo(() => criarEstilos(P, tipoLayout), [P, tipoLayout]);
    const { abrirAssistente } = useAssistente();
    const PD = usePaleta(); // paleta da base visual (botão do assistente)

    const [fontsLoaded] = useFonts({
        PlusJakartaExtraLight: require("../../assets/fonts/PlusJakartaSans-ExtraLight.ttf"),
        PlusJakartaMedium: require("../../assets/fonts/PlusJakartaSans-Medium.ttf"),
        PlusJakartaBold: require("../../assets/fonts/PlusJakartaSans-Bold.ttf"),
        PlusJakartaSemiBold: require("../../assets/fonts/PlusJakartaSans-SemiBold.ttf"),
    });

    //////////////////
    // ESTADOS
    //////////////////

    const [token, setToken] = useState("");
    const [erro, setErro] = useState("");
    const [carregando, setCarregando] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const requestId = useRef(0);

    // Resumo do período por categoria (POST /api/resumoCategorias):
    // totais de entradas, gastos e investido + categorias + desempenho dos investimentos
    const [resumo, setResumo] = useState<ResumoCategorias | null>(null);

    // Investido no mês anterior (usado nos insights)
    const [investimentoAnterior, setInvestimentoAnterior] = useState(0);

    // Evolução mensal
    const [evolucaoEntradas, setEvolucaoEntradas] = useState<MovimentoEvolucao[]>([]);
    // Saldo que sobrou até o fim do ano anterior (POST /api/saldoMesAnterior)
    const [saldoAnoAnterior, setSaldoAnoAnterior] = useState(0);
    const [evolucaoSaidas, setEvolucaoSaidas] = useState<MovimentoEvolucao[]>([]);
    const [evolucaoInvestimentos, setEvolucaoInvestimentos] = useState<MovimentoEvolucao[]>([]);
    const [erroEvolucao, setErroEvolucao] = useState("");
    const requestIdEvolucao = useRef(0);
    const [modoVisao, setModoVisao] = useState<ModoVisao>("linhas");
    const [mesSelecionado, setMesSelecionado] = useState<number | null>(null);

    // Insights
    const [verTodosInsights, setVerTodosInsights] = useState(false);

    // Investimentos: tipos abertos (seta) e aportes já buscados de cada tipo
    const [investAbertos, setInvestAbertos] = useState<string[]>([]);
    const investAbertosRef = useRef<string[]>([]);
    investAbertosRef.current = investAbertos;
    const [aportesPorTipo, setAportesPorTipo] = useState<Record<string, EstadoAportes>>({});
    // Prazo escolhido (6, 12 ou 24 meses) na projeção "tudo junto" de cada tipo
    const [prazoConjunto, setPrazoConjunto] = useState<Record<string, number>>({});

    const { data, setData } = useData();

    const dataReferencia = useMemo(
        () =>
            data instanceof Date && !Number.isNaN(data.getTime())
                ? data
                : new Date(),
        [data]
    );

    const [mostrarPicker, setMostrarPicker] = useState(false);

    //////////////////
    // REQUISIÇÕES
    //////////////////

    const requisicaoPost = useCallback(
        async <T,>(endpoint: string): Promise<T> => {
            if (!token) {
                throw new Error("Token de autenticação não encontrado.");
            }

            const response = await fetch(`${API_URL}${endpoint}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    token: token,
                    data: dataReferencia,
                }),
            });

            if (!response.ok) {
                throw new Error(
                    `Erro na requisição ${endpoint}: HTTP ${response.status}`
                );
            }

            return response.json() as Promise<T>;
        },
        [token, dataReferencia]
    );

    /** Busca todos os aportes de um tipo de investimento (só quando a seta é aberta). */
    const carregarAportes = useCallback(
        async (codigo: string) => {
            if (!token) return;

            setAportesPorTipo((atual) => ({
                ...atual,
                [codigo]: { ...ESTADO_APORTES_VAZIO, ...atual[codigo], carregando: true, erro: "" },
            }));

            try {
                const response = await fetch(`${API_URL}/api/aportesPorTipo`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ token, categoria: codigo }),
                });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);

                const dados: {
                    sucesso: boolean;
                    mensagem: string;
                    aportes: AporteDetalhe[];
                    projecoesConjuntas: ProjecaoConjunta[];
                    taxaCdiAnual: number | string | null;
                    dataCdi: DataServidor;
                } = await response.json();

                setAportesPorTipo((atual) => ({
                    ...atual,
                    [codigo]: dados.sucesso
                        ? {
                            carregando: false,
                            erro: "",
                            lista: dados.aportes ?? [],
                            conjuntas: dados.projecoesConjuntas ?? [],
                            taxaCdiAnual: dados.taxaCdiAnual ?? null,
                            dataCdi: dados.dataCdi ?? null,
                        }
                        : { ...ESTADO_APORTES_VAZIO, carregando: false, erro: dados.mensagem || "Não foi possível carregar os aportes." },
                }));
            } catch (error) {
                console.warn("Erro ao carregar aportes:", error);
                setAportesPorTipo((atual) => ({
                    ...atual,
                    [codigo]: { ...ESTADO_APORTES_VAZIO, carregando: false, erro: "Não foi possível carregar os aportes." },
                }));
            }
        },
        [token]
    );

    const alternarInvestimento = useCallback(
        (codigo: string) => {
            const abrindo = !investAbertosRef.current.includes(codigo);
            setInvestAbertos((atual) => (abrindo ? [...atual, codigo] : atual.filter((c) => c !== codigo)));

            const estado = aportesPorTipo[codigo];
            if (abrindo && (!estado || estado.erro)) carregarAportes(codigo);
        },
        [aportesPorTipo, carregarAportes]
    );

    const carregarDashboard = useCallback(async () => {
        if (!token) {
            setErro("Não foi possível identificar sua sessão.");
            return;
        }

        const idAtual = ++requestId.current;

        setCarregando(true);
        setErro("");

        try {
            const [dadosResumo, investimento] = await Promise.all([
                requisicaoPost<ResumoCategorias>("/api/resumoCategorias"),
                requisicaoPost<{ valorInvestimentos: string | number | null }>("/api/dadosInvestimentoBefore"),
            ]);

            // Ignora respostas antigas caso o período tenha sido alterado.
            if (idAtual !== requestId.current) return;

            setResumo(dadosResumo);
            setInvestimentoAnterior(Number(investimento.valorInvestimentos ?? 0));

            // Dados atualizados: descarta os aportes guardados e rebusca os tipos que estão abertos
            setAportesPorTipo({});
            investAbertosRef.current.forEach((codigo) => carregarAportes(codigo));
        } catch (error) {
            if (idAtual === requestId.current) {
                console.error("Erro ao carregar relatório:", error);
                setErro("Não foi possível atualizar os dados financeiros.");
            }
        } finally {
            if (idAtual === requestId.current) {
                setCarregando(false);
            }
        }
    }, [token, requisicaoPost, carregarAportes]);

    const carregarEvolucao = useCallback(async () => {
        if (!token) return;

        const idAtual = ++requestIdEvolucao.current;
        setErroEvolucao("");

        try {
            const [resposta, saldoAnterior] = await Promise.all([
                requisicaoPost<EvolucaoMensalDados>("/api/evolucaoMensal"),
                // Se falhar, os meses aparecem sem o que sobrou do ano anterior
                requisicaoPost<{ saldoAnoAnterior?: number | string | null }>("/api/saldoMesAnterior").catch(() => null),
            ]);

            if (idAtual !== requestIdEvolucao.current) return;

            setSaldoAnoAnterior(Number(saldoAnterior?.saldoAnoAnterior ?? 0) || 0);
            setEvolucaoEntradas(resposta.entradas ?? []);
            setEvolucaoSaidas(resposta.saidas ?? []);
            setEvolucaoInvestimentos(resposta.investimentos ?? []);
        } catch (error) {
            if (idAtual === requestIdEvolucao.current) {
                console.error("Erro ao carregar evolução mensal:", error);
                setErroEvolucao("Não foi possível carregar a evolução mensal.");
            }
        }
    }, [token, requisicaoPost]);

    //////////////////
    // RECUPERAR TOKEN
    //////////////////

    useFocusEffect(
        useCallback(() => {
            let ativo = true;

            Armazenamento.getItemAsync("tokenLogin")
                .then((tokenSalvo) => {
                    if (!ativo) return;

                    if (tokenSalvo) {
                        setErro("");
                        setToken(tokenSalvo);
                        setRefreshKey((chave) => chave + 1);
                    } else {
                        setToken("");
                        setErro(
                            "Não foi possível identificar sua sessão. Entre novamente."
                        );
                    }
                })
                .catch(() => {
                    if (ativo) {
                        setErro("Não foi possível recuperar sua sessão.");
                    }
                });

            return () => {
                ativo = false;
            };
        }, [])
    );

    //////////////////
    // ATUALIZAR DADOS
    //////////////////

    useEffect(() => {
        if (token) {
            carregarDashboard();
        }
    }, [token, dataReferencia, refreshKey, carregarDashboard]);

    useEffect(() => {
        if (token) {
            carregarEvolucao();
        }
    }, [token, dataReferencia, refreshKey, carregarEvolucao]);

    // Ao trocar o período, volta a destacar o último mês da tabela/gráfico.
    useEffect(() => {
        setMesSelecionado(null);
    }, [dataReferencia]);

    // Lembra qual visão da evolução o usuário prefere.
    useEffect(() => {
        Armazenamento.getItemAsync(CHAVE_VISAO)
            .then((salvo) => {
                if (salvo && MODOS_VISAO.some((m) => m.id === salvo)) {
                    setModoVisao(salvo as ModoVisao);
                }
            })
            .catch(() => {});
    }, []);

    function escolherVisao(modo: ModoVisao) {
        setModoVisao(modo);
        Armazenamento.setItemAsync(CHAVE_VISAO, modo).catch(() => {});
    }

    //////////////////
    // EVOLUÇÃO: UMA LINHA POR MÊS (JANEIRO ATÉ O MÊS SELECIONADO)
    //////////////////

    const linhasEvolucao = useMemo<LinhaEvolucao[]>(() => {
        const ultimoMes = dataReferencia.getMonth();
        const somar = (lista: MovimentoEvolucao[]) => {
            const totais = new Array(12).fill(0);
            lista.forEach((m) => {
                const mes = mesDoRegistro(m.dataRegistro);
                if (mes >= 0 && mes < 12) totais[mes] += Number(m.valor ?? 0);
            });
            return totais;
        };
        const ent = somar(evolucaoEntradas);
        // "saidas" do servidor = gastos + investimentos; "investimentos" = só os aportes
        const sai = somar(evolucaoSaidas);
        const inv = somar(evolucaoInvestimentos);

        const meses = Array.from({ length: ultimoMes + 1 }, (_, i) => {
            const investido = inv[i];
            const gastos = Math.max(sai[i] - investido, 0);
            return { i, investido, gastos, saldo: ent[i] - gastos - investido };
        });

        // Parte do que sobrou até 31/12 do ano anterior e vai acumulando o resultado de cada mês
        return meses.reduce<LinhaEvolucao[]>((linhas, m) => {
            const sobrouMesAnterior = linhas.length > 0 ? linhas[linhas.length - 1].saldoFinal : saldoAnoAnterior;
            linhas.push({
                mes: MESES_ABREV[m.i],
                entradas: ent[m.i],
                gastos: m.gastos,
                investido: m.investido,
                saidas: m.gastos + m.investido,
                saldo: m.saldo,
                sobrouMesAnterior,
                saldoFinal: sobrouMesAnterior + m.saldo,
            });
            return linhas;
        }, []);
    }, [evolucaoEntradas, evolucaoSaidas, evolucaoInvestimentos, dataReferencia, saldoAnoAnterior]);

    const semMovimentoNoAno = linhasEvolucao.every((l) => l.entradas === 0 && l.saidas === 0);

    const indiceSelecionado =
        mesSelecionado !== null && mesSelecionado < linhasEvolucao.length
            ? mesSelecionado
            : linhasEvolucao.length - 1;
    const linhaSelecionada = linhasEvolucao[indiceSelecionado];
    // Mês que ainda não acabou: o saldo do fim do mês é uma previsão (inclui o que está agendado)
    const mesSelecionadoEmAberto =
        new Date(dataReferencia.getFullYear(), indiceSelecionado + 1, 1).getTime() > new Date().getTime();
    // Tabela: no celular não cabe a coluna "Saldo final" (vai embaixo do resultado)
    const mostrarColunaSaldoFinal = !celular;

    const totalAno = useMemo(
        () =>
            linhasEvolucao.reduce(
                (acc, l) => ({
                    entradas: acc.entradas + l.entradas,
                    gastos: acc.gastos + l.gastos,
                    investido: acc.investido + l.investido,
                    saidas: acc.saidas + l.saidas,
                    saldo: acc.saldo + l.saldo,
                }),
                { entradas: 0, gastos: 0, investido: 0, saidas: 0, saldo: 0 }
            ),
        [linhasEvolucao]
    );

    //////////////////
    // INSIGHTS
    //////////////////

    const insights = useMemo(
        () =>
            gerarInsights({
                linhas: linhasEvolucao,
                movSaidas: evolucaoSaidas,
                resumo,
                investimentoAnterior,
            }),
        [linhasEvolucao, evolucaoSaidas, resumo, investimentoAnterior]
    );

    const insightsVisiveis = verTodosInsights ? insights : insights.slice(0, 4);

    function corDoTom(tom: TomInsight): string {
        switch (tom) {
            case "bom": return P.corEntrada;
            case "ruim": return P.corSaida;
            case "alerta": return P.amarelo;
            default: return P.corNeutra;
        }
    }

    //////////////////
    // SELEÇÃO DE DATA
    //////////////////

    function selecionarData(
        event: { type: string },
        selectedDate?: Date
    ) {
        setMostrarPicker(false);

        if (event.type === "set" && selectedDate) {
            setData(selectedDate);
        }
    }

    function mudarMes(deslocamento: number) {
        const novaData = new Date(
            dataReferencia.getFullYear(),
            dataReferencia.getMonth() + deslocamento,
            1
        );

        const hoje = new Date();

        const mesAtual = new Date(
            hoje.getFullYear(),
            hoje.getMonth(),
            1
        );

        if (novaData > mesAtual) return;

        setData(novaData);
    }

    const podeAvancarMes =
        dataReferencia.getFullYear() < new Date().getFullYear() ||
        (
            dataReferencia.getFullYear() === new Date().getFullYear() &&
            dataReferencia.getMonth() < new Date().getMonth()
        );

    //////////////////
    // RENDERIZAR CATEGORIA
    //////////////////

    //////////////////
    // DISTRIBUIÇÃO POR CATEGORIA (ROSCAS EM DOIS ANÉIS)
    //////////////////

    /** Tons do mesmo grupo: a 1ª categoria usa a cor do grupo; as seguintes clareiam/escurecem. */
    const tomDaCategoria = (base: string, indice: number) => {
        if (indice === 0) return base;
        const passo = Math.ceil(indice / 2);
        return indice % 2 === 1
            ? misturar(base, P.texto, Math.min(0.2 * passo, 0.55))
            : misturar(base, P.fundoBase, Math.min(0.25 * passo, 0.6));
    };

    /** Porcentagem inteira ("<1%" para valores muito pequenos). */
    const pctTexto = (total: number, parte: number) => {
        const v = total > 0 ? (parte / total) * 100 : 0;
        return v > 0 && v < 1 ? "<1%" : `${Math.round(v)}%`;
    };

    /** Cores distintas para os tipos de investimento. */
    const CORES_INVESTIMENTO = [P.cores.violet, P.cores.cyan, P.cores.emerald, P.cores.amber, P.cores.coral, P.cores.pink, P.primaria];

    const rotuloNatureza = (movimento: "ENTRADA" | "GASTO", natureza: "FIXA" | "VARIAVEL") =>
        movimento === "GASTO"
            ? natureza === "FIXA" ? "Gastos fixos" : "Gastos variáveis"
            : natureza === "FIXA" ? "Entradas fixas" : "Entradas variáveis";

    /** Rosca dupla: anel externo = categorias, anel interno = outro recorte (natureza ou rendimentos). */
    const renderizarRoscaDupla = (
        externo: Segmento[],
        totalExterno: number,
        interno: Segmento[],
        totalInterno: number,
        centroTitulo: string,
        centroTexto: string
    ) => (
        <View style={styles.chartContainer}>
            <View style={styles.roscaDupla}>
                <AnelCategorias
                    segmentos={externo}
                    total={totalExterno}
                    P={P}
                    estilos={styles}
                    tamanho={236}
                    mostrarCentro={false}
                />
                <View style={styles.roscaInterna} pointerEvents="none">
                    <AnelCategorias
                        segmentos={interno}
                        total={totalInterno}
                        P={P}
                        estilos={styles}
                        tamanho={166}
                        espessura={12}
                        compacto
                        centroTitulo={centroTitulo}
                        centroTexto={centroTexto}
                    />
                </View>
            </View>
        </View>
    );

    /** Entradas ou Gastos: anel interno Fixa × Variável, externo por categoria. */
    const renderizarDistribuicao = (movimento: "ENTRADA" | "GASTO") => {
        const itens = (resumo?.categorias ?? []).filter(
            (c) => c.movimento === movimento && numero(c.total) > 0 && (c.natureza === "FIXA" || c.natureza === "VARIAVEL")
        );

        const grupos = (["FIXA", "VARIAVEL"] as const).map((natureza) => {
            const base = corDoGrupo(movimento, natureza, P.cores);
            const lista = itens
                .filter((c) => c.natureza === natureza)
                .sort((a, b) => numero(b.total) - numero(a.total))
                .map((c, indice) => ({ ...c, valor: numero(c.total), cor: tomDaCategoria(base, indice) }));
            return {
                natureza,
                base,
                lista,
                total: lista.reduce((s, c) => s + c.valor, 0),
            };
        });

        // Pendência do mês no mesmo gráfico (valor já separado pelo back-end):
        // Gastos → "A pagar" · Entradas → "A receber"
        const ehGasto = movimento === "GASTO";
        const aPagar = numero(ehGasto ? resumo?.totalAPagar : resumo?.totalAReceber);
        const corDoAPagar = ehGasto ? corAPagar(P.escuro) : corAReceber(P.escuro);
        const rotuloPendencia = ehGasto ? ROTULO_A_PAGAR : ROTULO_A_RECEBER;
        const iconePendencia = ehGasto ? ICONE_A_PAGAR : ICONE_A_RECEBER;
        const fatiaAPagar = aPagar > 0 ? [{ nome: rotuloPendencia, valor: aPagar, cor: corDoAPagar }] : [];

        const total = grupos.reduce((s, g) => s + g.total, 0) + aPagar;
        const todos = grupos.flatMap((g) => g.lista);
        const maior = todos.length > 0 ? todos.reduce((a, b) => (b.valor > a.valor ? b : a)) : null;

        if (total <= 0) {
            return (
                <View style={styles.estadoContainer}>
                    <Ionicons name="pie-chart-outline" size={30} color={P.textoSuave} />
                    <Text style={styles.estadoTitulo}>Sem {movimento === "GASTO" ? "gastos" : "entradas"} neste período</Text>
                    <Text style={styles.estadoTexto}>
                        Registre {movimento === "GASTO" ? "seus gastos" : "suas entradas"} com categoria para ver a distribuição.
                    </Text>
                </View>
            );
        }

        return (
            <>
                {renderizarRoscaDupla(
                    [...todos.map((c) => ({ nome: c.nome, valor: c.valor, cor: c.cor })), ...fatiaAPagar],
                    total,
                    [
                        ...grupos.map((g) => ({ nome: g.natureza === "FIXA" ? "Fixas" : "Variáveis", valor: g.total, cor: g.base })),
                        ...fatiaAPagar,
                    ],
                    total,
                    maior ? pctTexto(total, maior.valor) : aPagar > 0 ? pctTexto(total, aPagar) : "—",
                    maior ? maior.nome : aPagar > 0 ? rotuloPendencia : "sem dados"
                )}

                <Text style={styles.roscaLegenda}>
                    {aPagar > 0
                        ? `Anel interno: fixas × variáveis × ${rotuloPendencia.toLowerCase()} · anel externo: categorias e ${rotuloPendencia.toLowerCase()}`
                        : "Anel interno: fixas × variáveis · anel externo: categorias"}
                </Text>

                {grupos.filter((g) => g.lista.length > 0).map((g) => (
                    <View key={g.natureza} style={styles.grupoBloco}>
                        <View style={styles.grupoCabecalho}>
                            <View style={[styles.grupoIcone, { backgroundColor: comAlfa(g.base, 0.16) }]}>
                                <Ionicons name={iconeDoGrupo(movimento, g.natureza)} size={17} color={g.base} />
                            </View>
                            {/* Título na 1ª linha; valor e % na 2ª (assim o nome nunca é cortado) */}
                            <View style={styles.grupoTextos}>
                                <Text style={[styles.grupoTitulo, { color: g.base }]}>
                                    {rotuloNatureza(movimento, g.natureza)}
                                </Text>
                                <Text style={styles.grupoSubtitulo}>
                                    <Text style={[styles.grupoValor, { color: g.base }]}>{formatarDinheiro(g.total)}</Text>
                                    {` · ${pctTexto(total, g.total)} do total`}
                                </Text>
                            </View>
                        </View>

                        {/* Categorias do grupo: recuadas e em tom mais suave que o título */}
                        {g.lista.map((c) => (
                            <View key={c.codigo} style={[styles.catLinha, styles.catLinhaFilha]}>
                                <IconeCategoria icone={c.icone as NomeIcone} cor={c.cor} tamanho={26} />
                                <Text style={[styles.catNome, styles.catNomeFilha]} numberOfLines={1}>{c.nome}</Text>
                                <Text style={[styles.catValor, styles.catValorFilha]} numberOfLines={1} adjustsFontSizeToFit>
                                    {formatarDinheiro(c.valor)}
                                </Text>
                                <Text style={styles.catPct}>{pctTexto(total, c.valor)}</Text>
                            </View>
                        ))}
                    </View>
                ))}

                {/* A pagar / A receber: previstos até o fim do mês (ainda não realizados) */}
                {aPagar > 0 && (
                    <View style={styles.grupoBloco}>
                        <View style={styles.grupoCabecalho}>
                            <View style={[styles.grupoIcone, { backgroundColor: comAlfa(corDoAPagar, 0.16) }]}>
                                <Ionicons name={iconePendencia} size={17} color={corDoAPagar} />
                            </View>
                            <View style={styles.grupoTextos}>
                                <Text style={[styles.grupoTitulo, { color: corDoAPagar }]}>{rotuloPendencia}</Text>
                                <Text style={styles.grupoSubtitulo}>
                                    <Text style={[styles.grupoValor, { color: corDoAPagar }]}>{formatarDinheiro(aPagar)}</Text>
                                    {` · ${pctTexto(total, aPagar)} do total`}
                                </Text>
                            </View>
                        </View>
                        <Text style={styles.aPagarNota}>
                            {ehGasto
                                ? "Despesas previstas até o fim do mês. Não entram nos gastos já realizados."
                                : "Entradas previstas até o fim do mês. Não entram nas entradas já recebidas."}
                        </Text>
                    </View>
                )}
            </>
        );
    };

    /** Investimentos: anel externo = quanto foi aplicado por tipo; interno = quanto rendeu por tipo. */
    const renderizarInvestimentos = () => {
        const aplicados = (resumo?.categorias ?? []).filter((c) => c.movimento === "INVESTIMENTO" && numero(c.total) > 0);
        const rendMes = (resumo?.desempenhoMes ?? []).filter((d) => numero(d.rendido) > 0);
        const acumulado = resumo?.desempenhoTotal ?? [];

        // Uma cor fixa por tipo de investimento (mesma nos dois anéis e na lista)
        const ordem: string[] = [];
        [...aplicados.map((a) => a.codigo), ...rendMes.map((r) => r.codigo), ...acumulado.map((d) => d.codigo)].forEach((c) => {
            if (!ordem.includes(c)) ordem.push(c);
        });
        const corDe = (codigo: string) => CORES_INVESTIMENTO[Math.max(ordem.indexOf(codigo), 0) % CORES_INVESTIMENTO.length];

        const totalAplicado = aplicados.reduce((s, c) => s + numero(c.total), 0);
        const totalRendido = rendMes.reduce((s, d) => s + numero(d.rendido), 0);

        const principalRend = rendMes.length > 0 ? rendMes.reduce((a, b) => (numero(b.rendido) > numero(a.rendido) ? b : a)) : null;
        const principalAplic = aplicados.length > 0 ? aplicados.reduce((a, b) => (numero(b.total) > numero(a.total) ? b : a)) : null;

        const melhor = acumulado
            .filter((d) => d.rentabilidadePercentual !== null && numero(d.rentabilidadePercentual) > 0)
            .reduce<Desempenho | null>((a, b) => (!a || numero(b.rentabilidadePercentual) > numero(a.rentabilidadePercentual) ? b : a), null);

        // Linhas da lista: todos os tipos com aplicação ou rendimento (mês ou acumulado)
        const linhasLista = ordem.map((codigo) => {
            const aplic = aplicados.find((a) => a.codigo === codigo);
            const rend = (resumo?.desempenhoMes ?? []).find((d) => d.codigo === codigo);
            const acum = acumulado.find((d) => d.codigo === codigo);
            return {
                codigo,
                nome: aplic?.nome ?? rend?.nome ?? acum?.nome ?? codigo,
                icone: (aplic?.icone ?? rend?.icone ?? acum?.icone ?? "rocket-outline") as NomeIcone,
                aplicadoMes: numero(aplic?.total),
                rendidoMes: numero(rend?.rendido),
                rentabilidade: acum?.rentabilidadePercentual === null || acum?.rentabilidadePercentual === undefined
                    ? null
                    : numero(acum.rentabilidadePercentual),
                aportadoTotal: numero(acum?.aportado),
                rendidoTotal: numero(acum?.rendido),
            };
        });

        const textoRentabilidade = (r: number | null) =>
            r === null ? "—" : `${r > 0 ? "+" : ""}${r.toFixed(1).replace(".", ",")}%`;

        /** Detalhe aberto pela seta: totais desde o início + cada aporte com a sua projeção. */
        const renderizarDetalheInvestimento = (l: (typeof linhasLista)[number]) => {
            const cor = corDe(l.codigo);
            const estado = aportesPorTipo[l.codigo];
            const hoje = new Date();

            return (
                <View style={[styles.investDetalheBox, { borderLeftColor: cor, backgroundColor: comAlfa(cor, 0.06) }]}>
                    <View style={styles.investResumoLinha}>
                        <View style={styles.investResumoItem}>
                            <Text style={styles.investResumoRotulo}>Aplicado</Text>
                            <Text style={[styles.investResumoValor, { color: cor }]} numberOfLines={1} adjustsFontSizeToFit>
                                {formatarDinheiro(l.aportadoTotal)}
                            </Text>
                        </View>
                        <View style={styles.investResumoItem}>
                            <Text style={styles.investResumoRotulo}>Rendeu</Text>
                            <Text style={[styles.investResumoValor, { color: P.corEntrada }]} numberOfLines={1} adjustsFontSizeToFit>
                                {formatarDinheiro(l.rendidoTotal)}
                            </Text>
                        </View>
                        <View style={styles.investResumoItem}>
                            <Text style={styles.investResumoRotulo}>Rentabilidade</Text>
                            <Text
                                style={[styles.investResumoValor, { color: l.rentabilidade !== null && l.rentabilidade > 0 ? P.corEntrada : P.textoSuave }]}
                            >
                                {textoRentabilidade(l.rentabilidade)}
                            </Text>
                        </View>
                    </View>
                    <Text style={styles.investResumoNota}>Valores somados desde o primeiro aporte.</Text>

                    <Text style={styles.investAportesTitulo}>Seus aportes</Text>

                    {!estado || estado.carregando ? (
                        <ActivityIndicator color={P.textoSuave} style={{ marginVertical: 10 }} />
                    ) : estado.erro ? (
                        <Pressable onPress={() => carregarAportes(l.codigo)} style={styles.investTentarDeNovo} accessibilityRole="button">
                            <Ionicons name="refresh-outline" size={15} color={P.textoSuave} />
                            <Text style={styles.investAporteTexto}>{estado.erro} Toque para tentar de novo.</Text>
                        </Pressable>
                    ) : estado.lista.length === 0 ? (
                        <Text style={styles.investAporteTexto}>
                            Nenhum aporte registrado neste tipo, só rendimentos.
                        </Text>
                    ) : (
                        estado.lista.map((a) => {
                            const dataAporte = dataDoServidor(a.dataRegistro);
                            const dataFim = dataDoServidor(a.dataFimProjecao);
                            const jaPassou = dataFim !== null && dataFim.getTime() <= hoje.getTime();

                            return (
                                <View key={a.id} style={[styles.investAporte, { borderTopColor: P.divisor }]}>
                                    <View style={styles.investAporteTopo}>
                                        <Text style={styles.investAporteNome} numberOfLines={1}>{a.nome}</Text>
                                        <Text style={styles.investAporteValor}>{formatarDinheiro(a.valor)}</Text>
                                    </View>
                                    <Text style={styles.investAporteTexto}>Aplicado em {formatarDataCurta(dataAporte)}</Text>

                                    {a.projecao ? (
                                        <>
                                            <Text style={styles.investAporteProjecao}>
                                                {jaPassou ? "Pela projeção, já deve ter chegado a " : "Deve chegar a "}
                                                <Text style={{ color: P.corEntrada, fontFamily: "PlusJakartaBold" }}>
                                                    {formatarDinheiro(a.projecao.valorFinal)}
                                                </Text>
                                                {` ${jaPassou ? "em" : "até"} ${formatarDataCurta(dataFim)} (+${formatarDinheiro(a.projecao.rendimento)})`}
                                            </Text>
                                            <Text style={styles.investAporteTexto}>
                                                {a.origemTaxa === "REFERENCIA"
                                                    ? `Taxa de referência do Banco Central: ${formatarTaxa(a.taxaPercentual)}% ao ano`
                                                    : `Taxa informada por você: ${formatarTaxa(a.taxaPercentual)}% ${a.periodoTaxa === "MES" ? "ao mês" : "ao ano"}`}
                                                {a.prazoInformado
                                                    ? ` · ${a.projecao.prazoMeses} meses`
                                                    : " · prazo padrão de 12 meses"}
                                            </Text>
                                        </>
                                    ) : (
                                        <Text style={styles.investAporteTexto}>
                                            Sem taxa para projetar. Ao registrar um aporte, informe quanto ele rende e por quanto
                                            tempo vai ficar aplicado para o Saldin mostrar a projeção.
                                        </Text>
                                    )}
                                </View>
                            );
                        })
                    )}

                    {estado && !estado.carregando && !estado.erro && estado.lista.length >= 2 &&
                        renderizarTudoJunto(l.codigo, estado, cor)}
                </View>
            );
        };

        /**
         * "Se tudo estiver junto": todos os aportes somados numa mesma data (6/12/24 meses),
         * pela taxa de cada aporte e, para comparar, como se tudo rendesse 100% do CDI.
         */
        const renderizarTudoJunto = (codigo: string, estado: EstadoAportes, cor: string) => {
            if (estado.conjuntas.length === 0) return null;

            const mesesEscolhidos = prazoConjunto[codigo] ?? 12;
            const p = estado.conjuntas.find((c) => c.meses === mesesEscolhidos) ?? estado.conjuntas[0];
            const dataFim = formatarDataCurta(dataDoServidor(p.dataFim));
            const temTaxa = p.valorFinal !== null;
            const temCdi = p.valorFinalCdi !== null;
            const diferenca = temTaxa && temCdi && p.aportesSemTaxa === 0
                ? numero(p.valorFinal) - numero(p.valorFinalCdi)
                : null;

            return (
                <View style={[styles.juntoBox, { borderColor: comAlfa(cor, 0.35) }]}>
                    <Text style={styles.investAportesTitulo}>Se tudo estiver no mesmo investimento</Text>

                    <View style={styles.juntoPrazos}>
                        {estado.conjuntas.map((c) => {
                            const ativo = c.meses === p.meses;
                            return (
                                <Pressable
                                    key={c.meses}
                                    onPress={() => setPrazoConjunto((atual) => ({ ...atual, [codigo]: c.meses }))}
                                    style={[
                                        styles.juntoPrazo,
                                        { borderColor: ativo ? cor : P.divisor, backgroundColor: ativo ? comAlfa(cor, 0.16) : "transparent" },
                                    ]}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: ativo }}
                                >
                                    <Text style={[styles.juntoPrazoTexto, { color: ativo ? cor : P.textoSuave }]}>{c.meses}m</Text>
                                </Pressable>
                            );
                        })}
                    </View>

                    {temTaxa ? (
                        <>
                            <Text style={styles.juntoRotulo}>Pela taxa de cada aporte</Text>
                            <Text style={styles.investAporteProjecao}>
                                {`Em ${p.meses} meses (até ${dataFim}), seus ${formatarDinheiro(p.valorAplicado)} devem chegar a `}
                                <Text style={{ color: P.corEntrada, fontFamily: "PlusJakartaBold" }}>
                                    {formatarDinheiro(p.valorFinal)}
                                </Text>
                                {` (+${formatarDinheiro(p.rendimento)})`}
                            </Text>
                            {p.aportesSemTaxa > 0 && (
                                <Text style={styles.investAporteTexto}>
                                    {p.aportesSemTaxa === 1 ? "1 aporte sem taxa ficou" : `${p.aportesSemTaxa} aportes sem taxa ficaram`} de
                                    fora dessa conta.
                                </Text>
                            )}
                        </>
                    ) : (
                        <Text style={styles.investAporteTexto}>
                            Nenhum aporte deste tipo tem taxa. Informe a taxa nos próximos aportes para ver essa projeção.
                        </Text>
                    )}

                    {temCdi && (
                        <>
                            <Text style={[styles.juntoRotulo, { marginTop: 10 }]}>
                                Comparação: tudo a 100% do CDI ({formatarTaxa(estado.taxaCdiAnual)}% ao ano)
                            </Text>
                            <Text style={styles.investAporteProjecao}>
                                {`Os ${formatarDinheiro(p.valorAplicadoTotal)} chegariam a `}
                                <Text style={{ color: P.corEntrada, fontFamily: "PlusJakartaBold" }}>
                                    {formatarDinheiro(p.valorFinalCdi)}
                                </Text>
                                {` até ${dataFim} (+${formatarDinheiro(p.rendimentoCdi)})`}
                            </Text>
                            {diferenca !== null && Math.abs(diferenca) >= 0.01 && (
                                <Text style={[styles.investAporteTexto, { color: diferenca > 0 ? P.corEntrada : P.textoSuave }]}>
                                    {diferenca > 0
                                        ? `Seus investimentos rendem ${formatarDinheiro(diferenca)} a mais que 100% do CDI.`
                                        : `Seus investimentos rendem ${formatarDinheiro(-diferenca)} a menos que 100% do CDI.`}
                                </Text>
                            )}
                        </>
                    )}

                    <Text style={styles.investResumoNota}>
                        Cada aporte rende desde a data em que foi feito até a data final. Estimativa: rendimentos reais podem variar.
                    </Text>
                </View>
            );
        };

        if (totalAplicado <= 0 && totalRendido <= 0 && acumulado.length === 0) {
            return (
                <View style={styles.estadoContainer}>
                    <Ionicons name="rocket-outline" size={30} color={P.textoSuave} />
                    <Text style={styles.estadoTitulo}>Nenhum investimento ainda</Text>
                    <Text style={styles.estadoTexto}>
                        Registre seus aportes em Investimentos. Informando quanto rendem e por quanto tempo, o Saldin
                        projeta seus ganhos e mostra qual investimento rende mais.
                    </Text>
                </View>
            );
        }

        const centroBase = principalRend
            ? { titulo: pctTexto(totalRendido, numero(principalRend.rendido)), texto: principalRend.nome }
            : principalAplic
                ? { titulo: pctTexto(totalAplicado, numero(principalAplic.total)), texto: principalAplic.nome }
                : { titulo: "—", texto: "sem dados" };

        return (
            <>
                {renderizarRoscaDupla(
                    aplicados.map((c) => ({ nome: c.nome, valor: numero(c.total), cor: corDe(c.codigo) })),
                    totalAplicado,
                    rendMes.map((d) => ({ nome: d.nome, valor: numero(d.rendido), cor: corDe(d.codigo) })),
                    totalRendido,
                    centroBase.titulo,
                    centroBase.texto
                )}

                <Text style={styles.roscaLegenda}>
                    Anel externo: quanto você aplicou · anel interno: quanto rendeu
                </Text>

                <View style={styles.investPills}>
                    <View style={[styles.investPill, { borderColor: comAlfa(P.cores.violet, 0.4) }]}>
                        <Text style={styles.investPillRotulo}>Aplicado no mês</Text>
                        <Text style={[styles.investPillValor, { color: P.cores.violet }]} numberOfLines={1} adjustsFontSizeToFit>
                            {formatarDinheiro(totalAplicado)}
                        </Text>
                    </View>
                    <View style={[styles.investPill, { borderColor: comAlfa(P.corEntrada, 0.4) }]}>
                        <Text style={styles.investPillRotulo}>Rendeu no mês</Text>
                        <Text style={[styles.investPillValor, { color: P.corEntrada }]} numberOfLines={1} adjustsFontSizeToFit>
                            {formatarDinheiro(totalRendido)}
                        </Text>
                    </View>
                </View>

                {linhasLista.map((l) => {
                    const ehMelhor = melhor?.codigo === l.codigo;
                    const aberto = investAbertos.includes(l.codigo);
                    return (
                        <View key={l.codigo}>
                            <Pressable
                                onPress={() => alternarInvestimento(l.codigo)}
                                style={({ pressed }) => [styles.catLinha, pressed && { opacity: 0.6 }]}
                                accessibilityRole="button"
                                accessibilityState={{ expanded: aberto }}
                                accessibilityLabel={`${l.nome}: ${aberto ? "ocultar" : "ver"} detalhes`}
                            >
                                <IconeCategoria icone={l.icone} cor={corDe(l.codigo)} tamanho={30} destaque={ehMelhor} />
                                <View style={styles.investInfo}>
                                    <View style={styles.investTopo}>
                                        <Text style={styles.catNome} numberOfLines={1}>{l.nome}</Text>
                                        {ehMelhor && (
                                            <View style={[styles.seloMelhor, { backgroundColor: comAlfa(P.corEntrada, 0.16) }]}>
                                                <Text style={[styles.seloMelhorTexto, { color: P.corEntrada }]}>Rende mais</Text>
                                            </View>
                                        )}
                                    </View>
                                    <Text style={styles.investDetalhe} numberOfLines={1}>
                                        Aplicado {formatarDinheiro(l.aplicadoMes)} · rendeu {formatarDinheiro(l.rendidoMes)}
                                    </Text>
                                </View>
                                <Text
                                    style={[styles.catPct, styles.investRent, { color: l.rentabilidade !== null && l.rentabilidade > 0 ? P.corEntrada : P.textoSuave }]}
                                >
                                    {textoRentabilidade(l.rentabilidade)}
                                </Text>
                                <Ionicons name={aberto ? "chevron-down" : "chevron-forward"} size={18} color={P.textoSuave} />
                            </Pressable>
                            {aberto && renderizarDetalheInvestimento(l)}
                        </View>
                    );
                })}

                <Text style={styles.investNota}>
                    % = quanto cada tipo já rendeu sobre o total aplicado, desde o início.
                </Text>

                {totalRendido <= 0 && (
                    <View style={[styles.dicaBox, { borderColor: comAlfa(P.cores.violet, 0.4), backgroundColor: comAlfa(P.cores.violet, 0.1) }]}>
                        <Ionicons name="sparkles-outline" size={17} color={P.cores.violet} />
                        <Text style={styles.dicaTexto}>
                            Quando um investimento render, lance uma Receita em “Rendimentos de Investimentos” e diga qual
                            investimento rendeu. Assim o Saldin analisa a sua principal fonte de rendimento.
                        </Text>
                    </View>
                )}
            </>
        );
    };

    /** Cabeçalho de seção: ícone circular + títulos + total. */
    const renderizarCabecalhoSecao = (
        id: string,
        icone: keyof typeof Ionicons.glyphMap,
        cor: string,
        titulo: string,
        subtitulo: string,
        total: string
    ) => (
        <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleGroup}>
                <View style={[styles.sectionIcon, { backgroundColor: comAlfa(cor, 0.14) }]}>
                    {P.colorido && (
                        <Mescla id={id} cores={[cor, P.cores.pink]} opacidade={0.22} />
                    )}
                    <Ionicons name={icone} size={20} color={cor} />
                </View>

                <View style={styles.sectionTitleTexts}>
                    <Text style={styles.sectionTitle}>{titulo}</Text>
                    <Text style={styles.sectionSubtitle}>{subtitulo}</Text>
                </View>
            </View>

            <View style={styles.totalContainer}>
                <Text style={styles.totalCaption}>TOTAL</Text>
                <Text style={[styles.sectionTotal, { color: cor }]}>
                    {formatarDinheiro(total)}
                </Text>
            </View>
        </View>
    );

    //////////////////
    // CARREGAMENTO DE FONTES / TEMA
    //////////////////

    if (!fontsLoaded || carregandoTema) {
        return (
            <View style={[styles.container, styles.loadingScreen]}>
                <ActivityIndicator size="large" color={P.primaria} />
            </View>
        );
    }

    //////////////////
    // TELA
    //////////////////

    /* ═════════════ PEDAÇOS DA TELA (montados conforme o tamanho) ═════════════ */

    const assistente = (
        <BotaoAssistente
            P={PD}
            pagina="relatorios"
            onPress={() => abrirAssistente("relatorios")}
            compacto={celular}
        />
    );

    // Período do relatório
    const seletorPeriodo = (
        <>
            <Cartao estilos={styles} style={styles.selectDate}>
                <View style={styles.dateIcon}>
                    <Ionicons
                        name="calendar-outline"
                        size={18}
                        color={P.corPeriodo}
                    />
                </View>

                <TouchableOpacity
                    style={styles.dateTextContainer}
                    onPress={() => setMostrarPicker(true)}
                    accessibilityRole="button"
                    accessibilityLabel={`Escolher período: ${formatarData(
                        dataReferencia
                    )}`}
                >
                    <Text style={styles.dateCaption}>
                        PERÍODO DO RELATÓRIO
                    </Text>

                    <Text style={styles.textDate}>
                        {formatarData(dataReferencia)}
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.dateNavigationButton}
                    onPress={() => mudarMes(-1)}
                    accessibilityRole="button"
                    accessibilityLabel="Mês anterior"
                >
                    <Ionicons
                        name="chevron-back"
                        size={19}
                        color={P.corPeriodo}
                    />
                </TouchableOpacity>

                <TouchableOpacity
                    style={[
                        styles.dateNavigationButton,
                        !podeAvancarMes &&
                            styles.dateNavigationDisabled,
                    ]}
                    onPress={() => mudarMes(1)}
                    disabled={!podeAvancarMes}
                    accessibilityRole="button"
                    accessibilityLabel="Próximo mês"
                >
                    <Ionicons
                        name="chevron-forward"
                        size={19}
                        color={
                            podeAvancarMes
                                ? P.corPeriodo
                                : P.textoFraco
                        }
                    />
                </TouchableOpacity>
            </Cartao>

            {mostrarPicker && (
                <SeletorData
                    value={dataReferencia}
                    mode="date"
                    display="default"
                    themeVariant={P.escuro ? "dark" : "light"}
                    onChange={selecionarData}
                    maximumDate={new Date()}
                />
            )}
        </>
    );
    // Erro / carregando
    const avisos = (
        <>
            {erro ? (
                <View style={styles.errorNotice}>
                    <Ionicons
                        name="alert-circle-outline"
                        size={18}
                        color={P.vermelho}
                    />

                    <Text style={styles.errorText}>
                        {erro}
                    </Text>

                    <TouchableOpacity
                        onPress={() => {
                            carregarDashboard();
                            carregarEvolucao();
                        }}
                        accessibilityRole="button"
                    >
                        <Text style={styles.retryText}>
                            Tentar novamente
                        </Text>
                    </TouchableOpacity>
                </View>
            ) : null}

            {/* CARREGAMENTO */}

            {carregando ? (
                <View style={styles.loadingNotice}>
                    <Ionicons
                        name="sync-outline"
                        size={15}
                        color={P.primaria}
                    />

                    <Text style={styles.loadingText}>
                        {resumo
                            ? "Atualizando relatório..."
                            : "Carregando relatório..."}
                    </Text>
                </View>
            ) : null}
        </>
    );
    // Evolução mensal
    const cartaoEvolucao = (
        <>
            <Cartao estilos={styles} style={styles.sectionCard}>
                {P.colorido && (
                    <View style={styles.faixa}>
                        <Mescla id="faixaEvolucao" cores={P.mesclaEspectro} direcao="horizontal" />
                    </View>
                )}

                <View style={styles.insightsCabecalho}>
                    <View style={styles.insightsIconeTitulo}>
                        <Ionicons name="stats-chart-outline" size={22} color={P.primaria} />
                    </View>

                    <View style={styles.sectionTitleTexts}>
                        <Text style={styles.sectionTitle}>Evolução mensal</Text>
                        <Text style={styles.sectionSubtitle}>
                            De janeiro até {formatarData(dataReferencia)}
                        </Text>
                    </View>
                </View>

                {/* Escolha da visão */}
                <View style={styles.visaoSeletor} accessibilityRole="tablist">
                    {MODOS_VISAO.map((m) => {
                        const ativo = m.id === modoVisao;
                        return (
                            <TouchableOpacity
                                key={m.id}
                                style={[styles.visaoBotao, ativo && styles.visaoBotaoAtivo]}
                                onPress={() => escolherVisao(m.id)}
                                accessibilityRole="tab"
                                accessibilityState={{ selected: ativo }}
                                accessibilityLabel={`Ver como ${m.rotulo.toLowerCase()}`}
                            >
                                <Ionicons
                                    name={m.icone}
                                    size={17}
                                    color={ativo ? P.primaria : P.textoSuave}
                                />
                                <Text style={[styles.visaoTexto, ativo && styles.visaoTextoAtivo]}>
                                    {m.rotulo}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {erroEvolucao ? (
                    <Text style={[styles.errorText, { marginBottom: 12 }]}>{erroEvolucao}</Text>
                ) : null}

                {semMovimentoNoAno ? (
                    <View style={styles.estadoContainer}>
                        <Ionicons name="stats-chart-outline" size={30} color={P.textoSuave} />
                        <Text style={styles.estadoTitulo}>Sem movimentações em {dataReferencia.getFullYear()}</Text>
                        <Text style={styles.estadoTexto}>
                            Registre entradas, gastos ou investimentos para ver a evolução mês a mês.
                        </Text>
                    </View>
                ) : modoVisao === "tabela" ? (
                    <>
                        <View style={styles.categoryHeader}>
                            <Text style={styles.categoryHeaderLabel}>MÊS</Text>
                            <Text style={[styles.categoryHeaderLabel, { textAlign: "center" }]}>ENTRADAS</Text>
                            <Text style={[styles.categoryHeaderLabel, { textAlign: "center" }]}>GASTOS</Text>
                            <Text style={[styles.categoryHeaderLabel, { textAlign: "center" }]}>INVEST.</Text>
                            <Text style={[styles.categoryHeaderLabel, { textAlign: mostrarColunaSaldoFinal ? "center" : "right" }]}>
                                RESULTADO
                            </Text>
                            {mostrarColunaSaldoFinal && (
                                <Text style={[styles.categoryHeaderLabel, { textAlign: "right" }]}>SALDO FINAL</Text>
                            )}
                        </View>

                        {linhasEvolucao.map((linha, i) => (
                            <View
                                key={linha.mes}
                                style={[
                                    styles.categoryRow,
                                    !mostrarColunaSaldoFinal && styles.tabelaLinhaComSaldo,
                                    i === linhasEvolucao.length - 1 && styles.tabelaLinhaAtual,
                                ]}
                            >
                                <Text style={[styles.categoryLabel, { flex: 1 }]}>{linha.mes}</Text>

                                <Text style={[styles.categoryValue, { color: P.corEntrada }]} numberOfLines={1} adjustsFontSizeToFit>
                                    {formatarDinheiro(linha.entradas)}
                                </Text>

                                <Text style={[styles.categoryValue, { color: P.corSaida }]} numberOfLines={1} adjustsFontSizeToFit>
                                    {formatarDinheiro(linha.gastos)}
                                </Text>

                                <Text style={[styles.categoryValue, { color: P.cores.violet }]} numberOfLines={1} adjustsFontSizeToFit>
                                    {formatarDinheiro(linha.investido)}
                                </Text>

                                {mostrarColunaSaldoFinal ? (
                                    <>
                                        <Text
                                            style={[styles.categoryValue, { color: linha.saldo < 0 ? P.corSaida : P.texto }]}
                                            numberOfLines={1}
                                            adjustsFontSizeToFit
                                        >
                                            {formatarDinheiro(linha.saldo)}
                                        </Text>
                                        <Text
                                            style={[styles.categoryValue, styles.tabelaTotalTexto, { textAlign: "right", color: linha.saldoFinal < 0 ? P.corSaida : P.texto }]}
                                            numberOfLines={1}
                                            adjustsFontSizeToFit
                                        >
                                            {formatarDinheiro(linha.saldoFinal)}
                                        </Text>
                                    </>
                                ) : (
                                    <Text
                                        style={[styles.categoryValue, { textAlign: "right", color: linha.saldo < 0 ? P.corSaida : P.texto }]}
                                        numberOfLines={1}
                                        adjustsFontSizeToFit
                                    >
                                        {formatarDinheiro(linha.saldo)}
                                    </Text>
                                )}
                                {/* Celular: sem espaço para mais uma coluna, o saldo final ocupa uma linha embaixo */}
                                {!mostrarColunaSaldoFinal && (
                                    <Text
                                        style={[styles.tabelaSaldoFinalPequeno, linha.saldoFinal < 0 && { color: P.corSaida }]}
                                        numberOfLines={1}
                                    >
                                        Saldo final {formatarDinheiro(linha.saldoFinal)}
                                    </Text>
                                )}
                            </View>
                        ))}

                        <View style={[styles.categoryRow, styles.tabelaTotal]}>
                            <Text style={[styles.categoryLabel, styles.tabelaTotalTexto, { flex: 1 }]}>Total</Text>

                            <Text style={[styles.categoryValue, styles.tabelaTotalTexto, { color: P.corEntrada }]} numberOfLines={1} adjustsFontSizeToFit>
                                {formatarDinheiro(totalAno.entradas)}
                            </Text>

                            <Text style={[styles.categoryValue, styles.tabelaTotalTexto, { color: P.corSaida }]} numberOfLines={1} adjustsFontSizeToFit>
                                {formatarDinheiro(totalAno.gastos)}
                            </Text>

                            <Text style={[styles.categoryValue, styles.tabelaTotalTexto, { color: P.cores.violet }]} numberOfLines={1} adjustsFontSizeToFit>
                                {formatarDinheiro(totalAno.investido)}
                            </Text>

                            <Text
                                style={[styles.categoryValue, styles.tabelaTotalTexto, { textAlign: mostrarColunaSaldoFinal ? "center" : "right", color: totalAno.saldo < 0 ? P.corSaida : P.texto }]}
                                numberOfLines={1}
                                adjustsFontSizeToFit
                            >
                                {formatarDinheiro(totalAno.saldo)}
                            </Text>
                            {/* O saldo final do ano é o do último mês: já está na linha dele */}
                            {mostrarColunaSaldoFinal && <Text style={styles.categoryValue} />}
                        </View>

                        {/* O que veio do ano anterior: não é um mês, fica identificado à parte */}
                        <View style={styles.sobrouAnoAnterior}>
                            <Ionicons name="return-down-forward-outline" size={16} color={P.primaria} />
                            <Text style={styles.sobrouAnoAnteriorTexto}>
                                Sobrou de {dataReferencia.getFullYear() - 1}:{" "}
                                <Text style={[styles.tabelaTotalTexto, saldoAnoAnterior < 0 && { color: P.corSaida }]}>
                                    {formatarDinheiro(saldoAnoAnterior)}
                                </Text>
                                . O saldo final de cada mês já inclui o que sobrou dos meses anteriores.
                            </Text>
                        </View>
                    </>
                ) : (
                    <>
                        {/* Legenda */}
                        <View style={styles.legendaLinha}>
                            {modoVisao === "saldo" ? (
                                <>
                                    <View style={styles.legendaItem}>
                                        <View style={[styles.legendaPonto, { backgroundColor: P.corEntrada }]} />
                                        <Text style={styles.legendaTexto}>Mês no azul</Text>
                                    </View>
                                    <View style={styles.legendaItem}>
                                        <View style={[styles.legendaPonto, { backgroundColor: P.corSaida }]} />
                                        <Text style={styles.legendaTexto}>Mês no vermelho</Text>
                                    </View>
                                </>
                            ) : (
                                <>
                                    <View style={styles.legendaItem}>
                                        <View style={[styles.legendaPonto, { backgroundColor: P.corEntrada }]} />
                                        <Text style={styles.legendaTexto}>Entradas</Text>
                                    </View>
                                    <View style={styles.legendaItem}>
                                        <View style={[styles.legendaPonto, { backgroundColor: P.corSaida }]} />
                                        <Text style={styles.legendaTexto}>Gastos</Text>
                                    </View>
                                    <View style={styles.legendaItem}>
                                        <View style={[styles.legendaPonto, { backgroundColor: P.cores.violet }]} />
                                        <Text style={styles.legendaTexto}>Investimentos</Text>
                                    </View>
                                </>
                            )}
                        </View>

                        <GraficoEvolucao
                            linhas={linhasEvolucao}
                            modo={modoVisao}
                            selecionado={indiceSelecionado}
                            onSelecionar={setMesSelecionado}
                            P={P}
                        />

                        {/* Detalhe do mês tocado */}
                        {linhaSelecionada ? (
                            <View style={styles.detalheMes}>
                                <Text style={styles.detalheTitulo}>{MESES_LONGO[indiceSelecionado]}</Text>

                                <View style={styles.detalheLinha}>
                                    <View style={styles.detalheItem}>
                                        <Text style={styles.detalheRotulo}>Entradas</Text>
                                        <Text style={[styles.detalheValor, { color: P.corEntrada }]} numberOfLines={1} adjustsFontSizeToFit>
                                            {formatarDinheiro(linhaSelecionada.entradas)}
                                        </Text>
                                    </View>

                                    <View style={styles.detalheItem}>
                                        <Text style={styles.detalheRotulo}>Gastos</Text>
                                        <Text style={[styles.detalheValor, { color: P.corSaida }]} numberOfLines={1} adjustsFontSizeToFit>
                                            {formatarDinheiro(linhaSelecionada.gastos)}
                                        </Text>
                                    </View>

                                    <View style={styles.detalheItem}>
                                        <Text style={styles.detalheRotulo}>Investido</Text>
                                        <Text style={[styles.detalheValor, { color: P.cores.violet }]} numberOfLines={1} adjustsFontSizeToFit>
                                            {formatarDinheiro(linhaSelecionada.investido)}
                                        </Text>
                                    </View>

                                    <View style={styles.detalheItem}>
                                        <Text style={styles.detalheRotulo}>Resultado</Text>
                                        <Text
                                            style={[styles.detalheValor, { color: linhaSelecionada.saldo < 0 ? P.corSaida : P.texto }]}
                                            numberOfLines={1}
                                            adjustsFontSizeToFit
                                        >
                                            {formatarDinheiro(linhaSelecionada.saldo)}
                                        </Text>
                                    </View>
                                </View>

                                {/* Como no banco: o que sobrou do mês anterior + o resultado = saldo no fim do mês */}
                                <View style={styles.detalheSaldoConta}>
                                    <View style={styles.detalheItem}>
                                        <View style={styles.detalheRotuloLinha}>
                                            <Ionicons name="return-down-forward-outline" size={12} color={P.textoSuave} />
                                            <Text style={[styles.detalheRotulo, { flexShrink: 1, marginBottom: 0 }]} numberOfLines={2}>
                                                Sobrou do mês anterior
                                            </Text>
                                        </View>
                                        <Text
                                            style={[styles.detalheValor, linhaSelecionada.sobrouMesAnterior < 0 && { color: P.corSaida }]}
                                            numberOfLines={1}
                                            adjustsFontSizeToFit
                                        >
                                            {formatarDinheiro(linhaSelecionada.sobrouMesAnterior)}
                                        </Text>
                                    </View>
                                    <View style={styles.detalheItem}>
                                        <Text style={styles.detalheRotulo} numberOfLines={2}>
                                            {mesSelecionadoEmAberto ? "Saldo previsto no fim do mês" : "Saldo final do mês"}
                                        </Text>
                                        <Text
                                            style={[styles.detalheValor, { color: linhaSelecionada.saldoFinal < 0 ? P.corSaida : P.primaria }]}
                                            numberOfLines={1}
                                            adjustsFontSizeToFit
                                        >
                                            {formatarDinheiro(linhaSelecionada.saldoFinal)}
                                        </Text>
                                    </View>
                                </View>
                            </View>
                        ) : null}
                    </>
                )}
            </Cartao>
        </>
    );
    // Entradas
    const cartaoEntradas = (
        <>
            <Cartao estilos={styles} style={styles.sectionCard}>
                {P.colorido && (
                    <View style={styles.faixa}>
                        <Mescla id="faixaEntradas" cores={P.mesclaEntradas} direcao="horizontal" />
                    </View>
                )}

                {renderizarCabecalhoSecao(
                    "iconeEntradas",
                    "trending-up",
                    P.corEntrada,
                    "Entradas",
                    "De onde vem seu dinheiro",
                    String(numero(resumo?.totalEntradas))
                )}

                {renderizarDistribuicao("ENTRADA")}
            </Cartao>
        </>
    );
    // Gastos
    const cartaoGastos = (
        <>
            <Cartao estilos={styles} style={styles.sectionCard}>
                {P.colorido && (
                    <View style={styles.faixa}>
                        <Mescla id="faixaSaidas" cores={P.mesclaSaidas} direcao="horizontal" />
                    </View>
                )}

                {renderizarCabecalhoSecao(
                    "iconeSaidas",
                    "trending-down",
                    P.corSaida,
                    "Gastos",
                    "Para onde vai seu dinheiro",
                    String(numero(resumo?.totalGastos))
                )}

                {renderizarDistribuicao("GASTO")}
            </Cartao>
        </>
    );
    // Investimentos
    const cartaoInvestimentos = (
        <>
            <Cartao estilos={styles} style={styles.sectionCard}>
                {P.colorido && (
                    <View style={styles.faixa}>
                        <Mescla id="faixaInvest" cores={[P.cores.violet, P.cores.cyan, P.cores.pink]} direcao="horizontal" />
                    </View>
                )}

                {renderizarCabecalhoSecao(
                    "iconeInvest",
                    "rocket-outline",
                    P.cores.violet,
                    "Investimentos",
                    "Onde você aplica e o que mais rende",
                    String(numero(resumo?.totalInvestido))
                )}

                {renderizarInvestimentos()}
            </Cartao>
        </>
    );
    // Insights (última seção)
    const cartaoInsights = (
        <>
            <Cartao estilos={styles} style={styles.sectionCard}>
                {P.colorido && (
                    <View style={styles.faixa}>
                        <Mescla id="faixaInsights" cores={P.mesclaEspectro} direcao="horizontal" />
                    </View>
                )}

                <View style={styles.insightsCabecalho}>
                    <View style={styles.insightsIconeTitulo}>
                        <Ionicons
                            name="bulb-outline"
                            size={22}
                            color={P.primaria}
                        />
                    </View>

                    <View style={styles.sectionTitleTexts}>
                        <Text style={styles.sectionTitle}>
                            Insights
                        </Text>

                        <Text style={styles.sectionSubtitle}>
                            O que seus números estão dizendo
                        </Text>
                    </View>
                </View>

                {insightsVisiveis.map((insight) => {
                    const cor = corDoTom(insight.tom);
                    return (
                        <View key={insight.id} style={styles.insightCard}>
                            <View style={[styles.insightIconeCirculo, { backgroundColor: comAlfa(cor, 0.16) }]}>
                                <Ionicons name={insight.icone} size={20} color={cor} />
                            </View>

                            <View style={styles.insightTextos}>
                                <Text style={styles.insightTitulo}>{insight.titulo}</Text>
                                <Text style={styles.insightTexto}>{insight.texto}</Text>
                            </View>

                            {insight.destaque ? (
                                <View style={[styles.insightPill, { backgroundColor: comAlfa(cor, 0.16) }]}>
                                    <Text
                                        style={[styles.insightPillTexto, { color: cor }]}
                                        numberOfLines={1}
                                        adjustsFontSizeToFit
                                    >
                                        {insight.destaque}
                                    </Text>
                                </View>
                            ) : null}
                        </View>
                    );
                })}

                {insights.length > 4 ? (
                    <TouchableOpacity
                        style={styles.verMais}
                        onPress={() => setVerTodosInsights((v) => !v)}
                        accessibilityRole="button"
                    >
                        <Text style={styles.verMaisTexto}>
                            {verTodosInsights ? "Mostrar menos" : `Ver todos (${insights.length})`}
                        </Text>
                        <Ionicons
                            name={verTodosInsights ? "chevron-up" : "chevron-down"}
                            size={15}
                            color={P.primaria}
                        />
                    </TouchableOpacity>
                ) : null}

                {insights.length === 0 && (
                    <View style={styles.estadoContainer}>
                        <Ionicons name="cloud-offline" size={32} color={P.textoSuave} />

                        <Text style={styles.estadoTitulo}>
                            Nenhuma movimentação neste período.
                        </Text>

                        <Text style={styles.estadoTexto}>
                            Registre entradas ou saídas para acompanhar sua vida financeira.
                        </Text>
                    </View>
                )}
            </Cartao>
        </>
    );

    const cabecalho = (
        <View style={styles.topo}>
            <View style={styles.topoTextos}>
                <Text style={styles.sobretitulo} numberOfLines={1}>Acompanhe sua vida financeira</Text>
                <Text style={styles.titulo} numberOfLines={1}>
                    Relatórios
                </Text>
            </View>
            {desktop && <View style={styles.periodoNoTopo}>{seletorPeriodo}</View>}
        </View>
    );

    return (
        <View style={styles.container}>
            <FundoBrilho P={P} />

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                {desktop ? (
                    <>
                        {cabecalho}
                        {avisos}
                        {/* Computador: evolução; entradas + gastos lado a lado; investimentos; insights por último */}
                        {cartaoEvolucao}
                        <View style={styles.linha}>
                            <View style={styles.colunaMetade}>{cartaoEntradas}</View>
                            <View style={styles.colunaMetade}>{cartaoGastos}</View>
                        </View>
                        {cartaoInvestimentos}
                        {cartaoInsights}
                    </>
                ) : (
                    <>
                        {assistente}
                        {cabecalho}
                        {seletorPeriodo}
                        {avisos}
                        {cartaoEvolucao}
                        {tipoLayout === "tablet" ? (
                            <View style={styles.linha}>
                                <View style={styles.colunaMetade}>{cartaoEntradas}</View>
                                <View style={styles.colunaMetade}>{cartaoGastos}</View>
                            </View>
                        ) : (
                            <>
                                {cartaoEntradas}
                                {cartaoGastos}
                            </>
                        )}
                        {cartaoInvestimentos}
                        {cartaoInsights}
                    </>
                )}

                <Text style={styles.footerNote}>
                    Os valores são referentes ao período selecionado.
                </Text>
            </ScrollView>
        </View>
    );
}

/* ───────────────────────── ESTILOS (gerados a partir da paleta do tema) ───────────────────────── */
function criarEstilos(P: Paleta, tipo: TipoLayout) {
    const desktop = tipo === "desktop";
    const celular = tipo === "celular";
    const vao = desktop ? 20 : 16;

    return StyleSheet.create({
        container: { flex: 1, backgroundColor: P.fundoBase },
        loadingScreen: { alignItems: "center", justifyContent: "center" },
        // No computador o conteúdo fica centralizado com largura máxima (no celular não muda nada).
        // Largura máxima por faixa de tela (mesmo ritmo do Início e de Transações).
        scrollContent: {
            width: "100%",
            maxWidth: desktop ? LARGURA_CONTEUDO.desktop : tipo === "tablet" ? LARGURA_CONTEUDO.tablet : undefined,
            alignSelf: "center",
            paddingHorizontal: desktop ? 24 : celular ? 18 : 28,
            paddingTop: desktop ? 28 : celular ? 54 : 40,
            paddingBottom: 48,
            gap: vao,
        },

        /* Grade */
        linha: { flexDirection: "row", alignItems: "stretch", gap: vao },
        colunaMetade: { flex: 1, minWidth: 0 },

        cartao: {
            borderRadius: 28,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            backgroundColor: P.cartaoFundo,
            overflow: "hidden",
            ...(P.escuro
                ? {}
                : { shadowColor: "#000000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 2 }),
        },

        /* Faixa colorida fina (só no tema colorido) */
        faixa: { position: "absolute", top: 0, left: 0, right: 0, height: 3 },

        /* Topo */
        topo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: celular ? 6 : 0 },
        topoTextos: { flex: 1, minWidth: 0 },
        sobretitulo: {
            fontFamily: FONTE.negrito,
            fontSize: 11.5,
            letterSpacing: 0.9,
            textTransform: "uppercase",
            color: P.primaria,
        },
        titulo: {
            fontFamily: FONTE.negrito,
            fontSize: desktop ? 30 : celular ? 22 : 26,
            letterSpacing: -0.6,
            color: P.texto,
            marginTop: 4,
        },
        periodoNoTopo: { width: 340 },

        /* Período */
        selectDate: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            paddingHorizontal: 14,
            paddingVertical: desktop ? 8 : 12,
        },
        dateIcon: {
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: P.botaoSuave,
        },
        dateTextContainer: { flex: 1, minWidth: 0 },
        dateCaption: {
            fontFamily: "PlusJakartaBold",
            fontSize: 9,
            letterSpacing: 0.8,
            color: P.textoSuave,
            marginBottom: 3,
        },
        textDate: {
            fontFamily: "PlusJakartaSemiBold",
            color: P.texto,
            fontSize: 15,
            textTransform: "capitalize",
        },
        dateNavigationButton: {
            width: 38,
            height: 38,
            borderRadius: 19,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: P.botaoSuave,
        },
        dateNavigationDisabled: { opacity: 0.45 },

        /* Avisos */
        errorNotice: {
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 8,
            padding: 14,
            borderRadius: 22,
            backgroundColor: P.vermelhoFundo,
        },
        errorText: { flex: 1, fontFamily: "PlusJakartaMedium", color: P.vermelho, fontSize: 12 },
        retryText: { fontFamily: "PlusJakartaBold", color: P.primaria, fontSize: 12 },
        loadingNotice: {
            flexDirection: "row",
            gap: 8,
            padding: 12,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: P.botaoSuave,
            borderRadius: 22,
        },
        loadingText: { fontFamily: "PlusJakartaMedium", color: P.textoSuave, fontSize: 12 },

        /* Seções */
        sectionCard: { flexGrow: 1, padding: desktop ? 22 : 18 },
        sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
        sectionTitleGroup: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minWidth: 0 },
        sectionIcon: {
            width: 42,
            height: 42,
            borderRadius: 21,
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
        },
        sectionTitleTexts: { flex: 1, minWidth: 0 },
        sectionTitle: { fontFamily: "PlusJakartaBold", color: P.texto, fontSize: 17 },
        sectionSubtitle: { fontFamily: "PlusJakartaMedium", color: P.textoSuave, fontSize: 11, marginTop: 3 },
        totalContainer: { alignItems: "flex-end", flexShrink: 0 },
        totalCaption: { fontFamily: "PlusJakartaBold", fontSize: 9, color: P.textoSuave, letterSpacing: 0.8, marginBottom: 3 },
        sectionTotal: { fontFamily: "PlusJakartaBold", fontSize: 16 },

        /* Anéis */
        chartContainer: { alignItems: "center", justifyContent: "center", paddingVertical: 14 },
        anelCentro: { position: "absolute", alignItems: "center", justifyContent: "center", width: 130 },
        anelTitulo: { fontFamily: P.fonteNumero, fontSize: 40, color: P.texto },
        anelTexto: { fontFamily: "PlusJakartaMedium", fontSize: 13, color: P.textoSuave, marginTop: 2 },
        anelCentroCompacto: { width: 108 },
        anelTituloCompacto: { fontSize: 28 },
        anelTextoCompacto: { fontSize: 11.5, textAlign: "center", lineHeight: 15 },

        /* Rosca dupla (anel externo + interno) */
        roscaDupla: { width: 236, height: 236, alignItems: "center", justifyContent: "center" },
        roscaInterna: { position: "absolute", alignItems: "center", justifyContent: "center" },
        roscaLegenda: { fontFamily: "PlusJakartaMedium", fontSize: 11, color: P.textoFraco, textAlign: "center", marginBottom: 14 },

        /* Lista por grupo / categoria */
        grupoBloco: { marginTop: 14, marginBottom: 4 },
        grupoCabecalho: {
            flexDirection: "row",
            alignItems: "center",
            gap: 9,
            paddingVertical: 9,
            marginBottom: 2,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: P.divisor,
        },
        grupoIcone: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
        grupoTextos: { flex: 1, minWidth: 0 },
        grupoTitulo: { fontFamily: "PlusJakartaBold", fontSize: 16, color: P.texto },
        grupoSubtitulo: { fontFamily: "PlusJakartaMedium", fontSize: 12, color: P.textoSuave, marginTop: 1 },
        aPagarNota: { fontFamily: FONTE.regular, fontSize: 12, lineHeight: 17, color: P.textoSuave, marginTop: 6, marginLeft: 44 },
        grupoValor: { fontFamily: "PlusJakartaBold", fontSize: 13 },
        catLinha: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
        catNome: { flex: 1, minWidth: 0, fontFamily: "PlusJakartaMedium", fontSize: 13, color: P.texto },
        catValor: { fontFamily: "PlusJakartaSemiBold", fontSize: 13, color: P.texto, maxWidth: 120 },
        catPct: { width: 44, textAlign: "right", fontFamily: "PlusJakartaMedium", fontSize: 12, color: P.textoSuave },
        // Categoria dentro de um grupo (Entradas/Gastos): recuada e mais suave que o título do grupo
        catLinhaFilha: { paddingLeft: 18, paddingVertical: 7 },
        catNomeFilha: { color: P.textoSuave, fontSize: 12.5 },
        catValorFilha: { fontFamily: "PlusJakartaMedium", fontSize: 12.5 },

        /* Investimentos */
        investPills: { flexDirection: "row", gap: 10, marginBottom: 10 },
        investPill: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 12, alignItems: "center" },
        investPillRotulo: { fontFamily: "PlusJakartaMedium", fontSize: 11.5, color: P.textoSuave },
        investPillValor: { fontFamily: "PlusJakartaBold", fontSize: 17, marginTop: 2, maxWidth: "100%" },
        investInfo: { flex: 1, minWidth: 0 },
        investTopo: { flexDirection: "row", alignItems: "center", gap: 6 },
        investDetalhe: { fontFamily: "PlusJakartaMedium", fontSize: 11, color: P.textoSuave, marginTop: 2 },
        investRent: { width: 58, fontFamily: "PlusJakartaBold" },
        investNota: { fontFamily: "PlusJakartaMedium", fontSize: 11, color: P.textoFraco, marginTop: 6 },
        investDetalheBox: { marginBottom: 10, marginLeft: 14, padding: 12, borderLeftWidth: 3, borderRadius: 12 },
        investResumoLinha: { flexDirection: "row", gap: 8 },
        investResumoItem: { flex: 1, minWidth: 0 },
        investResumoRotulo: { fontFamily: "PlusJakartaMedium", fontSize: 11, color: P.textoSuave },
        investResumoValor: { fontFamily: "PlusJakartaBold", fontSize: 14, marginTop: 2 },
        investResumoNota: { fontFamily: "PlusJakartaMedium", fontSize: 10.5, color: P.textoFraco, marginTop: 6 },
        investAportesTitulo: { fontFamily: "PlusJakartaBold", fontSize: 12.5, color: P.texto, marginTop: 12, marginBottom: 4 },
        investAporte: { paddingVertical: 9, borderTopWidth: StyleSheet.hairlineWidth },
        investAporteTopo: { flexDirection: "row", alignItems: "center", gap: 8 },
        investAporteNome: { flex: 1, minWidth: 0, fontFamily: "PlusJakartaSemiBold", fontSize: 13, color: P.texto },
        investAporteValor: { fontFamily: "PlusJakartaBold", fontSize: 13, color: P.texto },
        investAporteTexto: { flexShrink: 1, fontFamily: "PlusJakartaMedium", fontSize: 11.5, lineHeight: 17, color: P.textoSuave, marginTop: 2 },
        investAporteProjecao: { fontFamily: "PlusJakartaMedium", fontSize: 12.5, lineHeight: 18, color: P.texto, marginTop: 4 },
        juntoBox: { marginTop: 12, padding: 12, borderWidth: 1, borderRadius: 12 },
        juntoPrazos: { flexDirection: "row", gap: 8, marginTop: 4, marginBottom: 10 },
        juntoPrazo: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 14, borderWidth: 1 },
        juntoPrazoTexto: { fontFamily: "PlusJakartaBold", fontSize: 12 },
        juntoRotulo: { fontFamily: "PlusJakartaSemiBold", fontSize: 11.5, color: P.textoSuave },
        investTentarDeNovo: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6 },
        seloMelhor: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 9 },
        seloMelhorTexto: { fontFamily: "PlusJakartaBold", fontSize: 10 },
        dicaBox: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 12, marginTop: 12, borderRadius: 18, borderWidth: 1 },
        dicaTexto: { flex: 1, fontFamily: "PlusJakartaMedium", fontSize: 12, lineHeight: 18, color: P.texto },

        /* Categorias e tabela */
        categoryHeader: {
            flexDirection: "row",
            alignItems: "center",
            paddingBottom: 9,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: P.divisor,
            gap: 10,
        },
        categoryHeaderLabel: {
            flex: 1,
            fontFamily: "PlusJakartaBold",
            fontSize: 9,
            color: P.textoSuave,
            letterSpacing: 0.7,
        },
        percentageHeader: { flex: 0, width: 46, textAlign: "right" },
        categoryRow: {
            minHeight: 50,
            flexDirection: "row",
            alignItems: "center",
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: P.divisor,
            gap: 8,
        },
        lastCategoryRow: { borderBottomWidth: 0 },
        categoryName: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 9 },
        categoryDot: { width: 10, height: 10, borderRadius: 5 },
        categoryLabel: { flexShrink: 1, fontFamily: "PlusJakartaMedium", color: P.texto, fontSize: 13 },
        categoryValue: { flex: 1, textAlign: "center", fontFamily: "PlusJakartaSemiBold", color: P.texto, fontSize: 13 },
        categoryPercentage: { width: 46, textAlign: "right", fontFamily: "PlusJakartaMedium", color: P.textoSuave, fontSize: 12 },

        tabelaLinhaAtual: {
            backgroundColor: P.primariaFundo,
            borderRadius: 14,
            borderBottomWidth: 0,
            paddingHorizontal: 8,
            marginHorizontal: -8,
        },
        tabelaTotal: { borderBottomWidth: 0, borderTopWidth: 1, borderTopColor: P.divisor, marginTop: 4 },
        tabelaTotalTexto: { fontFamily: "PlusJakartaBold" },
        // Celular: a linha quebra e o "Saldo final" ocupa a largura toda, embaixo dos valores
        tabelaLinhaComSaldo: { flexWrap: "wrap", paddingVertical: 8, rowGap: 2 },
        tabelaSaldoFinalPequeno: {
            width: "100%",
            textAlign: "right",
            fontFamily: "PlusJakartaMedium",
            fontSize: 11.5,
            color: P.textoSuave,
        },
        sobrouAnoAnterior: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginTop: 12,
            padding: 12,
            borderRadius: 14,
            borderWidth: 1,
            borderStyle: "dashed",
            borderColor: P.divisor,
        },
        sobrouAnoAnteriorTexto: { flex: 1, fontFamily: "PlusJakartaMedium", fontSize: 12, color: P.textoSuave, lineHeight: 17 },

        /* Evolução: seletor de visão */
        visaoSeletor: {
            flexDirection: "row",
            gap: 8,
            marginBottom: 18,
        },
        visaoBotao: {
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            minHeight: 54,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: "transparent",
            backgroundColor: P.botaoSuave,
        },
        visaoBotaoAtivo: {
            backgroundColor: P.primariaFundo,
            borderColor: P.primaria,
        },
        visaoTexto: { fontFamily: "PlusJakartaMedium", fontSize: 11, color: P.textoSuave },
        visaoTextoAtivo: { fontFamily: "PlusJakartaBold", color: P.primaria },

        /* Evolução: legenda e detalhe */
        legendaLinha: { flexDirection: "row", alignItems: "center", gap: 18, marginBottom: 10 },
        legendaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
        legendaPonto: { width: 9, height: 9, borderRadius: 5 },
        legendaTexto: { fontFamily: "PlusJakartaMedium", fontSize: 11, color: P.textoSuave },

        detalheMes: {
            marginTop: 14,
            padding: 14,
            borderRadius: 22,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            backgroundColor: P.botaoSuave,
        },
        detalheTitulo: { fontFamily: "PlusJakartaBold", fontSize: 14, color: P.texto, marginBottom: 10 },
        detalheLinha: { flexDirection: "row", gap: 10 },
        detalheItem: { flex: 1, minWidth: 0 },
        detalheRotulo: { fontFamily: "PlusJakartaMedium", fontSize: 11, color: P.textoSuave, marginBottom: 3 },
        detalheValor: { fontFamily: "PlusJakartaBold", fontSize: 14, color: P.texto },
        detalheSaldoConta: {
            flexDirection: "row",
            alignItems: "flex-end", // rótulo em 2 linhas de um lado: os valores continuam alinhados
            gap: 10,
            marginTop: 12,
            paddingTop: 12,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: P.divisor,
        },
        detalheRotuloLinha: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 3 },

        /* Insights */
        insightsCabecalho: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
        insightsIconeTitulo: {
            width: 42,
            height: 42,
            borderRadius: 21,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: P.primariaFundo,
        },
        insightCard: {
            flexDirection: "row",
            gap: 12,
            alignItems: "center",
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            backgroundColor: P.botaoSuave,
            padding: 14,
            borderRadius: 22,
            marginBottom: 10,
        },
        insightIconeCirculo: {
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: "center",
            justifyContent: "center",
        },
        insightTextos: { flex: 1, minWidth: 0 },
        insightTitulo: { fontFamily: "PlusJakartaBold", fontSize: 13, lineHeight: 19, color: P.texto, marginBottom: 2 },
        insightTexto: { fontFamily: "PlusJakartaMedium", fontSize: 12, lineHeight: 18, color: P.textoSuave },
        insightPill: {
            maxWidth: "36%",
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 14,
        },
        insightPillTexto: { fontFamily: "PlusJakartaBold", fontSize: 12 },
        verMais: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            minHeight: 40,
            marginTop: 2,
        },
        verMaisTexto: { fontFamily: "PlusJakartaSemiBold", fontSize: 13, color: P.primaria },

        /* Estado vazio */
        estadoContainer: { minHeight: 130, alignItems: "center", justifyContent: "center", paddingVertical: 20, gap: 8 },
        estadoTitulo: { fontFamily: "PlusJakartaBold", color: P.texto, fontSize: 14, textAlign: "center" },
        estadoTexto: { fontFamily: "PlusJakartaMedium", color: P.textoSuave, fontSize: 12, textAlign: "center", paddingHorizontal: 12 },

        /* Rodapé */
        footerNote: {
            fontFamily: "PlusJakartaMedium",
            fontSize: 11,
            color: P.textoFraco,
            textAlign: "center",
            marginTop: 18,
        },
    });
}