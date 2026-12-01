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

import * as Armazenamento from '@/services/armazenamento';

import { useTheme } from '@/context/ThemeContext';
import { useSessao } from '@/context/SessaoContext';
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
                            <RadialGradient key={i} id={`brilhoV${i}`} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry}>
                                <Stop offset="0" stopColor={b.cor} stopOpacity={b.op} />
                                <Stop offset="0.55" stopColor={b.cor} stopOpacity={b.op * 0.35} />
                                <Stop offset="1" stopColor={P.fundoBase} stopOpacity="0" />
                            </RadialGradient>
                        ))}
                    </Defs>
                    {P.blobs.map((_, i) => (
                        <Rect key={i} x={0} y={0} width={width} height={640} fill={`url(#brilhoV${i})`} />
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

export default function verificacaoEmail() {

    const { entrar } = useSessao();

    // ========================================================
    // TEMA
    // ========================================================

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
    // PARÂMETROS DA ROTA
    // ========================================================

    const { email } = useLocalSearchParams<{ email?: string }>();


    // ========================================================
    // ESTADOS
    // ========================================================

    const [tempo, setTempo] = useState(60 * 10);
    const [numberTF, setNumberTF] = useState(true);
    const [tempoReenvioCod, setTempoReenvioCod] = useState(0);

    const [codigoArray, setCodigoArray] = useState([
        "", "", "", "", "", ""
    ]);

    const [codigo, setCodigo] = useState("");

    const [mensagem, setMensagem] = useState("");
    const [sucesso, setSucesso] = useState<boolean | null>(null);

    const [popUpMostrar, setPopUpMostrar] = useState(false);

    // Apenas visual: destaca a borda da caixa do código que está em foco.
    const [campoFocado, setCampoFocado] = useState<number | null>(null);


    // ========================================================
    // REFERÊNCIAS DOS INPUTS
    // ========================================================

    // Uma lista de referências no lugar das seis refs separadas
    // (input1 ... input6 = inputs.current[0] ... inputs.current[5]).
    const inputs = useRef<(React.ElementRef<typeof TextInput> | null)[]>([]);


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

    });


    // ========================================================
    // TEMPORIZADOR DO CÓDIGO
    // ========================================================

    useEffect(() => {

        const intervalo = setInterval(() => {

            setTempo((TempoAtual) => {

                if (TempoAtual <= 0) {
                    setNumberTF(false);
                    return 0;
                }

                return TempoAtual - 1;
            });

        }, 1000);

        return () => clearInterval(intervalo);

    }, []);


    // ========================================================
    // ENVIAR E-MAIL AUTOMATICAMENTE
    // ========================================================

    useEffect(() => {

        const SendMail = async () => {

            try {

                const response = await fetch(
                    `${API_URL}/enviarEmailAutenticacao`,
                    {
                        method: 'POST',
                    }
                );

                if (!response.ok) {
                    throw new Error("Ocorreu um erro no envio do e-mail.");
                }

                console.log("E-mail enviado.");

            } catch (erro) {

                console.log(erro);

            }
        };

        SendMail();

    }, []);


    // ========================================================
    // TEMPO FORMATADO
    // ========================================================

    const minutos = Math.floor(tempo / 60);
    const segundos = tempo % 60;


    // ========================================================
    // AGUARDAR FONTES E TEMA
    // ========================================================

    if (!fontsLoaded || carregando) {
        return null;
    }


    // ========================================================
    // VALIDAR CÓDIGO
    // ========================================================

    const HandleValidation = async () => {

        try {

            const response = await fetch(
                `${API_URL}/validarEmail`,
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json',
                    },

                    body: JSON.stringify({
                        codigo: codigo,
                    }),
                }
            );

            const resultado = await response.json();

            console.log(resultado);

            setMensagem(resultado.mensagem);
            setSucesso(resultado.loginSucedido);

            const loginSucedido = resultado.loginSucedido;
            const perfilAtivo = resultado.perfilAtivo;
            const token = resultado.token;

            if (loginSucedido && perfilAtivo) {

                console.log("criou um tokem no celular");
                console.log(token);

                // Salva o token e libera a sessão; o GuardaRotas (app/_layout.tsx) leva para as abas.
                await entrar(token);

            } else if (loginSucedido && !perfilAtivo) {

                router.push({
                    pathname: "/emailExiste",

                    params: {
                        email: email,
                        loginSucedido: loginSucedido,
                    }
                });

            }

        } catch (e) {

            console.log(e);

        }
    };


    // ========================================================
    // CONTAGEM PARA REENVIO
    // ========================================================

    const contarTempoReenvio = async () => {

        setTempoReenvioCod(30);

        const intervalo = setInterval(() => {

            setTempoReenvioCod((tempoAtual) => {

                if (tempoAtual <= 0) {
                    return 0;
                }

                return tempoAtual - 1;
            });

        }, 1000);

    };


    // ========================================================
    // REENVIAR CÓDIGO
    // ========================================================

    const reenviarCodigo = async () => {

        try {

            const response = await fetch(
                `${API_URL}/enviarEmailAutenticacao`,
                {
                    method: 'POST',
                }
            );

            if (!response.ok) {

                throw new Error("Não foi possível pedir um novo código");

            } else if (tempoReenvioCod > 0) {

                console.log("O tempo de espera ainda não acabou.");

            } else {

                console.log("Novo código requisitado");

                setTempo(60 * 10);

                setNumberTF(true);

                setCodigoArray(["", "", "", "", "", ""]);
                setCodigo("");

                setPopUpMostrar(true);

                contarTempoReenvio();

            }

        } catch (erro) {

            console.log(erro);

        }
    };


    // ========================================================
    // FECHAR POP-UP
    // ========================================================

    const mudarEstadoPop = async () => {

        setPopUpMostrar(false);

    };


    // ========================================================
    // VOLTAR PARA LOGIN
    // ========================================================

    const voltarLogin = async () => {

        router.push({
            pathname: "/login"
        });

    };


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
                    POP-UP DE REENVIO
                ================================================== */}

                {popUpMostrar && tempoReenvioCod > 0 && (

                    <View style={estilos.divMsgCode}>

                        <Pressable
                            style={({ pressed }) => [
                                estilos.btnFechar,
                                pressed && estilos.btnFecharPress
                            ]}
                            onPress={mudarEstadoPop}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel="Fechar aviso"
                        >

                            {({ pressed }) => (

                                <Ionicons
                                    name="close"
                                    size={16}
                                    color={pressed ? P.texto : P.textoSuave}
                                />

                            )}

                        </Pressable>


                        <View style={estilos.iconeMsgCode}>

                            <Image
                                style={estilos.imgMsgCode}
                                source={require("../../assets/images/corretoSimbol.png")}
                            />

                        </View>

                        <View style={estilos.divMsgCodeInterno}>

                            <Text style={estilos.titleMsgCode}>
                                Código reenviado!
                            </Text>

                            <Text style={estilos.subTitleMsgCode}>
                                Reenviamos um novo código para o seu e-mail.
                            </Text>

                        </View>

                    </View>

                )}


                {/* ==================================================
                    CARD PRINCIPAL
                ================================================== */}

                <Cartao estilos={estilos} style={estilos.divPrincipal}>

                    {P.colorido && (
                        <View style={estilos.faixa}>
                            <Mescla id="faixaVerificacao" cores={P.mesclaEspectro} direcao="horizontal" />
                        </View>
                    )}


                    {/* ==================================================
                        ÍCONE
                    ================================================== */}

                    <View style={estilos.centralizarImage}>

                        <View style={estilos.iconeBloco}>

                            <Image
                                style={estilos.emailImg}
                                source={require('../../assets/images/emailVerification.png')}
                            />

                        </View>

                    </View>


                    {/* ==================================================
                        TÍTULO E SUBTÍTULO
                    ================================================== */}

                    <Text style={estilos.title}>
                        Verifique seu e-mail
                    </Text>

                    <Text style={estilos.subTitle}>
                        Enviamos um código de 6 dígitos para
                    </Text>

                    <Text style={estilos.subTitleEmail}>
                        {email}
                    </Text>


                    <View style={estilos.loginContent}>


                        {/* ==================================================
                            CÓDIGO DE VERIFICAÇÃO
                        ================================================== */}

                        <Text style={estilos.textInput}>
                            Código de Verificação
                        </Text>

                        <View style={estilos.alinharInputDiv}>

                            {codigoArray.map((_, i) => (

                                <TextInput
                                    key={i}
                                    ref={(el) => { inputs.current[i] = el; }}
                                    style={[
                                        estilos.designEntrada,
                                        campoFocado === i && estilos.designEntradaFoco,
                                    ]}
                                    placeholder="_"
                                    placeholderTextColor={P.textoFraco}
                                    maxLength={1}
                                    autoCapitalize="characters"
                                    keyboardType="numeric"
                                    value={codigoArray[i]}
                                    onFocus={() => setCampoFocado(i)}
                                    onBlur={() => setCampoFocado(null)}
                                    onChangeText={(texto) => {

                                        let novoCodigo = [...codigoArray];

                                        novoCodigo[i] = texto;

                                        setCodigoArray(novoCodigo);
                                        setCodigo(novoCodigo.join(''));

                                        if (texto.length === 1 && i < 5) {
                                            inputs.current[i + 1]?.focus();
                                        }

                                    }}
                                    onKeyPress={({ nativeEvent }) => {

                                        if (
                                            nativeEvent.key === "Backspace" &&
                                            codigoArray[i].length === 0
                                        ) {

                                            let novoCodigo = [...codigoArray];

                                            novoCodigo[i] = "";

                                            setCodigoArray(novoCodigo);
                                            setCodigo(novoCodigo.join(''));

                                            if (i > 0) {
                                                inputs.current[i - 1]?.focus();
                                            }

                                        }

                                    }}
                                />

                            ))}

                        </View>


                        {/* ==================================================
                            MENSAGEM DE VALIDAÇÃO
                        ================================================== */}

                        {!!mensagem && (

                            <View
                                style={
                                    sucesso
                                        ? estilos.divSucess
                                        : estilos.divError
                                }
                                accessibilityRole="alert"
                            >

                                <Ionicons
                                    name={
                                        sucesso
                                            ? 'checkmark-circle-outline'
                                            : 'alert-circle-outline'
                                    }
                                    size={18}
                                    color={sucesso ? P.verde : P.vermelho}
                                />

                                <Text
                                    style={
                                        sucesso
                                            ? estilos.msgSucess
                                            : estilos.msgError
                                    }
                                >
                                    {mensagem}
                                </Text>

                            </View>

                        )}


                        {/* ==================================================
                            TEMPO DE EXPIRAÇÃO
                        ================================================== */}

                        <View style={estilos.divTextTemp}>

                            <Ionicons
                                name="time-outline"
                                size={16}
                                color={numberTF ? P.primaria : P.vermelho}
                            />

                            <Text style={estilos.textCode}>
                                O código expira em
                            </Text>

                            <Text
                                style={
                                    numberTF
                                        ? estilos.codVerificaTrue
                                        : estilos.codVerificaFalse
                                }
                            >
                                {String(minutos).padStart(2, '0')}:
                                {String(segundos).padStart(2, '0')}
                            </Text>

                        </View>


                        {/* ==================================================
                            BOTÃO VERIFICAR
                        ================================================== */}

                        <Pressable
                            style={({ pressed }) => [
                                estilos.button,
                                pressed && estilos.buttonPressed
                            ]}
                            onPress={HandleValidation}
                            accessibilityRole="button"
                        >

                            <Text style={estilos.buttonText}>
                                Verificar
                            </Text>

                        </Pressable>


                        {/* ==================================================
                            REENVIAR CÓDIGO
                        ================================================== */}

                        <View style={estilos.reenviarCodeDiv}>

                            <Text style={estilos.reenviarCodeText}>
                                Não recebeu o código?
                            </Text>

                            <Pressable
                                style={({ pressed }) => [
                                    estilos.reenviarCodeButton,
                                    pressed && estilos.reenviarCodeButtonPressed
                                ]}
                                onPress={reenviarCodigo}
                                hitSlop={8}
                                accessibilityRole="button"
                            >

                                {({ pressed }) => (

                                    <>

                                        <Ionicons
                                            name="reload"
                                            size={14}
                                            style={[
                                                estilos.reenviarCodeText1,
                                                pressed && estilos.reenviarCodeText1Pressed
                                            ]}
                                        />

                                        <Text
                                            style={[
                                                estilos.reenviarCodeText1,
                                                pressed && estilos.reenviarCodeText1Pressed
                                            ]}
                                        >
                                            Reenviar código
                                        </Text>

                                    </>

                                )}

                            </Pressable>


                            {tempoReenvioCod > 0 && (

                                <View style={estilos.divConometroReenvio}>

                                    <Text style={estilos.textConometroReenvio}>
                                        {"Aguarde 00:" +
                                            String(tempoReenvioCod).padStart(2, '0') +
                                            " para reenviar."}
                                    </Text>

                                </View>

                            )}

                        </View>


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
                                    pressed && estilos.voltarLoginButtonPressed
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
                                                pressed && estilos.voltarLoginTextPressed
                                            ]}
                                        />

                                        <Text
                                            style={[
                                                estilos.voltarLoginText,
                                                pressed && estilos.voltarLoginTextPressed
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

        emailImg: {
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

        subTitleEmail: {
            textAlign: 'center',
            color: P.texto,
            fontSize: 14,
            fontFamily: 'PlusJakartaSemiBold',
        },


        // ====================================================
        // INPUTS DO CÓDIGO
        // ====================================================

        textInput: {
            fontFamily: 'PlusJakartaSemiBold',
            color: P.texto,
            marginTop: 16,
            marginBottom: 8,
            fontSize: 12,
        },

        alinharInputDiv: {
            flexDirection: 'row',
            width: '100%',
            gap: 8,
            alignItems: 'center',
            justifyContent: 'center',
        },

        designEntrada: {
            // Na web, o <input> tem largura mínima própria (~150px) e os 6 campos estouravam a caixa.
            // width 0 + minWidth 0 + flex 1 = os campos dividem o espaço por igual e cabem em qualquer largura.
            width: 0,
            minWidth: 0,
            flex: 1,
            height: 56,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: P.campoBorda,
            backgroundColor: P.campoFundo,
            color: P.texto,
            fontFamily: 'PlusJakartaBold',
            fontSize: 18,
            textAlign: 'center',
            textTransform: 'uppercase',
            padding: 0,
        },

        designEntradaFoco: {
            borderColor: P.primaria,
            backgroundColor: P.primariaFundo,
        },


        // ====================================================
        // TEMPO DE EXPIRAÇÃO
        // ====================================================

        divTextTemp: {
            width: '100%',
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 6,
            marginTop: 16,
        },

        textCode: {
            color: P.textoSuave,
            fontFamily: 'PlusJakartaMedium',
            fontSize: 12,
        },

        codVerificaTrue: {
            fontFamily: 'PlusJakartaBold',
            fontSize: 12,
            color: P.primaria,
        },

        codVerificaFalse: {
            fontFamily: 'PlusJakartaBold',
            fontSize: 12,
            color: P.vermelho,
        },


        // ====================================================
        // BOTÃO VERIFICAR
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
        // REENVIAR CÓDIGO
        // ====================================================

        reenviarCodeDiv: {
            width: '100%',
            justifyContent: 'center',
            alignItems: 'center',
            marginTop: 20,
        },

        reenviarCodeText: {
            color: P.textoSuave,
            fontSize: 12,
            fontFamily: 'PlusJakartaMedium',
        },

        reenviarCodeText1: {
            marginTop: 5,
            color: P.primaria,
            fontSize: 13,
            fontFamily: 'PlusJakartaBold',
        },

        reenviarCodeText1Pressed: {
            textDecorationLine: 'underline',
        },

        reenviarCodeButton: {
            flexDirection: 'row',
            gap: 5,
            alignItems: 'center',
        },

        reenviarCodeButtonPressed: {
            opacity: 0.85,
        },

        divConometroReenvio: {
            marginTop: 6,
        },

        textConometroReenvio: {
            color: P.textoFraco,
            fontSize: 12,
            fontFamily: 'PlusJakartaMedium',
        },


        // ====================================================
        // MENSAGEM DE SUCESSO
        // ====================================================

        divSucess: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: P.verdeFundo,
            width: '100%',
            marginTop: 14,
            padding: 12,
            borderRadius: 20,
        },

        msgSucess: {
            flex: 1,
            color: P.verde,
            fontSize: 12,
            fontFamily: 'PlusJakartaMedium',
        },


        // ====================================================
        // MENSAGEM DE ERRO
        // ====================================================

        divError: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: P.vermelhoFundo,
            width: '100%',
            marginTop: 14,
            padding: 12,
            borderRadius: 20,
        },

        msgError: {
            flex: 1,
            color: P.vermelho,
            fontSize: 12,
            fontFamily: 'PlusJakartaMedium',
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
        // POP-UP DE REENVIO
        // ====================================================

        divMsgCode: {
            width: '100%',
            maxWidth: 400,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            marginBottom: 16,
            paddingVertical: 12,
            paddingLeft: 12,
            paddingRight: 32,
            borderRadius: 22,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            backgroundColor: P.cartaoFundo,
            ...(P.escuro
                ? {}
                : { shadowColor: '#000000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 2 }),
        },

        iconeMsgCode: {
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: P.verdeFundo,
        },

        imgMsgCode: {
            width: 24,
            height: 24,
            resizeMode: 'contain',
        },

        divMsgCodeInterno: {
            flex: 1,
        },

        titleMsgCode: {
            fontSize: 14,
            fontFamily: 'PlusJakartaBold',
            color: P.texto,
        },

        subTitleMsgCode: {
            fontSize: 11,
            fontFamily: 'PlusJakartaMedium',
            color: P.textoSuave,
        },


        // ====================================================
        // BOTÃO FECHAR POP-UP
        // ====================================================

        btnFechar: {
            position: 'absolute',
            right: 8,
            top: 8,
            width: 22,
            height: 22,
            borderRadius: 11,
            alignItems: 'center',
            justifyContent: 'center',
        },

        btnFecharPress: {
            backgroundColor: P.botaoSuave,
        },

    });
}