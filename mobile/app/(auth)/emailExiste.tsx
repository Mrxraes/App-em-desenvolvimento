// ============================================================
// IMPORTS
// ============================================================

import React, { useEffect, useMemo, useState } from 'react';

import {
    StyleSheet,
    View,
    Text,
    Image,
    Pressable,
} from 'react-native';

import { LinearGradient } from 'expo-linear-gradient';
import { useFonts } from '@expo-google-fonts/poppins';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/context/ThemeContext';


// ============================================================
// COMPONENTE
// ============================================================

export default function VerificacaoEmail() {

    // ========================================================
    // TEMA
    // ========================================================

    const { Colors } = useTheme();

    const estilos = useMemo(() => styles(Colors), [Colors]);


    // ========================================================
    // PARÂMETROS DA ROTA
    // ========================================================

    const { email, loginSucedido } = useLocalSearchParams<{
        email?: string;
        loginSucedido?: string;
    }>();


    // ========================================================
    // ESTADOS
    // ========================================================

    const [tempoReenvioCod, setTempoReenvioCod] = useState(0);
    const [reenviar, setReenviar] = useState(false);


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
    // ENVIAR E-MAIL DE CONFIRMAÇÃO
    // ========================================================

    const SendMail = async () => {

        try {

            console.log('Dentro');

            const response = await fetch(
                'http://192.168.15.6:8080/api/confirmarCadastro',
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json',
                    },

                    body: JSON.stringify({
                        email: email,
                        loginSucedido: loginSucedido,
                    }),
                }
            );

            if (!response.ok) {
                throw new Error('Ocorreu um erro no envio do e-mail.');
            }

            console.log('E-mail enviado.');

        } catch (erro) {

            console.log(erro);

        }
    };


    // ========================================================
    // EXECUTAR ENVIO DO E-MAIL
    // ========================================================

    useEffect(() => {

        SendMail();

    }, [reenviar]);


    // ========================================================
    // CONTADOR DE REENVIO
    // ========================================================

    useEffect(() => {

        if (tempoReenvioCod <= 0) {
            return;
        }

        const intervalo = setInterval(() => {

            setTempoReenvioCod((tempoAtual) => {

                if (tempoAtual <= 1) {
                    return 0;
                }

                return tempoAtual - 1;

            });

        }, 1000);

        return () => clearInterval(intervalo);

    }, [tempoReenvioCod > 0]);


    // ========================================================
    // REENVIAR E-MAIL
    // ========================================================

    const clickReenviar = () => {

        if (tempoReenvioCod > 0) {
            return;
        }

        setReenviar((estadoAtual) => !estadoAtual);

        setTempoReenvioCod(30);

    };


    // ========================================================
    // AGUARDAR FONTES
    // ========================================================

    if (!fontsLoaded) {
        return null;
    }


    // ========================================================
    // TELA
    // ========================================================

    return (

        <LinearGradient
            colors={[Colors.background, Colors.background]}
            style={estilos.background}
        >

            {/* ==================================================
                CARD PRINCIPAL
            ================================================== */}

            <View style={estilos.divPrincipal}>


                {/* ==================================================
                    LOGO
                ================================================== */}

                <View style={estilos.containerLogo}>

                    <Text style={estilos.logo}>
                        My
                        <Text style={estilos.logoAzul}>
                            Finances
                        </Text>
                    </Text>

                </View>


                {/* ==================================================
                    IMAGEM
                ================================================== */}

                <View style={estilos.containerImg}>

                    <Image
                        style={estilos.emailImg}
                        source={require('../../assets/images/confirmCadas.png')}
                    />

                </View>


                {/* ==================================================
                    TÍTULO
                ================================================== */}

                <Text style={estilos.title}>
                    Confirme seu Cadastro
                </Text>


                {/* ==================================================
                    SUBTÍTULO
                ================================================== */}

                <View style={estilos.divSubTitle}>

                    <Text style={estilos.subTitle}>

                        Enviamos um link de confirmação para{' '}

                        <Text style={estilos.subTitleEmail}>
                            {email}.
                        </Text>

                        {' '}Acesse o link para confirmar seu cadastro e ativar sua conta.

                    </Text>

                </View>


                {/* ==================================================
                    OBSERVAÇÃO
                ================================================== */}

                <View style={estilos.ContainerObs}>

                    <View style={estilos.SubContainerObs}>

                        <Ionicons
                            name="information-circle-outline"
                            style={estilos.iconObs}
                            size={25}
                        />

                        <View style={estilos.alinharText}>

                            <Text style={estilos.titleObs}>
                                Não recebeu o e-mail?
                            </Text>

                            <Text style={estilos.subTitleObs}>
                                Verifique sua caixa de spam ou solicite o reenvio do e-mail de confirmação.
                            </Text>

                        </View>

                    </View>


                    {/* ==================================================
                        BOTÃO REENVIAR
                    ================================================== */}

                    <View style={estilos.containerBtn}>

                        <Pressable
                            onPress={clickReenviar}
                            disabled={tempoReenvioCod > 0}
                            style={({ pressed }) => [
                                estilos.subContainerBtn,
                                pressed && estilos.subContainerBtnPressed,
                            ]}
                        >

                            {({ pressed }) => (

                                <Text
                                    style={[
                                        estilos.reenviarMail,
                                        pressed && estilos.reenviarMailPress,
                                    ]}
                                >
                                    Reenviar e-mail
                                </Text>

                            )}

                        </Pressable>


                        {/* ==================================================
                            CONTADOR DE REENVIO
                        ================================================== */}

                        {tempoReenvioCod > 0 && (

                            <View style={estilos.divConometroReenvio}>

                                <Text style={estilos.textConometroReenvio}>

                                    {
                                        'Aguarde 00:' +
                                        String(tempoReenvioCod).padStart(2, '0') +
                                        ' para reenviar.'
                                    }

                                </Text>

                            </View>

                        )}

                    </View>

                </View>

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
    },


    // ========================================================
    // LOGO
    // ========================================================

    containerLogo: {
        alignItems: 'center',
    },

    logo: {
        fontFamily: 'PlusJakartaBold',
        color: Colors.text,
        fontSize: 18,
    },

    logoAzul: {
        fontFamily: 'PlusJakartaBold',
        color: Colors.primary,
        fontSize: 18,
    },


    // ========================================================
    // IMAGEM
    // ========================================================

    containerImg: {
        alignItems: 'center',
        justifyContent: 'center',
    },

    emailImg: {
        width: 200,
        height: 200,

        marginTop: 10,
        marginBottom: 10,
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


    // ========================================================
    // SUBTÍTULO
    // ========================================================

    divSubTitle: {
        marginTop: 15,
        marginBottom: 15,

        alignItems: 'center',
        justifyContent: 'center',

        paddingHorizontal: 5,
    },

    subTitle: {
        textAlign: 'center',

        color: Colors.textSecondary,

        fontFamily: 'PlusJakartaMedium',

        fontSize: 16,
    },

    subTitleEmail: {
        fontFamily: 'PlusJakartaSemiBold',
        color: Colors.text,
    },


    // ========================================================
    // OBSERVAÇÃO
    // ========================================================

    ContainerObs: {
        backgroundColor: Colors.background,

        width: '100%',

        marginTop: 10,

        alignItems: 'center',
        justifyContent: 'center',

        borderRadius: 15,

        padding: 15,

        borderWidth: 1,
        borderColor: Colors.border,
    },

    SubContainerObs: {
        flexDirection: 'row',
    },

    iconObs: {
        color: Colors.primary,
        marginLeft: 25,
    },

    alinharText: {
        marginHorizontal: 10,
        paddingRight: 10,
    },

    titleObs: {
        fontFamily: 'PlusJakartaBold',

        color: Colors.primary,

        marginBottom: 5,

        fontSize: 12,
    },

    subTitleObs: {
        fontFamily: 'PlusJakartaMedium',

        color: Colors.textSecondary,

        fontSize: 12,
    },


    // ========================================================
    // BOTÃO REENVIAR
    // ========================================================

    containerBtn: {
    },

    subContainerBtn: {
        alignItems: 'center',
    },

    subContainerBtnPressed: {
        opacity: 0.8,
    },

    reenviarMail: {
        marginTop: 10,

        color: Colors.primary,

        alignItems: 'center',

        fontFamily: 'PlusJakartaSemiBold',
    },

    reenviarMailPress: {
        marginTop: 10,

        color: Colors.primaryDark,

        alignItems: 'center',

        textDecorationLine: 'underline',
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