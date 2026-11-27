// ============================================================
// IMPORTS
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';

import {
    StyleSheet,
    View,
    Text,
    Image,
    TextInput,
    Pressable,
} from 'react-native';

import { LinearGradient } from 'expo-linear-gradient';
import { useFonts } from '@expo-google-fonts/poppins';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import * as SecureStore from 'expo-secure-store';

import { useTheme } from '@/context/ThemeContext';


// ============================================================
// COMPONENTE
// ============================================================

export default function verificacaoEmail() {

    // ========================================================
    // TEMA
    // ========================================================

    const { Colors } = useTheme();

    const estilos = useMemo(() => styles(Colors), [Colors]);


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
                    'http://192.168.15.6:8080/api/enviarEmailAutenticacao',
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

    if (!fontsLoaded) {
        return null;
    }


    // ========================================================
    // VALIDAR CÓDIGO
    // ========================================================

    const HandleValidation = async () => {

        try {

            const response = await fetch(
                'http://192.168.15.6:8080/api/validarEmail',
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

                await SecureStore.setItemAsync(
                    'tokenLogin',
                    token
                );

                router.replace("../(tabs)");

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
                'http://192.168.15.6:8080/api/enviarEmailAutenticacao',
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

        <LinearGradient
            colors={[
                Colors.primary,
                Colors.primaryDark
            ]}
            style={estilos.background}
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
                    >

                        {({ pressed }) => (

                            <Ionicons
                                name="close"
                                size={18}
                                style={[
                                    estilos.simbolBtnFechar,
                                    pressed && estilos.simbolBtnFecharPress
                                ]}
                            />

                        )}

                    </Pressable>


                    <Image
                        style={estilos.imgMsgCode}
                        source={require("../../assets/images/corretoSimbol.png")}
                    />

                    <View style={estilos.linhaVertical} />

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

            <View style={estilos.divPrincipal}>


                {/* ==================================================
                    TÍTULO
                ================================================== */}

                <Text style={estilos.title}>
                    Verifique seu e-mail
                </Text>


                {/* ==================================================
                    SUBTÍTULO
                ================================================== */}

                <View style={estilos.divSubTitle}>

                    <Text style={estilos.subTitle}>
                        Enviamos um código de 6 dígitos para
                    </Text>

                    <Text style={estilos.subTitleEmail}>
                        {email}
                    </Text>

                    <Image
                        style={estilos.emailImg}
                        source={require('../../assets/images/emailVerification.png')}
                    />

                </View>


                {/* ==================================================
                    CÓDIGO DE VERIFICAÇÃO
                ================================================== */}

                <Text style={estilos.textInput}>
                    Código de Verificação
                </Text>


                <View style={estilos.alinharInputDiv}>

                    {/* CAMPO 1 */}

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


                {/* ==================================================
                    MENSAGEM DE VALIDAÇÃO
                ================================================== */}

                {mensagem && (

                    <View
                        style={
                            sucesso
                                ? estilos.divSucess
                                : estilos.divError
                        }
                    >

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
                    >

                        {({ pressed }) => (

                            <>

                                <Ionicons
                                    name="reload"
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

                <View style={estilos.line} />


                {/* ==================================================
                    VOLTAR PARA LOGIN
                ================================================== */}

                <Pressable
                    style={({ pressed }) => [
                        estilos.voltarLoginButton,
                        pressed && estilos.voltarLoginButtonPressed
                    ]}
                    onPress={voltarLogin}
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

        </LinearGradient>

    );

}


// ============================================================
// STYLES
// ============================================================

const styles = (Colors: any) => StyleSheet.create({

    // ========================================================
    // FUNDO
    // ========================================================

    background: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },


    // ========================================================
    // CARD PRINCIPAL
    // ========================================================

    divPrincipal: {
        backgroundColor: Colors.surface,

        width: '85%',
        maxWidth: 400,

        borderRadius: 10,

        padding: '5%',

        boxShadow: '0px 1px 10px rgba(0, 0, 0, 0.35)',
    },


    // ========================================================
    // TÍTULO
    // ========================================================

    title: {
        textAlign: 'center',

        color: Colors.text,

        fontSize: 25,

        fontFamily: 'PlusJakartaBold',
    },

    divSubTitle: {
        marginTop: 10,
        alignItems: 'center',
    },

    subTitle: {
        textAlign: 'center',

        color: Colors.textSecondary,

        fontFamily: 'PlusJakartaMedium',
    },

    subTitleEmail: {
        textAlign: 'center',

        color: Colors.text,

        fontFamily: 'PlusJakartaSemiBold',
    },


    // ========================================================
    // IMAGEM DO E-MAIL
    // ========================================================

    emailImg: {
        width: 80,
        height: 80,

        marginTop: 10,
        marginBottom: 10,
    },


    // ========================================================
    // INPUTS DO CÓDIGO
    // ========================================================

    textInput: {
        color: Colors.text,

        fontFamily: 'PlusJakartaSemiBold',

        fontSize: 12,
    },

    alinharInputDiv: {
        flexDirection: 'row',

        marginTop: 10,

        alignItems: 'center',
        justifyContent: 'center',
    },

    designEntrada: {
        backgroundColor: Colors.background,

        color: Colors.text,

        borderWidth: 1,

        marginHorizontal: 5,

        borderColor: Colors.border,

        borderRadius: 5,

        width: 37,
        height: 55,

        fontFamily: 'PlusJakartaSemiBold',

        textAlign: 'center',

        textTransform: 'uppercase',
    },


    // ========================================================
    // TEMPO DE EXPIRAÇÃO
    // ========================================================

    divTextTemp: {
        flexDirection: 'row',

        justifyContent: 'center',

        marginTop: 10,

        alignItems: 'center',
    },

    textCode: {
        color: Colors.textSecondary,

        fontFamily: 'PlusJakartaMedium',

        fontSize: 12,
    },

    codVerificaTrue: {
        fontFamily: 'PlusJakartaBold',

        fontSize: 10,

        color: Colors.primary,
    },

    codVerificaFalse: {
        fontFamily: 'PlusJakartaBold',

        fontSize: 10,

        color: Colors.error,
    },


    // ========================================================
    // BOTÃO VERIFICAR
    // ========================================================

    button: {
        backgroundColor: Colors.primary,

        width: '100%',

        justifyContent: 'center',

        height: 45,

        marginTop: 25,

        borderRadius: 15,
    },

    buttonText: {
        color: Colors.surface,

        fontFamily: 'PlusJakartaMedium',

        textAlign: 'center',

        fontSize: 13,
    },

    buttonPressed: {
        backgroundColor: Colors.primaryDark,
    },


    // ========================================================
    // REENVIAR CÓDIGO
    // ========================================================

    reenviarCodeDiv: {
        justifyContent: 'center',
        alignItems: 'center',

        marginTop: 25,
    },

    reenviarCodeText: {
        color: Colors.textSecondary,

        fontSize: 12,

        fontFamily: 'PlusJakartaMedium',
    },

    reenviarCodeText1: {
        marginTop: 5,

        color: Colors.primary,

        fontSize: 14,
    },

    reenviarCodeText1Pressed: {
        textDecorationLine: 'underline',

        color: Colors.primaryDark,
    },

    reenviarCodeButton: {
        flexDirection: 'row',

        gap: 5,

        alignItems: 'center',
    },

    reenviarCodeButtonPressed: {
        flexDirection: 'row',

        gap: 5,

        alignItems: 'center',
    },


    // ========================================================
    // DIVISOR
    // ========================================================

    line: {
        marginTop: 15,

        width: '100%',
        height: 1,

        backgroundColor: Colors.border,
    },


    // ========================================================
    // VOLTAR PARA LOGIN
    // ========================================================

    voltarLoginDiv: {
        justifyContent: 'center',
    },

    voltarLoginButton: {
        flexDirection: 'row',

        alignItems: 'center',
        justifyContent: 'center',

        marginTop: 10,

        gap: 5,
    },

    voltarLoginButtonPressed: {},

    voltarLoginText: {
        color: Colors.primary,
    },

    voltarLoginTextPressed: {
        color: Colors.primaryDark,

        textDecorationLine: 'underline',
    },


    // ========================================================
    // MENSAGEM DE SUCESSO
    // ========================================================

    divSucess: {
        backgroundColor: Colors.success + '18',

        width: '100%',

        alignItems: 'center',
        justifyContent: 'center',

        marginTop: 10,

        padding: 10,

        borderRadius: 10,
    },

    msgSucess: {
        color: Colors.success,
    },


    // ========================================================
    // MENSAGEM DE ERRO
    // ========================================================

    divError: {
        backgroundColor: Colors.error + '18',

        width: '100%',

        alignItems: 'center',
        justifyContent: 'center',

        marginTop: 10,

        padding: 10,

        borderRadius: 10,
    },

    msgError: {
        color: Colors.error,
    },


    // ========================================================
    // POP-UP DE REENVIO
    // ========================================================

    divMsgCode: {
        backgroundColor: Colors.surface,

        marginBottom: 20,

        padding: 10,

        width: '80%',

        borderRadius: 10,

        flexDirection: 'row',

        alignItems: 'center',

        boxShadow: '0px 1px 10px rgba(0, 0, 0, 0.35)',
    },

    imgMsgCode: {
        width: 30,
        height: 30,
    },

    linhaVertical: {
        width: 1,
        height: 30,

        backgroundColor: Colors.border,

        marginHorizontal: 10,
    },

    divMsgCodeInterno: {},

    titleMsgCode: {
        fontSize: 14,

        fontFamily: 'PlusJakartaBold',

        color: Colors.text,
    },

    subTitleMsgCode: {
        fontSize: 10,

        fontFamily: 'PlusJakartaMedium',

        color: Colors.textSecondary,
    },


    // ========================================================
    // BOTÃO FECHAR POP-UP
    // ========================================================

    btnFechar: {
        position: 'absolute',

        right: 5,
        top: 5,
    },

    simbolBtnFechar: {
        color: Colors.textSecondary,
    },

    btnFecharPress: {
        position: 'absolute',

        right: 5,
        top: 5,

        backgroundColor: Colors.textSecondary,
    },

    simbolBtnFecharPress: {
        color: Colors.surface,
    },


    // ========================================================
    // CONTADOR DE REENVIO
    // ========================================================

    divConometroReenvio: {
        marginTop: 5,
    },

    textConometroReenvio: {
        color: Colors.textSecondary,

        fontSize: 12,

        fontFamily: 'PlusJakartaExtraLight',
    },

});