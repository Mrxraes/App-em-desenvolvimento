// ============================================================
// IMPORTS
// ============================================================

import {
    Image,
    Pressable,
    StyleSheet,
    Text,
    View,
    TextInput,
} from 'react-native';

import { LinearGradient } from 'expo-linear-gradient';
import { useFonts } from '@expo-google-fonts/poppins';
import { Ionicons } from '@expo/vector-icons';

import { useState, useMemo } from 'react';
import { router } from 'expo-router';

import { useTheme } from '@/context/ThemeContext';


// ============================================================
// COMPONENTE
// ============================================================

export default function SolicitarRedefinicao() {

    // ========================================================
    // TEMA
    // ========================================================

    const { Colors } = useTheme();

    const estilos = useMemo(() => styles(Colors), [Colors]);


    // ========================================================
    // ESTADOS
    // ========================================================

    const [email, setEmail] = useState('');
    const [mensagem, setMensagem] = useState('');
    const [sucessoEnvio, setSucessoEnvio] = useState<boolean | null>(null);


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
    // AGUARDAR FONTES
    // ========================================================

    if (!fontsLoaded) {
        return null;
    }


    // ========================================================
    // SOLICITAR REDEFINIÇÃO
    // ========================================================

    const handleAutentication = async () => {

        try {

            const response = await fetch(
                'http://192.168.15.6:8080/api/socilitarRedefinicao',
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
    // TELA
    // ========================================================

    return (

        <LinearGradient
            colors={[
                Colors.primary,
                Colors.primaryDark,
            ]}
            style={estilos.backgroundFundo}
        >

            {/* ==================================================
                CARD PRINCIPAL
            ================================================== */}

            <View style={estilos.divPrincipal}>


                {/* ==================================================
                    IMAGEM
                ================================================== */}

                <View style={estilos.containerImg}>

                    <Image
                        source={require('../../assets/images/cadeadoImg.png')}
                        style={estilos.imgTop}
                    />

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


                <View style={estilos.inputBloco}>

                    <Ionicons
                        style={estilos.simboloInput}
                        name="mail-outline"
                        size={22}
                        color={Colors.textSecondary}
                    />


                    <TextInput
                        style={estilos.input}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        placeholder="seu@gmail.com"
                        placeholderTextColor={Colors.textSecondary}
                        value={email}
                        onChangeText={setEmail}
                    />

                </View>


                {/* ==================================================
                    MENSAGEM DE RETORNO
                ================================================== */}

                {mensagem && (

                    <View
                        style={
                            sucessoEnvio
                                ? estilos.msgSucessView
                                : estilos.msgErrorView
                        }
                    >

                        <Text
                            style={
                                sucessoEnvio
                                    ? estilos.msgSucessText
                                    : estilos.msgErrorText
                            }
                        >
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

    backgroundFundo: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },


    // ========================================================
    // IMAGEM
    // ========================================================

    imgTop: {
        height: 80,
        width: 80,
    },

    containerImg: {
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

    subTitle: {
        textAlign: 'center',

        color: Colors.textSecondary,

        fontSize: 14,

        fontFamily: 'PlusJakartaMedium',
    },


    // ========================================================
    // INPUT
    // ========================================================

    inputBloco: {
        flexDirection: 'row',
        alignItems: 'center',

        borderColor: Colors.border,
        borderWidth: 1,
        borderRadius: 15,

        width: '100%',
        height: 50,

        paddingHorizontal: 12,
    },

    input: {
        flex: 1,

        color: Colors.text,

        fontFamily: 'PlusJakartaExtraLight',
    },

    textInput: {
        color: Colors.text,

        fontFamily: 'PlusJakartaSemiBold',

        marginTop: 30,
        marginBottom: 8,

        fontSize: 12,
    },

    simboloInput: {
        width: 30,
    },


    // ========================================================
    // BOTÃO
    // ========================================================

    button: {
        backgroundColor: Colors.primary,

        width: '100%',

        justifyContent: 'center',

        height: 45,

        marginTop: 20,

        borderRadius: 15,
    },

    buttonPressed: {
        backgroundColor: Colors.primaryDark,
    },

    buttonText: {
        color: Colors.surface,

        fontFamily: 'PlusJakartaMedium',

        textAlign: 'center',

        fontSize: 13,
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

        marginTop: 25,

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
    // MENSAGEM DE ERRO
    // ========================================================

    msgErrorText: {
        color: Colors.error,

        fontFamily: 'PlusJakartaMedium',

        fontSize: 12,

        textAlign: 'center',
    },

    msgErrorView: {
        backgroundColor: Colors.error + '18',

        width: '100%',

        alignItems: 'center',
        justifyContent: 'center',

        marginTop: 10,

        padding: 10,

        borderRadius: 10,
    },


    // ========================================================
    // MENSAGEM DE SUCESSO
    // ========================================================

    msgSucessText: {
        color: Colors.success,

        fontFamily: 'PlusJakartaMedium',

        fontSize: 12,

        textAlign: 'center',
    },

    msgSucessView: {
        backgroundColor: Colors.success + '18',

        width: '100%',

        alignItems: 'center',
        justifyContent: 'center',

        marginTop: 10,

        padding: 10,

        borderRadius: 10,
    },

});