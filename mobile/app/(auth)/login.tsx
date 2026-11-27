// ============================================================
// IMPORTS
// ============================================================

import React, { useEffect, useMemo, useState } from 'react';

import {
    Image,
    Pressable,
    StyleSheet,
    Text,
    View,
    TextInput,
} from 'react-native';

import * as SecureStore from 'expo-secure-store';

import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFonts } from '@expo-google-fonts/poppins';
import { router, useLocalSearchParams } from 'expo-router';

import { useTheme } from '@/context/ThemeContext';

// ============================================================
// COMPONENTE
// ============================================================

export default function Login() {

    // ========================================================
    // THEME CONTEXT
    // ========================================================

    // O Login recebe a paleta diretamente do contexto global.
    // Não consulta mais o tema do dispositivo.
    // Não importa LightColors ou DarkColors diretamente.

    const {
        Colors,
        carregando,
    } = useTheme();

    // ========================================================
    // ESTILOS DINÂMICOS
    // ========================================================

    // Sempre que o ThemeContext alterar a paleta,
    // os estilos desta tela serão reconstruídos.

    const estilos = useMemo(
        () => styles(Colors),
        [Colors]
    );

    // ========================================================
    // ESTADOS
    // ========================================================

    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');

    const [mostrarSenha, setSenhaMostrar] = useState(false);

    const [mensagem, setMsg] = useState('');
    const [passarPag, setpassarPag] = useState<boolean | null>(null);

    // ========================================================
    // ESTADOS DO POPUP
    // ========================================================

    const [mensagemMostrar, setMensagemMostrar] = useState('');
    const [titleMostrar, setTitleMostrar] = useState('');
    const [sucessoMsg, setSucessoMsg] = useState(false);
    const [popUpMostrar, setPopUpMostrar] = useState(false);

    // ========================================================
    // PARÂMETROS DA ROTA
    // ========================================================

    const {
        mensagemErro,
        sucessoRedefinicao,
        sucessoCadastro,
        tokenLogin,
    } = useLocalSearchParams<{
        mensagemErro?: string;
        sucessoRedefinicao?: string;
        sucessoCadastro?: string;
        tokenLogin?: string;
    }>();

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
    // MENSAGENS DE RECUPERAÇÃO DE SENHA
    // ========================================================

    const formatMensagemErro = () => {

        if (!mensagemErro) {
            return;
        }

        setPopUpMostrar(true);

        if (
            mensagemErro === 'Token nao corresponde' ||
            mensagemErro === 'Token expirado'
        ) {

            setTitleMostrar(
                'Falha ao redefinir a senha.'
            );

            setMensagemMostrar(
                'O token é inválido ou foi expirado.'
            );

            setSucessoMsg(
                sucessoRedefinicao === 'true'
            );

        } else if (
            mensagemErro === 'Algo inesperado aconteceu'
        ) {

            setTitleMostrar(
                'Falha ao redefinir a senha.'
            );

            setMensagemMostrar(
                'Algo inesperado aconteceu...'
            );

            setSucessoMsg(
                sucessoRedefinicao === 'true'
            );
        }

    };

    // ========================================================
    // MENSAGEM DE REDEFINIÇÃO DE SENHA
    // ========================================================

    const mensagemRedefinicaoSenha = () => {

        if (!sucessoRedefinicao) {
            return;
        }

        setPopUpMostrar(true);

        setTitleMostrar('Tudo certo!');

        setMensagemMostrar(
            'Sua senha foi atualizada com sucesso. Você já pode fazer login com sua nova senha.'
        );

        setSucessoMsg(
            sucessoRedefinicao === 'true'
        );

    };

    // ========================================================
    // MENSAGEM DE CADASTRO
    // ========================================================

    const mensagemCadastroSucedido = () => {

        if (!sucessoCadastro) {
            return;
        }

        setPopUpMostrar(true);

        setTitleMostrar('Tudo certo!');

        setMensagemMostrar(
            'Sua conta já está ativa. Você já pode fazer login e controlar suas finanças!'
        );

        setSucessoMsg(
            sucessoCadastro === 'true'
        );

    };

    // ========================================================
    // TOKEN DE LOGIN
    // ========================================================

    const saveTokenLogin = async () => {

        // Só salva se o token for um texto com conteúdo.
        // Nulo, vazio ou lista de valores são ignorados.

        if (
            typeof tokenLogin !== 'string' ||
            tokenLogin.trim() === ''
        ) {
            return;
        }

        try {

            console.log('Token login criado no celular');

            await SecureStore.setItemAsync(
                'tokenLogin',
                tokenLogin
            );

        } catch (error) {

            console.log(
                'Erro ao salvar token:',
                error
            );

        }

    };

    // ========================================================
    // VALIDAR TOKEN SALVO
    // ========================================================

    const getTokenLogin = async () => {

        try {

            const token = await SecureStore.getItemAsync(
                'tokenLogin'
            );

            console.log('Token login tentando verificar');
            console.log(token);

            // Sem token válido, nada é enviado ao servidor.

            if (
                !token ||
                token.trim() === ''
            ) {
                return;
            }

            const response = await fetch(
                'http://192.168.15.6:8080/api/validarTokenLogin',
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json'
                    },

                    body: JSON.stringify({
                        token: token
                    })

                }
            );

            const resposta = await response.json();

            // Só aceita se o servidor respondeu exatamente true.

            const tokenValido = resposta?.tokenValido === true;

            console.log(tokenValido + ' token valido');

            if (tokenValido) {

                router.replace({
                    pathname: '../(tabs)',

                    params: {
                        token: token
                    },

                });

            }

        } catch (error) {

            console.log(
                'Erro ao validar token:',
                error
            );

        }

    };

    // ========================================================
    // USE EFFECT
    // ========================================================

    useEffect(() => {

        formatMensagemErro();

        mensagemRedefinicaoSenha();

        mensagemCadastroSucedido();

        saveTokenLogin();

        getTokenLogin();

    }, [
        mensagemErro,
        sucessoRedefinicao,
        sucessoCadastro,
        tokenLogin,
    ]);

    // ========================================================
    // FECHAR POPUP
    // ========================================================

    const fecharPopup = () => {

        setPopUpMostrar(false);

    };

    // ========================================================
    // LOGIN
    // ========================================================

    const handleLogin = async () => {

        // ----------------------------------------------------
        // VALIDAÇÃO ANTES DO ENVIO
        // Nada é enviado se algum campo estiver vazio.
        // ----------------------------------------------------

        const emailLimpo = (email ?? '').trim();
        const senhaLimpa = senha ?? '';

        if (
            emailLimpo === '' ||
            senhaLimpa === ''
        ) {

            setpassarPag(false);

            setMsg('Preencha o e-mail e a senha.');

            return;
        }

        // Limpa a mensagem de erro da tentativa anterior.

        setMsg('');

        try {

            const response = await fetch(
                'http://192.168.15.6:8080/api/login',
                {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json',
                    },

                    body: JSON.stringify({
                        email: emailLimpo,
                        senha: senhaLimpa,
                    }),

                }
            );

            const resultado = await response.json();

            // Se o servidor devolver algo vazio ou nulo,
            // tratamos como erro de conexão.

            if (!resultado) {

                throw new Error(
                    'Resposta vazia do servidor'
                );

            }

            setpassarPag(resultado.passarPag ?? false);

            // A mensagem nunca fica nula.

            setMsg(resultado.mensagem ?? '');

            console.log(
                resultado.passarPag +
                ' ' +
                resultado.perfilAtivo +
                ' variáveis'
            );

            if (
                resultado.passarPag === true &&
                resultado.perfilAtivo === true
            ) {

                router.push({
                    pathname: '/verificacaoUser',

                    params: {
                        email: emailLimpo,
                    },

                });

            } else if (
                resultado.passarPag === true &&
                resultado.perfilAtivo === false
            ) {

                router.push({
                    pathname: '/emailExiste',

                    params: {
                        email: emailLimpo,
                    },

                });

            }

        } catch (error) {

            setpassarPag(false);

            setMsg(
                'Não foi possível se conectar ao servidor'
            );

            console.log(error);

        }

    };

    // ========================================================
    // NAVEGAÇÃO
    // ========================================================

    const irRecuperacaoSenha = () => {

        router.push('/solicitarRedefinicao');

    };

    const irCadastro = () => {

        router.push('/cadastro');

    };

    // ========================================================
    // AGUARDAR CARREGAMENTO
    // ========================================================

    // Aguarda o ThemeContext recuperar a preferência salva
    // e as fontes terminarem de carregar.

    if (
        !fontsLoaded ||
        carregando
    ) {

        return null;

    }

    // ========================================================
    // TELA
    // ========================================================

    return (

        <LinearGradient
            colors={[
                Colors.primary,
                Colors.primaryDark
            ]}
            style={estilos.backgroundFundo}
        >

            {/* ==================================================
                POPUP
            ================================================== */}

            {!!mensagemMostrar && popUpMostrar && (

                <View
                    style={
                        sucessoMsg
                            ? estilos.divMsgCodeSucess
                            : estilos.divMsgCodeError
                    }
                >

                    <Pressable
                        style={estilos.btnFechar}
                        onPress={fecharPopup}
                    >

                        <Ionicons
                            name="close"
                            size={18}
                            style={estilos.simbolBtnFechar}
                        />

                    </Pressable>

                    <Image
                        style={estilos.imgMsgCode}
                        source={
                            sucessoMsg
                                ? require('../../assets/images/corretoSimbol.png')
                                : require('../../assets/images/erro.png')
                        }
                    />

                    <View style={estilos.linhaVertical} />

                    <View style={estilos.divMsgCodeInterno}>

                        <Text style={estilos.titleMsgCode}>
                            {titleMostrar}
                        </Text>

                        <Text style={estilos.subTitleMsgCode}>
                            {mensagemMostrar}
                        </Text>

                    </View>

                </View>

            )}

            {/* ==================================================
                CARD PRINCIPAL
            ================================================== */}

            <View style={estilos.divPrincipal}>

                <Text style={estilos.title}>
                    Bem-vindo!
                </Text>

                <Text style={estilos.subTitle}>
                    Faça login para acessar sua conta.
                </Text>

                <View style={estilos.loginContent}>

                    {/* ==================================================
                        E-MAIL
                    ================================================== */}

                    <Text style={estilos.textInput}>
                        E-mail
                    </Text>

                    <View style={estilos.inputBloco}>

                        <Ionicons
                            style={estilos.simboloInput}
                            name="mail-outline"
                            size={22}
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
                        SENHA
                    ================================================== */}

                    <View style={estilos.AlinhaSenhaText}>

                        <Text style={estilos.textInput}>
                            Senha
                        </Text>

                        <Pressable
                            onPress={irRecuperacaoSenha}
                        >

                            <Text style={estilos.textEsqueceuSenha}>
                                Esqueceu sua senha?
                            </Text>

                        </Pressable>

                    </View>

                    <View style={estilos.inputBloco}>

                        <Ionicons
                            style={estilos.simboloInput}
                            name="lock-closed-outline"
                            size={22}
                        />

                        <TextInput
                            style={estilos.input}
                            secureTextEntry={!mostrarSenha}
                            placeholder="Sua Senha"
                            placeholderTextColor={Colors.textSecondary}
                            value={senha}
                            onChangeText={setSenha}
                        />

                        <Pressable
                            onPress={() =>
                                setSenhaMostrar(!mostrarSenha)
                            }
                        >

                            <Ionicons
                                style={estilos.buttonEye}
                                name={
                                    mostrarSenha
                                        ? 'eye-off-outline'
                                        : 'eye-outline'
                                }
                                size={22}
                            />

                        </Pressable>

                    </View>

                    {/* ==================================================
                        ERRO
                    ================================================== */}

                    {!!mensagem && (

                        <View style={estilos.msgErrorView}>

                            <Text style={estilos.msgError}>
                                {mensagem}
                            </Text>

                        </View>

                    )}

                    {/* ==================================================
                        BOTÃO LOGIN
                    ================================================== */}

                    <Pressable
                        style={({ pressed }) => [
                            estilos.button,
                            pressed && estilos.buttonPressed
                        ]}
                        onPress={handleLogin}
                    >

                        <Text style={estilos.buttonText}>
                            Entrar
                        </Text>

                    </Pressable>

                    {/* ==================================================
                        GOOGLE
                    ================================================== */}

                    <View style={estilos.OrganizaBloco}>

                        <View style={estilos.line} />

                        <Text style={estilos.TextLine}>
                            ou continue com
                        </Text>

                        <View style={estilos.line} />

                    </View>

                    <Pressable style={estilos.buttonGoogle}>

                        <Image
                            style={estilos.imgGoolge}
                            source={require('../../assets/images/google.png')}
                        />

                        <Text style={estilos.buttonTextGoogle}>
                            Entrar com Google
                        </Text>

                    </Pressable>

                    {/* ==================================================
                        CADASTRO
                    ================================================== */}

                    <View style={estilos.OrganizaBlocoCads}>

                        <Text style={estilos.TextLine}>
                            Não tem uma conta?
                        </Text>

                        <Pressable onPress={irCadastro}>

                            <Text style={estilos.TextLine1}>
                                Cadastre-se
                            </Text>

                        </Pressable>

                    </View>

                </View>

            </View>

            {/* ==================================================
                TEXTO INFERIOR
            ================================================== */}

            <View style={estilos.textBottomDiv}>

                <Ionicons
                    name="shield"
                    style={estilos.iconBottom}
                />

                <Text style={estilos.textBottom}>
                    Seus dados estão seguros conosco
                </Text>

            </View>

        </LinearGradient>

    );

}

