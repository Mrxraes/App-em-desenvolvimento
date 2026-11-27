import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import {
    Alert,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

import * as SecureStore from 'expo-secure-store';

import { LightColors, DarkColors } from '@/constants/Colors';
import { useTheme } from '../../context/ThemeContext';

// =====================================================
// COMPONENTE PRINCIPAL
// =====================================================

export default function Configuracoes() {

    // =====================================================
    // THEME CONTEXT
    // =====================================================

    const contextoTema = useTheme();

    // Paleta atual recebida do ThemeContext.
    const Colors = contextoTema?.Colors ?? DarkColors;

    // Tema atual recebido do ThemeContext.
    const tema: 'claro' | 'escuro' =
        contextoTema?.tema === 'claro' ||
        contextoTema?.tema === 'escuro'
            ? contextoTema.tema
            : 'escuro';

    // Função que envia o novo tema ao contexto.
    const setTema = contextoTema.setTema;

    // Verifica se o carregamento inicial terminou.
    const carregando = contextoTema.carregando;

    // Atualiza os estilos quando a paleta mudar.
    const styles = useMemo(
        () => criarStyles(Colors),
        [Colors]
    );

    // =====================================================
    // ESTADOS DO POP-UP DE APARÊNCIA
    // =====================================================

    // Controla se o pop-up está aberto ou fechado.
    const [modalAparencia, setModalAparencia] = useState(false);

    // Guarda a opção tocada pelo usuário, ainda sem confirmar.
    const [temaSelecionado, setTemaSelecionado] =
        useState<'claro' | 'escuro'>(tema);

    // =====================================================
    // SAIR DA CONTA
    // =====================================================

    const sairDaConta = () => {

        Alert.alert(
            'Sair da conta',
            'Tem certeza de que deseja sair da sua conta?',
            [
                {
                    text: 'Cancelar',
                    style: 'cancel',
                },
                {
                    text: 'Sair',
                    style: 'destructive',

                    onPress: async () => {

                        try {

                            await SecureStore.deleteItemAsync(
                                'tokenLogin'
                            );

                            router.replace('/(auth)/login');

                        } catch (error) {

                            Alert.alert(
                                'Erro',
                                'Não foi possível sair da sua conta.'
                            );

                        }
                    },
                },
            ]
        );
    };

    // =====================================================
    // ALTERAR TEMA
    // =====================================================

    const alterarTema = async (
        novoTema: 'claro' | 'escuro'
    ) => {

        try {

            // ENVIO DO PARÂMETRO AO THEME CONTEXT.
            //
            // Exemplo:
            // setTema('claro')
            // setTema('escuro')

            await setTema(novoTema);

            // Não é necessário recarregar a página.
            // O próprio React atualiza os componentes
            // que utilizam o ThemeContext.

        } catch (error) {

            Alert.alert(
                'Erro',
                'Não foi possível alterar o tema do aplicativo.'
            );

        }
    };

    // =====================================================
    // ABRIR POP-UP DE APARÊNCIA
    // =====================================================

    const abrirAparencia = () => {

        // Evita alterações durante o carregamento inicial.
        if (carregando) {

            Alert.alert(
                'Aguarde',
                'Estamos carregando as preferências do aplicativo.'
            );

            return;
        }

        // Abre o pop-up já marcado com o tema atual.
        setTemaSelecionado(tema);
        setModalAparencia(true);
    };

    // =====================================================
    // CONFIRMAR APARÊNCIA
    // =====================================================

    const confirmarAparencia = async () => {

        setModalAparencia(false);

        // Só envia ao contexto se o tema escolhido
        // for diferente do tema atual.
        if (temaSelecionado !== tema) {

            await alterarTema(temaSelecionado);

        }
    };

    // =====================================================
    // SOBRE
    // =====================================================

    const abrirSobre = () => {

        Alert.alert(
            'MyFinances',
            'Aplicativo de gerenciamento financeiro pessoal.'
        );

    };

    // =====================================================
    // COMPONENTES VISUAIS
    // =====================================================

    const TituloSecao = ({
        titulo,
    }: {
        titulo: string;
    }) => (

        <Text style={styles.tituloSecao}>
            {titulo}
        </Text>

    );

    const ItemConfiguracao = ({
        icone,
        titulo,
        descricao,
        onPress,
        valor,
        ultimo = false,
    }: {
        icone: keyof typeof Ionicons.glyphMap;
        titulo: string;
        descricao?: string;
        onPress: () => void;
        valor?: string;
        ultimo?: boolean;
    }) => (

        <TouchableOpacity
            style={[
                styles.itemConfiguracao,
                ultimo && styles.itemUltimo,
            ]}
            activeOpacity={0.7}
            onPress={onPress}
        >

            <View style={styles.iconeContainer}>

                <Ionicons
                    name={icone}
                    size={21}
                    color={Colors.primary}
                />

            </View>

            <View style={styles.itemTextoContainer}>

                <Text style={styles.itemTitulo}>
                    {titulo}
                </Text>

                {descricao && (

                    <Text style={styles.itemDescricao}>
                        {descricao}
                    </Text>

                )}

            </View>

            {valor && (

                <Text style={styles.itemValor}>
                    {valor}
                </Text>

            )}

            <Ionicons
                name="chevron-forward"
                size={19}
                color={Colors.textSecondary}
            />

        </TouchableOpacity>

    );

    // =====================================================
    // COMPONENTE DE ALTERNÂNCIA
    // MANTIDO PARA FUTURAS CONFIGURAÇÕES
    // =====================================================

    /*
    const ItemAlternancia = ({
        icone,
        titulo,
        descricao,
        valor,
        alterar,
        ultimo = false,
    }: {
        icone: keyof typeof Ionicons.glyphMap;
        titulo: string;
        descricao?: string;
        valor: boolean;
        alterar: (valor: boolean) => void;
        ultimo?: boolean;
    }) => (

        <View
            style={[
                styles.itemConfiguracao,
                ultimo && styles.itemUltimo,
            ]}
        >

            <View style={styles.iconeContainer}>

                <Ionicons
                    name={icone}
                    size={21}
                    color={Colors.primary}
                />

            </View>

            <View style={styles.itemTextoContainer}>

                <Text style={styles.itemTitulo}>
                    {titulo}
                </Text>

                {descricao && (

                    <Text style={styles.itemDescricao}>
                        {descricao}
                    </Text>

                )}

            </View>

            <Switch
                value={valor}
                onValueChange={alterar}
                trackColor={{
                    false: Colors.border,
                    true: Colors.primary,
                }}
                thumbColor={Colors.surface}
            />

        </View>

    );
    */

    // =====================================================
    // NAVEGAÇÃO
    // =====================================================

    function ContaRoute() {

        router.push('../(dadosSecurity)/DadosPessoais');

    }

    // =====================================================
    // INTERFACE
    // =====================================================

    return (

        <View style={styles.container}>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >

                {/* CABEÇALHO */}

                <View style={styles.headerTop}>

                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => router.back()}
                        activeOpacity={0.7}
                    >

                        <Ionicons
                            name="arrow-back"
                            size={23}
                            color={Colors.text}
                        />

                    </TouchableOpacity>

                    <View style={styles.headerTitles}>

                        <Text style={styles.headerTextTitle}>
                            Configurações
                        </Text>

                        <Text style={styles.headerTextSubTitle}>
                            Personalize sua experiência no aplicativo.
                        </Text>

                    </View>

                </View>

                {/* CONTA */}

                <TouchableOpacity
                    style={styles.contaCard}
                    onPress={ContaRoute}
                >

                    <View style={styles.avatarContainer}>

                        <Ionicons
                            name="person"
                            size={29}
                            color={Colors.primary}
                        />

                    </View>

                    <View style={styles.contaTexto}>

                        <Text style={styles.contaTitulo}>
                            Minha conta
                        </Text>

                        <Text style={styles.contaDescricao}>
                            Gerencie seus dados e sua segurança.
                        </Text>

                    </View>

                    <Ionicons
                        name="settings-outline"
                        size={23}
                        color={Colors.primary}
                    />

                </TouchableOpacity>

                {/* PREFERÊNCIAS */}

                <TituloSecao titulo="Preferências do aplicativo" />

                <View style={styles.card}>

                    {/* APARÊNCIA */}

                    <ItemConfiguracao
                        icone="color-palette-outline"
                        titulo="Aparência"
                        descricao="Tema atual do aplicativo."
                        valor={
                            tema === 'claro'
                                ? 'Claro'
                                : 'Escuro'
                        }
                        onPress={abrirAparencia}
                        ultimo
                    />

                    {/*
                    =====================================================
                    NOTIFICAÇÕES — AGUARDANDO IMPLEMENTAÇÃO
                    =====================================================

                    <ItemAlternancia
                        icone="notifications-outline"
                        titulo="Notificações"
                        descricao="Receba notificações do aplicativo."
                        valor={notificacoes}
                        alterar={setNotificacoes}
                    />

                    =====================================================
                    MOEDA UTILIZADA — AGUARDANDO IMPLEMENTAÇÃO
                    =====================================================

                    <ItemConfiguracao
                        icone="cash-outline"
                        titulo="Moeda"
                        descricao="Moeda utilizada nos valores."
                        valor="Real (R$)"
                        onPress={() => abrirPreferencia('Moeda')}
                    />

                    =====================================================
                    PRIMEIRO DIA DA SEMANA — AGUARDANDO IMPLEMENTAÇÃO
                    =====================================================

                    <ItemConfiguracao
                        icone="calendar-outline"
                        titulo="Primeiro dia da semana"
                        descricao="Defina o início da sua semana."
                        valor="Segunda-feira"
                        onPress={() => abrirPreferencia('Primeiro dia da semana')}
                    />

                    =====================================================
                    FORMATO DE DATA — AGUARDANDO IMPLEMENTAÇÃO
                    =====================================================

                    <ItemConfiguracao
                        icone="today-outline"
                        titulo="Formato de data"
                        descricao="Escolha como as datas serão exibidas."
                        valor="DD/MM/AAAA"
                        onPress={() => abrirPreferencia('Formato de data')}
                        ultimo
                    />
                    */}

                </View>

                {/*
                =====================================================
                VISUALIZAÇÃO
                =====================================================

                <TituloSecao titulo="Visualização" />

                <View style={styles.card}>

                    <ItemAlternancia
                        icone="eye-outline"
                        titulo="Exibir valores"
                        descricao="Mostra ou oculta os valores financeiros."
                        valor={mostrarValores}
                        alterar={setMostrarValores}
                        ultimo
                    />

                </View>
                */}

                {/*
                =====================================================
                ACESSIBILIDADE
                =====================================================

                <TituloSecao titulo="Acessibilidade" />

                <View style={styles.card}>

                    <ItemAlternancia
                        icone="text-outline"
                        titulo="Aumentar fonte"
                        descricao="Facilita a leitura dos textos."
                        valor={aumentarFonte}
                        alterar={setAumentarFonte}
                    />

                    <ItemAlternancia
                        icone="contrast-outline"
                        titulo="Alto contraste"
                        descricao="Aumenta o contraste dos elementos."
                        valor={altoContraste}
                        alterar={setAltoContraste}
                    />

                    <ItemAlternancia
                        icone="flash-outline"
                        titulo="Reduzir animações"
                        descricao="Reduz os efeitos de movimento."
                        valor={reduzirAnimacoes}
                        alterar={setReduzirAnimacoes}
                        ultimo
                    />

                </View>
                */}

                {/* SOBRE O APLICATIVO */}

                <TituloSecao titulo="Sobre" />

                <View style={styles.card}>

                    <ItemConfiguracao
                        icone="information-circle-outline"
                        titulo="Sobre o MyFinances"
                        descricao="Informações sobre o aplicativo."
                        onPress={abrirSobre}
                    />

                    <View
                        style={[
                            styles.itemConfiguracao,
                            styles.itemUltimo,
                        ]}
                    >

                        <View style={styles.iconeContainer}>

                            <Ionicons
                                name="code-slash-outline"
                                size={21}
                                color={Colors.primary}
                            />

                        </View>

                        <View style={styles.itemTextoContainer}>

                            <Text style={styles.itemTitulo}>
                                Versão do aplicativo
                            </Text>

                            <Text style={styles.itemDescricao}>
                                MyFinances
                            </Text>

                        </View>

                        <Text style={styles.itemValor}>
                            1.0.0
                        </Text>

                    </View>

                </View>

                {/* SAIR DA CONTA */}

                <TouchableOpacity
                    style={styles.botaoSair}
                    onPress={sairDaConta}
                    activeOpacity={0.7}
                >

                    <Ionicons
                        name="log-out-outline"
                        size={21}
                        color={Colors.error}
                    />

                    <Text style={styles.textoBotaoSair}>
                        Sair da conta
                    </Text>

                </TouchableOpacity>

                <Text style={styles.rodape}>
                    MyFinances
                </Text>

            </ScrollView>

            {/* ===================================================== */}
            {/* POP-UP DE APARÊNCIA                                    */}
            {/* ===================================================== */}

            <Modal
                visible={modalAparencia}
                transparent
                animationType="fade"
                onRequestClose={() => setModalAparencia(false)}
            >

                {/* Fundo escurecido: tocar fora fecha o pop-up */}
                <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setModalAparencia(false)}
                >

                    {/* Caixa do pop-up: activeOpacity={1} evita fechar ao tocar dentro dela */}
                    <TouchableOpacity
                        style={styles.modalCard}
                        activeOpacity={1}
                    >

                        <View style={styles.modalIconeContainer}>

                            <Ionicons
                                name="color-palette-outline"
                                size={26}
                                color={Colors.primary}
                            />

                        </View>

                        <Text style={styles.modalTitulo}>
                            Aparência
                        </Text>

                        <Text style={styles.modalDescricao}>
                            Escolha a paleta de cores do aplicativo.
                        </Text>

                        {/* OPÇÕES */}

                        <View style={styles.opcoesContainer}>

                            {(['claro', 'escuro'] as const).map((opcao) => {

                                const selecionado =
                                    temaSelecionado === opcao;

                                return (

                                    <TouchableOpacity
                                        key={opcao}
                                        style={[
                                            styles.opcaoTema,
                                            selecionado &&
                                                styles.opcaoTemaSelecionada,
                                        ]}
                                        activeOpacity={0.7}
                                        onPress={() =>
                                            setTemaSelecionado(opcao)
                                        }
                                    >

                                        <Ionicons
                                            name={
                                                opcao === 'claro'
                                                    ? 'sunny-outline'
                                                    : 'moon-outline'
                                            }
                                            size={28}
                                            color={
                                                selecionado
                                                    ? Colors.primary
                                                    : Colors.textSecondary
                                            }
                                        />

                                        <Text
                                            style={[
                                                styles.opcaoTexto,
                                                selecionado &&
                                                    styles.opcaoTextoSelecionado,
                                            ]}
                                        >
                                            {opcao === 'claro'
                                                ? 'Claro'
                                                : 'Escuro'}
                                        </Text>

                                        {selecionado && (

                                            <Ionicons
                                                name="checkmark-circle"
                                                size={20}
                                                color={Colors.primary}
                                                style={styles.opcaoCheck}
                                            />

                                        )}

                                    </TouchableOpacity>

                                );
                            })}

                        </View>

                        {/* BOTÕES */}

                        <View style={styles.modalBotoes}>

                            <TouchableOpacity
                                style={styles.botaoCancelar}
                                activeOpacity={0.7}
                                onPress={() => setModalAparencia(false)}
                            >

                                <Text style={styles.textoBotaoCancelar}>
                                    Cancelar
                                </Text>

                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.botaoConfirmar}
                                activeOpacity={0.7}
                                onPress={confirmarAparencia}
                            >

                                <Text style={styles.textoBotaoConfirmar}>
                                    Confirmar
                                </Text>

                            </TouchableOpacity>

                        </View>

                    </TouchableOpacity>

                </TouchableOpacity>

            </Modal>

        </View>

    );

}

