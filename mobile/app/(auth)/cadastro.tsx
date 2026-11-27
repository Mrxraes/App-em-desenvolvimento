// ============================================================
// IMPORTS
// ============================================================

import React, { useMemo, useState } from 'react';

import {
    Image,
    Pressable,
    StyleSheet,
    Text,
    View,
    TextInput,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';

import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useFonts } from '@expo-google-fonts/poppins';

import { useTheme } from '@/context/ThemeContext';


// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================

export default function Cadastro() {

    // ========================================================
    // TEMA
    // ========================================================

    const { Colors } = useTheme();

    const estilos = useMemo(() => styles(Colors), [Colors]);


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

        try {

            const response = await fetch(
                'http://192.168.15.6:8080/api/cadastro',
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

        }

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

        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'position' : 'height'}
        >

            <ScrollView
                keyboardShouldPersistTaps="handled"
            >

                <LinearGradient
                    colors={[Colors.primary, Colors.primaryDark]}
                    style={estilos.background}
                >

                    {/* ==================================================
                        CARD PRINCIPAL
                    ================================================== */}

                    <View style={estilos.card}>


                        {/* ==================================================
                            IMAGEM
                        ================================================== */}

                        <View style={estilos.centralizarImage}>

                            <Image
                                style={estilos.logoImage}
                                source={require('../../assets/images/redefinirSenha.png')}
                            />

                        </View>


                        {/* ==================================================
                            TÍTULO
                        ================================================== */}

                        <Text style={estilos.title}>
                            Criar sua conta
                        </Text>

                        <Text style={estilos.subTitle}>
                            Preencha os dados abaixo para começar
                        </Text>


                        {/* ==================================================
                            NOME
                        ================================================== */}

                        <Text style={estilos.label}>
                            Nome
                        </Text>

                        <View
                            style={
                                nomeBoo
                                    ? estilos.inputContainer
                                    : estilos.inputContainerError
                            }
                        >

                            <Ionicons
                                name="person-outline"
                                size={22}
                                color={Colors.textSecondary}
                                style={estilos.icon}
                            />

                            <TextInput
                                style={estilos.input}
                                placeholder="Digite seu primeiro nome"
                                placeholderTextColor={Colors.textSecondary}
                                value={nome}
                                onChangeText={setNome}
                            />

                        </View>

                        {!nomeBoo && nomeMsg && (

                            <View style={estilos.containerError}>

                                <Image
                                    style={estilos.imagesError}
                                    source={require('../../assets/images/alert.png')}
                                />

                                <Text style={estilos.textError}>
                                    {nomeMsg}
                                </Text>

                            </View>

                        )}


                        {/* ==================================================
                            SOBRENOME
                        ================================================== */}

                        <Text style={estilos.label}>
                            Sobrenome
                        </Text>

                        <View
                            style={
                                sobrenomeBoo
                                    ? estilos.inputContainer
                                    : estilos.inputContainerError
                            }
                        >

                            <Ionicons
                                name="id-card-outline"
                                size={22}
                                color={Colors.textSecondary}
                                style={estilos.icon}
                            />

                            <TextInput
                                style={estilos.input}
                                placeholder="Digite seu sobrenome"
                                placeholderTextColor={Colors.textSecondary}
                                value={sobrenome}
                                onChangeText={setSobrenome}
                            />

                        </View>

                        {!sobrenomeBoo && sobrenomeMsg && (

                            <View style={estilos.containerError}>

                                <Image
                                    style={estilos.imagesError}
                                    source={require('../../assets/images/alert.png')}
                                />

                                <Text style={estilos.textError}>
                                    {sobrenomeMsg}
                                </Text>

                            </View>

                        )}


                        {/* ==================================================
                            E-MAIL
                        ================================================== */}

                        <Text style={estilos.label}>
                            E-mail
                        </Text>

                        <View
                            style={
                                emailBoo
                                    ? estilos.inputContainer
                                    : estilos.inputContainerError
                            }
                        >

                            <Ionicons
                                name="mail-outline"
                                size={22}
                                color={Colors.textSecondary}
                                style={estilos.icon}
                            />

                            <TextInput
                                style={estilos.input}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                placeholder="Digite seu e-mail"
                                placeholderTextColor={Colors.textSecondary}
                                value={email}
                                onChangeText={setEmail}
                            />

                        </View>

                        {!emailBoo && emailMsg && (

                            <View style={estilos.containerError}>

                                <Image
                                    style={estilos.imagesError}
                                    source={require('../../assets/images/alert.png')}
                                />

                                <Text style={estilos.textError}>
                                    {emailMsg}
                                </Text>

                            </View>

                        )}


                        {/* ==================================================
                            SALÁRIO
                        ================================================== */}

                        <Text style={estilos.label}>
                            Salário (opcional)
                        </Text>

                        <View
                            style={
                                salarioBoo
                                    ? estilos.inputContainer
                                    : estilos.inputContainerError
                            }
                        >

                            <Ionicons
                                name="cash-outline"
                                size={22}
                                color={Colors.textSecondary}
                                style={estilos.icon}
                            />

                            <TextInput
                                style={estilos.input}
                                keyboardType="phone-pad"
                                placeholder="Digite seu salário"
                                placeholderTextColor={Colors.textSecondary}
                                value={salario}
                                onChangeText={setSalario}
                            />

                        </View>

                        {!salarioBoo && salarioMsg && (

                            <View style={estilos.containerError}>

                                <Image
                                    style={estilos.imagesError}
                                    source={require('../../assets/images/alert.png')}
                                />

                                <Text style={estilos.textError}>
                                    {salarioMsg}
                                </Text>

                            </View>

                        )}


                        {/* ==================================================
                            DATA DE NASCIMENTO
                        ================================================== */}

                        <Text style={estilos.label}>
                            Data de Nascimento
                        </Text>

                        <View
                            style={
                                dataNascimentoBoo
                                    ? estilos.inputContainer
                                    : estilos.inputContainerError
                            }
                        >

                            <Ionicons
                                name="calendar-outline"
                                size={22}
                                color={Colors.textSecondary}
                                style={estilos.icon}
                            />

                            <TextInput
                                style={estilos.input}
                                maxLength={10}
                                placeholder="DD/MM/AAAA"
                                placeholderTextColor={Colors.textSecondary}
                                keyboardType="numeric"
                                value={dataNascimento}
                                onChangeText={(texto) => {
                                    setDataNascimento(formatarData(texto));
                                }}
                            />

                        </View>

                        {!dataNascimentoBoo && dataNascimentoMsg && (

                            <View style={estilos.containerError}>

                                <Image
                                    style={estilos.imagesError}
                                    source={require('../../assets/images/alert.png')}
                                />

                                <Text style={estilos.textError}>
                                    {dataNascimentoMsg}
                                </Text>

                            </View>

                        )}


                        {/* ==================================================
                            SENHA
                        ================================================== */}

                        <Text style={estilos.label}>
                            Senha
                        </Text>

                        <View
                            style={
                                senhaBoo
                                    ? estilos.inputContainer
                                    : estilos.inputContainerError
                            }
                        >

                            <Ionicons
                                name="lock-closed-outline"
                                size={22}
                                color={Colors.textSecondary}
                                style={estilos.icon}
                            />

                            <TextInput
                                style={estilos.input}
                                secureTextEntry={!mostrarSenha}
                                placeholder="Digite sua senha"
                                placeholderTextColor={Colors.textSecondary}
                                value={senha}
                                onChangeText={setSenha}
                            />

                            <Pressable
                                onPress={() => setMostrarSenha(!mostrarSenha)}
                            >

                                <Ionicons
                                    name={
                                        mostrarSenha
                                            ? 'eye-off-outline'
                                            : 'eye-outline'
                                    }
                                    size={22}
                                    color={Colors.textSecondary}
                                />

                            </Pressable>

                        </View>


                        {/* ==================================================
                            CONFIRMAR SENHA
                        ================================================== */}

                        <Text style={estilos.label}>
                            Confirmar senha
                        </Text>

                        <View
                            style={
                                confirmarSenhaBoo
                                    ? estilos.inputContainer
                                    : estilos.inputContainerError
                            }
                        >

                            <Ionicons
                                name="lock-closed-outline"
                                size={22}
                                color={Colors.textSecondary}
                                style={estilos.icon}
                            />

                            <TextInput
                                style={estilos.input}
                                secureTextEntry={!mostrarConfirmarSenha}
                                placeholder="Confirme sua senha"
                                placeholderTextColor={Colors.textSecondary}
                                value={confirmarSenha}
                                onChangeText={setConfirmarSenha}
                            />

                            <Pressable
                                onPress={() =>
                                    setMostrarConfirmarSenha(!mostrarConfirmarSenha)
                                }
                            >

                                <Ionicons
                                    name={
                                        mostrarConfirmarSenha
                                            ? 'eye-off-outline'
                                            : 'eye-outline'
                                    }
                                    size={22}
                                    color={Colors.textSecondary}
                                />

                            </Pressable>

                        </View>

                        {!confirmarSenhaBoo && senhaConfirmMsg && (

                            <View style={estilos.containerError}>

                                <Image
                                    style={estilos.imagesError}
                                    source={require('../../assets/images/alert.png')}
                                />

                                <Text style={estilos.textError}>
                                    {senhaConfirmMsg}
                                </Text>

                            </View>

                        )}

                        {!senhaBoo && senhaMsg && (

                            <View style={estilos.containerError}>

                                <Image
                                    style={estilos.imagesError}
                                    source={require('../../assets/images/alert.png')}
                                />

                                <Text style={estilos.textError}>
                                    {senhaMsg}
                                </Text>

                            </View>

                        )}


                        {/* ==================================================
                            BOTÃO CADASTRAR
                        ================================================== */}

                        <Pressable
                            style={({ pressed }) => [
                                estilos.button,
                                pressed && estilos.buttonPress,
                            ]}
                            onPress={handleCadastro}
                        >

                            <Text style={estilos.buttonText}>
                                Cadastrar
                            </Text>

                        </Pressable>


                        {/* ==================================================
                            VOLTAR PARA LOGIN
                        ================================================== */}

                        <View style={estilos.loginContainer}>

                            <Text style={estilos.textSecondary}>
                                Já tem uma conta?
                            </Text>

                            <Pressable
                                onPress={() => router.push('/login')}
                            >

                                <Text style={estilos.loginText}>
                                    Voltar para o login
                                </Text>

                            </Pressable>

                        </View>

                    </View>

                </LinearGradient>

            </ScrollView>

        </KeyboardAvoidingView>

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
    // CARD
    // ========================================================

    card: {
        marginBottom: 50,
        marginTop: 50,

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

        marginTop: 5,
        marginBottom: 10,
    },


    // ========================================================
    // LABEL
    // ========================================================

    label: {
        fontFamily: 'PlusJakartaSemiBold',

        marginTop: 15,
        marginBottom: 8,

        fontSize: 12,

        color: Colors.text,
    },


    // ========================================================
    // INPUTS
    // ========================================================

    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',

        borderColor: Colors.border,
        borderWidth: 1,
        borderRadius: 15,

        backgroundColor: Colors.background,

        width: '100%',
        height: 50,

        paddingHorizontal: 12,
    },

    inputContainerError: {
        flexDirection: 'row',
        alignItems: 'center',

        borderColor: Colors.error,
        borderWidth: 1,
        borderRadius: 15,

        backgroundColor: Colors.background,

        width: '100%',
        height: 50,

        paddingHorizontal: 12,
    },

    icon: {
        width: 30,
    },

    input: {
        flex: 1,

        fontFamily: 'PlusJakartaExtraLight',

        color: Colors.text,
    },


    // ========================================================
    // MENSAGENS DE ERRO
    // ========================================================

    containerError: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',

        marginTop: 10,
        marginLeft: 5,
    },

    imagesError: {
        width: 20,
        height: 20,
    },

    textError: {
        marginHorizontal: 5,

        fontFamily: 'PlusJakartaMedium',

        color: Colors.error,
    },


    // ========================================================
    // BOTÃO
    // ========================================================

    button: {
        backgroundColor: Colors.primary,

        width: '100%',
        height: 45,

        justifyContent: 'center',

        marginTop: 20,

        borderRadius: 15,
    },

    buttonPress: {
        backgroundColor: Colors.primaryDark,
    },

    buttonText: {
        color: Colors.surface,

        fontFamily: 'PlusJakartaMedium',

        textAlign: 'center',

        fontSize: 13,
    },


    // ========================================================
    // LOGIN
    // ========================================================

    loginContainer: {
        width: '100%',

        flexDirection: 'row',

        justifyContent: 'center',
        alignItems: 'center',

        gap: 5,

        marginTop: 15,
    },

    textSecondary: {
        color: Colors.textSecondary,

        fontFamily: 'PlusJakartaMedium',

        fontSize: 12,
    },

    loginText: {
        color: Colors.primary,

        fontFamily: 'PlusJakartaMedium',

        fontSize: 12,
    },


    // ========================================================
    // IMAGEM
    // ========================================================

    centralizarImage: {
        justifyContent: 'center',
        alignItems: 'center',
    },

    logoImage: {
        width: 80,
        height: 80,
    },

});