// ============================================================
// ESTILOS DINÂMICOS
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
    // CARD
    // ========================================================

    divPrincipal: {
        backgroundColor: Colors.background,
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
    // TÍTULOS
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
    // INPUTS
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
        backgroundColor: Colors.surface,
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
        color: Colors.textSecondary,
    },

    buttonEye: {
        width: 30,
        color: Colors.textSecondary,
    },

    // ========================================================
    // SENHA
    // ========================================================

    AlinhaSenhaText: {
        flexDirection: 'row',
        width: '100%',
        justifyContent: 'space-between',
        alignItems: 'center',
    },

    textEsqueceuSenha: {
        alignSelf: 'flex-end',
        fontSize: 10,
        marginTop: 15,
        marginBottom: 8,
        color: Colors.primary,
        fontFamily: 'PlusJakartaSemiBold',
    },

    // ========================================================
    // BOTÃO
    // ========================================================

    button: {
        backgroundColor: Colors.primary,
        width: '100%',
        justifyContent: 'center',
        height: 45,
        marginTop: 10,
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
    // GOOGLE
    // ========================================================

    buttonGoogle: {
        flexDirection: 'row',
        backgroundColor: Colors.surface,
        width: '100%',
        justifyContent: 'center',
        alignItems: 'center',
        height: 45,
        marginTop: 10,
        borderRadius: 15,
        gap: 10,
        borderWidth: 1,
        borderColor: Colors.border,
    },

    buttonTextGoogle: {
        color: Colors.text,
        fontFamily: 'PlusJakartaMedium',
        fontSize: 13,
    },

    imgGoolge: {
        width: 20,
        height: 20,
    },

    // ========================================================
    // DIVISORES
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

    TextLine: {
        color: Colors.textSecondary,
        marginHorizontal: 5,
        fontFamily: 'PlusJakartaMedium',
        marginTop: 5,
    },

    // ========================================================
    // CADASTRO
    // ========================================================

    OrganizaBlocoCads: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 5,
        marginTop: 10,
    },

    TextLine1: {
        color: Colors.primary,
        fontFamily: 'PlusJakartaMedium',
        marginTop: 5,
    },

    // ========================================================
    // ERRO
    // ========================================================

    msgError: {
        color: Colors.error,
    },

    msgErrorView: {
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.error,
        width: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 10,
        padding: 10,
        borderRadius: 10,
    },

    // ========================================================
    // POPUP
    // ========================================================

    divMsgCodeSucess: {
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.success,
        marginBottom: 20,
        padding: 10,
        width: '80%',
        borderRadius: 10,
        flexDirection: 'row',
        alignItems: 'center',
        boxShadow: '0px 1px 10px rgba(0, 0, 0, 0.35)',
    },

    divMsgCodeError: {
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.error,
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

    divMsgCodeInterno: {
        width: '80%',
    },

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

    btnFechar: {
        position: 'absolute',
        right: 5,
        top: 5,
    },

    simbolBtnFechar: {
        color: Colors.textSecondary,
    },

    // ========================================================
    // RODAPÉ
    // ========================================================

    textBottomDiv: {
        position: 'absolute',
        bottom: 60,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
    },

    textBottom: {
        color: Colors.surface,
        fontFamily: 'PlusJakartaExtraLignItalic',
        textShadowColor: 'rgb(0, 0, 0)',
        textShadowOffset: {
            width: 1,
            height: 1,
        },
        textShadowRadius: 3,
    },

    iconBottom: {
        color: Colors.surface,
        marginHorizontal: 5,
    },

});
