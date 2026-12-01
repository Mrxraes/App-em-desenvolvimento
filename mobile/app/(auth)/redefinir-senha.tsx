import { API_URL } from '@/constants/api';
// ============================================================
// IMPORTS
// ============================================================

import React, { ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import {
    Animated,
    Dimensions,
    Easing,
    Image,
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
import { useFonts } from '@expo-google-fonts/poppins';
import { router, useLocalSearchParams } from 'expo-router';

import { useTheme } from '@/context/ThemeContext';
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

/**
 * Mesma lógica das demais telas: o NOME do tema decide a identidade
 * (no 'colorido' entram as cores extras) e a luminância decide a legibilidade.
 */
function criarPaleta(bruto: CoresTema & Partial<Espectro>, tema: Tema) {
    const base = bruto;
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
    const verde = garantirContraste(base.success, fundosDeTexto, 3, texto);
    const vermelho = garantirContraste(base.error, fundosDeTexto, 3, texto);

    // As cores extras só existem (e só são usadas) no tema colorido.
    const cores = {} as Espectro;
    if (colorido) {
        (['violet', 'cyan', 'emerald', 'amber', 'coral', 'pink'] as (keyof Espectro)[]).forEach((chave) => {
            cores[chave] = garantirContraste(bruto[chave] as string, fundosDeTexto, 2.4, texto);
        });
    }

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

        verde,
        verdeFundo: comAlfa(verde, 0.12),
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


// ============================================================
// COMPONENTE
// ============================================================

export default function RedefinirSenha() {

    // ========================================================
    // TEMA
    // ========================================================

    // A tela recebe a paleta já validada pelo ThemeContext
    // (que envia o tema escuro caso o valor seja nulo ou inválido).

    const {
        tema,
        Colors,
        carregando,
    } = useTheme();

    const P = useMemo(
        () => criarPaleta(Colors, tema),
        [Colors, tema]
    );

    const estilos = useMemo(
        () => criarEstilos(P),
        [P]
    );


    // ========================================================
    // ESTADOS
    // ========================================================

    const [senha1, setSenha1] = useState('');
    const [senha2, setSenha2] = useState('');

    const [mostrarSenha1, setSenhaMostrar1] = useState(false);
    const [mostrarSenha2, setSenhaMostrar2] = useState(false);

    const [mensagem, setMensagem] = useState('');
    const [sucesso, setSucesso] = useState<boolean | null>(null);

    // Apenas visual: destaca a borda do campo que está em foco.
    const [campoFocado, setCampoFocado] = useState<'senha1' | 'senha2' | null>(null);


    // ========================================================
    // PARÂMETROS DA ROTA
    // ========================================================

    const { token } = useLocalSearchParams();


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
    // AGUARDAR FONTES E TEMA
    // ========================================================

    if (!fontsLoaded || carregando) {
        return null;
    }


    // ========================================================
    // REDEFINIR SENHA
    // ========================================================

    const redefinirSenha = async () => {

        try {

            const response = await fetch(
                `${API_URL}/redefinirSenha?token=${encodeURIComponent(
                    token as string
                )}`,
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json',
                    },

                    body: JSON.stringify({
                        senha1: senha1,
                        senha2: senha2,
                    }),
                }
            );


            const resposta = await response.json();


            setMensagem(resposta.mensagem);
            setSucesso(resposta.sucesso);


            // ================================================
            // SENHA REDEFINIDA COM SUCESSO
            // ================================================

            if (resposta.sucesso) {

                router.replace({
                    pathname: '/login',

                    params: {
                        sucessoRedefinicao: resposta.sucesso,
                    },
                });

            }

        } catch (erro) {

            console.log(erro);

        }
    };


    // ========================================================
    // VOLTAR PARA O LOGIN
    // ========================================================

    const voltarLogin = () => {

        router.push('/login');

    };


    // ========================================================
    // REGRAS DA SENHA (apenas texto exibido na tela)
    // ========================================================

    const regrasSenha = [
        'Mínimo de 8 caracteres e máximo de 64.',
        'Pelo menos uma letra maiúscula.',
        'Pelo menos uma letra minúscula.',
        'Pelo menos um número.',
    ];


    // ========================================================
    // TELA
    // ========================================================

    return (

        <View style={estilos.container}>

            <FundoBrilho P={P} />

            <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={estilos.scrollContent}
            >

                {/* ==================================================
                    CARD PRINCIPAL
                ================================================== */}

                <Cartao estilos={estilos} style={estilos.divPrincipal}>

                    {P.colorido && (
                        <View style={estilos.faixa}>
                            <Mescla id="faixaRedefinir" cores={P.mesclaEspectro} direcao="horizontal" />
                        </View>
                    )}


                    {/* ==================================================
                        ÍCONE
                    ================================================== */}

                    <View style={estilos.centralizarImage}>

                        <View style={estilos.iconeBloco}>

                            <Image
                                style={estilos.logoImage}
                                source={require(
                                    '../../assets/images/redefinirSenha.png'
                                )}
                            />

                        </View>

                    </View>


                    {/* ==================================================
                        TÍTULO
                    ================================================== */}

                    <Text style={estilos.title}>
                        Redefinir sua senha
                    </Text>

                    <Text style={estilos.subTitle}>
                        Escolha uma nova senha para continuar acessando sua conta.
                    </Text>


                    <View style={estilos.loginContent}>


                        {/* ==================================================
                            NOVA SENHA
                        ================================================== */}

                        <Text style={estilos.textInput}>
                            Nova senha
                        </Text>

                        <View
                            style={[
                                estilos.inputBloco,
                                campoFocado === 'senha1' && estilos.inputBlocoFoco,
                            ]}
                        >

                            <Ionicons
                                style={estilos.simboloInput}
                                name="lock-closed-outline"
                                size={20}
                                color={campoFocado === 'senha1' ? P.primaria : P.textoSuave}
                            />

                            <TextInput
                                style={estilos.input}
                                secureTextEntry={!mostrarSenha1}
                                autoCapitalize="none"
                                autoCorrect={false}
                                placeholder="Digite sua nova senha"
                                placeholderTextColor={P.textoFraco}
                                value={senha1}
                                onChangeText={setSenha1}
                                onFocus={() => setCampoFocado('senha1')}
                                onBlur={() => setCampoFocado(null)}
                            />

                            <Pressable
                                onPress={() =>
                                    setSenhaMostrar1(!mostrarSenha1)
                                }
                                hitSlop={10}
                                accessibilityRole="button"
                                accessibilityLabel={
                                    mostrarSenha1
                                        ? 'Ocultar senha'
                                        : 'Mostrar senha'
                                }
                            >

                                <Ionicons
                                    style={estilos.buttonEye}
                                    name={
                                        mostrarSenha1
                                            ? 'eye-outline'
                                            : 'eye-off-outline'
                                    }
                                    size={20}
                                    color={P.textoSuave}
                                />

                            </Pressable>

                        </View>


                        {/* ==================================================
                            CONFIRMAR SENHA
                        ================================================== */}

                        <Text style={estilos.textInput}>
                            Confirmar nova senha
                        </Text>

                        <View
                            style={[
                                estilos.inputBloco,
                                campoFocado === 'senha2' && estilos.inputBlocoFoco,
                            ]}
                        >

                            <Ionicons
                                style={estilos.simboloInput}
                                name="lock-closed-outline"
                                size={20}
                                color={campoFocado === 'senha2' ? P.primaria : P.textoSuave}
                            />

                            <TextInput
                                style={estilos.input}
                                secureTextEntry={!mostrarSenha2}
                                autoCapitalize="none"
                                autoCorrect={false}
                                placeholder="Confirme sua nova senha"
                                placeholderTextColor={P.textoFraco}
                                value={senha2}
                                onChangeText={setSenha2}
                                onFocus={() => setCampoFocado('senha2')}
                                onBlur={() => setCampoFocado(null)}
                            />

                            <Pressable
                                onPress={() =>
                                    setSenhaMostrar2(!mostrarSenha2)
                                }
                                hitSlop={10}
                                accessibilityRole="button"
                                accessibilityLabel={
                                    mostrarSenha2
                                        ? 'Ocultar senha'
                                        : 'Mostrar senha'
                                }
                            >

                                <Ionicons
                                    style={estilos.buttonEye}
                                    name={
                                        mostrarSenha2
                                            ? 'eye-outline'
                                            : 'eye-off-outline'
                                    }
                                    size={20}
                                    color={P.textoSuave}
                                />

                            </Pressable>

                        </View>


                        {/* ==================================================
                            REGRAS DA SENHA
                        ================================================== */}

                        <View style={estilos.divRegraSenha}>

                            {regrasSenha.map((regra) => (

                                <View key={regra} style={estilos.listRegrasSenha}>

                                    <Ionicons
                                        name="checkmark-circle-outline"
                                        size={16}
                                        color={P.textoSuave}
                                    />

                                    <Text style={estilos.textRegrasSenha}>
                                        {regra}
                                    </Text>

                                </View>

                            ))}

                        </View>


                        {/* ==================================================
                            MENSAGEM DE ERRO
                        ================================================== */}

                        {!!mensagem && !sucesso && (

                            <View
                                style={estilos.msgErrorView}
                                accessibilityRole="alert"
                            >

                                <Ionicons
                                    name="alert-circle-outline"
                                    size={18}
                                    color={P.vermelho}
                                />

                                <Text style={estilos.msgError}>
                                    {mensagem}
                                </Text>

                            </View>

                        )}


                        {/* ==================================================
                            BOTÃO REDEFINIR
                        ================================================== */}

                        <Pressable
                            style={({ pressed }) => [
                                estilos.button,
                                pressed && estilos.buttonPressed,
                            ]}
                            onPress={redefinirSenha}
                            accessibilityRole="button"
                        >

                            <Text style={estilos.buttonText}>
                                Redefinir Senha
                            </Text>

                        </Pressable>


                        {/* ==================================================
                            DIVISOR
                        ================================================== */}

                        <View style={estilos.OrganizaBloco}>

                            <View style={estilos.line} />

                        </View>


                        {/* ==================================================
                            VOLTAR PARA LOGIN
                        ================================================== */}

                        <View style={estilos.DivVoltaLogin}>

                            <Pressable
                                style={({ pressed }) => [
                                    estilos.voltarLoginButton,
                                    pressed && estilos.voltarLoginButtonPressed,
                                ]}
                                onPress={voltarLogin}
                                hitSlop={8}
                                accessibilityRole="button"
                            >

                                {({ pressed }) => (

                                    <>
                                        <Ionicons
                                            name="chevron-back"
                                            size={14}
                                            style={[
                                                estilos.voltarLoginText,
                                                pressed && estilos.voltarLoginTextPressed,
                                            ]}
                                        />

                                        <Text
                                            style={[
                                                estilos.voltarLoginText,
                                                pressed && estilos.voltarLoginTextPressed,
                                            ]}
                                        >
                                            Voltar para o login
                                        </Text>
                                    </>

                                )}

                            </Pressable>

                        </View>

                    </View>

                </Cartao>


                {/* ==================================================
                    TEXTO INFERIOR
                ================================================== */}

                <View style={estilos.textBottomDiv}>

                    <Ionicons
                        name="shield-checkmark-outline"
                        size={16}
                        color={P.textoSuave}
                    />

                    <Text style={estilos.textBottom}>
                        Seus dados estão seguros conosco
                    </Text>

                </View>

            </ScrollView>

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

        divPrincipal: {
            width: '100%',
            maxWidth: 400,
            padding: 24,
            alignItems: 'center',
        },

        loginContent: {
            width: '100%',
            alignItems: 'flex-start',
            paddingTop: 10,
        },


        // ====================================================
        // ÍCONE
        // ====================================================

        centralizarImage: {
            justifyContent: 'center',
            alignItems: 'center',
            marginBottom: 16,
        },

        iconeBloco: {
            width: 96,
            height: 96,
            borderRadius: 48,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: P.primariaFundo,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
        },

        logoImage: {
            width: 64,
            height: 64,
            resizeMode: 'contain',
        },


        // ====================================================
        // TÍTULOS
        // ====================================================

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
            marginTop: 4,
            fontFamily: 'PlusJakartaMedium',
        },


        // ====================================================
        // INPUTS
        // ====================================================

        textInput: {
            fontFamily: 'PlusJakartaSemiBold',
            color: P.texto,
            marginTop: 16,
            marginBottom: 8,
            fontSize: 12,
        },

        inputBloco: {
            flexDirection: 'row',
            alignItems: 'center',
            borderColor: P.campoBorda,
            backgroundColor: P.campoFundo,
            borderWidth: 1,
            borderRadius: 26,
            width: '100%',
            height: 52,
            paddingHorizontal: 16,
        },

        inputBlocoFoco: {
            borderColor: P.primaria,
            backgroundColor: P.primariaFundo,
        },

        input: {
            flex: 1,
            minWidth: 0, // na web o <input> não encolhe sem isso
            color: P.texto,
            fontFamily: 'PlusJakartaMedium',
            fontSize: 14,
        },

        simboloInput: {
            width: 30,
        },

        buttonEye: {
            width: 30,
            textAlign: 'right',
        },


        // ====================================================
        // REGRAS DA SENHA
        // ====================================================

        divRegraSenha: {
            width: '100%',
            marginTop: 16,
            gap: 6,
        },

        listRegrasSenha: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'flex-start',
            gap: 8,
        },

        textRegrasSenha: {
            flex: 1,
            color: P.textoSuave,
            fontFamily: 'PlusJakartaMedium',
            fontSize: 11,
        },


        // ====================================================
        // ERRO
        // ====================================================

        msgError: {
            flex: 1,
            color: P.vermelho,
            fontSize: 12,
            fontFamily: 'PlusJakartaMedium',
        },

        msgErrorView: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: P.vermelhoFundo,
            width: '100%',
            marginTop: 14,
            padding: 12,
            borderRadius: 20,
        },


        // ====================================================
        // BOTÃO
        // ====================================================

        button: {
            backgroundColor: P.primaria,
            width: '100%',
            alignItems: 'center',
            justifyContent: 'center',
            height: 54,
            marginTop: 20,
            borderRadius: 27,
        },

        buttonPressed: {
            opacity: 0.85,
        },

        buttonText: {
            color: textoSobre(P.primaria),
            fontFamily: 'PlusJakartaBold',
            textAlign: 'center',
            fontSize: 15,
        },


        // ====================================================
        // DIVISOR
        // ====================================================

        OrganizaBloco: {
            width: '100%',
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 8,
            marginTop: 18,
            marginBottom: 8,
        },

        line: {
            height: StyleSheet.hairlineWidth,
            flex: 1,
            backgroundColor: P.divisor,
        },


        // ====================================================
        // VOLTAR PARA LOGIN
        // ====================================================

        DivVoltaLogin: {
            width: '100%',
            justifyContent: 'center',
            alignItems: 'center',
        },

        voltarLoginButton: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 10,
            gap: 5,
        },

        voltarLoginButtonPressed: {
            opacity: 0.85,
        },

        voltarLoginText: {
            color: P.primaria,
            fontFamily: 'PlusJakartaBold',
            fontSize: 12,
        },

        voltarLoginTextPressed: {
            textDecorationLine: 'underline',
        },


        // ====================================================
        // RODAPÉ
        // ====================================================

        textBottomDiv: {
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 6,
            marginTop: 24,
        },

        textBottom: {
            color: P.textoSuave,
            fontSize: 12,
            fontFamily: 'PlusJakartaMedium',
        },

    });
}