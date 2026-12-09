import { API_URL } from '@/constants/api';
import { useEffect, useMemo, useRef, useState } from "react";

import {
    ActivityIndicator,
    Animated,
    Dimensions,
    Easing,
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleProp,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    ViewStyle
} from "react-native";

import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import SeletorData from "@/components/SeletorData";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";

import {
    ThemeProvider,
    useTheme
} from "@/context/ThemeContext";
import type { Tema } from "@/context/ThemeContext";
import { useSessao } from "@/context/SessaoContext";
import IconeCategoria from "@/components/IconeCategoria";
import { FONTE } from "@/components/design/tokens";
import { corAPagar, EXPLICACAO_A_PAGAR, ICONE_A_PAGAR, ROTULO_A_PAGAR } from "@/components/design/aPagar";
import { corAReceber, EXPLICACAO_A_RECEBER, ICONE_A_RECEBER, ROTULO_A_RECEBER } from "@/components/design/aReceber";
import { corAInvestir, EXPLICACAO_A_INVESTIR, ICONE_A_INVESTIR, ROTULO_A_INVESTIR } from "@/components/design/aInvestir";
import { useLayout, type TipoLayout } from "@/hooks/use-layout";
import {
    carregarCategorias,
    categoriasDoGrupo,
    corDoGrupo,
    grupoDe,
    iconeDoGrupo,
    RENDIMENTOS_INVESTIMENTOS,
    type ArvoreCategorias,
    type Categoria,
    type Movimento,
    type Natureza,
} from "@/services/categorias";

// =====================================================
// TIPOS
// =====================================================

type TipoLancamento = "DESPESA" | "RECEITA" | "INVESTIMENTO";

/** Referência de um tipo de investimento (GET /api/taxasReferencia). */
type ReferenciaCategoria = {
    categoria: string;
    referenciaCodigo: string;
    referenciaNome: string;
    percentual: number | string;
    taxaAnualEfetiva: number | string;
    descricao: string;
};

/** Prévia da projeção (POST /api/simularInvestimento). */
type Simulacao = {
    projecao: Projecao | null;
    origem: "USUARIO" | "REFERENCIA" | "NENHUMA";
    referenciaDescricao: string | null;
    mensagem: string;
};

/** Projeção devolvida por /api/salvarInvestimento (quando a taxa é informada). */
type Projecao = {
    valorAplicado: number | string;
    valorFinal: number | string;
    rendimento: number | string;
    prazoMeses: number;
    taxaMensalPercentual: number | string;
};

// =====================================================
// UTILITÁRIOS DE COR (mesmos da Home)
// =====================================================

type CoresTema = ReturnType<typeof useTheme>["Colors"];

function paraRgb(cor: string): [number, number, number] | null {
    const c = (cor ?? "").trim();
    if (c.startsWith("#")) {
        let h = c.slice(1);
        if (h.length === 3 || h.length === 4) h = h.split("").map((x) => x + x).join("");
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

function garantirContraste(cor: string, fundos: string[], minimo: number, referencia: string): string {
    const ok = (c: string) => fundos.every((f) => contraste(c, f) >= minimo);
    if (ok(cor)) return cor;
    for (let t = 0.15; t <= 1.0001; t += 0.15) {
        const candidata = misturar(cor, referencia, t);
        if (ok(candidata)) return candidata;
    }
    return referencia;
}

// =====================================================
// PALETA DERIVADA DO TEMA (mesma lógica visual da Home)
// =====================================================

const CORES_PADRAO = {
    primary: "#6366F1",
    primaryDark: "#4F46E5",
    background: "#0B0A1A",
    surface: "#15132B",
    text: "#FFFFFF",
    textSecondary: "#A8A4C8",
    border: "#2A2745",
    success: "#34D399",
    error: "#F87171"
};

const ESPECTRO_PADRAO = {
    violet: "#8B5CF6",
    cyan: "#06B6D4",
    emerald: "#10B981",
    amber: "#F59E0B",
    coral: "#F43F5E",
    pink: "#EC4899"
};

type Espectro = typeof ESPECTRO_PADRAO;

function criarPaleta(bruto: CoresTema, tema: Tema) {

    const b = bruto as unknown as Record<string, string | undefined>;

    const base = { ...CORES_PADRAO } as Record<string, string>;
    (Object.keys(CORES_PADRAO) as (keyof typeof CORES_PADRAO)[]).forEach((chave) => {
        const valor = b?.[chave];
        if (typeof valor === "string" && paraRgb(valor)) base[chave] = valor;
    });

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
    const primaria = garantirContraste(base.primary, fundosDeTexto, 3, texto);
    const verde = garantirContraste(base.success, fundosDeTexto, 3, texto);
    const vermelho = garantirContraste(base.error, fundosDeTexto, 3, texto);

    const cores = {} as Espectro;
    (Object.keys(ESPECTRO_PADRAO) as (keyof Espectro)[]).forEach((chave) => {
        const valor = b?.[chave];
        const valida = typeof valor === "string" && paraRgb(valor) ? valor : null;
        cores[chave] = garantirContraste(valida ?? ESPECTRO_PADRAO[chave], fundosDeTexto, 2.4, texto);
    });
    const espectro = [cores.violet, cores.cyan, cores.emerald, cores.amber, cores.coral, cores.pink];

    const corBrilho = contraste(primaria, fundo) >= 1.6 ? primaria : texto;

    const blobs = colorido
        ? [
            { cor: cores.violet, cx: "58%", cy: "22%", rx: "80%", ry: "38%", op: 0.26 },
            { cor: cores.cyan, cx: "0%", cy: "44%", rx: "62%", ry: "28%", op: 0.18 },
            { cor: cores.pink, cx: "100%", cy: "12%", rx: "58%", ry: "26%", op: 0.18 }
        ]
        : [
            { cor: corBrilho, cx: "58%", cy: "30%", rx: "80%", ry: "46%", op: escuro ? 0.5 : 0.1 },
            { cor: corBrilho, cx: "8%", cy: "6%", rx: "60%", ry: "28%", op: escuro ? 0.3 : 0.06 }
        ];

    const bordaClara = contraste(base.border, base.surface) >= 1.1 ? base.border : comAlfa(texto, 0.14);

    // Texto sobre a cor primária (botão Salvar / Ok): o que tiver mais contraste.
    const textoSobrePrimaria =
        contraste("#FFFFFF", primaria) >= contraste("#000000", primaria) ? "#FFFFFF" : "#000000";

    return {
        tema,
        colorido,
        escuro,
        fundoBase: fundo,
        texto,
        textoSuave,
        divisor: comAlfa(texto, escuro ? 0.12 : 0.1),
        botaoSuave: comAlfa(texto, 0.07),

        cartaoFundo: escuro ? comAlfa(texto, 0.06) : base.surface,
        cartaoBorda: escuro ? comAlfa(texto, 0.12) : bordaClara,

        primaria,
        textoSobrePrimaria,
        verde,
        verdeFundo: comAlfa(verde, 0.14),
        vermelho,
        vermelhoFundo: comAlfa(vermelho, 0.14),

        cores,
        espectro,
        blobs,
        popFundo: escuro ? misturar(fundo, texto, 0.1) : base.surface
    };
}

type Paleta = ReturnType<typeof criarPaleta>;

// =====================================================
// FUNDO: BRILHO SUAVE (igual ao da Home)
// =====================================================

function FundoBrilho({ P }: { P: Paleta }) {

    const { width } = Dimensions.get("window");
    const respiro = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(respiro, { toValue: 1, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
                Animated.timing(respiro, { toValue: 0, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: true })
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
                            <RadialGradient key={i} id={`brilhoAdd${i}`} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry}>
                                <Stop offset="0" stopColor={b.cor} stopOpacity={b.op} />
                                <Stop offset="0.55" stopColor={b.cor} stopOpacity={b.op * 0.35} />
                                <Stop offset="1" stopColor={P.fundoBase} stopOpacity="0" />
                            </RadialGradient>
                        ))}
                    </Defs>
                    {P.blobs.map((_, i) => (
                        <Rect key={i} x={0} y={0} width={width} height={640} fill={`url(#brilhoAdd${i})`} />
                    ))}
                </Svg>
            </Animated.View>
        </View>
    );
}

