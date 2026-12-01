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

import Svg, { Defs, LinearGradient as SvgLinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useFonts } from '@expo-google-fonts/poppins';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Armazenamento from '@/services/armazenamento';
import { useTheme } from '@/context/ThemeContext';
import { useSessao } from '@/context/SessaoContext';

type Paleta = {
    fundo: string; texto: string; textoSuave: string; primaria: string;
    cartao: string; borda: string; campo: string; campoBorda: string;
    primariaFundo: string; brilho: string; colorido: boolean;
    espectro: string[];
};

function criarPaleta(Colors: any, tema: string): Paleta {
    const colorido = tema === 'colorido';
    const texto = Colors.text;
    const primaria = Colors.primary;
    const espectro = colorido
        ? [Colors.violet, Colors.cyan, Colors.emerald, Colors.amber, Colors.coral, Colors.pink].filter(Boolean)
        : [primaria, Colors.primaryDark];
    return {
        fundo: Colors.background,
        texto,
        textoSuave: Colors.textSecondary,
        primaria,
        cartao: Colors.surface,
        borda: Colors.border,
        campo: colorido ? `${primaria}12` : Colors.background,
        campoBorda: Colors.border,
        primariaFundo: `${primaria}18`,
        brilho: primaria,
        colorido,
        espectro,
    };
}

function FundoBrilho({ P }: { P: Paleta }) {
    const { width } = Dimensions.get('window');
    const pulso = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        const loop = Animated.loop(Animated.sequence([
            Animated.timing(pulso, { toValue: 1, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            Animated.timing(pulso, { toValue: 0, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ]));
        loop.start();
        return () => loop.stop();
    }, [pulso]);
    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Animated.View style={{ opacity: pulso.interpolate({ inputRange: [0, 1], outputRange: [0.65, 1] }) }}>
                <Svg width={width} height={620}>
                    <Defs>
                        <RadialGradient id="brilhoA" cx="55%" cy="20%" rx="80%" ry="45%">
                            <Stop offset="0" stopColor={P.colorido ? (P.espectro[0] || P.brilho) : P.brilho} stopOpacity={P.colorido ? 0.24 : 0.12} />
                            <Stop offset="1" stopColor={P.fundo} stopOpacity="0" />
                        </RadialGradient>
                        {P.colorido && <RadialGradient id="brilhoB" cx="5%" cy="45%" rx="65%" ry="40%">
                            <Stop offset="0" stopColor={P.espectro[1] || P.brilho} stopOpacity="0.18" />
                            <Stop offset="1" stopColor={P.fundo} stopOpacity="0" />
                        </RadialGradient>}
                    </Defs>
                    <Rect width={width} height="620" fill="url(#brilhoA)" />
                    {P.colorido && <Rect width={width} height="620" fill="url(#brilhoB)" />}
                </Svg>
            </Animated.View>
        </View>
    );
}

function Cartao({ children, style, estilos }: {
    children: ReactNode; style?: StyleProp<ViewStyle>; estilos: any;
}) {
    return <View style={[estilos.cartao, style]}>{children}</View>;
}

function FaixaColorida({ P }: { P: Paleta }) {
    if (!P.colorido) return null;
    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="4">
                <Defs>
                    <SvgLinearGradient id="faixaVerificacaoCodigo" x1="0" y1="0" x2="1" y2="0">
                        {P.espectro.map((cor, i) => <Stop key={i} offset={i / Math.max(P.espectro.length - 1, 1)} stopColor={cor} />)}
                    </SvgLinearGradient>
                </Defs>
                <Rect width="100%" height="4" fill="url(#faixaVerificacaoCodigo)" />
            </Svg>
        </View>
    );
}

// ============================================================
// COMPONENTE
// ============================================================

