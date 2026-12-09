import { API_URL } from '@/constants/api';
// ============================================================
// IMPORTS
// ============================================================

import React, { ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import {
    ActivityIndicator,
    Animated,
    Dimensions,
    Easing,
    KeyboardAvoidingView,
    KeyboardTypeOptions,
    Platform,
    Pressable,
    ScrollView,
    StyleProp,
    StyleSheet,
    Text,
    TextInput,
    View,
    ViewStyle,
} from 'react-native';

import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useFonts } from '@expo-google-fonts/poppins';

import { useTheme } from '@/context/ThemeContext';
import LayoutAuth from '@/components/design/LayoutAuth';
import DocumentosLegais, { type AbaLegal } from '@/components/DocumentosLegais';
import type { Tema } from '@/context/ThemeContext';


// ============================================================
// TIPOS
// ============================================================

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
// VALIDAÇÃO DO TEMA
// ============================================================

const TEMAS_VALIDOS: Tema[] = ['claro', 'escuro', 'colorido'];

/** Ausente, nulo ou inválido → "escuro". */
function validarTema(tema: unknown): Tema {
    return TEMAS_VALIDOS.includes(tema as Tema) ? (tema as Tema) : 'escuro';
}


// ============================================================
// UTILITÁRIOS DE COR
// ============================================================

