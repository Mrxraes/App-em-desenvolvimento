import { API_BASE_URL, API_URL } from '@/constants/api';
import ChatFinanceiro from '@/components/ChatFinanceiro';
import React, {
    ReactNode,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import {
    ActivityIndicator,
    Animated,
    Dimensions,
    Easing,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleProp,
    StyleSheet,
    Text,
    TextInput,
    View,
    ViewStyle,
} from "react-native";

import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import SeletorData from "@/components/SeletorData";
import { useFonts } from "@expo-google-fonts/poppins";
import { useSessao } from "@/context/SessaoContext";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useTheme } from "@/context/ThemeContext";
import type { Tema } from "@/context/ThemeContext";
import NumeroAnimado from "@/components/NumeroAnimado";


/* ───────────────────────── TIPOS ───────────────────────── */
type Movimentacao = {
    id: number;
    nome: string;
    dataRegistro: string;
    valor: string;
    tipo: string;
    tabela: string;
    obs: string | null;
};

type TipoPopup = "visualizar" | "editar" | "excluir";

type RespostaOperacao = {
    sucesso: boolean;
    mensagem: string;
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

const TIPOS_ENTRADA = [
    { label: "Salário", value: "SALARIO" },
    { label: "Extra", value: "EXTRA" },
    { label: "Rendimentos", value: "RENDIMENTOS" },
];

const TIPOS_SAIDA = [
    { label: "Fixa", value: "FIXA" },
    { label: "Variável", value: "VARIAVEL" },
    { label: "Investimentos", value: "INVESTIMENTOS" },
];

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

/** Cor de texto (branco ou preto) que fica legível sobre `fundo`. */
function textoSobre(fundo: string): string {
    return contraste("#FFFFFF", fundo) >= contraste("#000000", fundo)
        ? "#FFFFFF"
        : "#000000";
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
                `[Transacoes] Cor "${chave}" ausente ou em formato não suportado. Usando valor padrão.`
            );
        }
    });
    return resultado;
}

/**
 * Mesma lógica da HomeScreen: o NOME do tema decide a identidade
 * (no 'colorido' entram as cores extras) e a luminância decide a legibilidade.
 */
function criarPaleta(bruto: CoresTema & Partial<Espectro>, tema: Tema) {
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

    const cores = {} as Espectro;
    (Object.keys(ESPECTRO_PADRAO) as (keyof Espectro)[]).forEach((chave) => {
        const valor = bruto?.[chave];
        const valida = typeof valor === "string" && paraRgb(valor) ? valor : null;
        if (colorido && !valida && __DEV__) {
            console.warn(`[Transacoes] Tema colorido sem a cor "${chave}". Usando valor padrão.`);
        }
        cores[chave] = garantirContraste(valida ?? ESPECTRO_PADRAO[chave], fundosDeTexto, 2.4, texto);
    });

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

    return {
        tema,
        colorido,
        escuro,
        fundoBase: fundo,
        superficie: base.surface, // fundo sólido (usado nos modais)
        texto,
        textoSuave,
        textoFraco,
        divisor: comAlfa(texto, escuro ? 0.12 : 0.1),
        botaoSuave: comAlfa(texto, 0.07),

        cartaoFundo: escuro ? comAlfa(texto, 0.06) : base.surface,
        cartaoBorda: escuro ? comAlfa(texto, 0.12) : bordaClara,

        primaria,
        primariaFundo: comAlfa(primaria, 0.16),
        // No colorido, o texto sobre os botões ativos precisa ser legível sobre a mescla violeta → rosa.
        sobrePrimaria: colorido
            ? textoSobre(misturar(cores.violet, cores.pink, 0.5))
            : textoSobre(primaria),

        verde,
        verdeFundo: comAlfa(verde, 0.14),
        sobreVerde: textoSobre(verde),
        vermelho,
        vermelhoFundo: comAlfa(vermelho, 0.14),
        sobreVermelho: textoSobre(vermelho),

        cores,
        blobs,
        corBrilho,
        corMes: colorido ? cores.cyan : primaria,
        corGerenciar: colorido ? cores.violet : primaria,

        // Degradês usados só no tema colorido.
        mesclaPrimaria: [cores.violet, cores.pink],
        mesclaEspectro: [cores.violet, cores.cyan, cores.emerald, cores.amber, cores.coral, cores.pink],
         // Arco-íris: vermelho → amarelo → verde → azul → violeta → rosa
        mesclaArcoIris: [cores.coral, cores.amber, cores.emerald, cores.cyan, cores.violet, cores.pink],

        overlay: comAlfa("#000000", escuro ? 0.65 : 0.5),
    };
}

type Paleta = ReturnType<typeof criarPaleta>;

/** Cor do ícone de cada movimentação. No tema colorido cada categoria ganha uma cor do espectro. */
function corCategoria(movimento: Movimentacao, P: Paleta): string {
    const semantica = movimento.tabela === "entrada" ? P.verde : P.vermelho;
    if (!P.colorido) return semantica;
    switch (movimento.tipo.toUpperCase()) {
        case "SALARIO": return P.cores.emerald;
        case "EXTRA": return P.cores.cyan;
        case "RENDIMENTO":
        case "RENDIMENTOS":
        case "INVESTIMENTO":
        case "INVESTIMENTOS": return P.cores.violet;
        case "FIXO":
        case "FIXA": return P.cores.coral;
        case "VARIAVEL": return P.cores.amber;
        default: return semantica;
    }
}

function obterIconeMovimentacao(movimento: Movimentacao): keyof typeof Ionicons.glyphMap {
    const tipo = movimento.tipo.toUpperCase();
    if (movimento.tabela === "entrada") {
        switch (tipo) {
            case "SALARIO": return "briefcase-outline";
            case "EXTRA": return "cash-outline";
            case "RENDIMENTO":
            case "RENDIMENTOS": return "trending-up-outline";
            default: return "add-circle-outline";
        }
    }
    switch (tipo) {
        case "FIXO":
        case "FIXA": return "home-outline";
        case "VARIAVEL": return "cart-outline";
        case "INVESTIMENTO":
        case "INVESTIMENTOS": return "trending-up-outline";
        default: return "remove-circle-outline";
    }
}

/* ───────────────────────── FUNÇÕES DE DATA / VALOR ───────────────────────── */
function converterData(data: string): Date {
    if (!data) {
        return new Date(NaN);
    }

    const dataNormalizada = data.includes("T") ? data : data.replace(" ", "T");

    const correspondencia = dataNormalizada.match(
        /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/
    );

    if (correspondencia) {
        const [, ano, mes, dia, hora, minuto, segundo = "0", milissegundos = "0"] = correspondencia;

        const resultado = new Date(
            Number(ano),
            Number(mes) - 1,
            Number(dia),
            Number(hora),
            Number(minuto),
            Number(segundo),
            Number(milissegundos.padEnd(3, "0").slice(0, 3))
        );

        if (
            resultado.getFullYear() !== Number(ano) ||
            resultado.getMonth() !== Number(mes) - 1 ||
            resultado.getDate() !== Number(dia)
        ) {
            return new Date(NaN);
        }

        return resultado;
    }

    return new Date(dataNormalizada);
}

