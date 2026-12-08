import { API_URL } from '@/constants/api';
// ============================================================
// IMPORTS
// ============================================================

import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    Animated,
    Dimensions,
    Easing,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import * as Armazenamento from "@/services/armazenamento";

import { useTheme } from "@/context/ThemeContext";
import { useSessao } from "@/context/SessaoContext";
import { FONTE } from "@/components/design/tokens";
import { useLayout, type TipoLayout } from "@/hooks/use-layout";
import type { Tema } from "@/context/ThemeContext";


// ============================================================
// CONSTANTES E TIPOS
// ============================================================


type DadosPessoaisResponse = {
    nome: string;
    sobrenome: string;
    email: string;
    dataNascimento: string;
    salario: string | number;
};

type RespostaAPI = {
    sucesso: boolean;
    mensagem: string;
};

type CampoPessoal = {
    chave: string;
    titulo: string;
    valor: string;
    tipo: "texto" | "email" | "data" | "salario";
    protegido: boolean;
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


// ============================================================
// UTILITÁRIOS DE COR
// ============================================================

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


// ============================================================
// PALETA DERIVADA DO TEMA
// ============================================================

// O ThemeContext já entrega o tema e as cores validados
// (nulo ou inválido → tema escuro). Aqui só derivamos as cores da tela.

function criarPaleta(base: CoresTema & Partial<Espectro>, tema: Tema) {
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
    const vermelho = garantirContraste(base.error, fundosDeTexto, 3, texto);

    // As cores extras só existem (e só são usadas) no tema colorido.
    const cores = {} as Espectro;
    if (colorido) {
        (["violet", "cyan", "emerald", "amber", "coral", "pink"] as (keyof Espectro)[]).forEach((chave) => {
            cores[chave] = garantirContraste(base[chave] as string, fundosDeTexto, 2.4, texto);
        });
    }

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
        texto,
        textoSuave,
        textoFraco,
        divisor: comAlfa(texto, escuro ? 0.12 : 0.1),
        botaoSuave: comAlfa(texto, 0.07),

        cartaoFundo: escuro ? comAlfa(texto, 0.06) : base.surface,
        cartaoBorda: escuro ? comAlfa(texto, 0.12) : bordaClara,

        // Fundo opaco para os modais (o cartão translúcido não serve sobre o escurecimento).
        modalSolido: escuro ? misturar(fundo, texto, 0.08) : base.surface,

        // Campos de texto: um pouco mais destacados que o cartão.
        campoFundo: escuro ? comAlfa(texto, 0.05) : comAlfa(texto, 0.04),
        campoBorda: escuro ? comAlfa(texto, 0.14) : bordaClara,

        primaria,
        primariaFundo: comAlfa(primaria, 0.16),

        vermelho,
        vermelhoFundo: comAlfa(vermelho, 0.12),

        blobs,

        mesclaEspectro: [cores.violet, cores.cyan, cores.emerald, cores.amber, cores.coral, cores.pink],
    };
}

type Paleta = ReturnType<typeof criarPaleta>;


// ============================================================
// COMPONENTES VISUAIS
// ============================================================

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
                            <RadialGradient key={i} id={`brilhoD${i}`} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry}>
                                <Stop offset="0" stopColor={b.cor} stopOpacity={b.op} />
                                <Stop offset="0.55" stopColor={b.cor} stopOpacity={b.op * 0.35} />
                                <Stop offset="1" stopColor={P.fundoBase} stopOpacity="0" />
                            </RadialGradient>
                        ))}
                    </Defs>
                    {P.blobs.map((_, i) => (
                        <Rect key={i} x={0} y={0} width={width} height={640} fill={`url(#brilhoD${i})`} />
                    ))}
                </Svg>
            </Animated.View>
        </View>
    );
}

/**
 * Degradê que preenche o elemento pai (que deve ter overflow: 'hidden').
 * Só use quando P.colorido for verdadeiro. O `id` precisa ser único para cada degradê na tela.
 */
function Mescla({ id, cores }: { id: string; cores: string[] }) {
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
                                stopOpacity={1}
                            />
                        ))}
                    </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
            </Svg>
        </View>
    );
}


// ============================================================
// COMPONENTE
// ============================================================

/** Ícone de cada campo da conta. */
const ICONE_CAMPO: Record<string, keyof typeof Ionicons.glyphMap> = {
    nome: "person-outline",
    sobrenome: "people-outline",
    email: "mail-outline",
    dataNascimento: "calendar-outline",
    salario: "wallet-outline",
};

/**
 * Valor como o usuário lê (só exibição): data em dd/mm/aaaa e salário em reais.
 * A edição continua usando o valor original, então nada muda no que vai ao servidor.
 */
function valorParaExibir(campo: { tipo: string; valor: string }): string {
    const valor = (campo.valor ?? "").trim();
    if (!valor) return "";

    if (campo.tipo === "data") {
        const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);
        return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : valor;
    }

    if (campo.tipo === "salario") {
        const numero = Number(valor.replace(",", "."));
        return Number.isFinite(numero)
            ? numero.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
            : valor;
    }

    return valor;
}

/** Máscara enquanto digita a data: só números, barras automáticas (dd/mm/aaaa). */
function mascararData(texto: string): string {
    const numeros = texto.replace(/\D/g, "").slice(0, 8);
    if (numeros.length <= 2) return numeros;
    if (numeros.length <= 4) return `${numeros.slice(0, 2)}/${numeros.slice(2)}`;
    return `${numeros.slice(0, 2)}/${numeros.slice(2, 4)}/${numeros.slice(4)}`;
}

/** "dd/mm/aaaa" → "aaaa-mm-dd" (formato que o servidor espera). Devolve null se não estiver completo. */
function dataBrParaIso(texto: string): string | null {
    const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim());
    return partes ? `${partes[3]}-${partes[2]}-${partes[1]}` : null;
}

