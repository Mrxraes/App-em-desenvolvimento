import { API_URL } from '@/constants/api';
import { useEffect, useMemo, useRef, useState } from "react";

import {
    Animated,
    Dimensions,
    Easing,
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleProp,
    StyleSheet,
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

    const estilos = useMemo(
        () => criarStyles(P),
        [P]
    );

    // =====================================================
    // PARÂMETROS DE NAVEGAÇÃO
    // =====================================================

    const {
        escolha
    } = useLocalSearchParams<{
        escolha?: "DESPESA" | "RECEITA";
    }>();

    // O token vem só da sessão (memória + armazenamento seguro), nunca da URL.
    const sessao = useSessao();
    const token = sessao.token ?? undefined;

    // =====================================================
    // DADOS DOS INPUTS
    // =====================================================

    const [nome, setNome] = useState("");
    const [data, setData] = useState(new Date());

    const [tipoLancamento, setTipoLancamento] = useState<
        "DESPESA" | "RECEITA"
    >("DESPESA");

    const [tipo, setTipo] = useState("");
    const [valor, setValor] = useState("");
    const [observacao, setObservacao] = useState("");

    const [mostrarDatePicker, setMostrarDatePicker] = useState(false);

    // =====================================================
    // MENSAGENS DE ERRO
    // =====================================================

    const [mostrarMsgNome, setMostrarMsgNome] = useState(false);
    const [msgNome, setMsgNome] = useState("");

    const [mostrarMsgValor, setMostrarMsgValor] = useState(false);
    const [msgValor, setMsgValor] = useState("");

    const [mostrarMsgObservacao, setMostrarMsgObservacao] = useState(false);
    const [msgObservacao, setMsgObservacao] = useState("");

    // =====================================================
    // POP-UP DE SUCESSO
    // =====================================================

    const [mostrarPopUp, setMostrarPopUp] = useState(false);
    const [saidaSalva, setSaidaSalva] = useState(false);
    const [entradaSalva, setEntradaSalva] = useState(false);

    // =====================================================
    // ALTERAR DESPESA / RECEITA
    // =====================================================

    const alterarTipoLancamento = (
        novoTipo: "DESPESA" | "RECEITA"
    ) => {

        setTipoLancamento(novoTipo);
        setTipo("");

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
        }

    };

    // =====================================================
    // FORMATAÇÃO DA DATA
    // =====================================================

    const formatarData = (data: Date) => {

        const dia = String(data.getDate()).padStart(2, "0");
        const mes = String(data.getMonth() + 1).padStart(2, "0");
        const ano = data.getFullYear();

        return `${dia}/${mes}/${ano}`;

    };

    // =====================================================
    // SALVAR
    // =====================================================

    const salvar = async () => {

        if (!token) {

            console.error("Token não encontrado.");

            return;

        }

        try {

            if (tipoLancamento === "DESPESA") {

                const response = await fetch(
                    `${API_URL}/salvarSaida`,
                    {
                        method: "POST",

                        headers: {
                            "Content-Type": "application/json"
                        },

                        body: JSON.stringify({
                            token: token,
                            nome: nome,
                            data: data,
                            tipo: tipo,
                            valor: valor,
                            observacao: observacao
                        })
                    }
                );

                const resposta = await response.json();

                if (!resposta.nomeCerto) {

                    setMostrarMsgNome(true);
                    setMsgNome(resposta.mensagemNome);

                } else {

                    setMostrarMsgNome(false);

                }

                if (!resposta.valorCerto) {

                    setMostrarMsgValor(true);
                    setMsgValor(resposta.mensagemValor);

                } else {

                    setMostrarMsgValor(false);

                }

                if (!resposta.obsCerto) {

                    setMostrarMsgObservacao(true);
                    setMsgObservacao(resposta.mensagemObs);

                } else {

                    setMostrarMsgObservacao(false);

                }

                setMostrarPopUp(true);
                setSaidaSalva(resposta.saidaSalva);

            } else if (tipoLancamento === "RECEITA") {

                const response = await fetch(
                    `${API_URL}/salvarEntrada`,
                    {
                        method: "POST",

                        headers: {
                            "Content-Type": "application/json"
                        },

                        body: JSON.stringify({
                            token: token,
                            nome: nome,
                            data: data,
                            tipo: tipo,
                            valor: valor,
                            observacao: observacao
                        })
                    }
                );

                const resposta = await response.json();

                if (!resposta.nomeCerto) {

                    setMostrarMsgNome(true);
                    setMsgNome(resposta.mensagemNome);

                } else {

                    setMostrarMsgNome(false);

                }

                if (!resposta.valorCerto) {

                    setMostrarMsgValor(true);
                    setMsgValor(resposta.mensagemValor);

                } else {

                    setMostrarMsgValor(false);

                }

                if (!resposta.obsCerto) {

                    setMostrarMsgObservacao(true);
                    setMsgObservacao(resposta.mensagemObs);

                } else {

                    setMostrarMsgObservacao(false);

                }

                setMostrarPopUp(true);
                setEntradaSalva(resposta.entradaSalva);

            }

        } catch (error) {

            console.error("Erro ao salvar movimentação:", error);

        }

    };

    // =====================================================
    // CARREGAR ESCOLHA INICIAL
    // =====================================================

    useEffect(() => {

        if (
            escolha === "DESPESA" ||
            escolha === "RECEITA"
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
    // AUXILIARES DE INTERFACE (apenas visual)
    // =====================================================

    const ehDespesa = tipoLancamento === "DESPESA";
    const corLancamento = ehDespesa ? P.vermelho : P.verde;

    const categorias = ehDespesa
        ? [
            { valor: "FIXO", rotulo: "Fixo", icone: "repeat-outline" as const },
            { valor: "VARIAVEL", rotulo: "Variável", icone: "swap-vertical-outline" as const },
            { valor: "INVESTIMENTO", rotulo: "Investimento", icone: "trending-up-outline" as const }
        ]
        : [
            { valor: "SALARIO", rotulo: "Salário", icone: "briefcase-outline" as const },
            { valor: "EXTRA", rotulo: "Extra", icone: "add-circle-outline" as const },
            { valor: "RENDIMENTO", rotulo: "Rendimento", icone: "trending-up-outline" as const }
        ];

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

    // =====================================================
    // INTERFACE
    // =====================================================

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

                    {/* CABEÇALHO */}

                    <View style={estilos.header}>

                        <TouchableOpacity
                            style={estilos.backButton}
                            onPress={backDash}
                            accessibilityRole="button"
                            accessibilityLabel="Voltar"
                        >

                            <Ionicons
                                name="arrow-back"
                                size={22}
                                color={P.texto}
                            />

                        </TouchableOpacity>

                        <View style={estilos.headerText}>

                            <Text style={estilos.title}>
                                {ehDespesa
                                    ? "Adicionar gasto"
                                    : "Adicionar entrada"
                                }
                            </Text>

                            <Text style={estilos.subtitle}>
                                Informe os dados para registrar
                                {ehDespesa
                                    ? " seu gasto."
                                    : " sua entrada."
                                }
                            </Text>

                        </View>

                    </View>

                    {/* DESPESA / RECEITA */}

                    <Cartao estilos={estilos} style={estilos.secao}>

                        <Text style={estilos.label}>
                            Lançamento
                        </Text>

                        <View style={estilos.typeContainer}>

                            {/* DESPESA */}

                            <TouchableOpacity
                                style={[
                                    estilos.typeButton,
                                    ehDespesa &&
                                    estilos.typeButtonSelectedDespesa
                                ]}
                                onPress={() =>
                                    alterarTipoLancamento("DESPESA")
                                }
                            >

                                <Ionicons
                                    name="arrow-down"
                                    size={20}
                                    color={
                                        ehDespesa
                                            ? P.vermelho
                                            : P.textoSuave
                                    }
                                />

                                <Text
                                    style={[
                                        estilos.typeText,
                                        ehDespesa &&
                                        estilos.typeTextSelectedDespesa
                                    ]}
                                >
                                    Despesa
                                </Text>

                            </TouchableOpacity>

                            {/* RECEITA */}

                            <TouchableOpacity
                                style={[
                                    estilos.typeButton,
                                    !ehDespesa &&
                                    estilos.typeButtonSelectedReceita
                                ]}
                                onPress={() =>
                                    alterarTipoLancamento("RECEITA")
                                }
                            >

                                <Ionicons
                                    name="arrow-up"
                                    size={20}
                                    color={
                                        !ehDespesa
                                            ? P.verde
                                            : P.textoSuave
                                    }
                                />

                                <Text
                                    style={[
                                        estilos.typeText,
                                        !ehDespesa &&
                                        estilos.typeTextSelectedReceita
                                    ]}
                                >
                                    Receita
                                </Text>

                            </TouchableOpacity>

                        </View>

                    </Cartao>

                    {/* NOME */}

                    <Cartao estilos={estilos} style={estilos.secao}>

                        <Text style={estilos.label}>
                            Nome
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
                                    ehDespesa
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

                    {/* DATA */}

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
                            />

                        )}

                    </Cartao>

                    {/* TIPO DA ENTRADA / SAÍDA */}

                    <Cartao estilos={estilos} style={estilos.secao}>

                        <Text style={estilos.label}>
                            Tipo
                        </Text>

                        <View style={estilos.categoryContainer}>

                            {categorias.map((categoria, i) => {

                                const selecionada = tipo === categoria.valor;

                                return (

                                    <TouchableOpacity
                                        key={categoria.valor}
                                        style={[
                                            estilos.categoryButton,
                                            selecionada && (
                                                ehDespesa
                                                    ? estilos.categorySelectedDespesa
                                                    : estilos.categorySelectedReceita
                                            )
                                        ]}
                                        onPress={() => setTipo(categoria.valor)}
                                    >

                                        {P.colorido && selecionada && (
                                            <Mescla
                                                id={`categoriaAdd${i}`}
                                                cores={[corLancamento, P.cores.pink]}
                                                opacidade={0.14}
                                            />
                                        )}

                                        <Ionicons
                                            name={categoria.icone}
                                            size={20}
                                            color={
                                                selecionada
                                                    ? corLancamento
                                                    : P.textoSuave
                                            }
                                        />

                                        <Text
                                            style={[
                                                estilos.categoryText,
                                                selecionada && (
                                                    ehDespesa
                                                        ? estilos.categoryTextSelectedDespesa
                                                        : estilos.categoryTextSelectedReceita
                                                )
                                            ]}
                                        >
                                            {categoria.rotulo}
                                        </Text>

                                    </TouchableOpacity>

                                );

                            })}

                        </View>

                    </Cartao>

                    {/* VALOR */}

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

                    {/* OBSERVAÇÃO */}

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

                    {/* SALVAR */}

                    <TouchableOpacity
                        style={estilos.saveButton}
                        onPress={salvar}
                        accessibilityRole="button"
                        accessibilityLabel="Salvar"
                    >

                        {P.colorido && (
                            <Mescla
                                id="botaoSalvarAdd"
                                cores={[P.primaria, P.cores.pink]}
                            />
                        )}

                        <Text style={estilos.saveButtonText}>
                            Salvar
                        </Text>

                    </TouchableOpacity>

                </ScrollView>

                {/* POP-UP DE SUCESSO */}

                {mostrarPopUp && (saidaSalva || entradaSalva) && (

                    <View style={estilos.overlay}>

                        <View style={estilos.popUp}>

                            <Image
                                style={estilos.imgPop}
                                source={require("../../assets/images/correct(2).png")}
                            />

                            <Text style={estilos.titlePop}>

                                {ehDespesa
                                    ? "Saída"
                                    : "Entrada"
                                } registrada com sucesso!

                            </Text>

                            <Text style={estilos.subTitlePop}>

                                Sua {ehDespesa
                                    ? "saída"
                                    : "entrada"
                                } foi adicionada ao seu saldo corretamente.

                            </Text>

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

const criarStyles = (P: Paleta) => StyleSheet.create({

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
        paddingHorizontal: 22,
        paddingTop: 58,
        paddingBottom: 48,
        // No computador o formulário fica centralizado e estreito.
        width: "100%",
        maxWidth: 640,
        alignSelf: "center",
    },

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
        marginBottom: 14,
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
        marginBottom: 28,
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

    title: {
        fontFamily: "PlusJakartaBold",
        fontSize: 24,
        color: P.texto,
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
        height: 48,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: "transparent",
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        gap: 8,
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
        fontSize: 14,
        color: P.textoSuave,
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