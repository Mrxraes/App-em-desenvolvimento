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
import { router, useLocalSearchParams } from 'expo-router';

import { useTheme } from '@/context/ThemeContext';


// ============================================================
// COMPONENTE
// ============================================================

export default function RedefinirSenha() {

    // ========================================================
    // TEMA
    // ========================================================

    const { Colors } = useTheme();

    const estilos = useMemo(() => styles(Colors), [Colors]);


    // ========================================================
    // ESTADOS
    // ========================================================

    const [senha1, setSenha1] = useState('');
    const [senha2, setSenha2] = useState('');

    const [mostrarSenha1, setSenhaMostrar1] = useState(false);
    const [mostrarSenha2, setSenhaMostrar2] = useState(false);

    const [mensagem, setMensagem] = useState('');
    const [sucesso, setSucesso] = useState<boolean | null>(null);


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
    // AGUARDAR FONTES
    // ========================================================

    if (!fontsLoaded) {
        return null;
    }


    // ========================================================
    // REDEFINIR SENHA
    // ========================================================

    const redefinirSenha = async () => {

        try {

            const response = await fetch(
                `http://192.168.15.6:8080/api/redefinirSenha?token=${encodeURIComponent(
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
                    ÍCONE
                ================================================== */}

                <View style={estilos.centralizarImage}>

                    <Image
                        style={estilos.logoImage}
                        source={require(
                            '../../assets/images/redefinirSenha.png'
                        )}
                    />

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


                    <View style={estilos.inputBloco}>

                        <Ionicons
                            style={estilos.simboloInput}
                            name="lock-closed-outline"
                            size={22}
                            color={Colors.textSecondary}
                        />


                        <TextInput
                            style={estilos.input}
                            secureTextEntry={!mostrarSenha1}
                            placeholder="Digite sua nova senha"
                            placeholderTextColor={Colors.textSecondary}
                            value={senha1}
                            onChangeText={setSenha1}
                        />


                        <Pressable
                            onPress={() =>
                                setSenhaMostrar1(!mostrarSenha1)
                            }
                        >

                            <Ionicons
                                style={estilos.buttonEye}
                                name={
                                    mostrarSenha1
                                        ? 'eye-outline'
                                        : 'eye-off-outline'
                                }
                                size={22}
                                color={Colors.textSecondary}
                            />

                        </Pressable>

                    </View>


                    {/* ==================================================
                        CONFIRMAR SENHA
                    ================================================== */}

                    <Text style={estilos.textInput}>
                        Confirmar nova senha
                    </Text>


                    <View style={estilos.inputBloco}>

                        <Ionicons
                            style={estilos.simboloInput}
                            name="lock-closed-outline"
                            size={22}
                            color={Colors.textSecondary}
                        />


                        <TextInput
                            style={estilos.input}
                            secureTextEntry={!mostrarSenha2}
                            placeholder="Confirme sua nova senha"
                            placeholderTextColor={Colors.textSecondary}
                            value={senha2}
                            onChangeText={setSenha2}
                        />


                        <Pressable
                            onPress={() =>
                                setSenhaMostrar2(!mostrarSenha2)
                            }
                        >

                            <Ionicons
                                style={estilos.buttonEye}
                                name={
                                    mostrarSenha2
                                        ? 'eye-outline'
                                        : 'eye-off-outline'
                                }
                                size={22}
                                color={Colors.textSecondary}
                            />

                        </Pressable>

                    </View>


                    {/* ==================================================
                        REGRAS DA SENHA
                    ================================================== */}

                    <View style={estilos.divRegraSenha}>


                        {/* 8 A 64 CARACTERES */}

                        <View style={estilos.listRegrasSenha}>

                            <Image
                                source={require(
                                    '../../assets/images/correct.png'
                                )}
                                style={estilos.correctImg}
                            />

                            <Text style={estilos.textRegrasSenha}>
                                Mínimo de 8 caracteres e máximo de 64.
                            </Text>

                        </View>


                        {/* MAIÚSCULA */}

                        <View style={estilos.listRegrasSenha}>

                            <Image
                                source={require(
                                    '../../assets/images/correct.png'
                                )}
                                style={estilos.correctImg}
                            />

                            <Text style={estilos.textRegrasSenha}>
                                Pelo menos uma letra maiúscula.
                            </Text>

                        </View>


                        {/* MINÚSCULA */}

                        <View style={estilos.listRegrasSenha}>

                            <Image
                                source={require(
                                    '../../assets/images/correct.png'
                                )}
                                style={estilos.correctImg}
                            />

                            <Text style={estilos.textRegrasSenha}>
                                Pelo menos uma letra minúscula.
                            </Text>

                        </View>


                        {/* NÚMERO */}

                        <View style={estilos.listRegrasSenha}>

                            <Image
                                source={require(
                                    '../../assets/images/correct.png'
                                )}
                                style={estilos.correctImg}
                            />

                            <Text style={estilos.textRegrasSenha}>
                                Pelo menos um número.
                            </Text>

                        </View>


                        {/* ==================================================
                            MENSAGEM DE ERRO
                        ================================================== */}

                        {mensagem && !sucesso && (

                            <View style={estilos.listRegrasSenha}>

                                <Image
                                    source={require(
                                        '../../assets/images/alert.png'
                                    )}
                                    style={estilos.alertImg}
                                />

                                <Text style={estilos.textAlertSenha}>
                                    {mensagem}
                                </Text>

                            </View>

                        )}

                    </View>


                    {/* ==================================================
                        BOTÃO REDEFINIR
                    ================================================== */}

                    <Pressable
                        style={({ pressed }) => [
                            estilos.button,
                            pressed && estilos.buttonPressed,
                        ]}
                        onPress={redefinirSenha}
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

    loginContent: {
        width: '100%',
        alignItems: 'flex-start',
        paddingTop: 10,
    },


    // ========================================================
    // ÍCONE
    // ========================================================

    centralizarImage: {
        justifyContent: 'center',
        alignItems: 'center',
    },

    logoImage: {
        width: 80,
        height: 80,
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

    textInput: {
        fontFamily: 'PlusJakartaSemiBold',

        color: Colors.text,

        marginTop: 15,
        marginBottom: 8,

        fontSize: 12,
    },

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

    simboloInput: {
        width: 30,
    },

    buttonEye: {
        width: 30,
    },


    // ========================================================
    // REGRAS DA SENHA
    // ========================================================

    divRegraSenha: {
        marginTop: 20,

        width: '90%',
    },

    listRegrasSenha: {
        marginTop: -15,

        flexDirection: 'row',

        alignItems: 'center',
        justifyContent: 'flex-start',
    },

    correctImg: {
        width: 40,
        height: 40,
    },

    textRegrasSenha: {
        color: Colors.textSecondary,

        fontFamily: 'PlusJakartaMedium',

        fontSize: 10,
    },

    alertImg: {
        width: 20,
        height: 20,

        margin: 10,
    },

    textAlertSenha: {
        color: Colors.error,

        fontFamily: 'PlusJakartaMedium',

        fontSize: 10,
    },


    // ========================================================
    // BOTÃO
    // ========================================================

    button: {
        backgroundColor: Colors.primary,

        width: '100%',
        height: 45,

        justifyContent: 'center',

        marginTop: 5,
        marginBottom: 5,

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
    // DIVISOR
    // ========================================================

    OrganizaBloco: {
        width: '100%',

        flexDirection: 'row',

        justifyContent: 'center',
        alignItems: 'center',

        gap: 5,

        marginTop: 5,
        marginBottom: 5,
    },

    line: {
        marginTop: 10,

        height: 1,

        flex: 1,

        backgroundColor: Colors.border,
    },


    // ========================================================
    // VOLTAR PARA LOGIN
    // ========================================================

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

    voltarLoginButtonPressed: {},

    voltarLoginText: {
        color: Colors.primary,
    },

    voltarLoginTextPressed: {
        color: Colors.primaryDark,

        textDecorationLine: 'underline',
    },

});