function formatarData(data: string): string {
    const dataConvertida = converterData(data);

    if (Number.isNaN(dataConvertida.getTime())) {
        return "Data não definida";
    }

    const hoje = new Date();
    const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    const inicioDataMovimentacao = new Date(
        dataConvertida.getFullYear(),
        dataConvertida.getMonth(),
        dataConvertida.getDate()
    );

    const diferencaEmDias = Math.round(
        (inicioHoje.getTime() - inicioDataMovimentacao.getTime()) / (24 * 60 * 60 * 1000)
    );

    if (diferencaEmDias === 0) return "Hoje";
    if (diferencaEmDias === 1) return "Ontem";

    return dataConvertida.toLocaleDateString("pt-BR");
}

function formatarHorario(data: string): string {
    const dataConvertida = converterData(data);

    if (Number.isNaN(dataConvertida.getTime())) {
        return "--:--";
    }

    return dataConvertida.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
    });
}

function formatarDataHora(data: Date): string {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");
    const hora = String(data.getHours()).padStart(2, "0");
    const minuto = String(data.getMinutes()).padStart(2, "0");
    const segundo = String(data.getSeconds()).padStart(2, "0");

    return `${ano}-${mes}-${dia}T${hora}:${minuto}:${segundo}`;
}

function formatarMes(data: Date): string {
    const mes = data.toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric",
    });

    return mes.charAt(0).toUpperCase() + mes.slice(1);
}