function paraRgb(cor: string): [number, number, number] | null {
    const c = (cor ?? '').trim();
    if (c.startsWith('#')) {
        let h = c.slice(1);
        if (h.length === 3 || h.length === 4) {
            h = h.split('').map((x) => x + x).join('');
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
    return contraste('#FFFFFF', fundo) >= contraste('#000000', fundo)
        ? '#FFFFFF'
        : '#000000';
}


// ============================================================
// PALETA DERIVADA DO TEMA
// ============================================================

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

const ESPECTRO_PADRAO: Espectro = {
    violet: '#8B5CF6',
    cyan: '#06B6D4',
    emerald: '#10B981',
    amber: '#F59E0B',
    coral: '#F43F5E',
    pink: '#EC4899',
};

function normalizarCores(bruto: Partial<CoresTema> | undefined): CoresTema {
    const resultado: CoresTema = { ...CORES_PADRAO };
    (Object.keys(CORES_PADRAO) as (keyof CoresTema)[]).forEach((chave) => {
        const valor = bruto?.[chave];
        if (typeof valor === 'string' && paraRgb(valor)) {
            resultado[chave] = valor;
        } else if (__DEV__) {
            console.warn(
                `[Cadastro] Cor "${chave}" ausente ou em formato não suportado. Usando valor padrão.`
            );
        }
    });
    return resultado;
}

/**
 * Mesma lógica das demais telas: o NOME do tema decide a identidade
 * (no 'colorido' entram as cores extras) e a luminância decide a legibilidade.
 */
function criarPaleta(bruto: CoresTema & Partial<Espectro>, tema: Tema) {
    const base = normalizarCores(bruto);
    const fundo = base.background;
    const escuro = luminanciaRelativa(base.text) > luminanciaRelativa(fundo);
    const colorido = tema === 'colorido';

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
    const vermelho = garantirContraste(base.error, fundosDeTexto, 3, texto);

    const cores = {} as Espectro;
    (Object.keys(ESPECTRO_PADRAO) as (keyof Espectro)[]).forEach((chave) => {
        const valor = bruto?.[chave];
        const valida = typeof valor === 'string' && paraRgb(valor) ? valor : null;
        if (colorido && !valida && __DEV__) {
            console.warn(`[Cadastro] Tema colorido sem a cor "${chave}". Usando valor padrão.`);
        }
        cores[chave] = garantirContraste(valida ?? ESPECTRO_PADRAO[chave], fundosDeTexto, 2.4, texto);
    });

    const corBrilho = contraste(primaria, fundo) >= 1.6 ? primaria : texto;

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

        // Campos de texto: um pouco mais destacados que o cartão.
        campoFundo: escuro ? comAlfa(texto, 0.05) : comAlfa(texto, 0.04),
        campoBorda: escuro ? comAlfa(texto, 0.14) : bordaClara,

        primaria,
        primariaFundo: comAlfa(primaria, 0.16),

        vermelho,
        vermelhoFundo: comAlfa(vermelho, 0.12),

        cores,
        blobs,
        corBrilho,

        mesclaEspectro: [cores.violet, cores.cyan, cores.emerald, cores.amber, cores.coral, cores.pink],
    };
}

type Paleta = ReturnType<typeof criarPaleta>;
type Estilos = ReturnType<typeof criarEstilos>;


// ============================================================
// COMPONENTES VISUAIS
// ============================================================

function FundoBrilho({ P }: { P: Paleta }) {
    const { width } = Dimensions.get('window');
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

/** Mensagem de erro de um campo: ícone + texto, em um aviso suave. */
function MensagemErro({
    texto,
    P,
    estilos,
}: {
    texto: string;
    P: Paleta;
    estilos: Estilos;
}) {
    return (
        <View style={estilos.containerError} accessibilityRole="alert">
            <Ionicons name="alert-circle-outline" size={18} color={P.vermelho} />
            <Text style={estilos.textError}>{texto}</Text>
        </View>
    );
}

/** Campo de texto com rótulo, ícone, destaque ao focar e borda vermelha em caso de erro. */
function Campo({
    rotulo,
    icone,
    placeholder,
    valor,
    onChangeText,
    erro,
    P,
    estilos,
    keyboardType,
    autoCapitalize,
    maxLength,
    senha,
}: {
    rotulo: string;
    icone: keyof typeof Ionicons.glyphMap;
    placeholder: string;
    valor: string;
    onChangeText: (texto: string) => void;
    erro: boolean;
    P: Paleta;
    estilos: Estilos;
    keyboardType?: KeyboardTypeOptions;
    autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
    maxLength?: number;
    senha?: { visivel: boolean; alternar: () => void };
}) {
    // Apenas visual: destaca a borda do campo que está em foco.
    const [focado, setFocado] = useState(false);

    const corIcone = erro ? P.vermelho : focado ? P.primaria : P.textoSuave;

    return (
        <>
            <Text style={estilos.label}>{rotulo}</Text>

            <View
                style={[
                    estilos.inputContainer,
                    focado && estilos.inputContainerFoco,
                    erro && estilos.inputContainerError,
                ]}
            >
                <Ionicons name={icone} size={20} color={corIcone} style={estilos.icon} />

                <TextInput
                    style={estilos.input}
                    keyboardType={keyboardType}
                    autoCapitalize={autoCapitalize}
                    maxLength={maxLength}
                    secureTextEntry={senha ? !senha.visivel : false}
                    placeholder={placeholder}
                    placeholderTextColor={P.textoFraco}
                    value={valor}
                    onChangeText={onChangeText}
                    onFocus={() => setFocado(true)}
                    onBlur={() => setFocado(false)}
                />

                {senha ? (
                    <Pressable
                        onPress={senha.alternar}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={senha.visivel ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                        <Ionicons
                            name={senha.visivel ? 'eye-off-outline' : 'eye-outline'}
                            size={20}
                            color={P.textoSuave}
                        />
                    </Pressable>
                ) : null}
            </View>
        </>
    );
}


// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================

export default function Cadastro() {

    // ========================================================
    // TEMA
    // ========================================================

    const { tema, Colors, carregando } = useTheme();

    const temaAtivo = validarTema(tema);

    const P = useMemo(() => criarPaleta(Colors, temaAtivo), [Colors, temaAtivo]);

    const estilos = useMemo(() => criarEstilos(P), [P]);


    // ========================================================
    // DADOS CADASTRO
    // ========================================================

    const [nome, setNome] = useState('');
    const [sobrenome, setSobrenome] = useState('');
    const [email, setEmail] = useState('');
    const [salario, setSalario] = useState('');
    const [dataNascimento, setDataNascimento] = useState('');
    const [senha, setSenha] = useState('');
    const [confirmarSenha, setConfirmarSenha] = useState('');


    // ========================================================
    // RESPOSTA DO CADASTRO
    // ========================================================

    const [nomeMsg, setNomeMsg] = useState('');
    const [sobrenomeMsg, setSobrenomeMsg] = useState('');
    const [emailMsg, setEmailMsg] = useState('');
    const [salarioMsg, setSalarioMsg] = useState('');
    const [dataNascimentoMsg, setDataNascimentoMsg] = useState('');
    const [senhaMsg, setSenhaMsg] = useState('');
    const [senhaConfirmMsg, setSenhaConfirmMsg] = useState('');

    const [nomeBoo, setNomeBoo] = useState(true);
    const [sobrenomeBoo, setSobrenomeBoo] = useState(true);
    const [emailBoo, setEmailBoo] = useState(true);
    const [salarioBoo, setSalarioBoo] = useState(true);
    const [dataNascimentoBoo, setDataNascimentoBoo] = useState(true);
    const [senhaBoo, setSenhaBoo] = useState(true);
    const [confirmarSenhaBoo, setConfirmarSenhaBoo] = useState(true);


    // ========================================================
    // ESTADOS
    // ========================================================

    const [mostrarSenha, setMostrarSenha] = useState(false);
    const [mostrarConfirmarSenha, setMostrarConfirmarSenha] = useState(false);

    // Cadastro em andamento: trava o botão (evita cadastros/requisições repetidas).
    // O ref barra toques rápidos que chegam antes de o estado atualizar a tela.
    const [cadastrando, setCadastrando] = useState(false);
    // Pop-up com a política ou os termos (null = fechado)
    const [documentoLegal, setDocumentoLegal] = useState<AbaLegal | null>(null);
    const cadastrandoRef = useRef(false);


    // ========================================================
    // FONTES
    // ========================================================

    const [fontsLoaded] = useFonts({

        PlusJakartaExtraLight:
            require('../../assets/fonts/PlusJakartaSans-ExtraLight.ttf'),

        PlusJakartaMedium:
            require('../../assets/fonts/PlusJakartaSans-Medium.ttf'),

        PlusJakartaBold:
            require('../../assets/fonts/PlusJakartaSans-Bold.ttf'),

        PlusJakartaSemiBold:
            require('../../assets/fonts/PlusJakartaSans-SemiBold.ttf'),

        PlusJakartaExtraLignItalic:
            require('../../assets/fonts/PlusJakartaSans-ExtraLightItalic.ttf'),

    });


    // ========================================================
    // FORMATAR DATA
    // ========================================================

    const formatarData = (texto: string) => {

        let valor = texto.replace(/\D/g, '').slice(0, 8);

        if (valor.length > 2) {
            valor = valor.slice(0, 2) + '/' + valor.slice(2);
        }

        if (valor.length > 5) {
            valor = valor.slice(0, 5) + '/' + valor.slice(5);
        }

        return valor;

    };


    // ========================================================
    // CADASTRO
    // ========================================================

    const handleCadastro = async () => {

        if (cadastrandoRef.current) {
            return;
        }

        cadastrandoRef.current = true;
        setCadastrando(true);

        try {

            const response = await fetch(
                `${API_URL}/cadastro`,
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json',
                    },

                    body: JSON.stringify({
                        nome: nome,
                        sobrenome: sobrenome,
                        email: email,
                        salario: salario,
                        dataNascimento: dataNascimento,
                        senha: senha,
                        senhaConfirm: confirmarSenha,
                    }),
                }
            );

            if (!response.ok) {
                throw new Error('Ocorreu um erro ao realizar o cadastro.');
            }

            const resultado = await response.json();


            // ====================================================
            // VALIDAÇÕES
            // ====================================================

            const validoNome = resultado.validoNome;
            const validoSobrenome = resultado.validoSobrenome;
            const validoEmail = resultado.validoEmail;
            const validoSalario = resultado.validoSalario;
            const validoDataNascimento = resultado.validoDataNascimento;
            const validoSenha = resultado.validoSenha;

            setNomeBoo(validoNome);
            setSobrenomeBoo(validoSobrenome);
            setEmailBoo(validoEmail);
            setSalarioBoo(validoSalario);
            setDataNascimentoBoo(validoDataNascimento);
            setSenhaBoo(validoSenha);


            // ====================================================
            // MENSAGENS
            // ====================================================

            const mensagemNome = resultado.mensagemoNome;
            const mensagemSobrenome = resultado.mensagemSobrenome;
            const mensagemEmail = resultado.mensagemEmail;
            const mensagemSalario = resultado.mensagemSalario;
            const mensagemDataNascimento = resultado.mensagemDataNascimento;
            const mensagemSenha = resultado.mensagemSenha;

            setNomeMsg(mensagemNome);
            setSobrenomeMsg(mensagemSobrenome);
            setEmailMsg(mensagemEmail);
            setSalarioMsg(mensagemSalario);
            setDataNascimentoMsg(mensagemDataNascimento);
            setSenhaMsg(mensagemSenha);

            console.log(resultado);


            // ====================================================
            // CADASTRO VALIDADO
            // ====================================================

            if (
                validoNome &&
                validoSobrenome &&
                validoEmail &&
                validoSalario &&
                validoDataNascimento &&
                validoSenha
            ) {

                router.push({
                    pathname: '/emailExiste',

                    params: {
                        email: email,
                    },
                });

            }

        } catch (erro) {

            console.log('Erro no cadastro:', erro);

        } finally {

            cadastrandoRef.current = false;
            setCadastrando(false);

        }

    };


    // ========================================================
    // AGUARDAR FONTES E TEMA
    // ========================================================

    if (!fontsLoaded || carregando) {
        return null;
    }


    // ========================================================
    // TELA
    // ========================================================

    return (

        <View style={estilos.container}>

            <FundoBrilho P={P} />

            <KeyboardAvoidingView
                style={estilos.teclado}
                behavior={Platform.OS === 'ios' ? 'position' : 'height'}
            >

                <ScrollView
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={estilos.scrollContent}
                >

                    <LayoutAuth>

                    {/* ==================================================
                        CARD PRINCIPAL
                    ================================================== */}

                    <Cartao estilos={estilos} style={estilos.card}>

                        {P.colorido && (
                            <View style={estilos.faixa}>
                                <Mescla id="faixaCadastro" cores={P.mesclaEspectro} direcao="horizontal" />
                            </View>
                        )}


                        {/* ==================================================
                            CABEÇALHO
                        ================================================== */}

                        <View style={estilos.centralizarImage}>

                            <View style={estilos.marca}>

                                <Ionicons
                                    name="person-add-outline"
                                    size={28}
                                    color={P.primaria}
                                />

                                {P.colorido && (
                                    <Mescla id="marcaCadastro" cores={[P.cores.violet, P.cores.pink]} opacidade={0.22} />
                                )}

                            </View>

                        </View>

                        <Text style={estilos.title}>
                            Criar sua conta
                        </Text>

                        <Text style={estilos.subTitle}>
                            Preencha os dados abaixo para começar
                        </Text>


                        {/* ==================================================
                            NOME
                        ================================================== */}

                        <Campo
                            rotulo="Nome"
                            icone="person-outline"
                            placeholder="Digite seu primeiro nome"
                            valor={nome}
                            onChangeText={setNome}
                            erro={!nomeBoo}
                            P={P}
                            estilos={estilos}
                        />

                        {!nomeBoo && !!nomeMsg && (
                            <MensagemErro texto={nomeMsg} P={P} estilos={estilos} />
                        )}


                        {/* ==================================================
                            SOBRENOME
                        ================================================== */}

                        <Campo
                            rotulo="Sobrenome"
                            icone="id-card-outline"
                            placeholder="Digite seu sobrenome"
                            valor={sobrenome}
                            onChangeText={setSobrenome}
                            erro={!sobrenomeBoo}
                            P={P}
                            estilos={estilos}
                        />

                        {!sobrenomeBoo && !!sobrenomeMsg && (
                            <MensagemErro texto={sobrenomeMsg} P={P} estilos={estilos} />
                        )}


                        {/* ==================================================
                            E-MAIL
                        ================================================== */}

                        <Campo
                            rotulo="E-mail"
                            icone="mail-outline"
                            placeholder="Digite seu e-mail"
                            valor={email}
                            onChangeText={setEmail}
                            erro={!emailBoo}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            P={P}
                            estilos={estilos}
                        />

                        {!emailBoo && !!emailMsg && (
                            <MensagemErro texto={emailMsg} P={P} estilos={estilos} />
                        )}


                        {/* ==================================================
                            SALÁRIO
                        ================================================== */}

                        <Campo
                            rotulo="Salário (opcional)"
                            icone="cash-outline"
                            placeholder="Digite seu salário"
                            valor={salario}
                            onChangeText={setSalario}
                            erro={!salarioBoo}
                            keyboardType="phone-pad"
                            P={P}
                            estilos={estilos}
                        />

                        {!salarioBoo && !!salarioMsg && (
                            <MensagemErro texto={salarioMsg} P={P} estilos={estilos} />
                        )}


                        {/* ==================================================
                            DATA DE NASCIMENTO
                        ================================================== */}

                        <Campo
                            rotulo="Data de Nascimento"
                            icone="calendar-outline"
                            placeholder="DD/MM/AAAA"
                            valor={dataNascimento}
                            onChangeText={(texto) => {
                                setDataNascimento(formatarData(texto));
                            }}
                            erro={!dataNascimentoBoo}
                            keyboardType="numeric"
                            maxLength={10}
                            P={P}
                            estilos={estilos}
                        />

                        {!dataNascimentoBoo && !!dataNascimentoMsg && (
                            <MensagemErro texto={dataNascimentoMsg} P={P} estilos={estilos} />
                        )}


                        {/* ==================================================
                            SENHA
                        ================================================== */}

                        <Campo
                            rotulo="Senha"
                            icone="lock-closed-outline"
                            placeholder="Digite sua senha"
                            valor={senha}
                            onChangeText={setSenha}
                            erro={!senhaBoo}
                            senha={{
                                visivel: mostrarSenha,
                                alternar: () => setMostrarSenha(!mostrarSenha),
                            }}
                            P={P}
                            estilos={estilos}
                        />


                        {/* ==================================================
                            CONFIRMAR SENHA
                        ================================================== */}

                        <Campo
                            rotulo="Confirmar senha"
                            icone="lock-closed-outline"
                            placeholder="Confirme sua senha"
                            valor={confirmarSenha}
                            onChangeText={setConfirmarSenha}
                            erro={!confirmarSenhaBoo}
                            senha={{
                                visivel: mostrarConfirmarSenha,
                                alternar: () =>
                                    setMostrarConfirmarSenha(!mostrarConfirmarSenha),
                            }}
                            P={P}
                            estilos={estilos}
                        />

                        {!confirmarSenhaBoo && !!senhaConfirmMsg && (
                            <MensagemErro texto={senhaConfirmMsg} P={P} estilos={estilos} />
                        )}

                        {!senhaBoo && !!senhaMsg && (
                            <MensagemErro texto={senhaMsg} P={P} estilos={estilos} />
                        )}


                        {/* ==================================================
                            BOTÃO CADASTRAR
                        ================================================== */}

                        <Pressable
                            style={({ pressed }) => [
                                estilos.button,
                                (pressed || cadastrando) && estilos.buttonPress,
                            ]}
                            onPress={handleCadastro}
                            disabled={cadastrando}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: cadastrando, busy: cadastrando }}
                        >

                            {cadastrando ? (
                                <View style={estilos.buttonConteudo}>
                                    <ActivityIndicator size="small" color={textoSobre(P.primaria)} />
                                    <Text style={estilos.buttonText}>Cadastrando…</Text>
                                </View>
                            ) : (
                                <Text style={estilos.buttonText}>
                                    Cadastrar
                                </Text>
                            )}

                        </Pressable>

                        {/* Aceite: abre a política e os termos num pop-up, sem sair do cadastro */}
                        <Text style={estilos.aceite}>
                            Ao criar sua conta, você concorda com os{' '}
                            <Text
                                style={estilos.aceiteLink}
                                onPress={() => setDocumentoLegal('termos')}
                                accessibilityRole="link"
                            >
                                Termos de uso
                            </Text>{' '}
                            e a{' '}
                            <Text
                                style={estilos.aceiteLink}
                                onPress={() => setDocumentoLegal('privacidade')}
                                accessibilityRole="link"
                            >
                                Política de privacidade
                            </Text>
                            .
                        </Text>


                        {/* ==================================================
                            VOLTAR PARA LOGIN
                        ================================================== */}

                        <View style={estilos.loginContainer}>

                            <Text style={estilos.textSecondary}>
                                Já tem uma conta?
                            </Text>

                            <Pressable
                                onPress={() => router.push('/login')}
                                hitSlop={8}
                                accessibilityRole="button"
                            >

                                <Text style={estilos.loginText}>
                                    Voltar para o login
                                </Text>

                            </Pressable>

                        </View>

                    </Cartao>


                    </LayoutAuth>
                </ScrollView>

            </KeyboardAvoidingView>

            <DocumentosLegais
                visivel={documentoLegal !== null}
                abaInicial={documentoLegal ?? 'privacidade'}
                aoFechar={() => setDocumentoLegal(null)}
                P={P}
            />

        </View>

    );

}