// =====================================================
// MESCLA (degradê discreto, só no tema colorido)
// =====================================================

function Mescla({
    id,
    cores,
    opacidade = 1
}: {
    id: string;
    cores: string[];
    opacidade?: number;
}) {
    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
                <Defs>
                    <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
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

// =====================================================
// CARTÃO
// =====================================================

function Cartao({
    children,
    style,
    estilos
}: {
    children: React.ReactNode;
    style?: StyleProp<ViewStyle>;
    estilos: ReturnType<typeof criarStyles>;
}) {
    return <View style={[estilos.cartao, style]}>{children}</View>;
}

// =====================================================
// COMPONENTE INTERNO
// =====================================================

function AddContent() {

    // =====================================================
    // THEME CONTEXT
    // =====================================================

    const {
        Colors,
        tema,
        carregando
    } = useTheme();

    // Recria paleta e estilos quando o tema mudar.
    const P = useMemo(
        () => criarPaleta(Colors, tema),
        [Colors, tema]
    );

    const { tipo: tipoLayout } = useLayout();
    const desktop = tipoLayout === "desktop";

    const estilos = useMemo(
        () => criarStyles(P, tipoLayout),
        [P, tipoLayout]
    );

    // =====================================================
    // PARÂMETROS DE NAVEGAÇÃO
    // =====================================================

    const {
        escolha
    } = useLocalSearchParams<{
        escolha?: TipoLancamento;
    }>();

    // O token vem só da sessão (memória + armazenamento seguro), nunca da URL.
    const sessao = useSessao();
    const token = sessao.token ?? undefined;

    // =====================================================
    // DADOS DOS INPUTS
    // =====================================================

    const [nome, setNome] = useState("");
    const [data, setData] = useState(new Date());

    const [tipoLancamento, setTipoLancamento] = useState<TipoLancamento>("DESPESA");

    // Classificação: natureza (Fixa / Variável) → categoria
    const [natureza, setNatureza] = useState<Natureza | null>(null);
    const [categoria, setCategoria] = useState("");

    // Rendimentos: qual investimento rendeu (opcional)
    const [categoriaInvestimento, setCategoriaInvestimento] = useState("");

    // Investimento: dados opcionais da projeção
    const [taxa, setTaxa] = useState("");
    const [periodoTaxa, setPeriodoTaxa] = useState<"MES" | "ANO">("ANO");
    const [prazo, setPrazo] = useState("");

    const [valor, setValor] = useState("");
    const [observacao, setObservacao] = useState("");

    const [mostrarDatePicker, setMostrarDatePicker] = useState(false);

    // Opção "A pagar" (só em Despesa). Não é um dado novo: é um atalho para escolher
    // uma data futura. Quem classifica a despesa como "a pagar" é o back-end, pela data.
    const [aPagar, setAPagar] = useState(false);

    // =====================================================
    // ÁRVORE DE CATEGORIAS (vem do back-end)
    // =====================================================

    const [arvore, setArvore] = useState<ArvoreCategorias | null>(null);
    const [erroCategorias, setErroCategorias] = useState(false);
    const [tentativaCategorias, setTentativaCategorias] = useState(0);

    useEffect(() => {
        let ativo = true;

        carregarCategorias()
            .then((dados) => {
                if (ativo) {
                    setArvore(dados);
                    setErroCategorias(false);
                }
            })
            .catch((erro) => {
                console.warn("Não foi possível carregar as categorias:", erro);
                if (ativo) setErroCategorias(true);
            });

        return () => {
            ativo = false;
        };
    }, [tentativaCategorias]);

    // =====================================================
    // TAXAS DE REFERÊNCIA (Banco Central) E PRÉVIA DA PROJEÇÃO
    // =====================================================

    const [referencias, setReferencias] = useState<ReferenciaCategoria[]>([]);

    useEffect(() => {
        let ativo = true;

        fetch(`${API_URL}/taxasReferencia`)
            .then((r) => (r.ok ? r.json() : null))
            .then((dados) => {
                if (ativo && Array.isArray(dados?.referencias)) setReferencias(dados.referencias);
            })
            .catch((erro) => console.warn("Não foi possível carregar as taxas de referência:", erro));

        return () => {
            ativo = false;
        };
    }, []);

    // Prévia: recalculada (com atraso de 0,5 s) sempre que valor, tipo, taxa ou prazo mudam.
    // Guarda junto a "chave" dos dados usados, para nunca exibir prévia de dados antigos.
    const chaveSimulacao =
        tipoLancamento === "INVESTIMENTO" && categoria
            ? JSON.stringify({ valor, categoria, taxa, periodoTaxa, prazo })
            : null;

    const [simulacao, setSimulacao] = useState<{ chave: string; dados: Simulacao } | null>(null);

    useEffect(() => {
        if (!chaveSimulacao) return;

        const entrada = JSON.parse(chaveSimulacao) as {
            valor: string; categoria: string; taxa: string; periodoTaxa: "MES" | "ANO"; prazo: string;
        };

        const paraNumero = (texto: string) => {
            const limpo = (texto ?? "").trim().replace(/\s/g, "");
            if (!limpo) return null;
            const n = Number(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo);
            return Number.isFinite(n) ? n : null;
        };

        const valorNumero = paraNumero(entrada.valor);
        if (valorNumero === null || valorNumero <= 0) return;

        const taxaNumero = paraNumero(entrada.taxa);
        const prazoNumero = paraNumero(entrada.prazo);
        let ativo = true;

        const espera = setTimeout(() => {
            fetch(`${API_URL}/simularInvestimento`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    valor: valorNumero,
                    categoria: entrada.categoria,
                    taxaPercentual: taxaNumero,
                    periodoTaxa: taxaNumero === null ? null : entrada.periodoTaxa,
                    prazoMeses: prazoNumero === null ? null : Math.round(prazoNumero),
                }),
            })
                .then((r) => (r.ok ? r.json() : null))
                .then((dados: Simulacao | null) => {
                    if (ativo && dados) setSimulacao({ chave: chaveSimulacao, dados });
                })
                .catch((erro) => console.warn("Não foi possível simular o investimento:", erro));
        }, 500);

        return () => {
            ativo = false;
            clearTimeout(espera);
        };
    }, [chaveSimulacao]);

    const simulacaoAtual = simulacao && simulacao.chave === chaveSimulacao ? simulacao.dados : null;

    // =====================================================
    // MENSAGENS DE ERRO
    // =====================================================

    const [mostrarMsgNome, setMostrarMsgNome] = useState(false);
    const [msgNome, setMsgNome] = useState("");

    const [mostrarMsgValor, setMostrarMsgValor] = useState(false);
    const [msgValor, setMsgValor] = useState("");

    const [mostrarMsgObservacao, setMostrarMsgObservacao] = useState(false);
    const [msgObservacao, setMsgObservacao] = useState("");

    const [msgCategoria, setMsgCategoria] = useState("");
    const [msgTaxa, setMsgTaxa] = useState("");
    const [msgGeral, setMsgGeral] = useState("");

    const [salvando, setSalvando] = useState(false);

    // =====================================================
    // POP-UP DE SUCESSO
    // =====================================================

    const [mostrarPopUp, setMostrarPopUp] = useState(false);
    const [registroSalvo, setRegistroSalvo] = useState(false);
    const [projecao, setProjecao] = useState<Projecao | null>(null);
    const [dica, setDica] = useState("");

    // =====================================================
    // ALTERAR DESPESA / RECEITA / INVESTIMENTO
    // =====================================================

    const alterarTipoLancamento = (novoTipo: TipoLancamento) => {

        setTipoLancamento(novoTipo);
        setNatureza(null);
        setCategoria("");
        setCategoriaInvestimento("");
        setMsgCategoria("");
        setMsgTaxa("");
        setAPagar(false);

    };

    const escolherNatureza = (nova: Natureza) => {

        setNatureza(nova);
        setCategoria("");
        setCategoriaInvestimento("");
        setMsgCategoria("");

    };

    const escolherCategoria = (codigo: string) => {

        setCategoria(codigo);
        setMsgCategoria("");

        if (codigo !== RENDIMENTOS_INVESTIMENTOS) {
            setCategoriaInvestimento("");
        }

    };

    // =====================================================
    // DATA
    // =====================================================

    const alterarData = (
        event: any,
        selectedDate?: Date
    ) => {

        setMostrarDatePicker(false);

        if (selectedDate) {
            setData(selectedDate);
            // Mantém a chave "A pagar" de acordo com a data escolhida
            setAPagar(depoisDeHoje(selectedDate));
        }

    };

    // =====================================================
    // A PAGAR (atalho de data, só no formulário)
    // =====================================================

    const inicioDoDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const depoisDeHoje = (d: Date) => inicioDoDia(d).getTime() > inicioDoDia(new Date()).getTime();

    const amanha = () => {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        return d;
    };

    /** Ligar: a data passa para amanhã (se ainda não for futura). Desligar: volta para hoje. */
    const alternarAPagar = (ligar: boolean) => {
        setAPagar(ligar);
        if (ligar && !depoisDeHoje(data)) setData(amanha());
        if (!ligar && depoisDeHoje(data)) setData(new Date());
    };

    // =====================================================
    // FORMATAÇÃO
    // =====================================================

    const formatarData = (data: Date) => {

        const dia = String(data.getDate()).padStart(2, "0");
        const mes = String(data.getMonth() + 1).padStart(2, "0");
        const ano = data.getFullYear();

        return `${dia}/${mes}/${ano}`;

    };

    // "1.234,56" → 1234.56 · "50.5" → 50.5 · vazio/inválido → null
    const lerNumero = (texto: string): number | null => {

        const limpo = (texto ?? "").trim().replace(/\s/g, "");

        if (limpo === "") return null;

        const normalizado = limpo.includes(",")
            ? limpo.replace(/\./g, "").replace(",", ".")
            : limpo;

        const numero = Number(normalizado);

        return Number.isFinite(numero) ? numero : null;

    };

    const formatarDinheiro = (valor: number) =>
        valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

    // =====================================================
    // SALVAR
    // =====================================================

    const salvar = async () => {

        if (!token) {

            console.error("Token não encontrado.");
            setMsgGeral("Sessão expirada. Entre novamente.");

            return;

        }

        if (salvando) return;

        // Validação rápida antes de enviar (o back-end valida tudo de novo)
        if (!categoria) {
            setMsgCategoria(
                tipoLancamento === "INVESTIMENTO"
                    ? "Escolha o tipo de investimento."
                    : !natureza
                        ? (tipoLancamento === "DESPESA"
                            ? "Escolha se o gasto é fixo ou variável."
                            : "Escolha se a entrada é fixa ou variável.")
                        : "Escolha a categoria."
            );
            return;
        }

        setMsgGeral("");
        setSalvando(true);

        try {

            const valorNumero = lerNumero(valor);

            const corpoBase = {
                token: token,
                nome: nome,
                data: data,
                valor: valorNumero,
                observacao: observacao,
                categoria: categoria,
            };

            let endpoint = "salvarSaida";
            let corpo: Record<string, unknown> = corpoBase;

            if (tipoLancamento === "RECEITA") {
                endpoint = "salvarEntrada";
                corpo = {
                    ...corpoBase,
                    categoriaInvestimento: categoria === RENDIMENTOS_INVESTIMENTOS && categoriaInvestimento
                        ? categoriaInvestimento
                        : null,
                };
            } else if (tipoLancamento === "INVESTIMENTO") {
                const taxaNumero = lerNumero(taxa);
                const prazoNumero = lerNumero(prazo);
                endpoint = "salvarInvestimento";
                corpo = {
                    ...corpoBase,
                    taxaPercentual: taxaNumero,
                    periodoTaxa: taxaNumero === null ? null : periodoTaxa,
                    prazoMeses: prazoNumero === null ? null : Math.round(prazoNumero),
                };
            }

            const response = await fetch(`${API_URL}/${endpoint}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(corpo),
            });

            if (!response.ok) {
                throw new Error(`Servidor respondeu ${response.status}`);
            }

            const resposta = await response.json();

            const salvo: boolean = tipoLancamento === "INVESTIMENTO"
                ? resposta.investimentoSalvo === true
                : tipoLancamento === "RECEITA"
                    ? resposta.entradaSalva === true
                    : resposta.saidaSalva === true;

            // Erros por campo (mensagem vazia = campo ok)
            setMostrarMsgNome(!!resposta.mensagemNome);
            setMsgNome(resposta.mensagemNome ?? "");

            setMostrarMsgValor(!!resposta.mensagemValor);
            setMsgValor(resposta.mensagemValor ?? "");

            setMostrarMsgObservacao(!!resposta.mensagemObs);
            setMsgObservacao(resposta.mensagemObs ?? "");

            setMsgCategoria(resposta.mensagemCategoria ?? "");
            setMsgTaxa(resposta.mensagemTaxa ?? "");

            if (salvo) {
                setProjecao(resposta.projecao ?? null);
                setDica(resposta.dica ?? "");
                setRegistroSalvo(true);
                setMostrarPopUp(true);
            } else {
                const temErroCampo = !!(resposta.mensagemNome || resposta.mensagemValor || resposta.mensagemObs
                    || resposta.mensagemCategoria || resposta.mensagemTaxa);
                setMsgGeral(temErroCampo ? "" : (resposta.mensagemSucesso || "Não foi possível salvar. Tente novamente."));
            }

        } catch (error) {

            console.error("Erro ao salvar movimentação:", error);
            setMsgGeral("Não foi possível se conectar ao servidor. Confira o valor informado e tente novamente.");

        } finally {

            setSalvando(false);

        }

    };

    // =====================================================
    // CARREGAR ESCOLHA INICIAL
    // =====================================================

    useEffect(() => {

        if (
            escolha === "DESPESA" ||
            escolha === "RECEITA" ||
            escolha === "INVESTIMENTO"
        ) {

            setTipoLancamento(escolha);

        }

    }, [escolha]);

    // =====================================================
    // VOLTAR
    // =====================================================

    const backDash = async () => {

        router.back();

    };

    // =====================================================
    // CARREGAMENTO DO TEMA
    // =====================================================

    if (carregando) {

        return (
            <View style={estilos.container} />
        );

    }

    // =====================================================
    // AUXILIARES DE INTERFACE
    // =====================================================

    const ehDespesa = tipoLancamento === "DESPESA";
    const ehInvestimento = tipoLancamento === "INVESTIMENTO";
    const movimento: Movimento = ehInvestimento ? "INVESTIMENTO" : ehDespesa ? "GASTO" : "ENTRADA";

    const naturezas: { valor: Natureza; rotulo: string }[] = ehDespesa
        ? [{ valor: "FIXA", rotulo: "Gasto fixo" }, { valor: "VARIAVEL", rotulo: "Gasto variável" }]
        : [{ valor: "FIXA", rotulo: "Entrada fixa" }, { valor: "VARIAVEL", rotulo: "Entrada variável" }];

    const categoriasVisiveis = ehInvestimento || natureza
        ? categoriasDoGrupo(arvore, movimento, natureza)
        : [];

    const categoriasInvestimento = categoriasDoGrupo(arvore, "INVESTIMENTO", null);

    const ehRendimento = categoria === RENDIMENTOS_INVESTIMENTOS;

    const referenciaEscolhida = ehInvestimento ? referencias.find((r) => r.categoria === categoria) : undefined;

    const usarTaxaReferencia = () => {
        if (!referenciaEscolhida) return;
        setTaxa(Number(referenciaEscolhida.taxaAnualEfetiva).toFixed(2).replace(".", ","));
        setPeriodoTaxa("ANO");
        setMsgTaxa("");
    };

    const mensagemErro = (texto: string) => (
        <View style={estilos.errorContainer}>
            <Ionicons
                name="alert-circle-outline"
                size={16}
                color={P.vermelho}
            />
            <Text style={estilos.errorText}>
                {texto}
            </Text>
        </View>
    );

    // Aviso que incentiva preencher os dados opcionais
    const avisoOpcional = (texto: string) => (
        <View style={[estilos.dicaBox, { borderColor: comAlfa(P.cores.violet, 0.4), backgroundColor: comAlfa(P.cores.violet, 0.1) }]}>
            <Ionicons name="sparkles-outline" size={18} color={P.cores.violet} />
            <Text style={estilos.dicaTexto}>{texto}</Text>
        </View>
    );

    // Grade de categorias (ícone na cor do grupo)
    const gradeCategorias = (
        lista: Categoria[],
        selecionado: string,
        aoEscolher: (codigo: string) => void,
        prefixo: string
    ) => (
        <View style={estilos.categoriaGrade}>
            {lista.map((c) => {
                const cor = corDoGrupo(c.movimento, c.natureza, P.cores);
                const ativa = selecionado === c.codigo;

                return (
                    <TouchableOpacity
                        key={`${prefixo}-${c.codigo}`}
                        style={[
                            estilos.categoriaItem,
                            ativa && { borderColor: cor, backgroundColor: comAlfa(cor, 0.12) },
                        ]}
                        onPress={() => aoEscolher(c.codigo)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: ativa }}
                        accessibilityLabel={c.nome}
                    >
                        <IconeCategoria icone={c.icone} cor={cor} tamanho={40} destaque={ativa} />
                        <Text
                            style={[estilos.categoriaTexto, ativa && { color: P.texto, fontFamily: "PlusJakartaBold" }]}
                            numberOfLines={2}
                        >
                            {c.nome}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );

    // =====================================================
    // INTERFACE
    // =====================================================

    const cabecalho = (
        <View style={estilos.header}>
            <TouchableOpacity
                style={estilos.backButton}
                onPress={backDash}
                accessibilityRole="button"
                accessibilityLabel="Voltar"
            >
                <Ionicons name="arrow-back" size={22} color={P.texto} />
            </TouchableOpacity>

            <View style={estilos.headerText}>
                <Text style={estilos.sobretitulo} numberOfLines={1}>
                    Novo lançamento
                </Text>

                <Text style={estilos.title}>
                    {ehInvestimento
                        ? "Adicionar investimento"
                        : ehDespesa
                            ? "Adicionar gasto"
                            : "Adicionar entrada"
                    }
                </Text>

                <Text style={estilos.subtitle}>
                    Informe os dados para registrar
                    {ehInvestimento
                        ? " seu investimento."
                        : ehDespesa
                            ? " seu gasto."
                            : " sua entrada."
                    }
                </Text>
            </View>
        </View>
    );

    // DESPESA / RECEITA / INVESTIMENTO
    const cartaoTipo = (
        <Cartao estilos={estilos} style={estilos.secao}>

            <Text style={estilos.label}>
                Lançamento
            </Text>

            <View style={estilos.typeContainer}>

                {([
                    { valor: "DESPESA", rotulo: "Despesa", icone: "arrow-down", cor: P.vermelho, fundo: P.vermelhoFundo },
                    { valor: "RECEITA", rotulo: "Receita", icone: "arrow-up", cor: P.verde, fundo: P.verdeFundo },
                    { valor: "INVESTIMENTO", rotulo: "Investimento", icone: "rocket-outline", cor: P.cores.violet, fundo: comAlfa(P.cores.violet, 0.14) },
                ] as const).map((opcao) => {

                    const ativo = tipoLancamento === opcao.valor;

                    return (
                        <TouchableOpacity
                            key={opcao.valor}
                            style={[
                                estilos.typeButton,
                                ativo && { backgroundColor: opcao.fundo, borderColor: opcao.cor },
                            ]}
                            onPress={() => alterarTipoLancamento(opcao.valor)}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: ativo }}
                        >

                            <Ionicons
                                name={opcao.icone}
                                size={20}
                                color={ativo ? opcao.cor : P.textoSuave}
                            />

                            <Text
                                style={[estilos.typeText, ativo && { color: opcao.cor }]}
                                numberOfLines={1}
                            >
                                {opcao.rotulo}
                            </Text>

                        </TouchableOpacity>
                    );

                })}

            </View>

        </Cartao>
    );

    const cartaoNome = (
        <Cartao estilos={estilos} style={estilos.secao}>

            <Text style={estilos.label}>
                {ehInvestimento ? "Qual investimento?" : "Nome"}
            </Text>

            <View style={estilos.inputWrapper}>

                <Ionicons
                    name="pricetag-outline"
                    size={21}
                    color={P.textoSuave}
                />

                <TextInput
                    style={estilos.input}
                    placeholder={
                        ehInvestimento
                            ? "Ex.: CDB Banco X, Tesouro Selic..."
                            : ehDespesa
                                ? "Ex.: Supermercado, Conta de luz..."
                                : "Ex.: Salário, Freelance..."
                    }
                    placeholderTextColor={P.textoSuave}
                    value={nome}
                    onChangeText={setNome}
                />

            </View>

            {mostrarMsgNome && mensagemErro(msgNome)}

        </Cartao>
    );

    const cartaoData = (
        <Cartao estilos={estilos} style={estilos.secao}>

            <Text style={estilos.label}>
                Data
            </Text>

            <TouchableOpacity
                style={estilos.inputWrapper}
                onPress={() => setMostrarDatePicker(true)}
            >

                <Ionicons
                    name="calendar-outline"
                    size={21}
                    color={P.textoSuave}
                />

                <Text style={estilos.dateText}>
                    {formatarData(data)}
                </Text>

                <Ionicons
                    name="chevron-down"
                    size={18}
                    color={P.textoSuave}
                />

            </TouchableOpacity>

            {mostrarDatePicker && (

                <SeletorData
                    value={data}
                    mode="date"
                    display={
                        Platform.OS === "ios"
                            ? "spinner"
                            : "default"
                    }
                    themeVariant={
                        P.escuro
                            ? "dark"
                            : "light"
                    }
                    onChange={alterarData}
                    minimumDate={aPagar ? inicioDoDia(amanha()) : undefined}
                />

            )}

        </Cartao>
    );

    // A PAGAR (despesa) / A RECEBER (receita) / A INVESTIR (investimento): a mesma chave de data futura,
    // com a identidade de cada um. A variável aPagar guarda a chave nos três casos; quem classifica é o
    // back-end, pela data.
    const ehReceita = !ehDespesa && !ehInvestimento;
    const futuro = ehDespesa
        ? {
              cor: corAPagar(P.escuro),
              rotulo: ROTULO_A_PAGAR,
              icone: ICONE_A_PAGAR,
              sub: "Despesa prevista para uma data futura",
              acessibilidade: "Marcar como a pagar",
              explicacao: `${EXPLICACAO_A_PAGAR} Ela aparece no indicador A pagar do Início e separada nos Relatórios.`,
          }
        : ehInvestimento
          ? {
                cor: corAInvestir(P.escuro),
                rotulo: ROTULO_A_INVESTIR,
                icone: ICONE_A_INVESTIR,
                sub: "Aporte agendado para uma data futura",
                acessibilidade: "Marcar como a investir",
                explicacao: `${EXPLICACAO_A_INVESTIR} Ele aparece no indicador A investir do Início.`,
            }
          : {
                cor: corAReceber(P.escuro),
                rotulo: ROTULO_A_RECEBER,
                icone: ICONE_A_RECEBER,
                sub: "Entrada prevista para uma data futura",
                acessibilidade: "Marcar como a receber",
                explicacao: `${EXPLICACAO_A_RECEBER} Ela aparece no indicador A receber do Início e separada nos Relatórios.`,
            };
    const corDoAPagar = futuro.cor;
    const rotuloFuturo = futuro.rotulo;
    const iconeFuturo = futuro.icone;
    const cartaoAPagar = (
        <Cartao estilos={estilos} style={[estilos.secao, aPagar && { borderColor: comAlfa(corDoAPagar, 0.55) }]}>
            <View style={estilos.aPagarLinha}>
                <View style={[estilos.aPagarIcone, { backgroundColor: comAlfa(corDoAPagar, 0.16) }]}>
                    <Ionicons name={iconeFuturo} size={20} color={corDoAPagar} />
                </View>

                <View style={estilos.aPagarTextos}>
                    <Text style={[estilos.aPagarTitulo, aPagar && { color: corDoAPagar }]}>{rotuloFuturo}</Text>
                    <Text style={estilos.aPagarSub}>{futuro.sub}</Text>
                </View>

                <Switch
                    value={aPagar}
                    onValueChange={alternarAPagar}
                    trackColor={{ false: P.cartaoBorda, true: comAlfa(corDoAPagar, 0.6) }}
                    thumbColor={aPagar ? corDoAPagar : P.textoSuave}
                    // No navegador o react-native-web usa activeThumbColor para a bolinha ligada
                    {...({ activeThumbColor: corDoAPagar } as object)}
                    accessibilityLabel={futuro.acessibilidade}
                />
            </View>

            <Text style={estilos.aPagarExplicacao}>{futuro.explicacao}</Text>
        </Cartao>
    );

    // CLASSIFICAÇÃO: natureza → categoria
    const cartaoClassificacao = (
        <Cartao estilos={estilos} style={estilos.secao}>

            <Text style={estilos.label}>
                {ehInvestimento ? "Tipo de investimento" : "Classificação"}
            </Text>

            {erroCategorias ? (

                <View style={estilos.erroCategorias}>
                    <Text style={estilos.errorText}>
                        Não foi possível carregar as categorias.
                    </Text>
                    <TouchableOpacity
                        onPress={() => setTentativaCategorias((n) => n + 1)}
                        accessibilityRole="button"
                    >
                        <Text style={[estilos.linkTexto, { color: P.primaria }]}>Tentar de novo</Text>
                    </TouchableOpacity>
                </View>

            ) : !arvore ? (

                <ActivityIndicator color={P.textoSuave} style={{ marginVertical: 12 }} />

            ) : (
                <>
                    {/* Fixa / Variável (com o ícone do grupo) */}
                    {!ehInvestimento && (
                        <View style={estilos.naturezaContainer}>
                            {naturezas.map((n) => {
                                const cor = corDoGrupo(movimento, n.valor, P.cores);
                                const grupo = grupoDe(arvore, movimento, n.valor);
                                const ativa = natureza === n.valor;

                                return (
                                    <TouchableOpacity
                                        key={n.valor}
                                        style={[
                                            estilos.naturezaButton,
                                            ativa && { borderColor: cor, backgroundColor: comAlfa(cor, 0.14) },
                                        ]}
                                        onPress={() => escolherNatureza(n.valor)}
                                        accessibilityRole="radio"
                                        accessibilityState={{ selected: ativa }}
                                    >
                                        <Ionicons
                                            name={grupo?.icone ?? iconeDoGrupo(movimento, n.valor)}
                                            size={19}
                                            color={ativa ? cor : P.textoSuave}
                                        />
                                        <Text style={[estilos.naturezaTexto, ativa && { color: cor }]}>
                                            {n.rotulo}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    )}

                    {!ehInvestimento && !natureza ? (
                        <Text style={estilos.ajudaTexto}>
                            {ehDespesa
                                ? "Fixo: se repete todo mês (aluguel, escola). Variável: muda de mês a mês (mercado, lazer)."
                                : "Fixa: entra todo mês (salário, aposentadoria). Variável: entra de vez em quando (vendas, prêmios)."}
                        </Text>
                    ) : (
                        gradeCategorias(categoriasVisiveis, categoria, escolherCategoria, "cat")
                    )}

                    {/* Rendimento: qual investimento rendeu (opcional) */}
                    {ehRendimento && (
                        <View style={estilos.subSecao}>
                            <Text style={estilos.label}>
                                Qual investimento rendeu? (opcional)
                            </Text>
                            {gradeCategorias(
                                categoriasInvestimento,
                                categoriaInvestimento,
                                (codigo) => setCategoriaInvestimento(categoriaInvestimento === codigo ? "" : codigo),
                                "inv"
                            )}
                            {avisoOpcional(
                                "Informar qual investimento rendeu permite ao Saldin mostrar qual dos seus investimentos rende mais e analisar melhor as suas finanças."
                            )}
                        </View>
                    )}
                </>
            )}

            {!!msgCategoria && mensagemErro(msgCategoria)}

        </Cartao>
    );

    const cartaoValor = (
        <Cartao estilos={estilos} style={estilos.secao}>

            <Text style={estilos.label}>
                Valor
            </Text>

            <View style={estilos.inputWrapper}>

                <Ionicons
                    name="cash-outline"
                    size={21}
                    color={P.textoSuave}
                />

                <TextInput
                    style={estilos.input}
                    placeholder="Ex.: 50,00"
                    placeholderTextColor={P.textoSuave}
                    value={valor}
                    onChangeText={setValor}
                    keyboardType="decimal-pad"
                />

            </View>

            {mostrarMsgValor && mensagemErro(msgValor)}

        </Cartao>
    );

    // INVESTIMENTO: rendimento e prazo (opcionais)
    const cartaoInvestimento = ehInvestimento ? (
        <Cartao estilos={estilos} style={estilos.secao}>

            <Text style={estilos.label}>
                Rendimento e prazo (opcional)
            </Text>

            {avisoOpcional(
                "Se você informar quanto esse investimento rende e por quanto tempo vai deixá-lo aplicado, o Saldin projeta seus ganhos e faz uma análise mais completa para ajudar nas suas finanças."
            )}

            {/* Taxa de referência do tipo escolhido (Banco Central) */}
            {!!categoria && (
                referenciaEscolhida ? (
                    <View style={estilos.referenciaBox}>
                        <View style={estilos.referenciaTextos}>
                            <Text style={estilos.referenciaTitulo}>Taxa de referência</Text>
                            <Text style={estilos.referenciaTexto}>{referenciaEscolhida.descricao}</Text>
                        </View>
                        <TouchableOpacity
                            style={[estilos.referenciaBotao, { borderColor: P.cores.violet }]}
                            onPress={usarTaxaReferencia}
                            accessibilityRole="button"
                            accessibilityLabel="Usar a taxa de referência"
                        >
                            <Text style={[estilos.referenciaBotaoTexto, { color: P.cores.violet }]}>Usar essa taxa</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <Text style={estilos.ajudaTexto}>
                        Esse tipo de investimento não tem uma taxa previsível. Informe quanto você espera
                        que ele renda para ver a projeção.
                    </Text>
                )
            )}

            <Text style={[estilos.label, estilos.labelInterno]}>
                Quanto rende?
            </Text>

            <View style={estilos.linhaTaxa}>

                <View style={[estilos.inputWrapper, estilos.taxaWrapper]}>
                    <Ionicons name="trending-up-outline" size={21} color={P.textoSuave} />
                    <TextInput
                        style={estilos.input}
                        placeholder="Ex.: 12"
                        placeholderTextColor={P.textoSuave}
                        value={taxa}
                        onChangeText={setTaxa}
                        keyboardType="decimal-pad"
                        accessibilityLabel="Taxa de rendimento em porcentagem"
                    />
                    <Text style={estilos.sufixo}>%</Text>
                </View>

                <View style={estilos.periodoContainer}>
                    {([
                        { valor: "MES", rotulo: "ao mês" },
                        { valor: "ANO", rotulo: "ao ano" },
                    ] as const).map((p) => {
                        const ativo = periodoTaxa === p.valor;
                        return (
                            <TouchableOpacity
                                key={p.valor}
                                style={[
                                    estilos.periodoButton,
                                    ativo && { backgroundColor: comAlfa(P.cores.violet, 0.16), borderColor: P.cores.violet },
                                ]}
                                onPress={() => setPeriodoTaxa(p.valor)}
                                accessibilityRole="radio"
                                accessibilityState={{ selected: ativo }}
                            >
                                <Text style={[estilos.periodoTexto, ativo && { color: P.cores.violet }]}>
                                    {p.rotulo}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

            </View>

            <Text style={[estilos.label, estilos.labelInterno]}>
                Por quanto tempo vai deixar aplicado?
            </Text>

            <View style={estilos.inputWrapper}>
                <Ionicons name="hourglass-outline" size={21} color={P.textoSuave} />
                <TextInput
                    style={estilos.input}
                    placeholder="Ex.: 12"
                    placeholderTextColor={P.textoSuave}
                    value={prazo}
                    onChangeText={(t) => setPrazo(t.replace(/\D/g, ""))}
                    keyboardType="number-pad"
                    accessibilityLabel="Prazo em meses"
                />
                <Text style={estilos.sufixo}>meses</Text>
            </View>

            {!!msgTaxa && mensagemErro(msgTaxa)}

            {/* Prévia da projeção */}
            {simulacaoAtual?.projecao ? (
                <View style={[estilos.projecaoBox, estilos.previaBox, { borderColor: comAlfa(P.cores.violet, 0.4) }]}>
                    <Text style={estilos.projecaoTitulo}>
                        Prévia: em {simulacaoAtual.projecao.prazoMeses} {simulacaoAtual.projecao.prazoMeses === 1 ? "mês" : "meses"}
                    </Text>
                    <Text style={[estilos.projecaoValor, { color: P.cores.violet }]}>
                        {formatarDinheiro(Number(simulacaoAtual.projecao.valorFinal))}
                    </Text>
                    <Text style={estilos.projecaoTexto}>
                        Rendimento estimado de {formatarDinheiro(Number(simulacaoAtual.projecao.rendimento))}
                        {simulacaoAtual.origem === "REFERENCIA" ? " (pela taxa de referência)" : ""}.
                    </Text>
                </View>
            ) : null}

        </Cartao>
    ) : null;

    const cartaoObservacao = (
        <Cartao estilos={estilos} style={estilos.secao}>

            <Text style={estilos.label}>
                Observação
            </Text>

            <View
                style={[
                    estilos.inputWrapper,
                    estilos.observacaoWrapper
                ]}
            >

                <Ionicons
                    name="document-text-outline"
                    size={21}
                    color={P.textoSuave}
                />

                <TextInput
                    style={[
                        estilos.input,
                        estilos.observacaoInput
                    ]}
                    placeholder="Adicione uma observação (opcional)..."
                    placeholderTextColor={P.textoSuave}
                    value={observacao}
                    onChangeText={setObservacao}
                    multiline
                    textAlignVertical="top"
                />

            </View>

            {mostrarMsgObservacao && mensagemErro(msgObservacao)}

        </Cartao>
    );

    const botaoSalvar = (
        <>
            {!!msgGeral && mensagemErro(msgGeral)}

            <TouchableOpacity
                style={[estilos.saveButton, salvando && { opacity: 0.7 }]}
                onPress={salvar}
                disabled={salvando}
                accessibilityRole="button"
                accessibilityLabel="Salvar"
                accessibilityState={{ busy: salvando }}
            >

                {P.colorido && (
                    <Mescla
                        id="botaoSalvarAdd"
                        cores={[P.primaria, P.cores.pink]}
                    />
                )}

                {salvando ? (
                    <ActivityIndicator color={P.textoSobrePrimaria} />
                ) : (
                    <Text style={estilos.saveButtonText}>
                        Salvar
                    </Text>
                )}

            </TouchableOpacity>
        </>
    );

    // RESUMO (só no computador): mostra o lançamento enquanto ele é preenchido.
    const valorResumo = lerNumero(valor);
    const categoriaResumo = categoriasVisiveis.find((c) => c.codigo === categoria)?.nome;
    // Lançamento com data futura (a pagar / a receber / a investir)
    const despesaAPagar = aPagar;
    const corTipo = despesaAPagar ? corDoAPagar : ehInvestimento ? P.cores.violet : ehDespesa ? P.vermelho : P.verde;
    const linhasResumo: { rotulo: string; valor: string }[] = [
        { rotulo: ehInvestimento ? "Investimento" : "Nome", valor: nome.trim() || "—" },
        { rotulo: "Data", valor: formatarData(data) },
        { rotulo: ehInvestimento ? "Tipo" : "Categoria", valor: categoriaResumo ?? "—" },
        { rotulo: "Observação", valor: observacao.trim() ? "Preenchida" : "—" },
    ];

    const cartaoResumo = (
        <Cartao estilos={estilos} style={estilos.resumo}>
            <Text style={estilos.label}>Resumo</Text>

            <View style={estilos.resumoTopo}>
                <View style={[estilos.resumoIcone, { backgroundColor: comAlfa(corTipo, 0.14) }]}>
                    <Ionicons
                        name={despesaAPagar ? iconeFuturo : ehInvestimento ? "rocket-outline" : ehDespesa ? "arrow-down" : "arrow-up"}
                        size={20}
                        color={corTipo}
                    />
                </View>
                <Text style={[estilos.resumoTipo, { color: corTipo }]}>
                    {`${ehInvestimento ? "Investimento" : ehDespesa ? "Despesa" : "Receita"}${despesaAPagar ? ` · ${rotuloFuturo}` : ""}`}
                </Text>
            </View>

            <Text style={estilos.resumoValor} numberOfLines={1} adjustsFontSizeToFit>
                {formatarDinheiro(valorResumo !== null && valorResumo > 0 ? valorResumo : 0)}
            </Text>

            <View style={estilos.resumoLinhas}>
                {linhasResumo.map((linha) => (
                    <View key={linha.rotulo} style={estilos.resumoLinha}>
                        <Text style={estilos.resumoRotulo}>{linha.rotulo}</Text>
                        <Text style={estilos.resumoTexto} numberOfLines={1}>{linha.valor}</Text>
                    </View>
                ))}
            </View>
        </Cartao>
    );

    return (

        <KeyboardAvoidingView
            behavior="height"
            style={estilos.keyboardContainer}
        >

            <View style={estilos.tela}>

                <FundoBrilho P={P} />

                <ScrollView
                    style={estilos.container}
                    contentContainerStyle={estilos.content}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >

                    {desktop ? (
                        <>
                            {cabecalho}
                            {/* Computador: formulário à esquerda; resumo e "Salvar" à direita */}
                            <View style={estilos.linha}>
                                <View style={estilos.colunaFormulario}>
                                    {cartaoTipo}
                                    {cartaoNome}
                                    <View style={estilos.linha}>
                                        <View style={estilos.colunaMetade}>{cartaoValor}</View>
                                        <View style={estilos.colunaMetade}>{cartaoData}</View>
                                    </View>
                                    {cartaoAPagar}
                                    {cartaoClassificacao}
                                    {cartaoInvestimento}
                                    {cartaoObservacao}
                                </View>
                                <View style={estilos.colunaResumo}>
                                    {cartaoResumo}
                                    {botaoSalvar}
                                </View>
                            </View>
                        </>
                    ) : (
                        <>
                            {cabecalho}
                            {cartaoTipo}
                            {cartaoNome}
                            {cartaoData}
                            {cartaoAPagar}
                            {cartaoClassificacao}
                            {cartaoValor}
                            {cartaoInvestimento}
                            {cartaoObservacao}
                            {botaoSalvar}
                        </>
                    )}

                </ScrollView>

                {/* POP-UP DE SUCESSO */}

                {mostrarPopUp && registroSalvo && (

                    <View style={estilos.overlay}>

                        <View style={estilos.popUp}>

                            <Image
                                style={estilos.imgPop}
                                source={require("../../assets/images/correct(2).png")}
                            />

                            <Text style={estilos.titlePop}>
                                {ehInvestimento
                                    ? aPagar ? "Aporte a investir registrado!" : "Investimento registrado com sucesso!"
                                    : ehDespesa
                                        ? aPagar ? "Despesa a pagar registrada!" : "Saída registrada com sucesso!"
                                        : aPagar ? "Entrada a receber registrada!" : "Entrada registrada com sucesso!"}
                            </Text>

                            <Text style={estilos.subTitlePop}>
                                {ehInvestimento
                                    ? aPagar
                                        ? "Ele aparece em A investir até a data chegar e não entra no investido do mês."
                                        : "Seu investimento foi adicionado. Ele não entra no total de gastos."
                                    : ehDespesa && aPagar
                                        ? "Ela aparece em A pagar até a data chegar e não entra nos gastos já realizados."
                                        : ehReceita && aPagar
                                        ? "Ela aparece em A receber até a data chegar e não entra nas entradas já recebidas."
                                        : `Sua ${ehDespesa ? "saída" : "entrada"} foi adicionada ao seu saldo corretamente.`}
                            </Text>

                            {ehInvestimento && projecao && (
                                <View style={[estilos.projecaoBox, { borderColor: comAlfa(P.cores.violet, 0.4) }]}>
                                    <Text style={estilos.projecaoTitulo}>
                                        Projeção em {projecao.prazoMeses} {projecao.prazoMeses === 1 ? "mês" : "meses"}
                                    </Text>
                                    <Text style={[estilos.projecaoValor, { color: P.cores.violet }]}>
                                        {formatarDinheiro(Number(projecao.valorFinal))}
                                    </Text>
                                    <Text style={estilos.projecaoTexto}>
                                        {formatarDinheiro(Number(projecao.valorAplicado))} aplicados podem render{" "}
                                        {formatarDinheiro(Number(projecao.rendimento))}.
                                    </Text>
                                </View>
                            )}

                            {ehInvestimento && !!dica && (
                                <Text style={[estilos.subTitlePop, estilos.dicaPop]}>
                                    {dica}
                                </Text>
                            )}

                            <TouchableOpacity
                                style={estilos.okButton}
                                onPress={backDash}
                            >

                                <Text style={estilos.okButtonText}>
                                    Ok
                                </Text>

                            </TouchableOpacity>

                        </View>

                    </View>

                )}

            </View>

        </KeyboardAvoidingView>

    );

}

// =====================================================
// COMPONENTE PRINCIPAL COM THEME PROVIDER
// =====================================================

export default function Add() {

    return (

        <ThemeProvider>
            <AddContent />
        </ThemeProvider>

    );

}

// =====================================================
// ESTILOS (gerados a partir da paleta do tema)
// =====================================================

const criarStyles = (P: Paleta, tipo: TipoLayout) => {
    const desktop = tipo === "desktop";
    const celular = tipo === "celular";

    return StyleSheet.create({

    // ESTRUTURA PRINCIPAL

    keyboardContainer: {
        flex: 1,
        backgroundColor: P.fundoBase,
    },

    tela: {
        flex: 1,
        backgroundColor: P.fundoBase,
    },

    container: {
        flex: 1,
    },

    content: {
        paddingHorizontal: desktop ? 24 : celular ? 18 : 28,
        paddingTop: desktop ? 36 : celular ? 54 : 40,
        paddingBottom: 48,
        // Celular e tablet: formulário centralizado e estreito. Computador: formulário + resumo.
        width: "100%",
        maxWidth: desktop ? 1080 : 640,
        alignSelf: "center",
        gap: 14,
    },

    // GRADE (computador)

    linha: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
    colunaFormulario: { flex: 7, minWidth: 0, gap: 14 },
    colunaResumo: { flex: 4, minWidth: 0, gap: 14 },
    colunaMetade: { flex: 1, minWidth: 0 },

    // A PAGAR

    aPagarLinha: { flexDirection: "row", alignItems: "center", gap: 12 },
    aPagarIcone: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
    aPagarTextos: { flex: 1, minWidth: 0 },
    aPagarTitulo: { fontFamily: FONTE.negrito, fontSize: 15, color: P.texto },
    aPagarSub: { fontFamily: FONTE.regular, fontSize: 12, color: P.textoSuave, marginTop: 2 },
    aPagarExplicacao: { fontFamily: FONTE.regular, fontSize: 12, lineHeight: 18, color: P.textoSuave, marginTop: 12 },

    // RESUMO (computador)

    resumo: { padding: 22 },
    resumoTopo: { flexDirection: "row", alignItems: "center", gap: 10 },
    resumoIcone: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
    resumoTipo: { fontFamily: FONTE.negrito, fontSize: 14 },
    resumoValor: { fontFamily: FONTE.negrito, fontSize: 32, letterSpacing: -0.8, color: P.texto, marginTop: 14 },
    resumoLinhas: { marginTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: P.cartaoBorda },
    resumoLinha: {
        flexDirection: "row",
        justifyContent: "space-between",
        gap: 12,
        paddingVertical: 11,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: P.cartaoBorda,
    },
    resumoRotulo: { fontFamily: FONTE.regular, fontSize: 13, color: P.textoSuave },
    resumoTexto: { flexShrink: 1, fontFamily: FONTE.semi, fontSize: 13, color: P.texto, textAlign: "right" },

    // CARTÃO (mesma receita da Home)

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

    secao: {
        paddingHorizontal: 18,
        paddingVertical: 16,
    },

    // POP-UP

    overlay: {
        position: "absolute",
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: P.escuro
            ? "rgba(0, 0, 0, 0.75)"
            : "rgba(15, 23, 42, 0.45)",
    },

    popUp: {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        borderWidth: 1,
        borderColor: P.cartaoBorda,
        width: "76%",
        maxWidth: 380, // no computador não estica pela tela toda
        padding: 24,
        borderRadius: 28,
        backgroundColor: P.popFundo,
    },

    imgPop: {
        width: 50,
        height: 50,
    },

    titlePop: {
        fontFamily: "PlusJakartaBold",
        color: P.texto,
        fontSize: 17,
        textAlign: "center",
        marginTop: 8,
        marginBottom: 6,
    },

    subTitlePop: {
        fontFamily: "PlusJakartaMedium",
        color: P.textoSuave,
        textAlign: "center",
        fontSize: 13,
    },

    okButton: {
        backgroundColor: P.primaria,
        width: "100%",
        minHeight: 48,
        marginTop: 16,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 24,
    },

    okButtonText: {
        fontFamily: "PlusJakartaBold",
        fontSize: 15,
        color: P.textoSobrePrimaria,
    },

    // HEADER

    header: {
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        marginBottom: 14,
    },

    backButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: P.cartaoFundo,
        borderWidth: 1,
        borderColor: P.cartaoBorda,
    },

    headerText: {
        flex: 1,
        minWidth: 0,
    },

    sobretitulo: {
        fontFamily: FONTE.negrito,
        fontSize: 11.5,
        letterSpacing: 0.9,
        textTransform: "uppercase",
        color: P.primaria,
    },

    title: {
        fontFamily: FONTE.negrito,
        fontSize: desktop ? 30 : celular ? 22 : 26,
        letterSpacing: -0.6,
        color: P.texto,
        marginTop: 4,
    },

    subtitle: {
        fontFamily: "PlusJakartaMedium",
        fontSize: 14,
        marginTop: 2,
        color: P.textoSuave,
    },

    // LABEL / INPUT

    label: {
        fontFamily: "PlusJakartaMedium",
        fontSize: 13,
        color: P.textoSuave,
        marginBottom: 12,
    },

    inputWrapper: {
        minHeight: 56,
        borderWidth: 1,
        borderColor: P.cartaoBorda,
        backgroundColor: P.botaoSuave,
        borderRadius: 22,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
    },

    input: {
        flex: 1,
        minWidth: 0, // na web o <input> não encolhe sem isso
        fontFamily: "PlusJakartaMedium",
        fontSize: 15,
        color: P.texto,
        marginLeft: 12,
    },

    dateText: {
        flex: 1,
        fontFamily: "PlusJakartaMedium",
        fontSize: 15,
        color: P.texto,
        marginLeft: 12,
    },

    // DESPESA / RECEITA

    typeContainer: {
        flexDirection: "row",
        backgroundColor: P.botaoSuave,
        borderRadius: 26,
        padding: 4,
        gap: 4,
    },

    typeButton: {
        flex: 1,
        minHeight: 58,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: "transparent",
        justifyContent: "center",
        alignItems: "center",
        gap: 3,
        paddingHorizontal: 4,
    },

    typeButtonSelectedDespesa: {
        backgroundColor: P.vermelhoFundo,
        borderColor: P.vermelho,
    },

    typeButtonSelectedReceita: {
        backgroundColor: P.verdeFundo,
        borderColor: P.verde,
    },

    typeText: {
        fontFamily: "PlusJakartaSemiBold",
        fontSize: 13,
        color: P.textoSuave,
    },

    // CLASSIFICAÇÃO: FIXA / VARIÁVEL

    naturezaContainer: {
        flexDirection: "row",
        gap: 8,
        marginBottom: 14,
    },

    naturezaButton: {
        flex: 1,
        minHeight: 48,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: P.cartaoBorda,
        backgroundColor: P.botaoSuave,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
        paddingHorizontal: 8,
    },

    naturezaTexto: {
        fontFamily: "PlusJakartaSemiBold",
        fontSize: 13,
        color: P.textoSuave,
    },

    ajudaTexto: {
        fontFamily: "PlusJakartaMedium",
        fontSize: 12,
        lineHeight: 18,
        color: P.textoSuave,
    },

    // GRADE DE CATEGORIAS

    categoriaGrade: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },

    categoriaItem: {
        width: "31.5%",
        flexGrow: 1,
        minHeight: 96,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: P.cartaoBorda,
        backgroundColor: P.botaoSuave,
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingHorizontal: 6,
        paddingVertical: 10,
    },

    categoriaTexto: {
        fontFamily: "PlusJakartaSemiBold",
        fontSize: 11.5,
        lineHeight: 15,
        color: P.textoSuave,
        textAlign: "center",
    },

    subSecao: {
        marginTop: 18,
        paddingTop: 16,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: P.divisor,
    },

    erroCategorias: {
        gap: 8,
    },

    linkTexto: {
        fontFamily: "PlusJakartaBold",
        fontSize: 13,
    },

    // AVISO DE DADOS OPCIONAIS

    dicaBox: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 10,
        padding: 12,
        marginTop: 12,
        borderRadius: 18,
        borderWidth: 1,
    },

    dicaTexto: {
        flex: 1,
        fontFamily: "PlusJakartaMedium",
        fontSize: 12,
        lineHeight: 18,
        color: P.texto,
    },

    // INVESTIMENTO: TAXA E PRAZO

    labelInterno: {
        marginTop: 16,
        marginBottom: 8,
    },

    linhaTaxa: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },

    taxaWrapper: {
        flex: 1,
        minWidth: 140,
    },

    sufixo: {
        fontFamily: "PlusJakartaSemiBold",
        fontSize: 14,
        color: P.textoSuave,
        marginLeft: 6,
    },

    periodoContainer: {
        flexDirection: "row",
        gap: 6,
    },

    periodoButton: {
        minHeight: 56,
        paddingHorizontal: 14,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: P.cartaoBorda,
        backgroundColor: P.botaoSuave,
        alignItems: "center",
        justifyContent: "center",
    },

    periodoTexto: {
        fontFamily: "PlusJakartaSemiBold",
        fontSize: 13,
        color: P.textoSuave,
    },

    // TAXA DE REFERÊNCIA E PRÉVIA

    referenciaBox: {
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 10,
        marginTop: 14,
        padding: 12,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: P.cartaoBorda,
        backgroundColor: P.botaoSuave,
    },

    referenciaTextos: {
        flex: 1,
        minWidth: 180,
    },

    referenciaTitulo: {
        fontFamily: "PlusJakartaBold",
        fontSize: 12,
        color: P.texto,
    },

    referenciaTexto: {
        fontFamily: "PlusJakartaMedium",
        fontSize: 12,
        lineHeight: 17,
        color: P.textoSuave,
        marginTop: 2,
    },

    referenciaBotao: {
        minHeight: 38,
        paddingHorizontal: 14,
        borderRadius: 19,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },

    referenciaBotaoTexto: {
        fontFamily: "PlusJakartaBold",
        fontSize: 12,
    },

    previaBox: {
        marginTop: 16,
    },

    // POP-UP: PROJEÇÃO

    projecaoBox: {
        width: "100%",
        marginTop: 14,
        padding: 14,
        borderRadius: 20,
        borderWidth: 1,
        alignItems: "center",
        gap: 2,
    },

    projecaoTitulo: {
        fontFamily: "PlusJakartaSemiBold",
        fontSize: 12,
        color: P.textoSuave,
    },

    projecaoValor: {
        fontFamily: "PlusJakartaBold",
        fontSize: 22,
    },

    projecaoTexto: {
        fontFamily: "PlusJakartaMedium",
        fontSize: 12,
        color: P.textoSuave,
        textAlign: "center",
    },

    dicaPop: {
        marginTop: 10,
        fontSize: 12,
        lineHeight: 17,
    },

    typeTextSelectedDespesa: {
        color: P.vermelho,
    },

    typeTextSelectedReceita: {
        color: P.verde,
    },

    // TIPO DA ENTRADA / SAÍDA

    categoryContainer: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },

    categoryButton: {
        flex: 1,
        minWidth: "30%",
        minHeight: 64,
        borderWidth: 1,
        borderColor: P.cartaoBorda,
        backgroundColor: P.botaoSuave,
        borderRadius: 22,
        justifyContent: "center",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 5,
        overflow: "hidden",
    },

    categorySelectedDespesa: {
        backgroundColor: P.vermelhoFundo,
        borderColor: P.vermelho,
    },

    categorySelectedReceita: {
        backgroundColor: P.verdeFundo,
        borderColor: P.verde,
    },

    categoryText: {
        fontFamily: "PlusJakartaSemiBold",
        fontSize: 13,
        color: P.textoSuave,
        textAlign: "center",
    },

    categoryTextSelectedDespesa: {
        color: P.vermelho,
    },

    categoryTextSelectedReceita: {
        color: P.verde,
    },

    // OBSERVAÇÃO

    observacaoWrapper: {
        minHeight: 110,
        alignItems: "flex-start",
        paddingTop: 16,
    },

    observacaoInput: {
        height: 80,
    },

    // ERROS

    errorContainer: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 10,
        gap: 5,
    },

    errorText: {
        flex: 1,
        fontFamily: "PlusJakartaMedium",
        color: P.vermelho,
        fontSize: 13,
    },

    // BOTÃO

    saveButton: {
        minHeight: 58,
        borderRadius: 29,
        backgroundColor: P.primaria,
        justifyContent: "center",
        alignItems: "center",
        marginTop: 10,
        overflow: "hidden",
    },

    saveButtonText: {
        color: P.textoSobrePrimaria,
        fontSize: 16,
        fontFamily: "PlusJakartaBold",
    },

});
};