function formatarMoeda(valor: string | number): string {
    const numero = Number(valor);

    return (Number.isFinite(numero) ? numero : 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

function converterValor(valor: string): number {
    const normalizado = valor
        .trim()
        .replace(/\s/g, "")
        .replace(/\./g, "")
        .replace(",", ".");

    return Number(normalizado);
}

function normalizarTabela(tabela: string): string {
    return tabela.trim().toLowerCase();
}

function obterNomeTipo(tipo: string): string {
    const nomes: Record<string, string> = {
        SALARIO: "Salário",
        EXTRA: "Extra",
        RENDIMENTO: "Rendimentos",
        RENDIMENTOS: "Rendimentos",
        FIXO: "Fixa",
        FIXA: "Fixa",
        VARIAVEL: "Variável",
        INVESTIMENTO: "Investimentos",
        INVESTIMENTOS: "Investimentos",
    };

    return nomes[tipo.toUpperCase()] ?? tipo;
}

/* ───────────────────────── COMPONENTES VISUAIS ───────────────────────── */
type Estilos = ReturnType<typeof criarEstilos>;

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
                            <RadialGradient key={i} id={`brilhoT${i}`} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry}>
                                <Stop offset="0" stopColor={b.cor} stopOpacity={b.op} />
                                <Stop offset="0.55" stopColor={b.cor} stopOpacity={b.op * 0.35} />
                                <Stop offset="1" stopColor={P.fundoBase} stopOpacity="0" />
                            </RadialGradient>
                        ))}
                    </Defs>
                    {P.blobs.map((_, i) => (
                        <Rect key={i} x={0} y={0} width={width} height={640} fill={`url(#brilhoT${i})`} />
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
 * Só use quando P.colorido for verdadeiro.
 */
function Mescla({
    id,
    cores,
    opacidade = 1,
    direcao = "diagonal",
}: {
    id: string; // precisa ser único para cada degradê na tela
    cores: string[];
    opacidade?: number;
    direcao?: "horizontal" | "diagonal";
}) {
    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
                <Defs>
                    <LinearGradient
                        id={id}
                        x1="0"
                        y1="0"
                        x2="1"
                        y2={direcao === "diagonal" ? "1" : "0"}
                    >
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

function LinhaDetalhe({
    icone,
    titulo,
    valor,
    P,
    estilos,
}: {
    icone: React.ComponentProps<typeof Ionicons>["name"];
    titulo: string;
    valor: string;
    P: Paleta;
    estilos: Estilos;
}) {
    return (
        <View style={estilos.linhaDetalhe}>
            <View style={estilos.linhaDetalheEsquerda}>
                <View style={estilos.linhaDetalheIcone}>
                    <Ionicons name={icone} size={18} color={P.textoSuave} />
                </View>
                <Text style={estilos.linhaDetalheTitulo}>{titulo}</Text>
            </View>
            <Text style={estilos.linhaDetalheValor}>{valor}</Text>
        </View>
    );
}

/* ───────────────────────── TELA ───────────────────────── */
export default function Transacoes() {
    const {
        modoGerenciamento: modoGerenciamentoParametro,
    } = useLocalSearchParams<{
        modoGerenciamento?: string;
    }>();

    // O contexto entrega o nome do tema e a paleta correspondente; a tela valida o nome
    // e deriva toda a aparência dele. Mudou o tema no contexto → useMemo recalcula tudo.
    const { tema, Colors, carregando: carregandoTema } = useTheme();
    const temaAtivo = validarTema(tema);

    const P = useMemo(() => criarPaleta(Colors, temaAtivo), [Colors, temaAtivo]);
    const estilos = useMemo(() => criarEstilos(P), [P]);

    const [fontsLoaded] = useFonts({
        PlusJakartaExtraLight: require("../../assets/fonts/PlusJakartaSans-ExtraLight.ttf"),
        PlusJakartaMedium: require("../../assets/fonts/PlusJakartaSans-Medium.ttf"),
        PlusJakartaBold: require("../../assets/fonts/PlusJakartaSans-Bold.ttf"),
        PlusJakartaSemiBold: require("../../assets/fonts/PlusJakartaSans-SemiBold.ttf"),
    });

    // O token vem só da sessão (memória + armazenamento seguro), nunca da URL.
    const { token } = useSessao();

    const [chatAberto, setChatAberto] = useState(false);

    const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([]);

    const [dataSelecionada, setDataSelecionada] = useState(new Date());

    const [filtro, setFiltro] = useState<"TODAS" | "ENTRADAS" | "SAIDAS">("TODAS");

    const [modoGerenciamento, setModoGerenciamento] = useState(false);

    function setarModoGerenciamento() {
        if (modoGerenciamentoParametro === "true") {
            setModoGerenciamento(true);
        }
    }

    const [carregando, setCarregando] = useState(false);
    const [salvando, setSalvando] = useState(false);

    const [popupVisivel, setPopupVisivel] = useState(false);
    const [popupVisivelMsg, setPopupVisivelMsg] = useState(false);
    const [popupSucesso, setPopupSucesso] = useState(false);
    const [popupTitulo, setPopupTitulo] = useState("");
    const [popupSubtitulo, setPopupSubtitulo] = useState("");

    const exibirPopup = (sucesso: boolean, titulo: string, subtitulo: string) => {
        setPopupSucesso(sucesso);
        setPopupTitulo(titulo);
        setPopupSubtitulo(subtitulo);
        setPopupVisivelMsg(true);
    };

    const [tipoPopup, setTipoPopup] = useState<TipoPopup>("visualizar");

    const [movimentacaoSelecionada, setMovimentacaoSelecionada] =
        useState<Movimentacao | null>(null);

    const [novoNome, setNovoNome] = useState("");
    const [novoValor, setNovoValor] = useState("");
    const [novoTipo, setNovoTipo] = useState("");
    const [novaObservacao, setNovaObservacao] = useState("");

    const [novaData, setNovaData] = useState(new Date());
    const [mostrarSeletorData, setMostrarSeletorData] = useState(false);
    const [mostrarSeletorHora, setMostrarSeletorHora] = useState(false);

    useEffect(() => {
        setarModoGerenciamento();
    }, [modoGerenciamentoParametro]);

    const buscarMovimentacoes = useCallback(async () => {
        if (!token) {
            return;
        }

        setCarregando(true);

        try {
            const response = await fetch(`${API_URL}/allMovimentacoes`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    token,
                    data: formatarDataHora(dataSelecionada),
                }),
            });

            if (!response.ok) {
                throw new Error(
                    `Não foi possível consultar as movimentações (${response.status}).`
                );
            }

            const dados: Movimentacao[] = await response.json();

            const dadosTratados = dados.map((movimento) => ({
                id: Number(movimento.id),
                nome: movimento.nome ?? "Sem nome",
                dataRegistro: movimento.dataRegistro ?? "",
                valor: String(movimento.valor ?? "0"),
                tipo: movimento.tipo ?? "",
                tabela: normalizarTabela(movimento.tabela ?? ""),
                obs: movimento.obs ?? null,
            }));

            dadosTratados.sort(
                (a, b) =>
                    converterData(b.dataRegistro).getTime() -
                    converterData(a.dataRegistro).getTime()
            );

            setMovimentacoes(dadosTratados);
        } catch (erro) {
            console.error("Erro ao carregar movimentações:", erro);

            exibirPopup(
                false,
                "Ops! Algo deu errado",
                "Não foi possível carregar as movimentações. Tente novamente."
            );
        } finally {
            setCarregando(false);
        }
    }, [token, dataSelecionada]);

    useEffect(() => {
        buscarMovimentacoes();
        setarModoGerenciamento();
    }, [buscarMovimentacoes, modoGerenciamentoParametro]);

    useFocusEffect(
        useCallback(() => {
            buscarMovimentacoes();
        }, [])
    );
    
    const movimentacoesFiltradas = useMemo(() => {
        if (filtro === "ENTRADAS") {
            return movimentacoes.filter((movimento) => movimento.tabela === "entrada");
        }

        if (filtro === "SAIDAS") {
            return movimentacoes.filter((movimento) => movimento.tabela === "saida");
        }

        return movimentacoes;
    }, [movimentacoes, filtro]);

    function mudarMes(diferenca: number) {
        setDataSelecionada((dataAtual) => {
            const nova = new Date(dataAtual);

            nova.setDate(1);
            nova.setMonth(nova.getMonth() + diferenca);

            return nova;
        });
    }

    function abrirVisualizacao(movimento: Movimentacao) {
        setMovimentacaoSelecionada(movimento);
        setTipoPopup("visualizar");
        setPopupVisivel(true);
    }

    function abrirEdicao(movimento: Movimentacao) {
        setMovimentacaoSelecionada(movimento);

        setNovoNome(movimento.nome);
        setNovoValor(String(movimento.valor).replace(".", ","));
        setNovoTipo(movimento.tipo);
        setNovaObservacao(movimento.obs ?? "");

        setNovaData(converterData(movimento.dataRegistro));

        setMostrarSeletorData(false);
        setMostrarSeletorHora(false);

        setTipoPopup("editar");
        setPopupVisivel(true);
    }

    function abrirExclusao(movimento: Movimentacao) {
        setMovimentacaoSelecionada(movimento);
        setTipoPopup("excluir");
        setPopupVisivel(true);
    }

    function fecharPopup() {
        if (salvando) {
            return;
        }

        setPopupVisivel(false);
        setMostrarSeletorData(false);
        setMostrarSeletorHora(false);
    }

    function validarEdicao(): boolean {
        if (!movimentacaoSelecionada) {
            return false;
        }

        if (!novoNome.trim()) {
            exibirPopup(false, "Campo obrigatório.", "Informe o nome da movimentação.");
            return false;
        }

        const valorNumerico = converterValor(novoValor);

        if (!Number.isFinite(valorNumerico) || valorNumerico <= 0) {
            exibirPopup(false, "Valor inválido", "Informe um valor numérico maior que zero.");
            return false;
        }

        if (!novoTipo.trim()) {
            exibirPopup(false, "Campo obrigatório", "Selecione uma categoria para a movimentação.");
            return false;
        }

        return true;
    }

    async function salvarAlteracao() {
        if (!token || !movimentacaoSelecionada) {
            exibirPopup(false, "Erro", "Não foi possível identificar a movimentação.");
            return;
        }

        if (!validarEdicao()) {
            return;
        }

        const original = movimentacaoSelecionada;
        const valorNumerico = converterValor(novoValor);

        const corpo = {
            token,
            tabela: original.tabela,
            id: original.id,

            nomeOriginal: original.nome,
            tipoOriginal: original.tipo,
            valorOriginal: Number(original.valor),
            dataRegistroOriginal: original.dataRegistro.replace(" ", "T"),
            obsOriginal: original.obs,

            novoNome: novoNome.trim(),
            novoValor: valorNumerico,
            novoTipo,
            novaDataRegistro: formatarDataHora(novaData),
            novaObs: novaObservacao.trim() || null,
        };

        setSalvando(true);

        try {
            const response = await fetch(`${API_URL}/alterarMovimentacao`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(corpo),
            });

            const resultado: RespostaOperacao = await response.json();

            if (!response.ok || !resultado.sucesso) {
                exibirPopup(
                    false,
                    "Não foi possível alterar",
                    resultado.mensagem ?? "Confira os dados e tente novamente."
                );

                return;
            }

            setPopupVisivel(false);

            await buscarMovimentacoes();

            exibirPopup(true, "Sucesso", resultado.mensagem || "Movimentação alterada com sucesso.");
        } catch (erro) {
            console.error("Erro ao alterar movimentação:", erro);

            exibirPopup(false, "Erro", "Não foi possível salvar a alteração. Verifique sua conexão.");
        } finally {
            setSalvando(false);
        }
    }

    async function confirmarExclusao() {
        if (!token || !movimentacaoSelecionada) {
            exibirPopup(false, "Erro", "Não foi possível identificar a movimentação.");
            return;
        }

        const original = movimentacaoSelecionada;

        const corpo = {
            token,
            tabela: original.tabela,
            id: original.id,

            nomeOriginal: original.nome,
            tipoOriginal: original.tipo,
            valorOriginal: Number(original.valor),
            dataRegistroOriginal: original.dataRegistro.replace(" ", "T"),
            obsOriginal: original.obs,
        };

        setSalvando(true);

        try {
            const response = await fetch(`${API_URL}/removerMovimentacao`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(corpo),
            });

            const resultado: RespostaOperacao = await response.json();

            if (!response.ok || !resultado.sucesso) {
                exibirPopup(
                    false,
                    "Não foi possível excluir",
                    resultado.mensagem ?? "Atualize a lista e tente novamente."
                );

                return;
            }

            setPopupVisivel(false);

            await buscarMovimentacoes();

            exibirPopup(true, "Sucesso", resultado.mensagem || "Movimentação excluída com sucesso.");
        } catch (erro) {
            console.error("Erro ao excluir movimentação:", erro);

            exibirPopup(false, "Erro", "Não foi possível excluir a movimentação. Verifique sua conexão.");
        } finally {
            setSalvando(false);
        }
    }

    function alterarDataSelecionada(_evento: unknown, data?: Date) {
        setMostrarSeletorData(false);

        if (data) {
            setNovaData((atual) => {
                const nova = new Date(atual);
                nova.setFullYear(data.getFullYear(), data.getMonth(), data.getDate());
                return nova;
            });
        }
    }

    function alterarHoraSelecionada(_evento: unknown, data?: Date) {
        setMostrarSeletorHora(false);

        if (data) {
            setNovaData((atual) => {
                const nova = new Date(atual);
                nova.setHours(data.getHours(), data.getMinutes(), 0, 0);
                return nova;
            });
        }
    }

    const tiposDisponiveis =
        movimentacaoSelecionada?.tabela === "entrada" ? TIPOS_ENTRADA : TIPOS_SAIDA;

    /* ───── Renderizadores do modal ───── */
    function renderizarCampo(
        titulo: string,
        valor: string,
        alterar: (texto: string) => void,
        opcoes: {
            teclado?: "default" | "decimal-pad";
            multiline?: boolean;
        } = {}
    ) {
        return (
            <View style={estilos.campoContainer}>
                <Text style={estilos.label}>{titulo}</Text>

                <TextInput
                    value={valor}
                    onChangeText={alterar}
                    style={[estilos.input, opcoes.multiline && estilos.inputMultiline]}
                    keyboardType={opcoes.teclado ?? "default"}
                    multiline={opcoes.multiline ?? false}
                    textAlignVertical={opcoes.multiline ? "top" : "center"}
                    placeholderTextColor={P.textoFraco}
                    selectionColor={P.primaria}
                    keyboardAppearance={P.escuro ? "dark" : "light"}
                />
            </View>
        );
    }

    function renderizarDetalhes() {
        if (!movimentacaoSelecionada) {
            return null;
        }

        const movimento = movimentacaoSelecionada;
        const ehEntrada = movimento.tabela === "entrada";
        const corIcone = corCategoria(movimento, P);
        const corValor = ehEntrada ? P.verde : P.vermelho;

        return (
            <View>
                <View style={estilos.detalheDestaque}>
                    <View style={[estilos.iconeGrande, { backgroundColor: comAlfa(corIcone, 0.14) }]}>
                        <Ionicons name={obterIconeMovimentacao(movimento)} size={28} color={corIcone} />
                    </View>

                    <Text style={estilos.detalheNome}>{movimento.nome}</Text>

                    <Text style={[estilos.detalheValor, { color: corValor }]}>
                        {ehEntrada ? "+ " : "- "}
                        <NumeroAnimado valor={movimento.valor} formatar={formatarMoeda} />
                    </Text>

                    <Text style={estilos.detalheSubtitulo}>{ehEntrada ? "Entrada" : "Saída"}</Text>
                </View>

                <View style={estilos.detalhesLista}>
                    <LinhaDetalhe P={P} estilos={estilos} icone="pricetag-outline" titulo="Categoria" valor={obterNomeTipo(movimento.tipo)} />
                    <LinhaDetalhe P={P} estilos={estilos} icone="calendar-outline" titulo="Data" valor={formatarData(movimento.dataRegistro)} />
                    <LinhaDetalhe P={P} estilos={estilos} icone="time-outline" titulo="Horário" valor={formatarHorario(movimento.dataRegistro)} />
                    <LinhaDetalhe
                        P={P}
                        estilos={estilos}
                        icone="document-text-outline"
                        titulo="Observações"
                        valor={movimento.obs?.trim() ? movimento.obs : "Nenhuma observação"}
                    />
                    <LinhaDetalhe P={P} estilos={estilos} icone="finger-print-outline" titulo="Identificador" valor={String(movimento.id)} />
                    <LinhaDetalhe
                        P={P}
                        estilos={estilos}
                        icone="server-outline"
                        titulo="Origem"
                        valor={ehEntrada ? "Tabela de entradas" : "Tabela de saídas"}
                    />
                </View>

                {modoGerenciamento && (
                    <View style={estilos.acoesDetalhes}>
                        <Pressable style={estilos.botaoSecundario} onPress={() => abrirEdicao(movimento)}>
                            <Ionicons name="create-outline" size={19} color={P.primaria} />
                            <Text style={estilos.textoBotaoSecundario}>Editar</Text>
                        </Pressable>

                        <Pressable style={estilos.botaoExcluir} onPress={() => abrirExclusao(movimento)}>
                            <Ionicons name="trash-outline" size={19} color={P.vermelho} />
                            <Text style={estilos.textoBotaoExcluir}>Excluir</Text>
                        </Pressable>
                    </View>
                )}
            </View>
        );
    }

    function renderizarEdicao() {
        if (!movimentacaoSelecionada) {
            return null;
        }

        return (
            <View>
                <View style={estilos.aviso}>
                    <Ionicons name="information-circle-outline" size={21} color={P.primaria} />
                    <Text style={estilos.avisoTexto}>
                        Modifique os campos desejados. Os dados originais serão conferidos antes de salvar.
                    </Text>
                </View>

                {renderizarCampo("Nome da movimentação", novoNome, setNovoNome)}

                {renderizarCampo("Valor (R$)", novoValor, setNovoValor, { teclado: "decimal-pad" })}

                <View style={estilos.campoContainer}>
                    <Text style={estilos.label}>Categoria</Text>

                    <View style={estilos.opcoesTipo}>
                        {tiposDisponiveis.map((tipo) => {
                            const selecionado = novoTipo === tipo.value;

                            return (
                                <Pressable
                                    key={tipo.value}
                                    onPress={() => setNovoTipo(tipo.value)}
                                    style={[estilos.opcaoTipo, selecionado && estilos.opcaoTipoSelecionada]}
                                >
                                    <Text
                                        style={[
                                            estilos.textoOpcaoTipo,
                                            selecionado && estilos.textoOpcaoTipoSelecionada,
                                        ]}
                                    >
                                        {tipo.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>

                <View style={estilos.campoContainer}>
                    <Text style={estilos.label}>Data</Text>

                    <Pressable style={estilos.campoData} onPress={() => setMostrarSeletorData(true)}>
                        <Text style={estilos.campoDataTexto}>{novaData.toLocaleDateString("pt-BR")}</Text>
                        <Ionicons name="calendar-outline" size={20} color={P.textoSuave} />
                    </Pressable>
                </View>

                <View style={estilos.campoContainer}>
                    <Text style={estilos.label}>Horário</Text>

                    <Pressable style={estilos.campoData} onPress={() => setMostrarSeletorHora(true)}>
                        <Text style={estilos.campoDataTexto}>
                            {novaData.toLocaleTimeString("pt-BR", {
                                hour: "2-digit",
                                minute: "2-digit",
                            })}
                        </Text>
                        <Ionicons name="time-outline" size={20} color={P.textoSuave} />
                    </Pressable>
                </View>

                {mostrarSeletorData && (
                    <SeletorData
                        value={novaData}
                        mode="date"
                        display={Platform.OS === "ios" ? "spinner" : "default"}
                        themeVariant={P.escuro ? "dark" : "light"}
                        onChange={alterarDataSelecionada}
                    />
                )}

                {mostrarSeletorHora && (
                    <SeletorData
                        value={novaData}
                        mode="time"
                        is24Hour
                        display={Platform.OS === "ios" ? "spinner" : "default"}
                        themeVariant={P.escuro ? "dark" : "light"}
                        onChange={alterarHoraSelecionada}
                    />
                )}

                {renderizarCampo("Observações", novaObservacao, setNovaObservacao, { multiline: true })}

                <View style={estilos.botoesRodape}>
                    <Pressable style={estilos.botaoCancelar} onPress={fecharPopup} disabled={salvando}>
                        <Text style={estilos.textoBotaoCancelar}>Cancelar</Text>
                    </Pressable>

                    <Pressable style={estilos.botaoPrincipal} onPress={salvarAlteracao} disabled={salvando}>
                        {P.colorido && <Mescla id="botaoSalvar" cores={P.mesclaPrimaria} />}
                        {salvando ? (
                            <ActivityIndicator color={P.sobrePrimaria} />
                        ) : (
                            <>
                                <Ionicons name="checkmark-circle-outline" size={20} color={P.sobrePrimaria} />
                                <Text style={estilos.textoBotaoPrincipal}>Salvar alterações</Text>
                            </>
                        )}
                    </Pressable>
                </View>
            </View>
        );
    }

    function renderizarConfirmacaoExclusao() {
        if (!movimentacaoSelecionada) {
            return null;
        }

        return (
            <View style={estilos.confirmacaoContainer}>
                <View style={estilos.iconeExclusao}>
                    <Ionicons name="trash-outline" size={30} color={P.vermelho} />
                </View>

                <Text style={estilos.confirmacaoTitulo}>Excluir movimentação?</Text>

                <Text style={estilos.confirmacaoTexto}>
                    Você está prestes a excluir{" "}
                    <Text style={estilos.textoNegrito}>{movimentacaoSelecionada.nome}</Text>, no valor de{" "}
                    <Text style={estilos.textoNegrito}>{formatarMoeda(movimentacaoSelecionada.valor)}</Text>.
                </Text>

                <Text style={estilos.confirmacaoAviso}>Essa operação não poderá ser desfeita.</Text>

                <View style={estilos.botoesRodape}>
                    <Pressable style={estilos.botaoCancelar} onPress={fecharPopup} disabled={salvando}>
                        <Text style={estilos.textoBotaoCancelar}>Cancelar</Text>
                    </Pressable>

                    <Pressable style={estilos.botaoExcluirConfirmacao} onPress={confirmarExclusao} disabled={salvando}>
                        {salvando ? (
                            <ActivityIndicator color={P.sobreVermelho} />
                        ) : (
                            <>
                                <Ionicons name="trash-outline" size={18} color={P.sobreVermelho} />
                                <Text style={estilos.textoBotaoExcluirConfirmacao}>Excluir</Text>
                            </>
                        )}
                    </Pressable>
                </View>
            </View>
        );
    }

    function renderizarMovimentacao(item: Movimentacao, index: number, lista: Movimentacao[]) {
        const ehEntrada = item.tabela === "entrada";
        const corIcone = corCategoria(item, P);
        const corValor = ehEntrada ? P.verde : P.vermelho;

        return (
            <View
                key={`${item.tabela}-${item.id}`}
                style={[estilos.linhaMov, index < lista.length - 1 && estilos.linhaMovBorda]}
            >
                <View style={[estilos.movIcone, { backgroundColor: comAlfa(corIcone, 0.14) }]}>
                    {P.colorido && (
                        <Mescla id={`icone${item.tabela}${item.id}`} cores={[corIcone, P.cores.pink]} opacidade={0.22} />
                    )}
                    <Ionicons name={obterIconeMovimentacao(item)} size={20} color={corIcone} />
                </View>

                <Pressable style={estilos.movInfo} onPress={() => abrirVisualizacao(item)}>
                    <Text style={estilos.movNome} numberOfLines={1}>
                        {item.nome}
                    </Text>

                    <Text style={estilos.movData}>
                        {obterNomeTipo(item.tipo)} · {formatarData(item.dataRegistro)} · {formatarHorario(item.dataRegistro)}
                    </Text>
                </Pressable>

                <View style={estilos.movLadoDireito}>
                    <Text style={[estilos.movValor, { color: corValor }]} numberOfLines={1} adjustsFontSizeToFit>
                        {ehEntrada ? "+ " : "- "}
                        <NumeroAnimado valor={item.valor} formatar={formatarMoeda} />
                    </Text>

                    {modoGerenciamento && (
                        <View style={estilos.acoesMov}>
                            <Pressable
                                style={estilos.acaoIcone}
                                onPress={() => abrirVisualizacao(item)}
                                accessibilityRole="button"
                                accessibilityLabel="Ver movimentação"
                            >
                                <Ionicons name="eye-outline" size={19} color={P.primaria} />
                            </Pressable>

                            <Pressable
                                style={estilos.acaoIcone}
                                onPress={() => abrirEdicao(item)}
                                accessibilityRole="button"
                                accessibilityLabel="Editar movimentação"
                            >
                                <Ionicons name="create-outline" size={19} color={P.primaria} />
                            </Pressable>

                            <Pressable
                                style={estilos.acaoIcone}
                                onPress={() => abrirExclusao(item)}
                                accessibilityRole="button"
                                accessibilityLabel="Excluir movimentação"
                            >
                                <Ionicons name="close-circle-outline" size={21} color={P.vermelho} />
                            </Pressable>
                        </View>
                    )}
                </View>
            </View>
        );
    }

    /* ───── Carregamento de fontes / tema ───── */
    if (!fontsLoaded || carregandoTema) {
        return (
            <View style={[estilos.container, estilos.loadingScreen]}>
                <ActivityIndicator size="large" color={P.primaria} />
            </View>
        );
    }

    const filtros: { label: string; value: "TODAS" | "ENTRADAS" | "SAIDAS" }[] = [
        { label: "Todas", value: "TODAS" },
        { label: "Entradas", value: "ENTRADAS" },
        { label: "Saídas", value: "SAIDAS" },
    ];

    return (
        <View style={estilos.container}>
            <FundoBrilho P={P} />

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={estilos.scrollContent}>
                {/* ───── CONSULTOR FINANCEIRO (abre o chat) ───── */}
                <Pressable
                    style={estilos.botaoConsultor}
                    onPress={() => setChatAberto(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Conversar com o consultor financeiro"
                >
                    {P.colorido && (
                        <Mescla id="botaoConsultor" cores={P.mesclaPrimaria} opacidade={0.12} direcao="horizontal" />
                    )}
                    <View style={estilos.botaoConsultorIcone}>
                        <Ionicons name="sparkles" size={18} color={P.primaria} />
                    </View>
                    <Text style={estilos.botaoConsultorTexto} numberOfLines={1}>
                        Converse com seu consultor financeiro
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color={P.textoSuave} />
                </Pressable>

                {/* ───── TOPO: título + gerenciar ───── */}
                <View style={estilos.topo}>
                    <View style={estilos.topoTextos}>
                        <Text style={estilos.subtituloTopo}>Acompanhe suas movimentações</Text>
                        <Text style={estilos.titulo} numberOfLines={1}>
                            Transações
                        </Text>
                    </View>

                    <Pressable
                        style={[estilos.botaoGerenciar, modoGerenciamento && estilos.botaoGerenciarAtivo]}
                        onPress={() => setModoGerenciamento((atual) => !atual)}
                        accessibilityRole="button"
                        accessibilityLabel={modoGerenciamento ? "Concluir gerenciamento" : "Gerenciar movimentações"}
                    >
                        {modoGerenciamento && P.colorido && <Mescla id="gerenciarAtivo" cores={P.mesclaPrimaria} />}
                        <Ionicons
                            name={modoGerenciamento ? "checkmark-outline" : "settings-outline"}
                            size={18}
                            color={modoGerenciamento ? P.sobrePrimaria : P.corGerenciar}
                        />
                        <Text style={[estilos.textoBotaoGerenciar, modoGerenciamento && estilos.textoBotaoGerenciarAtivo]}>
                            {modoGerenciamento ? "Concluir" : "Gerenciar"}
                        </Text>
                    </Pressable>
                </View>

                {/* ───── SELETOR DE MÊS ───── */}
                <Cartao estilos={estilos} style={estilos.seletorMes}>
                    {P.colorido && (
                        <View style={estilos.faixa}>
                            <Mescla id="faixaMes" cores={P.mesclaEspectro} direcao="horizontal" />
                        </View>
                    )}

                    <Pressable
                        onPress={() => mudarMes(-1)}
                        style={estilos.botaoMes}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel="Mês anterior"
                    >
                        <Ionicons name="chevron-back" size={22} color={P.corMes} />
                    </Pressable>

                    <View style={estilos.mesCentro}>
                        <Ionicons name="calendar-outline" size={18} color={P.corMes} />
                        <Text style={estilos.textoMes}>{formatarMes(dataSelecionada)}</Text>
                    </View>

                    <Pressable
                        onPress={() => mudarMes(1)}
                        style={estilos.botaoMes}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel="Próximo mês"
                    >
                        <Ionicons name="chevron-forward" size={22} color={P.corMes} />
                    </Pressable>
                </Cartao>

                {/* ───── FILTROS ───── */}
                <View style={estilos.filtros}>
                    {filtros.map((opcao) => {
                        const selecionado = filtro === opcao.value;

                        return (
                           <Pressable
                            key={opcao.value}
                            onPress={() => setFiltro(opcao.value)}
                            style={[estilos.filtroBotao, selecionado && estilos.filtroBotaoSelecionado]}
                            accessibilityRole="button"
                            accessibilityLabel={`Filtrar: ${opcao.label}`}
                        >
                            {selecionado && P.colorido && (
                                <Mescla id={`filtro${opcao.value}`} cores={P.mesclaArcoIris} direcao="horizontal" />
                            )}
                            <Text
                                style={[
                                    estilos.filtroTexto,
                                    selecionado && estilos.filtroTextoSelecionado,
                                    selecionado && P.colorido && estilos.filtroTextoArcoIris,
                                ]}
                            >
                                {opcao.label}
                            </Text>
                        </Pressable>
                        );
                    })}
                </View>

                {/* ───── LISTA ───── */}
                <View style={estilos.secaoCabecalho}>
                    <Text style={estilos.secaoTitulo}>Movimentações</Text>
                    <Text style={estilos.secaoQuantidade}>{movimentacoesFiltradas.length} registro(s)</Text>
                </View>

                {modoGerenciamento && (
                    <View style={estilos.aviso}>
                        <Ionicons name="information-circle-outline" size={19} color={P.primaria} />
                        <Text style={estilos.avisoTexto}>
                            Toque em uma movimentação para visualizar os detalhes ou use os ícones para editar e excluir.
                        </Text>
                    </View>
                )}

                <Cartao estilos={estilos} style={estilos.listaCartao}>
                    {carregando ? (
                        <View style={estilos.estadoContainer}>
                            <ActivityIndicator size="small" color={P.primaria} />
                            <Text style={estilos.estadoTexto}>Carregando movimentações...</Text>
                        </View>
                    ) : movimentacoesFiltradas.length === 0 ? (
                        <View style={estilos.estadoContainer}>
                            <Ionicons name="receipt-outline" size={30} color={P.textoSuave} />
                            <Text style={estilos.estadoTitulo}>Nenhuma movimentação</Text>
                            <Text style={estilos.estadoTexto}>Não há registros para esse mês e filtro.</Text>
                        </View>
                    ) : (
                        movimentacoesFiltradas.map(renderizarMovimentacao)
                    )}
                </Cartao>
            </ScrollView>

            {/* ───── MODAL: visualizar / editar / excluir ───── */}
            <Modal
                visible={popupVisivel}
                transparent
                animationType="fade"
                onRequestClose={fecharPopup}
                statusBarTranslucent
            >
                <View style={estilos.modalFundo}>
                    <KeyboardAvoidingView
                        behavior={Platform.OS === "ios" ? "padding" : undefined}
                        style={estilos.modalCentralizador}
                    >
                        <View style={estilos.modalCartao}>
                            {P.colorido && (
                                <View style={estilos.faixa}>
                                    <Mescla id="faixaModal" cores={P.mesclaEspectro} direcao="horizontal" />
                                </View>
                            )}

                            <View style={estilos.modalCabecalho}>
                                <Text style={estilos.modalTitulo}>
                                    {tipoPopup === "visualizar"
                                        ? "Detalhes da movimentação"
                                        : tipoPopup === "editar"
                                          ? "Editar movimentação"
                                          : "Confirmar exclusão"}
                                </Text>

                                <Pressable
                                    onPress={fecharPopup}
                                    disabled={salvando}
                                    style={estilos.fecharModal}
                                    accessibilityRole="button"
                                    accessibilityLabel="Fechar"
                                >
                                    <Ionicons name="close" size={22} color={P.textoSuave} />
                                </Pressable>
                            </View>

                            <ScrollView
                                style={estilos.modalConteudo}
                                contentContainerStyle={estilos.modalConteudoInterno}
                                keyboardShouldPersistTaps="handled"
                                showsVerticalScrollIndicator={false}
                            >
                                {tipoPopup === "visualizar" && renderizarDetalhes()}
                                {tipoPopup === "editar" && renderizarEdicao()}
                                {tipoPopup === "excluir" && renderizarConfirmacaoExclusao()}
                            </ScrollView>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            {/* ───── POP-UP DE MENSAGEM (sucesso / erro) ───── */}
            <Modal
                visible={popupVisivelMsg}
                transparent
                animationType="fade"
                onRequestClose={() => setPopupVisivelMsg(false)}
            >
                <View style={estilos.popupOverlay}>
                    <View style={estilos.popupContainer}>
                        <View
                            style={[
                                estilos.popupIcone,
                                { backgroundColor: popupSucesso ? P.verde : P.vermelho },
                            ]}
                        >
                            <Ionicons
                                name={popupSucesso ? "checkmark" : "close"}
                                size={34}
                                color={popupSucesso ? P.sobreVerde : P.sobreVermelho}
                            />
                        </View>

                        <Text style={estilos.popupTitulo}>{popupTitulo}</Text>

                        <Text style={estilos.popupSubtitulo}>{popupSubtitulo}</Text>

                        <Pressable
                            style={[
                                estilos.popupBotao,
                                { backgroundColor: popupSucesso ? P.verde : P.vermelho },
                            ]}
                            onPress={() => setPopupVisivelMsg(false)}
                        >
                            <Text
                                style={[
                                    estilos.popupBotaoTexto,
                                    { color: popupSucesso ? P.sobreVerde : P.sobreVermelho },
                                ]}
                            >
                                Entendi
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </Modal>

            <ChatFinanceiro
                visivel={chatAberto}
                aoFechar={() => setChatAberto(false)}
                P={P}
                apiUrl={API_BASE_URL}
                token={token ?? undefined}
                dataReferencia={dataSelecionada}
                pagina="transacoes"
            />
        </View>
    );
}

/* ───────────────────────── ESTILOS (gerados a partir da paleta do tema) ───────────────────────── */
function criarEstilos(P: Paleta) {
    return StyleSheet.create({
        container: { flex: 1, backgroundColor: P.fundoBase },
        loadingScreen: { alignItems: "center", justifyContent: "center" },
        // No computador o conteúdo fica centralizado com largura máxima (no celular não muda nada).
        scrollContent: { paddingHorizontal: 22, paddingTop: 58, paddingBottom: 48, width: "100%", maxWidth: 960, alignSelf: "center" },

        /* Botão do consultor financeiro (chat) — igual ao da Home */
        botaoConsultor: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            minHeight: 52,
            paddingLeft: 8,
            paddingRight: 16,
            marginBottom: 22,
            borderRadius: 26,
            backgroundColor: P.cartaoFundo,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            overflow: "hidden",
        },
        botaoConsultorIcone: {
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: P.primariaFundo,
        },
        botaoConsultorTexto: { flex: 1, fontFamily: "PlusJakartaSemiBold", fontSize: 14, color: P.textoSuave },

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

        /* Faixa colorida fina (tema colorido) */
        faixa: { position: "absolute", top: 0, left: 0, right: 0, height: 3 },

        /* Topo */
        topo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
        topoTextos: { flex: 1, minWidth: 0 },
        subtituloTopo: { fontFamily: "PlusJakartaMedium", fontSize: 14, color: P.textoSuave },
        titulo: { fontFamily: "PlusJakartaBold", fontSize: 22, color: P.texto, marginTop: 2 },
        botaoGerenciar: {
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            minHeight: 44,
            paddingHorizontal: 18,
            borderRadius: 22,
            backgroundColor: P.cartaoFundo,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            overflow: "hidden",
        },
        botaoGerenciarAtivo: { backgroundColor: P.primaria, borderColor: P.primaria },
        textoBotaoGerenciar: { fontFamily: "PlusJakartaSemiBold", fontSize: 14, color: P.corGerenciar },
        textoBotaoGerenciarAtivo: { color: P.sobrePrimaria },

        /* Seletor de mês */
        seletorMes: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 24,
            paddingHorizontal: 8,
            paddingVertical: 6,
        },
        botaoMes: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22 },
        mesCentro: { flexDirection: "row", alignItems: "center", gap: 8 },
        textoMes: { fontFamily: "PlusJakartaSemiBold", fontSize: 15, color: P.texto },

        /* Filtros */
        filtros: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 24 },
        filtroBotao: {
            minHeight: 44,
            justifyContent: "center",
            paddingHorizontal: 20,
            borderRadius: 22,
            backgroundColor: P.cartaoFundo,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            overflow: "hidden",
        },
        filtroBotaoSelecionado: { backgroundColor: P.primaria, borderColor: P.primaria },
        filtroTexto: { fontFamily: "PlusJakartaSemiBold", fontSize: 14, color: P.textoSuave },
        filtroTextoSelecionado: { color: P.sobrePrimaria },
        filtroTextoArcoIris: {
                    color: "#FFFFFF",
                    fontFamily: "PlusJakartaBold",
                    textShadowColor: "rgba(0,0,0,0.35)",
                    textShadowOffset: { width: 0, height: 1 },
                    textShadowRadius: 3,
                },
        /* Lista */
        secaoCabecalho: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 32, marginBottom: 12 },
        secaoTitulo: { fontFamily: "PlusJakartaBold", fontSize: 18, color: P.texto },
        secaoQuantidade: { fontFamily: "PlusJakartaMedium", fontSize: 12, color: P.textoFraco },
        listaCartao: { paddingHorizontal: 18, paddingVertical: 4 },
        linhaMov: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 68, paddingVertical: 12 },
        linhaMovBorda: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: P.divisor },
        movIcone: {
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
        },
        movInfo: { flex: 1, minWidth: 0 },
        movNome: { fontFamily: "PlusJakartaSemiBold", fontSize: 15, color: P.texto },
        movData: { fontFamily: "PlusJakartaMedium", fontSize: 12, color: P.textoSuave, marginTop: 2 },
        movLadoDireito: { alignItems: "flex-end", gap: 6, maxWidth: "42%" },
        movValor: { fontFamily: "PlusJakartaBold", fontSize: 15, textAlign: "right" },
        acoesMov: { flexDirection: "row", alignItems: "center" },
        acaoIcone: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },

        /* Avisos */
        aviso: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 8,
            backgroundColor: P.primariaFundo,
            borderRadius: 18,
            padding: 12,
            marginBottom: 14,
        },
        avisoTexto: { flex: 1, fontFamily: "PlusJakartaMedium", fontSize: 12, lineHeight: 18, color: P.textoSuave },

        /* Estados vazios */
        estadoContainer: { minHeight: 150, alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 20 },
        estadoTitulo: { fontFamily: "PlusJakartaBold", color: P.texto, fontSize: 15 },
        estadoTexto: { fontFamily: "PlusJakartaMedium", color: P.textoSuave, fontSize: 13, textAlign: "center", paddingHorizontal: 20 },

        /* Modal */
        modalFundo: { flex: 1, backgroundColor: P.overlay, justifyContent: "center", padding: 18 },
        // maxWidth: no computador o modal fica centralizado em vez de esticar pela tela toda.
        modalCentralizador: { width: "100%", maxWidth: 560, maxHeight: "90%", alignSelf: "center", justifyContent: "center" },
        modalCartao: {
            width: "100%",
            maxHeight: "100%",
            backgroundColor: P.superficie,
            borderRadius: 28,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            overflow: "hidden",
        },
        modalCabecalho: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 20,
            paddingVertical: 16,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: P.divisor,
        },
        modalTitulo: { flex: 1, fontFamily: "PlusJakartaBold", fontSize: 17, color: P.texto },
        fecharModal: {
            width: 36,
            height: 36,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 18,
            backgroundColor: P.botaoSuave,
            marginLeft: 12,
        },
        modalConteudo: { flexGrow: 0 },
        modalConteudoInterno: { padding: 20, paddingBottom: 24 },

        /* Detalhes */
        detalheDestaque: { alignItems: "center", paddingVertical: 10, paddingBottom: 25 },
        iconeGrande: { width: 62, height: 62, borderRadius: 31, alignItems: "center", justifyContent: "center", marginBottom: 15 },
        detalheNome: { fontFamily: "PlusJakartaBold", fontSize: 20, color: P.texto, textAlign: "center" },
        detalheValor: { fontFamily: "PlusJakartaBold", fontSize: 26, marginTop: 10 },
        detalheSubtitulo: { fontFamily: "PlusJakartaMedium", fontSize: 12, color: P.textoSuave, marginTop: 6 },
        detalhesLista: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: P.divisor },
        linhaDetalhe: {
            flexDirection: "row",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 12,
            paddingVertical: 14,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: P.divisor,
        },
        linhaDetalheEsquerda: { flexDirection: "row", alignItems: "center", gap: 9, flexShrink: 0 },
        linhaDetalheIcone: { width: 30, height: 30, borderRadius: 15, backgroundColor: P.botaoSuave, alignItems: "center", justifyContent: "center" },
        linhaDetalheTitulo: { fontFamily: "PlusJakartaMedium", fontSize: 12, color: P.textoSuave },
        linhaDetalheValor: { flex: 1, fontFamily: "PlusJakartaSemiBold", fontSize: 12, color: P.texto, textAlign: "right", lineHeight: 19 },
        acoesDetalhes: { flexDirection: "row", gap: 10, marginTop: 22 },
        botaoSecundario: {
            flex: 1,
            minHeight: 48,
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 7,
            borderRadius: 24,
            backgroundColor: P.primariaFundo,
        },
        textoBotaoSecundario: { fontFamily: "PlusJakartaBold", fontSize: 14, color: P.primaria },
        botaoExcluir: {
            flex: 1,
            minHeight: 48,
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 7,
            borderRadius: 24,
            backgroundColor: P.vermelhoFundo,
        },
        textoBotaoExcluir: { fontFamily: "PlusJakartaBold", fontSize: 14, color: P.vermelho },

        /* Edição */
        campoContainer: { marginBottom: 16 },
        label: { fontFamily: "PlusJakartaSemiBold", fontSize: 13, color: P.texto, marginBottom: 8 },
        input: {
            minHeight: 48,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            borderRadius: 18,
            paddingHorizontal: 16,
            fontFamily: "PlusJakartaMedium",
            fontSize: 14,
            color: P.texto,
            backgroundColor: P.botaoSuave,
        },
        inputMultiline: { minHeight: 100, paddingTop: 13 },
        opcoesTipo: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
        opcaoTipo: {
            minHeight: 40,
            justifyContent: "center",
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            backgroundColor: P.botaoSuave,
            borderRadius: 20,
            paddingHorizontal: 16,
        },
        opcaoTipoSelecionada: { backgroundColor: P.primariaFundo, borderColor: P.primaria },
        textoOpcaoTipo: { fontFamily: "PlusJakartaSemiBold", fontSize: 13, color: P.textoSuave },
        textoOpcaoTipoSelecionada: { color: P.primaria },
        campoData: {
            minHeight: 48,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            borderRadius: 18,
            paddingHorizontal: 16,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: P.botaoSuave,
        },
        campoDataTexto: { fontFamily: "PlusJakartaMedium", fontSize: 14, color: P.texto },

        /* Botões do rodapé */
        botoesRodape: { flexDirection: "row", gap: 10, marginTop: 10 },
        botaoCancelar: {
            flex: 1,
            minHeight: 48,
            justifyContent: "center",
            alignItems: "center",
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            borderRadius: 24,
            backgroundColor: P.botaoSuave,
        },
        textoBotaoCancelar: { fontFamily: "PlusJakartaSemiBold", fontSize: 14, color: P.textoSuave },
        botaoPrincipal: {
            flex: 1.5,
            minHeight: 48,
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 7,
            borderRadius: 24,
            backgroundColor: P.primaria,
            paddingHorizontal: 10,
            overflow: "hidden",
        },
        textoBotaoPrincipal: { fontFamily: "PlusJakartaBold", fontSize: 14, color: P.sobrePrimaria },
        botaoExcluirConfirmacao: {
            flex: 1.2,
            minHeight: 48,
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 7,
            borderRadius: 24,
            backgroundColor: P.vermelho,
        },
        textoBotaoExcluirConfirmacao: { fontFamily: "PlusJakartaBold", fontSize: 14, color: P.sobreVermelho },

        /* Confirmação de exclusão */
        confirmacaoContainer: { alignItems: "center", paddingTop: 10 },
        iconeExclusao: {
            width: 62,
            height: 62,
            borderRadius: 31,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: P.vermelhoFundo,
            marginBottom: 17,
        },
        confirmacaoTitulo: { fontFamily: "PlusJakartaBold", fontSize: 19, color: P.texto, textAlign: "center" },
        confirmacaoTexto: { fontFamily: "PlusJakartaMedium", fontSize: 14, lineHeight: 22, color: P.textoSuave, textAlign: "center", marginTop: 12 },
        textoNegrito: { fontFamily: "PlusJakartaBold", color: P.texto },
        confirmacaoAviso: { fontFamily: "PlusJakartaMedium", fontSize: 12, color: P.vermelho, marginTop: 12, marginBottom: 6, textAlign: "center" },

        /* Pop-up de mensagem */
        popupOverlay: { flex: 1, backgroundColor: P.overlay, justifyContent: "center", alignItems: "center", paddingHorizontal: 24 },
        popupContainer: {
            width: "100%",
            maxWidth: 340,
            backgroundColor: P.superficie,
            borderRadius: 28,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            paddingHorizontal: 24,
            paddingTop: 30,
            paddingBottom: 24,
            alignItems: "center",
        },
        popupIcone: { width: 72, height: 72, borderRadius: 36, justifyContent: "center", alignItems: "center", marginBottom: 20 },
        popupTitulo: { fontFamily: "PlusJakartaBold", fontSize: 21, color: P.texto, textAlign: "center", marginBottom: 10 },
        popupSubtitulo: { fontFamily: "PlusJakartaMedium", fontSize: 14, lineHeight: 22, color: P.textoSuave, textAlign: "center", marginBottom: 26 },
        popupBotao: { width: "100%", minHeight: 52, borderRadius: 26, justifyContent: "center", alignItems: "center" },
        popupBotaoTexto: { fontFamily: "PlusJakartaBold", fontSize: 15 },
    });
}