// ============================================================
// ESTILOS (gerados a partir da paleta do tema)
// ============================================================

function criarEstilos(P: Paleta) {
    return StyleSheet.create({

        // ====================================================
        // FUNDO
        // ====================================================

        container: {
            flex: 1,
            backgroundColor: P.fundoBase,
        },

        teclado: {
            flex: 1,
        },

        scrollContent: {
            flexGrow: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 22,
            paddingTop: 58,
            paddingBottom: 40,
        },


        // ====================================================
        // CARD
        // ====================================================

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

        /* Faixa colorida fina (só no tema colorido) */
        faixa: { position: 'absolute', top: 0, left: 0, right: 0, height: 3 },

        card: {
            width: '100%',
            maxWidth: 400,
            padding: 24,
        },


        // ====================================================
        // CABEÇALHO
        // ====================================================

        centralizarImage: {
            justifyContent: 'center',
            alignItems: 'center',
        },

        marca: {
            width: 62,
            height: 62,
            borderRadius: 31,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            backgroundColor: P.primariaFundo,
            marginBottom: 16,
        },

        title: {
            textAlign: 'center',
            color: P.texto,
            fontSize: 24,
            fontFamily: 'PlusJakartaBold',
        },

        subTitle: {
            textAlign: 'center',
            color: P.textoSuave,
            fontSize: 14,
            fontFamily: 'PlusJakartaMedium',
            marginTop: 4,
            marginBottom: 6,
        },


        // ====================================================
        // LABEL
        // ====================================================

        label: {
            fontFamily: 'PlusJakartaSemiBold',
            marginTop: 16,
            marginBottom: 8,
            fontSize: 12,
            color: P.texto,
        },


        // ====================================================
        // INPUTS
        // ====================================================

        inputContainer: {
            flexDirection: 'row',
            alignItems: 'center',
            borderColor: P.campoBorda,
            borderWidth: 1,
            borderRadius: 26,
            backgroundColor: P.campoFundo,
            width: '100%',
            height: 52,
            paddingHorizontal: 16,
        },

        inputContainerFoco: {
            borderColor: P.primaria,
            backgroundColor: P.primariaFundo,
        },

        // Vem depois do foco no array de estilos: o erro vence o destaque.
        inputContainerError: {
            borderColor: P.vermelho,
            backgroundColor: P.vermelhoFundo,
        },

        icon: {
            width: 30,
        },

        input: {
            flex: 1,
            minWidth: 0, // na web o <input> não encolhe sem isso
            fontFamily: 'PlusJakartaMedium',
            fontSize: 14,
            color: P.texto,
        },


        // ====================================================
        // MENSAGENS DE ERRO
        // ====================================================

        containerError: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'flex-start',
            gap: 6,
            marginTop: 10,
            marginLeft: 6,
        },

        textError: {
            flex: 1,
            fontFamily: 'PlusJakartaMedium',
            fontSize: 12,
            color: P.vermelho,
        },


        // ====================================================
        // BOTÃO
        // ====================================================

        button: {
            backgroundColor: P.primaria,
            width: '100%',
            height: 54,
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 24,
            borderRadius: 27,
        },

        buttonPress: {
            opacity: 0.85,
        },

        buttonConteudo: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
        },

        buttonText: {
            color: textoSobre(P.primaria),
            fontFamily: 'PlusJakartaBold',
            textAlign: 'center',
            fontSize: 15,
        },


        // ====================================================
        // LOGIN
        // ====================================================

        aceite: {
            marginTop: 14,
            textAlign: 'center',
            color: P.textoSuave,
            fontFamily: 'PlusJakartaMedium',
            fontSize: 12,
            lineHeight: 18,
        },

        aceiteLink: {
            color: P.primaria,
            fontFamily: 'PlusJakartaBold',
            textDecorationLine: 'underline',
        },

        loginContainer: {
            width: '100%',
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 6,
            marginTop: 20,
        },

        textSecondary: {
            color: P.textoSuave,
            fontFamily: 'PlusJakartaMedium',
            fontSize: 12,
        },

        loginText: {
            color: P.primaria,
            fontFamily: 'PlusJakartaBold',
            fontSize: 12,
        },

    });
}