export default function DadosPessoais() {

    const { sair } = useSessao();

    //////////////////
    // TEMA
    //////////////////

    // A paleta vem pronta e validada do ThemeContext.
    // `carregando` do contexto foi renomeado para não conflitar
    // com o estado `carregando` desta tela (carregamento dos dados).

    const {
        tema,
        Colors,
        carregando: temaCarregando,
    } = useTheme();

    const P = useMemo(() => criarPaleta(Colors, tema), [Colors, tema]);
    const { tipo: tipoLayout } = useLayout();
    const desktop = tipoLayout === "desktop";
    const estilos = useMemo(() => criarEstilos(P, tipoLayout), [P, tipoLayout]);

    // Cor legível para textos/indicadores sobre botões da cor primária.
    const corSobrePrimaria = textoSobre(P.primaria);

    //////////////////
    // ESTADOS
    //////////////////

    const [token, setToken] = useState("");
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState("");

    const [dados, setDados] = useState<DadosPessoaisResponse>({
        nome: "",
        sobrenome: "",
        email: "",
        dataNascimento: "",
        salario: "",
    });

    //////////////////
    // ESTADOS DE EDIÇÃO
    //////////////////

    const [modalEdicao, setModalEdicao] = useState(false);
    const [modalConfirmacao, setModalConfirmacao] = useState(false);
    const [modalCodigo, setModalCodigo] = useState(false);

    const [campoSelecionado, setCampoSelecionado] = useState<CampoPessoal | null>(null);
    const [novoValor, setNovoValor] = useState("");
    const [codigo, setCodigo] = useState("");

    const [processando, setProcessando] = useState(false);
    const [mensagem, setMensagem] = useState("");

    // ALTERAÇÃO DE SENHA

    const [modalSenha, setModalSenha] = useState(false);
    const [modalCodigoSenha, setModalCodigoSenha] = useState(false);

    const [senhaAtual, setSenhaAtual] = useState("");
    const [novaSenha, setNovaSenha] = useState("");
    const [confirmarSenha, setConfirmarSenha] = useState("");

    const [codigoSenha, setCodigoSenha] = useState("");

    const [mostrarSenhaAtual, setMostrarSenhaAtual] = useState(false);
    const [mostrarNovaSenha, setMostrarNovaSenha] = useState(false);
    const [mostrarConfirmarSenha, setMostrarConfirmarSenha] = useState(false);

    //////////////////
    // REQUISIÇÕES
    //////////////////

    const requisicaoPost = useCallback(async <T,>(
        endpoint: string,
        corpo: object
    ): Promise<T> => {

        if (!token) {
            throw new Error("Token de autenticação não encontrado.");
        }

        const response = await fetch(`${API_URL}${endpoint}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                token,
                ...corpo,
            }),
        });

        const resultado = await response.json();

        if (!response.ok) {
            throw new Error(resultado.mensagem || "Erro ao realizar requisição.");
        }

        return resultado as T;

    }, [token]);

    // =========================
    // SENHA
    // =========================

    const solicitarAlteracaoSenha = async () => {

        setMensagem("");

        if (!senhaAtual.trim()) {
            setMensagem("Informe sua senha atual.");
            return;
        }

        if (senhaAtual === novaSenha) {
            setMensagem("A nova senha deve ser diferente da atual.");
            return;
        }

        try {

            setProcessando(true);

            const resposta = await requisicaoPost<RespostaAPI>(
                "/solicitarAlteracaoSenha",
                {
                    senhaAtual,
                    novaSenha,
                    confirmarSenha
                }
            );

            if (!resposta.sucesso) {
                throw new Error(resposta.mensagem);
            }

            setMensagem("");
            setCodigoSenha("");

            setModalSenha(false);
            setModalCodigoSenha(true);

        } catch (error) {

            setMensagem(
                error instanceof Error
                    ? error.message
                    : "Não foi possível solicitar a alteração."
            );

        } finally {

            setProcessando(false);

        }
    };

    // =========================
    // CONFIRMAR ALTERAÇÃO DE SENHA
    // =========================

    const confirmarAlteracaoSenha = async () => {

        setMensagem("");

        if (codigoSenha.length !== 6) {
            setMensagem("Informe o código de seis dígitos.");
            return;
        }

        if (novaSenha !== confirmarSenha) {
            setMensagem("As senhas não coincidem.");
            return;
        }

        try {

            setProcessando(true);

            const resposta = await requisicaoPost<RespostaAPI>(
                "/confirmarAlteracaoSenha",
                {
                    codigo: codigoSenha,
                    novaSenha,
                    confirmarSenha
                }
            );

            if (!resposta.sucesso) {
                throw new Error(resposta.mensagem);
            }

            setModalCodigoSenha(false);

            setSenhaAtual("");
            setNovaSenha("");
            setConfirmarSenha("");
            setCodigoSenha("");

            // O servidor encerrou todas as sessões (inclusive esta): sai da conta
            // e volta ao login com o aviso de senha alterada.
            await sair();
            router.replace({
                pathname: "/login",
                params: { sucessoRedefinicao: "true" },
            });

        } catch (error) {

            setMensagem(
                error instanceof Error
                    ? error.message
                    : "Não foi possível alterar sua senha."
            );

        } finally {

            setProcessando(false);

        }
    };

    //////////////////
    // CARREGAR DADOS
    //////////////////

    const carregarDadosPessoais = useCallback(async () => {

        if (!token) return;

        try {

            setCarregando(true);
            setErro("");

            const resposta = await requisicaoPost<DadosPessoaisResponse>(
                "/dadosPessoais",
                {}
            );

            setDados({
                nome: resposta.nome ?? "",
                sobrenome: resposta.sobrenome ?? "",
                email: resposta.email ?? "",
                dataNascimento: resposta.dataNascimento ?? "",
                salario: String(resposta.salario ?? ""),
            });

        } catch (error) {

            setErro(
                error instanceof Error
                    ? error.message
                    : "Não foi possível carregar seus dados."
            );

        } finally {
            setCarregando(false);
        }

    }, [token, requisicaoPost]);

    //////////////////
    // CARREGAR TOKEN
    //////////////////

    useFocusEffect(
        useCallback(() => {

            let ativo = true;

            const inicializar = async () => {

                const tokenSalvo = await Armazenamento.getItemAsync("tokenLogin");

                if (!ativo) return;

                if (!tokenSalvo) {
                    setErro("Sua sessão não foi encontrada.");
                    return;
                }

                setToken(tokenSalvo);

            };

            inicializar();

            return () => {
                ativo = false;
            };

        }, [])
    );

    useFocusEffect(
        useCallback(() => {

            if (token) {
                carregarDadosPessoais();
            }

        }, [token, carregarDadosPessoais])
    );

    //////////////////
    // CAMPOS
    //////////////////

    const campos: CampoPessoal[] = [
        {
            chave: "nome",
            titulo: "Nome",
            valor: dados.nome,
            tipo: "texto",
            protegido: true,
        },
        {
            chave: "sobrenome",
            titulo: "Sobrenome",
            valor: dados.sobrenome,
            tipo: "texto",
            protegido: true,
        },
        {
            chave: "email",
            titulo: "E-mail",
            valor: dados.email,
            tipo: "email",
            protegido: true,
        },
        {
            chave: "dataNascimento",
            titulo: "Data de nascimento",
            valor: dados.dataNascimento,
            tipo: "data",
            protegido: true,
        },
        {
            chave: "salario",
            titulo: "Salário mensal",
            valor: String(dados.salario),
            tipo: "salario",
            protegido: false,
        },
    ];

    //////////////////
    // ABRIR EDIÇÃO
    //////////////////

    const abrirEdicao = (campo: CampoPessoal) => {

        setCampoSelecionado(campo);
        // A data é editada como o usuário lê (dd/mm/aaaa); na hora de enviar vira aaaa-mm-dd.
        setNovoValor(campo.tipo === "data" ? valorParaExibir(campo) : campo.valor);
        setMensagem("");
        setModalEdicao(true);

    };

    //////////////////
    // VALIDAR VALOR
    //////////////////

    /** Valor no formato que o servidor espera (a data volta para aaaa-mm-dd). */
    const valorParaEnviar = (): string =>
        campoSelecionado?.tipo === "data"
            ? dataBrParaIso(novoValor) ?? novoValor.trim()
            : novoValor.trim();

    const validarNovoValor = (): boolean => {

        if (!novoValor.trim()) {
            setMensagem("Preencha o novo valor.");
            return false;
        }

        if (campoSelecionado?.tipo === "email") {

            const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(novoValor.trim());

            if (!emailValido) {
                setMensagem("Informe um endereço de e-mail válido.");
                return false;
            }

        }

        if (campoSelecionado?.tipo === "data") {

            const dataIso = dataBrParaIso(novoValor);

            if (!dataIso) {
                setMensagem("Informe a data no formato DD/MM/AAAA.");
                return false;
            }

            // Em UTC, para o fuso horário não trocar o dia na conferência.
            const data = new Date(`${dataIso}T00:00:00Z`);

            if (
                Number.isNaN(data.getTime()) ||
                data.toISOString().slice(0, 10) !== dataIso
            ) {
                setMensagem("Informe uma data válida.");
                return false;
            }

        }

        if (campoSelecionado?.tipo === "salario") {

            const salario = Number(novoValor.replace(",", "."));

            if (!Number.isFinite(salario) || salario < 0) {
                setMensagem("Informe um salário válido.");
                return false;
            }

        }

        if (valorParaEnviar() === campoSelecionado?.valor) {
            setMensagem("O novo valor é igual ao valor atual.");
            return false;
        }

        return true;

    };

    //////////////////
    // CONFIRMAR EDIÇÃO
    //////////////////

    const solicitarConfirmacao = () => {

        setMensagem("");

        if (!validarNovoValor()) return;

        setModalEdicao(false);
        setModalConfirmacao(true);

    };

    //////////////////
    // ENVIAR CÓDIGO
    //////////////////

    const enviarCodigoAlteracao = async () => {

        try {

            setProcessando(true);
            setMensagem("");

            const resposta = await requisicaoPost<RespostaAPI>(
                "/enviarCodigoAlteracao",
                {
                    campo: campoSelecionado?.chave,
                }
            );

            if (!resposta.sucesso) {
                throw new Error(resposta.mensagem);
            }

            setModalConfirmacao(false);
            setCodigo("");
            setModalCodigo(true);

        } catch (error) {

            setMensagem(
                error instanceof Error
                    ? error.message
                    : "Não foi possível enviar o código."
            );

        } finally {
            setProcessando(false);
        }

    };

    //////////////////
    // ATUALIZAR DADO
    //////////////////

    const atualizarDado = async (codigoValidado?: string) => {

        if (!campoSelecionado) return;

        try {

            setProcessando(true);
            setMensagem("");

            const resposta = await requisicaoPost<RespostaAPI>(
                "/atualizarDados",
                {
                    campo: campoSelecionado.chave,
                    novoValor: valorParaEnviar(),
                    codigo: codigoValidado ?? null,
                }
            );

            if (!resposta.sucesso) {
                throw new Error(resposta.mensagem);
            }

            setModalConfirmacao(false);
            setModalCodigo(false);
            setModalEdicao(false);

            setMensagem(resposta.mensagem || "Dados atualizados com sucesso.");

            await carregarDadosPessoais();

            setCampoSelecionado(null);
            setNovoValor("");
            setCodigo("");

        } catch (error) {

            setMensagem(
                error instanceof Error
                    ? error.message
                    : "Não foi possível atualizar os dados."
            );

        } finally {
            setProcessando(false);
        }

    };

    //////////////////
    // VALIDAR CÓDIGO
    //////////////////

    const validarCodigoAlteracao = async () => {

        if (codigo.length !== 6) {
            setMensagem("Informe o código de seis dígitos.");
            return;
        }

        try {

            setProcessando(true);
            setMensagem("");

            const resposta = await requisicaoPost<RespostaAPI>(
                "/validarCodigoAlteracao",
                {
                    codigo,
                    campo: campoSelecionado?.chave,
                }
            );

            if (!resposta.sucesso) {
                throw new Error(resposta.mensagem);
            }

            await atualizarDado(codigo);

        } catch (error) {

            setMensagem(
                error instanceof Error
                    ? error.message
                    : "Código inválido ou expirado."
            );

        } finally {
            setProcessando(false);
        }

    };

    //////////////////
    // CONFIRMAÇÃO FINAL
    //////////////////

    const confirmarAlteracao = async () => {

        if (!campoSelecionado) return;

        if (campoSelecionado.protegido) {

            await enviarCodigoAlteracao();

        } else {

            await atualizarDado();

        }

    };

    //////////////////
    // COMPONENTE DE CAMPO
    //////////////////

    const renderCampo = (campo: CampoPessoal) => (

        <View key={campo.chave} style={estilos.cardCampo}>

            <View style={estilos.campoIcone}>
                <Ionicons name={ICONE_CAMPO[campo.chave] ?? "ellipse-outline"} size={19} color={P.primaria} />
            </View>

            <View style={estilos.campoInformacoes}>

                <Text style={estilos.campoTitulo}>
                    {campo.titulo}
                </Text>

                <Text style={estilos.campoValor}>
                    {valorParaExibir(campo) || "Não informado"}
                </Text>

                {campo.protegido && (
                    <View style={estilos.protecaoContainer}>
                        <Ionicons
                            name="shield-checkmark-outline"
                            size={13}
                            color={P.textoSuave}
                        />
                        <Text style={estilos.protecaoTexto}>
                            Verificação de segurança necessária
                        </Text>
                    </View>
                )}

            </View>

            <TouchableOpacity
                style={estilos.botaoEditar}
                onPress={() => abrirEdicao(campo)}
                accessibilityRole="button"
                accessibilityLabel={`Editar ${campo.titulo}`}
            >
                <Ionicons
                    name="create-outline"
                    size={19}
                    color={P.primaria}
                />
            </TouchableOpacity>

        </View>

    );

    //////////////////
    // AGUARDAR TEMA
    //////////////////

    // Aguarda o ThemeContext recuperar a preferência salva.
    // (Todos os hooks acima já foram chamados, então a ordem é preservada.)

    if (temaCarregando) {
        return null;
    }

    //////////////////
    // RENDERIZAÇÃO
    //////////////////

    return (

        <View style={estilos.container}>

            <FundoBrilho P={P} />

            <ScrollView
                contentContainerStyle={estilos.scrollContent}
                showsVerticalScrollIndicator={false}
            >

                <View style={estilos.headerTop}>

                    <TouchableOpacity
                        style={estilos.backButton}
                        onPress={() => router.back()}
                        accessibilityRole="button"
                        accessibilityLabel="Voltar"
                    >
                        <Ionicons
                            name="arrow-back"
                            size={21}
                            color={P.texto}
                        />
                    </TouchableOpacity>

                    <View style={estilos.headerTitles}>
                        <Text style={estilos.sobretitulo} numberOfLines={1}>
                            Minha conta
                        </Text>

                        <Text style={estilos.headerTextTitle}>
                            Dados pessoais
                        </Text>

                        <Text style={estilos.headerTextSubTitle}>
                            Gerencie as informações da sua conta.
                        </Text>
                    </View>

                </View>

                {desktop ? (
                    // Computador: dados da conta à esquerda; aviso e segurança à direita
                    <View style={estilos.linha}>
                        <View style={estilos.colunaPrincipal}>
                        <Text style={estilos.sectionTitle}>
                            Informações da conta
                        </Text>

                        {carregando ? (

                            <ActivityIndicator
                                size="large"
                                color={P.primaria}
                                style={{ marginTop: 30 }}
                            />

                        ) : (

                            campos.map(renderCampo)

                        )}

                        {!!erro && (
                            <Text style={estilos.erroTexto}>
                                {erro}
                            </Text>
                        )}
                        </View>
                        <View style={estilos.colunaLateral}>
                        <Text style={estilos.sectionTitle}>
                            Segurança
                        </Text>

                        <TouchableOpacity
                            style={estilos.cardCampo}
                            accessibilityRole="button"
                            accessibilityLabel="Alterar senha"
                            onPress={() => {
                                setMensagem("");
                                setSenhaAtual("");
                                setNovaSenha("");
                                setConfirmarSenha("");
                                setModalSenha(true);
                            }}
                        >

                            <View style={estilos.campoIcone}>
                                <Ionicons name="lock-closed-outline" size={19} color={P.primaria} />
                            </View>

                            <View style={estilos.campoInformacoes}>
                                <Text style={estilos.campoTitulo}>
                                    Senha
                                </Text>

                                <Text style={estilos.campoValor}>
                                    ••••••••••••
                                </Text>

                                <Text style={estilos.protecaoTexto}>
                                    Altere sua senha de acesso.
                                </Text>
                            </View>

                            <Ionicons
                                name="chevron-forward"
                                size={20}
                                color={P.textoSuave}
                            />

                        </TouchableOpacity>

                        <View style={[estilos.infoContainer, estilos.infoLateral]}>

                            {P.colorido && (
                                <View style={estilos.faixa}>
                                    <Mescla id="faixaDadosPessoais" cores={P.mesclaEspectro} />
                                </View>
                            )}

                            <Ionicons
                                name="information-circle-outline"
                                size={22}
                                color={P.primaria}
                            />

                            <Text style={estilos.infoTexto}>
                                Para proteger sua conta, alterações em informações
                                importantes exigem uma confirmação enviada ao seu
                                e-mail cadastrado.
                            </Text>

                        </View>
                        </View>
                    </View>
                ) : (
                    <>
                        <View style={estilos.infoContainer}>

                            {P.colorido && (
                                <View style={estilos.faixa}>
                                    <Mescla id="faixaDadosPessoais" cores={P.mesclaEspectro} />
                                </View>
                            )}

                            <Ionicons
                                name="information-circle-outline"
                                size={22}
                                color={P.primaria}
                            />

                            <Text style={estilos.infoTexto}>
                                Para proteger sua conta, alterações em informações
                                importantes exigem uma confirmação enviada ao seu
                                e-mail cadastrado.
                            </Text>

                        </View>

                        <Text style={estilos.sectionTitle}>
                            Informações da conta
                        </Text>

                        {carregando ? (

                            <ActivityIndicator
                                size="large"
                                color={P.primaria}
                                style={{ marginTop: 30 }}
                            />

                        ) : (

                            campos.map(renderCampo)

                        )}

                        {!!erro && (
                            <Text style={estilos.erroTexto}>
                                {erro}
                            </Text>
                        )}

                        <Text style={estilos.sectionTitle}>
                            Segurança
                        </Text>

                        <TouchableOpacity
                            style={estilos.cardCampo}
                            accessibilityRole="button"
                            accessibilityLabel="Alterar senha"
                            onPress={() => {
                                setMensagem("");
                                setSenhaAtual("");
                                setNovaSenha("");
                                setConfirmarSenha("");
                                setModalSenha(true);
                            }}
                        >

                            <View style={estilos.campoIcone}>
                                <Ionicons name="lock-closed-outline" size={19} color={P.primaria} />
                            </View>

                            <View style={estilos.campoInformacoes}>
                                <Text style={estilos.campoTitulo}>
                                    Senha
                                </Text>

                                <Text style={estilos.campoValor}>
                                    ••••••••••••
                                </Text>

                                <Text style={estilos.protecaoTexto}>
                                    Altere sua senha de acesso.
                                </Text>
                            </View>

                            <Ionicons
                                name="chevron-forward"
                                size={20}
                                color={P.textoSuave}
                            />

                        </TouchableOpacity>
                    </>
                )}

            </ScrollView>

            {/* MODAL DE EDIÇÃO */}

            <Modal
                visible={modalEdicao}
                transparent
                animationType="fade"
                onRequestClose={() => setModalEdicao(false)}
            >

                <View style={estilos.modalFundo}>

                    <KeyboardAvoidingView
                        behavior={Platform.OS === "ios" ? "padding" : undefined}
                    >

                        <View style={estilos.modalContainer}>

                            <View style={estilos.modalHeader}>

                                <Text style={estilos.modalTitulo}>
                                    Editar {campoSelecionado?.titulo}
                                </Text>

                                <TouchableOpacity
                                    onPress={() => setModalEdicao(false)}
                                >
                                    <Ionicons
                                        name="close"
                                        size={23}
                                        color={P.textoSuave}
                                    />
                                </TouchableOpacity>

                            </View>

                            <Text style={estilos.labelInput}>
                                Valor atual
                            </Text>

                            <View style={estilos.valorAtual}>
                                <Text style={estilos.valorAtualTexto}>
                                    {(campoSelecionado && valorParaExibir(campoSelecionado)) || "Não informado"}
                                </Text>
                            </View>

                            <Text style={estilos.labelInput}>
                                Novo valor
                            </Text>

                            <TextInput
                                style={estilos.input}
                                value={novoValor}
                                onChangeText={(texto) =>
                                    setNovoValor(campoSelecionado?.tipo === "data" ? mascararData(texto) : texto)
                                }
                                placeholder={campoSelecionado?.tipo === "data" ? "DD/MM/AAAA" : "Digite o novo valor"}
                                placeholderTextColor={P.textoFraco}
                                maxLength={campoSelecionado?.tipo === "data" ? 10 : undefined}
                                keyboardType={
                                    campoSelecionado?.tipo === "salario"
                                        ? "decimal-pad"
                                        : campoSelecionado?.tipo === "data"
                                            ? "number-pad"
                                            : "default"
                                }
                                autoCapitalize={
                                    campoSelecionado?.tipo === "email"
                                        ? "none"
                                        : "sentences"
                                }
                            />

                            {!!mensagem && (
                                <Text style={estilos.erroTexto}>
                                    {mensagem}
                                </Text>
                            )}

                            <TouchableOpacity
                                style={estilos.botaoPrincipal}
                                onPress={solicitarConfirmacao}
                            >
                                <Text style={estilos.botaoPrincipalTexto}>
                                    Continuar
                                </Text>
                            </TouchableOpacity>

                        </View>

                    </KeyboardAvoidingView>

                </View>

            </Modal>

            {/* MODAL DE CONFIRMAÇÃO */}

            <Modal
                visible={modalConfirmacao}
                transparent
                animationType="fade"
                onRequestClose={() => setModalConfirmacao(false)}
            >

                <View style={estilos.modalFundo}>

                    <View style={estilos.modalContainer}>

                        <View style={estilos.iconeModal}>
                            <Ionicons
                                name="help"
                                size={27}
                                color={P.primaria}
                            />
                        </View>

                        <Text style={estilos.modalTitulo}>
                            Confirmar alteração?
                        </Text>

                        <Text style={estilos.modalSubtitulo}>
                            Você realmente deseja modificar esta informação?
                        </Text>

                        <Text style={estilos.labelInput}>
                            Valor atual
                        </Text>

                        <View style={estilos.valorAtual}>
                            <Text style={estilos.valorAtualTexto}>
                                {campoSelecionado ? valorParaExibir(campoSelecionado) : ""}
                            </Text>
                        </View>

                        <Text style={estilos.labelInput}>
                            Novo valor
                        </Text>

                        <View style={estilos.valorAtual}>
                            <Text style={estilos.valorNovoTexto}>
                                {novoValor}
                            </Text>
                        </View>

                        {campoSelecionado?.protegido && (
                            <Text style={estilos.avisoSeguranca}>
                                Será enviado um código de confirmação ao seu
                                e-mail atual.
                            </Text>
                        )}

                        {!!mensagem && (
                            <Text style={estilos.erroTexto}>
                                {mensagem}
                            </Text>
                        )}

                        <TouchableOpacity
                            style={[
                                estilos.botaoPrincipal,
                                processando && estilos.botaoDesativado,
                            ]}
                            onPress={confirmarAlteracao}
                            disabled={processando}
                        >
                            {processando ? (
                                <ActivityIndicator color={corSobrePrimaria} />
                            ) : (
                                <Text style={estilos.botaoPrincipalTexto}>
                                    Confirmar alteração
                                </Text>
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={estilos.botaoCancelar}
                            onPress={() => setModalConfirmacao(false)}
                        >
                            <Text style={estilos.botaoCancelarTexto}>
                                Cancelar
                            </Text>
                        </TouchableOpacity>

                    </View>

                </View>

            </Modal>

            {/* MODAL DO CÓDIGO */}

            <Modal
                visible={modalCodigo}
                transparent
                animationType="fade"
                onRequestClose={() => setModalCodigo(false)}
            >

                <View style={estilos.modalFundo}>

                    <View style={estilos.modalContainer}>

                        <View style={estilos.iconeModal}>
                            <Ionicons
                                name="mail-outline"
                                size={27}
                                color={P.primaria}
                            />
                        </View>

                        <Text style={estilos.modalTitulo}>
                            Verificação de identidade
                        </Text>

                        <Text style={estilos.modalSubtitulo}>
                            Enviamos um código de seis dígitos ao e-mail
                            atualmente cadastrado na sua conta.
                        </Text>

                        <TextInput
                            style={estilos.inputCodigo}
                            value={codigo}
                            onChangeText={(valor) =>
                                setCodigo(valor.replace(/\D/g, "").slice(0, 6))
                            }
                            keyboardType="number-pad"
                            maxLength={6}
                            placeholder="000000"
                            placeholderTextColor={P.textoFraco}
                            textAlign="center"
                        />

                        {!!mensagem && (
                            <Text style={estilos.erroTexto}>
                                {mensagem}
                            </Text>
                        )}

                        <TouchableOpacity
                            style={[
                                estilos.botaoPrincipal,
                                processando && estilos.botaoDesativado,
                            ]}
                            onPress={validarCodigoAlteracao}
                            disabled={processando}
                        >
                            {processando ? (
                                <ActivityIndicator color={corSobrePrimaria} />
                            ) : (
                                <Text style={estilos.botaoPrincipalTexto}>
                                    Validar código
                                </Text>
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={estilos.botaoCancelar}
                            onPress={() => setModalCodigo(false)}
                        >
                            <Text style={estilos.botaoCancelarTexto}>
                                Cancelar
                            </Text>
                        </TouchableOpacity>

                    </View>

                </View>

            </Modal>

            {/* MODAL DE ALTERAÇÃO DE SENHA */}

            <Modal
                visible={modalSenha}
                transparent
                animationType="fade"
                onRequestClose={() => setModalSenha(false)}
            >
                <View style={estilos.modalFundo}>

                    <KeyboardAvoidingView
                        behavior={Platform.OS === "ios" ? "padding" : undefined}
                    >

                        <ScrollView
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                        >

                            <View style={estilos.modalContainer}>

                                <View style={estilos.modalHeader}>

                                    <Text style={estilos.modalTitulo}>
                                        Alterar senha
                                    </Text>

                                    <TouchableOpacity
                                        onPress={() => setModalSenha(false)}
                                    >
                                        <Ionicons
                                            name="close"
                                            size={23}
                                            color={P.textoSuave}
                                        />
                                    </TouchableOpacity>

                                </View>

                                <Text style={estilos.labelInput}>
                                    Senha atual
                                </Text>

                                <View style={estilos.senhaInputContainer}>

                                    <TextInput
                                        style={estilos.senhaInput}
                                        value={senhaAtual}
                                        onChangeText={setSenhaAtual}
                                        placeholder="Digite sua senha atual"
                                        placeholderTextColor={P.textoFraco}
                                        secureTextEntry={!mostrarSenhaAtual}
                                    />

                                    <TouchableOpacity
                                        onPress={() => setMostrarSenhaAtual(!mostrarSenhaAtual)}
                                    >
                                        <Ionicons
                                            name={mostrarSenhaAtual ? "eye-off-outline" : "eye-outline"}
                                            size={21}
                                            color={P.textoSuave}
                                        />
                                    </TouchableOpacity>

                                </View>

                                <TouchableOpacity
                                    style={estilos.esqueceuSenha}
                                    onPress={() => {
                                        setModalSenha(false);

                                        router.push({
                                            pathname: "/(auth)/solicitarRedefinicao",
                                        });
                                    }}
                                >
                                    <Text style={estilos.esqueceuSenhaTexto}>
                                        Esqueceu sua senha?
                                    </Text>
                                </TouchableOpacity>

                                <Text style={estilos.labelInput}>
                                    Nova senha
                                </Text>

                                <View style={estilos.senhaInputContainer}>

                                    <TextInput
                                        style={estilos.senhaInput}
                                        value={novaSenha}
                                        onChangeText={setNovaSenha}
                                        placeholder="Digite sua nova senha"
                                        placeholderTextColor={P.textoFraco}
                                        secureTextEntry={!mostrarNovaSenha}
                                    />

                                    <TouchableOpacity
                                        onPress={() => setMostrarNovaSenha(!mostrarNovaSenha)}
                                    >
                                        <Ionicons
                                            name={mostrarNovaSenha ? "eye-off-outline" : "eye-outline"}
                                            size={21}
                                            color={P.textoSuave}
                                        />
                                    </TouchableOpacity>

                                </View>

                                <Text style={estilos.labelInput}>
                                    Confirmar nova senha
                                </Text>

                                <View style={estilos.senhaInputContainer}>

                                    <TextInput
                                        style={estilos.senhaInput}
                                        value={confirmarSenha}
                                        onChangeText={setConfirmarSenha}
                                        placeholder="Repita sua nova senha"
                                        placeholderTextColor={P.textoFraco}
                                        secureTextEntry={!mostrarConfirmarSenha}
                                    />

                                    <TouchableOpacity
                                        onPress={() => setMostrarConfirmarSenha(!mostrarConfirmarSenha)}
                                    >
                                        <Ionicons
                                            name={mostrarConfirmarSenha ? "eye-off-outline" : "eye-outline"}
                                            size={21}
                                            color={P.textoSuave}
                                        />
                                    </TouchableOpacity>

                                </View>

                                {!!mensagem && (
                                    <Text style={estilos.erroTexto}>
                                        {mensagem}
                                    </Text>
                                )}

                                <TouchableOpacity
                                    style={[
                                        estilos.botaoPrincipal,
                                        processando && estilos.botaoDesativado,
                                    ]}
                                    onPress={solicitarAlteracaoSenha}
                                    disabled={processando}
                                >

                                    {processando ? (
                                        <ActivityIndicator color={corSobrePrimaria} />
                                    ) : (
                                        <Text style={estilos.botaoPrincipalTexto}>
                                            Continuar
                                        </Text>
                                    )}

                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={estilos.botaoCancelar}
                                    onPress={() => setModalSenha(false)}
                                >
                                    <Text style={estilos.botaoCancelarTexto}>
                                        Cancelar
                                    </Text>
                                </TouchableOpacity>

                            </View>

                        </ScrollView>

                    </KeyboardAvoidingView>

                </View>
            </Modal>

            {/* MODAL DO CÓDIGO DE ALTERAÇÃO DE SENHA */}

            <Modal
                visible={modalCodigoSenha}
                transparent
                animationType="fade"
                onRequestClose={() => setModalCodigoSenha(false)}
            >
                <View style={estilos.modalFundo}>

                    <View style={estilos.modalContainer}>

                        <View style={estilos.iconeModal}>
                            <Ionicons
                                name="mail-outline"
                                size={27}
                                color={P.primaria}
                            />
                        </View>

                        <Text style={estilos.modalTitulo}>
                            Confirmar nova senha
                        </Text>

                        <Text style={estilos.modalSubtitulo}>
                            Enviamos um código de confirmação ao e-mail cadastrado.
                            Digite os seis números para concluir a alteração.
                        </Text>

                        <TextInput
                            style={estilos.inputCodigo}
                            value={codigoSenha}
                            onChangeText={(valor) =>
                                setCodigoSenha(valor.replace(/\D/g, "").slice(0, 6))
                            }
                            keyboardType="number-pad"
                            maxLength={6}
                            placeholder="000000"
                            placeholderTextColor={P.textoFraco}
                            textAlign="center"
                        />

                        {!!mensagem && (
                            <Text style={estilos.erroTexto}>
                                {mensagem}
                            </Text>
                        )}

                        <TouchableOpacity
                            style={[
                                estilos.botaoPrincipal,
                                processando && estilos.botaoDesativado,
                            ]}
                            onPress={confirmarAlteracaoSenha}
                            disabled={processando}
                        >

                            {processando ? (
                                <ActivityIndicator color={corSobrePrimaria} />
                            ) : (
                                <Text style={estilos.botaoPrincipalTexto}>
                                    Confirmar alteração
                                </Text>
                            )}

                        </TouchableOpacity>

                        <TouchableOpacity
                            style={estilos.botaoCancelar}
                            onPress={() => setModalCodigoSenha(false)}
                        >
                            <Text style={estilos.botaoCancelarTexto}>
                                Cancelar
                            </Text>
                        </TouchableOpacity>

                    </View>

                </View>
            </Modal>

        </View>

    );
}


// ============================================================
// ESTILOS (gerados a partir da paleta do tema)
// ============================================================

function criarEstilos(P: Paleta, tipo: TipoLayout) {
    const desktop = tipo === "desktop";
    const celular = tipo === "celular";

    return StyleSheet.create({

        // ====================================================
        // FUNDO
        // ====================================================

        container: {
            flex: 1,
            backgroundColor: P.fundoBase,
        },

        scrollContent: {
            flexGrow: 1,
            paddingHorizontal: desktop ? 24 : celular ? 18 : 28,
            paddingTop: desktop ? 36 : celular ? 54 : 40,
            paddingBottom: 40,
            // Celular e tablet: uma coluna confortável. Computador: duas colunas.
            width: "100%",
            maxWidth: desktop ? 1080 : 720,
            alignSelf: "center",
        },

        linha: { flexDirection: "row", alignItems: "flex-start", gap: 20 },
        colunaPrincipal: { flex: 7, minWidth: 0 },
        colunaLateral: { flex: 5, minWidth: 0 },

        /* Faixa colorida fina (só no tema colorido) */
        faixa: { position: "absolute", top: 0, left: 0, right: 0, height: 3 },


        // ====================================================
        // CABEÇALHO
        // ====================================================

        headerTop: {
            flexDirection: "row",
            alignItems: "center",
            marginBottom: desktop ? 28 : 22,
            gap: 12,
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

        headerTitles: {
            flex: 1,
        },

        sobretitulo: {
            fontFamily: FONTE.negrito,
            fontSize: 11.5,
            letterSpacing: 0.9,
            textTransform: "uppercase",
            color: P.primaria,
        },

        headerTextTitle: {
            fontFamily: FONTE.negrito,
            color: P.texto,
            fontSize: desktop ? 30 : celular ? 22 : 26,
            letterSpacing: -0.6,
            marginTop: 4,
        },

        headerTextSubTitle: {
            fontFamily: "PlusJakartaMedium",
            color: P.textoSuave,
            fontSize: 12,
            marginTop: 3,
        },


        // ====================================================
        // AVISO
        // ====================================================

        infoContainer: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 10,
            padding: 16,
            borderRadius: 24,
            backgroundColor: P.cartaoFundo,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            marginBottom: 25,
            overflow: "hidden",
        },

        infoLateral: { marginTop: 9, marginBottom: 0 },

        infoTexto: {
            flex: 1,
            color: P.textoSuave,
            fontFamily: "PlusJakartaMedium",
            fontSize: 12,
            lineHeight: 19,
        },


        // ====================================================
        // SEÇÕES E CAMPOS
        // ====================================================

        sectionTitle: {
            fontFamily: "PlusJakartaBold",
            color: P.texto,
            fontSize: 16,
            marginBottom: 12,
            marginTop: 8,
        },

        cardCampo: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: P.cartaoFundo,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            borderRadius: 24,
            padding: 17,
            marginBottom: 11,
            ...(P.escuro
                ? {}
                : { shadowColor: "#000000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 2 }),
        },

        campoIcone: {
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: P.primariaFundo,
            marginRight: 14,
        },

        campoInformacoes: {
            flex: 1,
            minWidth: 0,
        },

        campoTitulo: {
            fontFamily: "PlusJakartaMedium",
            color: P.textoSuave,
            fontSize: 12,
            marginBottom: 5,
        },

        campoValor: {
            fontFamily: "PlusJakartaBold",
            color: P.texto,
            fontSize: 15,
        },

        protecaoContainer: {
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            marginTop: 7,
        },

        protecaoTexto: {
            fontFamily: "PlusJakartaMedium",
            color: P.textoSuave,
            fontSize: 10,
            marginTop: 5,
        },

        botaoEditar: {
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: P.primariaFundo,
            marginLeft: 10,
        },


        // ====================================================
        // MODAIS
        // ====================================================

        modalFundo: {
            flex: 1,
            backgroundColor: "rgba(15, 23, 42, 0.65)",
            justifyContent: "center",
            paddingHorizontal: 22,
        },

        modalContainer: {
            // No computador o modal fica centralizado com largura confortável.
            width: "100%",
            maxWidth: 460,
            alignSelf: "center",
            backgroundColor: P.modalSolido,
            borderRadius: 28,
            padding: 22,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
        },

        modalHeader: {
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 22,
        },

        modalTitulo: {
            fontFamily: "PlusJakartaBold",
            fontSize: 19,
            color: P.texto,
            textAlign: "center",
            marginBottom: 8,
        },

        modalSubtitulo: {
            fontFamily: "PlusJakartaMedium",
            fontSize: 12,
            color: P.textoSuave,
            textAlign: "center",
            lineHeight: 19,
            marginBottom: 20,
        },

        labelInput: {
            fontFamily: "PlusJakartaSemiBold",
            fontSize: 12,
            color: P.texto,
            marginBottom: 8,
            marginTop: 12,
        },

        valorAtual: {
            backgroundColor: P.campoFundo,
            borderWidth: 1,
            borderColor: P.campoBorda,
            borderRadius: 22,
            paddingHorizontal: 16,
            paddingVertical: 14,
        },

        valorAtualTexto: {
            color: P.textoSuave,
            fontFamily: "PlusJakartaMedium",
            fontSize: 13,
        },

        valorNovoTexto: {
            color: P.primaria,
            fontFamily: "PlusJakartaBold",
            fontSize: 13,
        },

        input: {
            backgroundColor: P.campoFundo,
            borderWidth: 1,
            borderColor: P.campoBorda,
            borderRadius: 26,
            paddingHorizontal: 16,
            height: 52,
            color: P.texto,
            fontFamily: "PlusJakartaMedium",
            fontSize: 14,
        },

        inputCodigo: {
            backgroundColor: P.campoFundo,
            borderWidth: 1,
            borderColor: P.campoBorda,
            borderRadius: 26,
            padding: 15,
            fontFamily: "PlusJakartaBold",
            fontSize: 25,
            letterSpacing: 9,
            color: P.texto,
        },

        iconeModal: {
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: P.primariaFundo,
            alignItems: "center",
            justifyContent: "center",
            alignSelf: "center",
            marginBottom: 17,
        },

        avisoSeguranca: {
            color: P.textoSuave,
            fontFamily: "PlusJakartaMedium",
            fontSize: 11,
            lineHeight: 17,
            marginTop: 15,
            textAlign: "center",
        },


        // ====================================================
        // BOTÕES
        // ====================================================

        botaoPrincipal: {
            backgroundColor: P.primaria,
            borderRadius: 27,
            height: 54,
            alignItems: "center",
            justifyContent: "center",
            marginTop: 20,
        },

        botaoDesativado: {
            opacity: 0.6,
        },

        botaoPrincipalTexto: {
            color: textoSobre(P.primaria),
            fontFamily: "PlusJakartaBold",
            fontSize: 14,
        },

        botaoCancelar: {
            alignItems: "center",
            paddingVertical: 13,
            marginTop: 5,
        },

        botaoCancelarTexto: {
            color: P.textoSuave,
            fontFamily: "PlusJakartaBold",
            fontSize: 13,
        },


        // ====================================================
        // ERRO
        // ====================================================

        erroTexto: {
            color: P.vermelho,
            fontFamily: "PlusJakartaMedium",
            fontSize: 12,
            marginTop: 10,
            textAlign: "center",
        },


        // ====================================================
        // SENHA
        // ====================================================

        senhaInputContainer: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: P.campoFundo,
            borderWidth: 1,
            borderColor: P.campoBorda,
            borderRadius: 26,
            height: 52,
            paddingHorizontal: 16,
        },

        senhaInput: {
            flex: 1,
            minWidth: 0, // na web o <input> não encolhe sem isso
            color: P.texto,
            fontFamily: "PlusJakartaMedium",
            fontSize: 14,
        },

        esqueceuSenha: {
            alignSelf: "flex-end",
            marginTop: 9,
            marginBottom: 5,
        },

        esqueceuSenhaTexto: {
            color: P.primaria,
            fontFamily: "PlusJakartaBold",
            fontSize: 11,
        },

    });
}