export default function VerificacaoEmail() {

    const { entrar } = useSessao();

    // ========================================================
    // TEMA
    // ========================================================

    const { tema, Colors, carregando } = useTheme();

    const estilos = useMemo(() => styles(Colors, tema), [Colors, tema]);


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


    // ========================================================
    // REFERÊNCIAS DOS INPUTS
    // ========================================================

    const input1 = useRef<React.ElementRef<typeof TextInput>>(null);
    const input2 = useRef<React.ElementRef<typeof TextInput>>(null);
    const input3 = useRef<React.ElementRef<typeof TextInput>>(null);
    const input4 = useRef<React.ElementRef<typeof TextInput>>(null);
    const input5 = useRef<React.ElementRef<typeof TextInput>>(null);
    const input6 = useRef<React.ElementRef<typeof TextInput>>(null);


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
    // AGUARDAR FONTES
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

    const P = criarPaleta(Colors, tema);

    return (
        <View style={estilos.background}>
            <FundoBrilho P={P} />

            {popUpMostrar && tempoReenvioCod > 0 && (
                <View style={estilos.overlayPopUp}>
                    <View style={estilos.divMsgCode}>
                        <Pressable style={estilos.btnFechar} onPress={mudarEstadoPop} hitSlop={8}>
                            <Ionicons name="close" size={18} style={estilos.simbolBtnFechar} />
                        </Pressable>
                        <Image style={estilos.imgMsgCode} source={require("../../assets/images/corretoSimbol.png")} />
                        <View style={estilos.linhaVertical} />
                        <View style={estilos.divMsgCodeInterno}>
                            <Text style={estilos.titleMsgCode}>Código reenviado!</Text>
                            <Text style={estilos.subTitleMsgCode}>Reenviamos um novo código para o seu e-mail.</Text>
                        </View>
                    </View>
                </View>
            )}

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={estilos.scrollContent}
                keyboardShouldPersistTaps="handled"
            >
                <Cartao estilos={estilos} style={estilos.divPrincipal}>
                    <FaixaColorida P={P} />

                    <Text style={estilos.logo}>My<Text style={estilos.logoAzul}>Finances</Text></Text>

                    <View style={estilos.containerImg}>
                        <View style={estilos.imgBloco}>
                            <Image style={estilos.emailImg} source={require('../../assets/images/emailVerification.png')} />
                        </View>
                    </View>

                    <Text style={estilos.title}>Verifique seu e-mail</Text>

                    <View style={estilos.divSubTitle}>
                        <Text style={estilos.subTitle}>Enviamos um código de 6 dígitos para</Text>
                        <Text style={estilos.subTitleEmail}>{email}</Text>
                    </View>

                    <View style={estilos.blocoCodigo}>
                        <Text style={estilos.textInput}>Código de verificação</Text>
                        <View style={estilos.alinharInputDiv}>
                    <TextInput
                        style={estilos.designEntrada}
                        placeholder="_"
                        placeholderTextColor={Colors.textSecondary}
                        maxLength={1}
                        ref={input1}
                        autoCapitalize="characters"
                        keyboardType="numeric"
                        value={codigoArray[0]}
                        onChangeText={(texto) => {

                            let novoCodigo = [...codigoArray];

                            novoCodigo[0] = texto;

                            setCodigoArray(novoCodigo);
                            setCodigo(novoCodigo.join(''));

                            if (texto.length === 1) {
                                input2.current?.focus();
                            }

                        }}
                        onKeyPress={({ nativeEvent }) => {

                            if (
                                nativeEvent.key === "Backspace" &&
                                codigoArray[0].length === 0
                            ) {

                                let novoCodigo = [...codigoArray];

                                novoCodigo[0] = "";

                                setCodigoArray(novoCodigo);
                                setCodigo(novoCodigo.join(''));

                            }

                        }}
                    />


                    {/* CAMPO 2 */}

                    <TextInput
                        style={estilos.designEntrada}
                        placeholder="_"
                        placeholderTextColor={Colors.textSecondary}
                        maxLength={1}
                        ref={input2}
                        autoCapitalize="characters"
                        keyboardType="numeric"
                        value={codigoArray[1]}
                        onChangeText={(texto) => {

                            let novoCodigo = [...codigoArray];

                            novoCodigo[1] = texto;

                            setCodigoArray(novoCodigo);
                            setCodigo(novoCodigo.join(''));

                            if (texto.length === 1) {
                                input3.current?.focus();
                            }

                        }}
                        onKeyPress={({ nativeEvent }) => {

                            if (
                                nativeEvent.key === "Backspace" &&
                                codigoArray[1].length === 0
                            ) {

                                let novoCodigo = [...codigoArray];

                                novoCodigo[1] = "";

                                setCodigoArray(novoCodigo);
                                setCodigo(novoCodigo.join(''));

                                input1.current?.focus();

                            }

                        }}
                    />


                    {/* CAMPO 3 */}

                    <TextInput
                        style={estilos.designEntrada}
                        placeholder="_"
                        placeholderTextColor={Colors.textSecondary}
                        maxLength={1}
                        ref={input3}
                        autoCapitalize="characters"
                        keyboardType="numeric"
                        value={codigoArray[2]}
                        onChangeText={(texto) => {

                            let novoCodigo = [...codigoArray];

                            novoCodigo[2] = texto;

                            setCodigoArray(novoCodigo);
                            setCodigo(novoCodigo.join(''));

                            if (texto.length === 1) {
                                input4.current?.focus();
                            }

                        }}
                        onKeyPress={({ nativeEvent }) => {

                            if (
                                nativeEvent.key === "Backspace" &&
                                codigoArray[2].length === 0
                            ) {

                                let novoCodigo = [...codigoArray];

                                novoCodigo[2] = "";

                                setCodigoArray(novoCodigo);
                                setCodigo(novoCodigo.join(''));

                                input2.current?.focus();

                            }

                        }}
                    />


                    {/* CAMPO 4 */}

                    <TextInput
                        style={estilos.designEntrada}
                        placeholder="_"
                        placeholderTextColor={Colors.textSecondary}
                        maxLength={1}
                        ref={input4}
                        autoCapitalize="characters"
                        keyboardType="numeric"
                        value={codigoArray[3]}
                        onChangeText={(texto) => {

                            let novoCodigo = [...codigoArray];

                            novoCodigo[3] = texto;

                            setCodigoArray(novoCodigo);
                            setCodigo(novoCodigo.join(''));

                            if (texto.length === 1) {
                                input5.current?.focus();
                            }

                        }}
                        onKeyPress={({ nativeEvent }) => {

                            if (
                                nativeEvent.key === "Backspace" &&
                                codigoArray[3].length === 0
                            ) {

                                let novoCodigo = [...codigoArray];

                                novoCodigo[3] = "";

                                setCodigoArray(novoCodigo);
                                setCodigo(novoCodigo.join(''));

                                input3.current?.focus();

                            }

                        }}
                    />


                    {/* CAMPO 5 */}

                    <TextInput
                        style={estilos.designEntrada}
                        placeholder="_"
                        placeholderTextColor={Colors.textSecondary}
                        maxLength={1}
                        ref={input5}
                        autoCapitalize="characters"
                        keyboardType="numeric"
                        value={codigoArray[4]}
                        onChangeText={(texto) => {

                            let novoCodigo = [...codigoArray];

                            novoCodigo[4] = texto;

                            setCodigoArray(novoCodigo);
                            setCodigo(novoCodigo.join(''));

                            if (texto.length === 1) {
                                input6.current?.focus();
                            }

                        }}
                        onKeyPress={({ nativeEvent }) => {

                            if (
                                nativeEvent.key === "Backspace" &&
                                codigoArray[4].length === 0
                            ) {

                                let novoCodigo = [...codigoArray];

                                novoCodigo[4] = "";

                                setCodigoArray(novoCodigo);
                                setCodigo(novoCodigo.join(''));

                                input4.current?.focus();

                            }

                        }}
                    />


                    {/* CAMPO 6 */}

                    <TextInput
                        style={estilos.designEntrada}
                        placeholder="_"
                        placeholderTextColor={Colors.textSecondary}
                        maxLength={1}
                        ref={input6}
                        autoCapitalize="characters"
                        keyboardType="numeric"
                        value={codigoArray[5]}
                        onChangeText={(texto) => {

                            let novoCodigo = [...codigoArray];

                            novoCodigo[5] = texto;

                            setCodigoArray(novoCodigo);
                            setCodigo(novoCodigo.join(''));

                        }}
                        onKeyPress={({ nativeEvent }) => {

                            if (
                                nativeEvent.key === "Backspace" &&
                                codigoArray[5].length === 0
                            ) {

                                let novoCodigo = [...codigoArray];

                                novoCodigo[5] = "";

                                setCodigoArray(novoCodigo);
                                setCodigo(novoCodigo.join(''));

                                input5.current?.focus();

                            }

                        }}
                    />

                        </View>
                    </View>

                    {!!mensagem && (
                        <View style={sucesso ? estilos.divSucess : estilos.divError}>
                            <Ionicons
                                name={sucesso ? "checkmark-circle-outline" : "alert-circle-outline"}
                                size={18}
                                color={sucesso ? Colors.success : Colors.error}
                            />
                            <Text style={sucesso ? estilos.msgSucess : estilos.msgError}>{mensagem}</Text>
                        </View>
                    )}

                    <View style={estilos.divTextTemp}>
                        <Text style={estilos.textCode}>O código expira em </Text>
                        <Text style={numberTF ? estilos.codVerificaTrue : estilos.codVerificaFalse}>
                            {String(minutos).padStart(2, '0')}:{String(segundos).padStart(2, '0')}
                        </Text>
                    </View>

                    <Pressable
                        style={({ pressed }) => [estilos.button, pressed && estilos.buttonPressed]}
                        onPress={HandleValidation}
                    >
                        <Text style={estilos.buttonText}>Verificar código</Text>
                    </Pressable>

                    <View style={estilos.reenviarCodeDiv}>
                        <Text style={estilos.reenviarCodeText}>Não recebeu o código?</Text>
                        <Pressable
                            style={({ pressed }) => [estilos.reenviarCodeButton, pressed && estilos.reenviarCodeButtonPressed]}
                            onPress={reenviarCodigo}
                            disabled={tempoReenvioCod > 0}
                        >
                            {({ pressed }) => (
                                <>
                                    <Ionicons name="reload" size={15} style={[estilos.reenviarCodeText1, pressed && estilos.reenviarCodeText1Pressed]} />
                                    <Text style={[estilos.reenviarCodeText1, pressed && estilos.reenviarCodeText1Pressed]}>Reenviar código</Text>
                                </>
                            )}
                        </Pressable>
                        {tempoReenvioCod > 0 && (
                            <Text style={estilos.textConometroReenvio}>
                                {"Aguarde 00:" + String(tempoReenvioCod).padStart(2, '0') + " para reenviar."}
                            </Text>
                        )}
                    </View>

                    <View style={estilos.line} />

                    <Pressable
                        style={({ pressed }) => [estilos.voltarLoginButton, pressed && estilos.voltarLoginButtonPressed]}
                        onPress={voltarLogin}
                    >
                        <Ionicons name="chevron-back" size={15} style={estilos.voltarLoginText} />
                        <Text style={estilos.voltarLoginText}>Voltar para o login</Text>
                    </Pressable>
                </Cartao>
            </ScrollView>
        </View>
    );
}