// =====================================================
// ESTILIZAÇÃO
// =====================================================

const criarStyles = (
    Colors: typeof LightColors | typeof DarkColors
) => StyleSheet.create({

    container: {
        flex: 1,
        backgroundColor: Colors.background,
        paddingTop: 25,
    },

    scrollContent: {
        paddingHorizontal: 18,
        paddingTop: 18,
        paddingBottom: 32,
    },

    // CABEÇALHO

    headerTop: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 25,
    },

    backButton: {
        width: 43,
        height: 43,
        borderRadius: 14,
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.border,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 13,
    },

    headerTitles: {
        flex: 1,
    },

    headerTextTitle: {
        fontFamily: 'PlusJakartaBold',
        fontSize: 21,
        color: Colors.text,
    },

    headerTextSubTitle: {
        fontFamily: 'PlusJakartaMedium',
        fontSize: 12,
        color: Colors.textSecondary,
        marginTop: 3,
    },

    // CONTA

    contaCard: {
        backgroundColor: Colors.surface,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: Colors.border,
        padding: 17,
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 27,
    },

    avatarContainer: {
        width: 53,
        height: 53,
        borderRadius: 17,
        backgroundColor: Colors.background,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 13,
    },

    contaTexto: {
        flex: 1,
    },

    contaTitulo: {
        fontFamily: 'PlusJakartaBold',
        fontSize: 15,
        color: Colors.text,
    },

    contaDescricao: {
        fontFamily: 'PlusJakartaMedium',
        fontSize: 11,
        color: Colors.textSecondary,
        marginTop: 4,
    },

    // SEÇÕES

    tituloSecao: {
        fontFamily: 'PlusJakartaBold',
        fontSize: 15,
        color: Colors.text,
        marginBottom: 11,
        marginLeft: 3,
    },

    card: {
        backgroundColor: Colors.surface,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: Colors.border,
        paddingHorizontal: 15,
        marginBottom: 25,
    },

    // ITENS

    itemConfiguracao: {
        minHeight: 76,
        flexDirection: 'row',
        alignItems: 'center',
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
        paddingVertical: 12,
    },

    itemUltimo: {
        borderBottomWidth: 0,
    },

    iconeContainer: {
        width: 40,
        height: 40,
        borderRadius: 13,
        backgroundColor: Colors.background,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },

    itemTextoContainer: {
        flex: 1,
        marginRight: 8,
    },

    itemTitulo: {
        fontFamily: 'PlusJakartaBold',
        fontSize: 12,
        color: Colors.text,
    },

    itemDescricao: {
        fontFamily: 'PlusJakartaMedium',
        fontSize: 10,
        color: Colors.textSecondary,
        marginTop: 4,
        lineHeight: 15,
    },

    itemValor: {
        fontFamily: 'PlusJakartaMedium',
        fontSize: 10,
        color: Colors.textSecondary,
        marginRight: 7,
    },

    // SAIR

    botaoSair: {
        height: 54,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: Colors.error,
        backgroundColor: Colors.surface,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 3,
    },

    textoBotaoSair: {
        fontFamily: 'PlusJakartaBold',
        fontSize: 13,
        color: Colors.error,
        marginLeft: 9,
    },

    rodape: {
        fontFamily: 'PlusJakartaMedium',
        fontSize: 10,
        color: Colors.textSecondary,
        textAlign: 'center',
        marginTop: 20,
    },

    // POP-UP DE APARÊNCIA

    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 24,
    },

    modalCard: {
        width: '100%',
        backgroundColor: Colors.surface,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: Colors.border,
        padding: 22,
        alignItems: 'center',
    },

    modalIconeContainer: {
        width: 56,
        height: 56,
        borderRadius: 18,
        backgroundColor: Colors.background,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 14,
    },

    modalTitulo: {
        fontFamily: 'PlusJakartaBold',
        fontSize: 18,
        color: Colors.text,
    },

    modalDescricao: {
        fontFamily: 'PlusJakartaMedium',
        fontSize: 12,
        color: Colors.textSecondary,
        textAlign: 'center',
        marginTop: 6,
        marginBottom: 20,
    },

    opcoesContainer: {
        flexDirection: 'row',
        gap: 12,
        width: '100%',
        marginBottom: 22,
    },

    opcaoTema: {
        flex: 1,
        height: 100,
        borderRadius: 18,
        borderWidth: 1.5,
        borderColor: Colors.border,
        backgroundColor: Colors.background,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },

    opcaoTemaSelecionada: {
        borderColor: Colors.primary,
    },

    opcaoTexto: {
        fontFamily: 'PlusJakartaBold',
        fontSize: 13,
        color: Colors.textSecondary,
    },

    opcaoTextoSelecionado: {
        color: Colors.text,
    },

    opcaoCheck: {
        position: 'absolute',
        top: 8,
        right: 8,
    },

    modalBotoes: {
        flexDirection: 'row',
        gap: 12,
        width: '100%',
    },

    botaoCancelar: {
        flex: 1,
        height: 48,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: Colors.border,
        alignItems: 'center',
        justifyContent: 'center',
    },

    textoBotaoCancelar: {
        fontFamily: 'PlusJakartaBold',
        fontSize: 13,
        color: Colors.text,
    },

    botaoConfirmar: {
        flex: 1,
        height: 48,
        borderRadius: 14,
        backgroundColor: Colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },

    textoBotaoConfirmar: {
        fontFamily: 'PlusJakartaBold',
        fontSize: 13,
        color: '#FFFFFF',
    },

});
