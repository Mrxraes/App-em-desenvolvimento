import { API_URL } from '@/constants/api';
// ============================================================
// IMPORTS
// ============================================================

import {
    Animated,
    Dimensions,
    Easing,
    KeyboardAvoidingView,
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
import { useFonts } from '@expo-google-fonts/poppins';
import { Ionicons } from '@expo/vector-icons';

import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';

import { useTheme } from '@/context/ThemeContext';
import LayoutAuth from '@/components/design/LayoutAuth';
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
                `[SolicitarRedefinicao] Cor "${chave}" ausente ou em formato não suportado. Usando valor padrão.`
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
    const verde = garantirContraste(base.success, fundosDeTexto, 3, texto);
    const vermelho = garantirContraste(base.error, fundosDeTexto, 3, texto);

    const cores = {} as Espectro;
    (Object.keys(ESPECTRO_PADRAO) as (keyof Espectro)[]).forEach((chave) => {
        const valor = bruto?.[chave];
        const valida = typeof valor === 'string' && paraRgb(valor) ? valor : null;
        if (colorido && !valida && __DEV__) {
            console.warn(`[SolicitarRedefinicao] Tema colorido sem a cor "${chave}". Usando valor padrão.`);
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
                            <RadialGradient key={i} id={`brilhoS${i}`} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry}>
                                <Stop offset="0" stopColor={b.cor} stopOpacity={b.op} />
                                <Stop offset="0.55" stopColor={b.cor} stopOpacity={b.op * 0.35} />
                                <Stop offset="1" stopColor={P.fundoBase} stopOpacity="0" />
                            </RadialGradient>
                        ))}
                    </Defs>
                    {P.blobs.map((_, i) => (
                        <Rect key={i} x={0} y={0} width={width} height={640} fill={`url(#brilhoS${i})`} />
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

export default function SolicitarRedefinicao() {

    // ========================================================
    // TEMA
    // ========================================================

    const { tema, Colors, carregando } = useTheme();

    const temaAtivo = validarTema(tema);

    const P = useMemo(() => criarPaleta(Colors, temaAtivo), [Colors, temaAtivo]);

    const estilos = useMemo(() => criarEstilos(P), [P]);


    // ========================================================
    // ESTADOS
    // ========================================================

    const [email, setEmail] = useState('');
    const [mensagem, setMensagem] = useState('');
    const [sucessoEnvio, setSucessoEnvio] = useState<boolean | null>(null);

    // Apenas visual: destaca a borda do campo quando está em foco.
    const [campoFocado, setCampoFocado] = useState(false);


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
    // SOLICITAR REDEFINIÇÃO
    // ========================================================

    const handleAutentication = async () => {

        try {

            const response = await fetch(
                `${API_URL}/socilitarRedefinicao`,
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json',
                    },

                    body: JSON.stringify({
                        email: email,
                    }),
                }
            );


            const resposta = await response.json();

            setMensagem(resposta.mensagem);
            setSucessoEnvio(resposta.sucessoEnvio);

            console.log(resposta.sucessoEnvio);
            console.log(resposta.mensagem);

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
    // AGUARDAR FONTES E TEMA
    // ========================================================

    if (!fontsLoaded || carregando) {
        return null;
    }


    // ========================================================
    // TELA
    // ========================================================

    const corAviso = sucessoEnvio ? P.verde : P.vermelho;

    return (

        <View style={estilos.container}>

            <FundoBrilho P={P} />

            <KeyboardAvoidingView
                style={estilos.teclado}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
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

                    <Cartao estilos={estilos} style={estilos.divPrincipal}>

                        {P.colorido && (
                            <View style={estilos.faixa}>
                                <Mescla id="faixaRedefinicao" cores={P.mesclaEspectro} direcao="horizontal" />
                            </View>
                        )}


                        {/* ==================================================
                            ÍCONE
                        ================================================== */}

                        <View style={estilos.containerImg}>

                            <View style={estilos.marca}>

                                <Ionicons
                                    name="lock-closed-outline"
                                    size={30}
                                    color={P.primaria}
                                />

                                {P.colorido && (
                                    <Mescla id="marcaRedefinicao" cores={[P.cores.violet, P.cores.pink]} opacidade={0.22} />
                                )}

                            </View>

                        </View>


                        {/* ==================================================
                            TÍTULO
                        ================================================== */}

                        <Text style={estilos.title}>
                            Recuperar Senha
                        </Text>

                        <Text style={estilos.subTitle}>
                            Digite o seu e-mail e enviaremos um link pra redefinir sua senha.
                        </Text>


                        {/* ==================================================
                            CAMPO DE E-MAIL
                        ================================================== */}

                        <Text style={estilos.textInput}>
                            E-mail
                        </Text>


                        <View
                            style={[
                                estilos.inputBloco,
                                campoFocado && estilos.inputBlocoFoco,
                            ]}
                        >

                            <Ionicons
                                style={estilos.simboloInput}
                                name="mail-outline"
                                size={20}
                                color={campoFocado ? P.primaria : P.textoSuave}
                            />


                            <TextInput
                                style={estilos.input}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoCorrect={false}
                                placeholder="seu@gmail.com"
                                placeholderTextColor={P.textoFraco}
                                value={email}
                                onChangeText={setEmail}
                                onFocus={() => setCampoFocado(true)}
                                onBlur={() => setCampoFocado(false)}
                            />

                        </View>


                        {/* ==================================================
                            MENSAGEM DE RETORNO
                        ================================================== */}

                        {!!mensagem && (

                            <View
                                style={[
                                    estilos.msgView,
                                    { backgroundColor: comAlfa(corAviso, 0.12) },
                                ]}
                                accessibilityRole="alert"
                            >

                                <Ionicons
                                    name={
                                        sucessoEnvio
                                            ? 'checkmark-circle-outline'
                                            : 'alert-circle-outline'
                                    }
                                    size={18}
                                    color={corAviso}
                                />

                                <Text style={[estilos.msgText, { color: corAviso }]}>
                                    {mensagem}
                                </Text>

                            </View>

                        )}


                        {/* ==================================================
                            BOTÃO ENVIAR LINK
                        ================================================== */}

                        <Pressable
                            style={({ pressed }) => [
                                estilos.button,
                                pressed && estilos.buttonPressed,
                            ]}
                            onPress={handleAutentication}
                            accessibilityRole="button"
                        >

                            <Text style={estilos.buttonText}>
                                Enviar link
                            </Text>

                        </Pressable>


                        {/* ==================================================
                            VOLTAR PARA LOGIN
                        ================================================== */}

                        <Pressable
                            style={({ pressed }) => [
                                estilos.voltarLoginButton,
                                pressed && estilos.voltarLoginButtonPressed,
                            ]}
                            onPress={voltarLogin}
                            hitSlop={8}
                            accessibilityRole="button"
                        >

                            <Ionicons
                                name="chevron-back"
                                size={15}
                                color={P.primaria}
                            />

                            <Text style={estilos.voltarLoginText}>
                                Voltar para o login
                            </Text>

                        </Pressable>

                    </Cartao>


                    </LayoutAuth>
                </ScrollView>

            </KeyboardAvoidingView>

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
        // CARD PRINCIPAL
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
        },


        // ====================================================
        // ÍCONE
        // ====================================================

        containerImg: {
            justifyContent: 'center',
            alignItems: 'center',
        },

        marca: {
            width: 66,
            height: 66,
            borderRadius: 33,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            backgroundColor: P.primariaFundo,
            marginBottom: 16,
        },


        // ====================================================
        // TÍTULO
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
            lineHeight: 20,
            marginTop: 4,
            fontFamily: 'PlusJakartaMedium',
        },


        // ====================================================
        // INPUT
        // ====================================================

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

        textInput: {
            color: P.texto,
            fontFamily: 'PlusJakartaSemiBold',
            marginTop: 28,
            marginBottom: 8,
            fontSize: 12,
        },

        simboloInput: {
            width: 30,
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
            marginTop: 22,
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
        // VOLTAR PARA LOGIN
        // ====================================================

        voltarLoginButton: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 22,
            gap: 4,
        },

        voltarLoginButtonPressed: {
            opacity: 0.65,
        },

        voltarLoginText: {
            color: P.primaria,
            fontFamily: 'PlusJakartaBold',
            fontSize: 13,
        },


        // ====================================================
        // MENSAGEM DE RETORNO (SUCESSO OU ERRO)
        // ====================================================

        msgView: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            width: '100%',
            marginTop: 14,
            padding: 12,
            borderRadius: 20,
        },

        msgText: {
            flex: 1,
            fontFamily: 'PlusJakartaMedium',
            fontSize: 12,
            lineHeight: 17,
        },

    });
}