// ============================================================
// ESTILOS — alinhados ao padrão visual da tela de referência
// ============================================================

const styles = (Colors: any, tema: string) => StyleSheet.create({
    background: { flex: 1, backgroundColor: Colors.background },
    scrollContent: {
        flexGrow: 1, alignItems: 'center', justifyContent: 'center',
        paddingHorizontal: 22, paddingTop: 48, paddingBottom: 36,
    },
    cartao: {
        width: '100%', maxWidth: 430, borderRadius: 28, padding: 24,
        alignItems: 'center', overflow: 'hidden',
        backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
        shadowColor: '#000000', shadowOffset: { width: 0, height: 5 },
        shadowOpacity: tema === 'escuro' ? 0 : 0.07, shadowRadius: 16, elevation: 3,
    },
    divPrincipal: { width: '100%' },
    logo: { fontFamily: 'PlusJakartaBold', color: Colors.text, fontSize: 18, marginBottom: 8 },
    logoAzul: { fontFamily: 'PlusJakartaBold', color: Colors.primary },
    containerImg: { alignItems: 'center', justifyContent: 'center', marginTop: 12, marginBottom: 18 },
    imgBloco: {
        width: 150, height: 150, borderRadius: 75, alignItems: 'center',
        justifyContent: 'center', backgroundColor: Colors.primary + '18',
        borderWidth: 1, borderColor: Colors.border,
    },
    emailImg: { width: 112, height: 112, resizeMode: 'contain' },
    title: { textAlign: 'center', color: Colors.text, fontSize: 24, fontFamily: 'PlusJakartaBold' },
    divSubTitle: { marginTop: 9, marginBottom: 22, alignItems: 'center', paddingHorizontal: 5 },
    subTitle: { textAlign: 'center', color: Colors.textSecondary, fontFamily: 'PlusJakartaMedium', fontSize: 13, lineHeight: 20 },
    subTitleEmail: { textAlign: 'center', color: Colors.text, fontFamily: 'PlusJakartaSemiBold', fontSize: 14, marginTop: 3 },
    blocoCodigo: {
        width: '100%', padding: 16, borderRadius: 20,
        backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border,
    },
    textInput: { color: Colors.text, fontFamily: 'PlusJakartaBold', fontSize: 13, marginBottom: 12 },
    alinharInputDiv: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
    designEntrada: {
        // Na web, o <input> tem largura mínima própria (~150px) e os 6 campos estouravam a caixa.
        // width 0 + minWidth 0 + flex 1 = os campos dividem o espaço por igual e cabem em qualquer largura.
        width: 0, minWidth: 0, padding: 0,
        flex: 1, maxWidth: 48, height: 54, borderRadius: 12, borderWidth: 1,
        borderColor: Colors.border, backgroundColor: Colors.surface,
        color: Colors.text, fontFamily: 'PlusJakartaBold', fontSize: 20,
        textAlign: 'center', textTransform: 'uppercase',
    },
    divTextTemp: { flexDirection: 'row', justifyContent: 'center', marginTop: 18, alignItems: 'center' },
    textCode: { color: Colors.textSecondary, fontFamily: 'PlusJakartaMedium', fontSize: 12 },
    codVerificaTrue: { fontFamily: 'PlusJakartaBold', fontSize: 12, color: Colors.primary },
    codVerificaFalse: { fontFamily: 'PlusJakartaBold', fontSize: 12, color: Colors.error },
    button: {
        backgroundColor: Colors.primary, width: '100%', justifyContent: 'center',
        alignItems: 'center', minHeight: 50, marginTop: 22, borderRadius: 15,
    },
    buttonText: { color: Colors.surface, fontFamily: 'PlusJakartaBold', textAlign: 'center', fontSize: 14 },
    buttonPressed: { backgroundColor: Colors.primaryDark, opacity: 0.9 },
    reenviarCodeDiv: { justifyContent: 'center', alignItems: 'center', marginTop: 22 },
    reenviarCodeText: { color: Colors.textSecondary, fontSize: 12, fontFamily: 'PlusJakartaMedium' },
    reenviarCodeText1: { marginTop: 5, color: Colors.primary, fontSize: 13, fontFamily: 'PlusJakartaBold' },
    reenviarCodeText1Pressed: { textDecorationLine: 'underline', color: Colors.primaryDark },
    reenviarCodeButton: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingVertical: 4 },
    reenviarCodeButtonPressed: { opacity: 0.75 },
    line: { marginTop: 20, width: '100%', height: 1, backgroundColor: Colors.border },
    voltarLoginButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 15, gap: 5 },
    voltarLoginButtonPressed: { opacity: 0.7 },
    voltarLoginText: { color: Colors.primary, fontFamily: 'PlusJakartaSemiBold', fontSize: 13 },
    divSucess: {
        width: '100%', flexDirection: 'row', gap: 8, alignItems: 'center',
        marginTop: 12, padding: 12, borderRadius: 12,
        backgroundColor: Colors.success + '18',
    },
    msgSucess: { flex: 1, color: Colors.success, fontFamily: 'PlusJakartaMedium', fontSize: 12 },
    divError: {
        width: '100%', flexDirection: 'row', gap: 8, alignItems: 'center',
        marginTop: 12, padding: 12, borderRadius: 12,
        backgroundColor: Colors.error + '18',
    },
    msgError: { flex: 1, color: Colors.error, fontFamily: 'PlusJakartaMedium', fontSize: 12 },
    overlayPopUp: {
        position: 'absolute', zIndex: 10, top: 45, left: 16, right: 16,
        alignItems: 'center',
    },
    divMsgCode: {
        width: '100%', maxWidth: 420, backgroundColor: Colors.surface,
        padding: 16, paddingRight: 30, borderRadius: 18, flexDirection: 'row',
        alignItems: 'center', borderWidth: 1, borderColor: Colors.border,
        shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.12, shadowRadius: 12, elevation: 6,
    },
    imgMsgCode: { width: 34, height: 34, resizeMode: 'contain' },
    linhaVertical: { width: 1, height: 36, backgroundColor: Colors.border, marginHorizontal: 12 },
    divMsgCodeInterno: { flex: 1 },
    titleMsgCode: { fontSize: 13, fontFamily: 'PlusJakartaBold', color: Colors.text },
    subTitleMsgCode: { fontSize: 11, fontFamily: 'PlusJakartaMedium', color: Colors.textSecondary, marginTop: 3 },
    btnFechar: { position: 'absolute', right: 8, top: 8, zIndex: 2 },
    simbolBtnFechar: { color: Colors.textSecondary },
    btnFecharPress: { opacity: 0.6 },
    simbolBtnFecharPress: { color: Colors.surface },
    divConometroReenvio: { marginTop: 6 },
    textConometroReenvio: { color: Colors.textSecondary, fontSize: 11, fontFamily: 'PlusJakartaMedium', marginTop: 6 },
});
