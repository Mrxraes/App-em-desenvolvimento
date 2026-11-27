import { useEffect, useMemo, useState } from "react";

import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    Platform,
    Image,
    KeyboardAvoidingView
} from "react-native";

import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";

import {
    ThemeProvider,
    useTheme
} from "@/context/ThemeContext";

// =====================================================
// COMPONENTE INTERNO
// =====================================================

function AddContent() {

    // =====================================================
    // THEME CONTEXT
    // =====================================================

    const {
        Colors,
        tema,
        carregando
    } = useTheme();

    // Recria os estilos quando a paleta mudar.
    const estilos = useMemo(
        () => criarStyles(Colors, tema),
        [Colors, tema]
    );

    // =====================================================
    // PARÂMETROS DE NAVEGAÇÃO
    // =====================================================

    const {
        escolha,
        token
    } = useLocalSearchParams<{
        escolha?: "DESPESA" | "RECEITA";
        token?: string;
    }>();

    // =====================================================
    // DADOS DOS INPUTS
    // =====================================================

    const [nome, setNome] = useState("");
    const [data, setData] = useState(new Date());

    const [tipoLancamento, setTipoLancamento] = useState<
        "DESPESA" | "RECEITA"
    >("DESPESA");

    const [tipo, setTipo] = useState("");
    const [valor, setValor] = useState("");
    const [observacao, setObservacao] = useState("");

    const [mostrarDatePicker, setMostrarDatePicker] = useState(false);

    // =====================================================
    // MENSAGENS DE ERRO
    // =====================================================

    const [mostrarMsgNome, setMostrarMsgNome] = useState(false);
    const [msgNome, setMsgNome] = useState("");

    const [mostrarMsgValor, setMostrarMsgValor] = useState(false);
    const [msgValor, setMsgValor] = useState("");

    const [mostrarMsgObservacao, setMostrarMsgObservacao] = useState(false);
    const [msgObservacao, setMsgObservacao] = useState("");

    // =====================================================
    // POP-UP DE SUCESSO
    // =====================================================

    const [mostrarPopUp, setMostrarPopUp] = useState(false);
    const [saidaSalva, setSaidaSalva] = useState(false);
    const [entradaSalva, setEntradaSalva] = useState(false);

    // =====================================================
    // ALTERAR DESPESA / RECEITA
    // =====================================================

    const alterarTipoLancamento = (
        novoTipo: "DESPESA" | "RECEITA"
    ) => {

        setTipoLancamento(novoTipo);
        setTipo("");

    };

    // =====================================================
    // DATA
    // =====================================================

    const alterarData = (
        event: any,
        selectedDate?: Date
    ) => {

        setMostrarDatePicker(false);

        if (selectedDate) {
            setData(selectedDate);
        }

    };

    // =====================================================
    // FORMATAÇÃO DA DATA
    // =====================================================

    const formatarData = (data: Date) => {

        const dia = String(data.getDate()).padStart(2, "0");
        const mes = String(data.getMonth() + 1).padStart(2, "0");
        const ano = data.getFullYear();

        return `${dia}/${mes}/${ano}`;

    };

    // =====================================================
    // SALVAR
    // =====================================================

    const salvar = async () => {

        if (!token) {

            console.error("Token não encontrado.");

            return;

        }

        try {

            if (tipoLancamento === "DESPESA") {

                const response = await fetch(
                    "http://192.168.15.6:8080/api/salvarSaida",
                    {
                        method: "POST",

                        headers: {
                            "Content-Type": "application/json"
                        },

                        body: JSON.stringify({
                            token: token,
                            nome: nome,
                            data: data,
                            tipo: tipo,
                            valor: valor,
                            observacao: observacao
                        })
                    }
                );

                const resposta = await response.json();

                if (!resposta.nomeCerto) {

                    setMostrarMsgNome(true);
                    setMsgNome(resposta.mensagemNome);

                } else {

                    setMostrarMsgNome(false);

                }

                if (!resposta.valorCerto) {

                    setMostrarMsgValor(true);
                    setMsgValor(resposta.mensagemValor);

                } else {

                    setMostrarMsgValor(false);

                }

                if (!resposta.obsCerto) {

                    setMostrarMsgObservacao(true);
                    setMsgObservacao(resposta.mensagemObs);

                } else {

                    setMostrarMsgObservacao(false);

                }

                setMostrarPopUp(true);
                setSaidaSalva(resposta.saidaSalva);

            } else if (tipoLancamento === "RECEITA") {

                const response = await fetch(
                    "http://192.168.15.6:8080/api/salvarEntrada",
                    {
                        method: "POST",

                        headers: {
                            "Content-Type": "application/json"
                        },

                        body: JSON.stringify({
                            token: token,
                            nome: nome,
                            data: data,
                            tipo: tipo,
                            valor: valor,
                            observacao: observacao
                        })
                    }
                );

                const resposta = await response.json();

                if (!resposta.nomeCerto) {

                    setMostrarMsgNome(true);
                    setMsgNome(resposta.mensagemNome);

                } else {

                    setMostrarMsgNome(false);

                }

                if (!resposta.valorCerto) {

                    setMostrarMsgValor(true);
                    setMsgValor(resposta.mensagemValor);

                } else {

                    setMostrarMsgValor(false);

                }

                if (!resposta.obsCerto) {

                    setMostrarMsgObservacao(true);
                    setMsgObservacao(resposta.mensagemObs);

                } else {

                    setMostrarMsgObservacao(false);

                }

                setMostrarPopUp(true);
                setEntradaSalva(resposta.entradaSalva);

            }

        } catch (error) {

            console.error("Erro ao salvar movimentação:", error);

        }

    };

    // =====================================================
    // CARREGAR ESCOLHA INICIAL
    // =====================================================

    useEffect(() => {

        if (
            escolha === "DESPESA" ||
            escolha === "RECEITA"
        ) {

            setTipoLancamento(escolha);

        }

    }, [escolha]);

    // =====================================================
    // VOLTAR
    // =====================================================

    const backDash = async () => {

        router.back();

    };

    // =====================================================
    // CARREGAMENTO DO TEMA
    // =====================================================

    if (carregando) {

        return (
            <View style={estilos.container} />
        );

    }

    // =====================================================
    // INTERFACE
    // =====================================================

    return (

        <KeyboardAvoidingView
            behavior="height"
            style={estilos.keyboardContainer}
        >

            <View style={estilos.tela}>

                <ScrollView
                    style={estilos.container}
                    contentContainerStyle={estilos.content}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >

                    {/* CABEÇALHO */}

                    <View style={estilos.header}>

                        <TouchableOpacity
                            style={estilos.backButton}
                            onPress={backDash}
                        >

                            <Ionicons
                                name="arrow-back"
                                size={27}
                                color={Colors.text}
                            />

                        </TouchableOpacity>

                        <View style={estilos.headerText}>

                            <Text style={estilos.title}>
                                {tipoLancamento === "DESPESA"
                                    ? "Adicionar gasto"
                                    : "Adicionar entrada"
                                }
                            </Text>

                            <Text style={estilos.subtitle}>
                                Informe os dados para registrar
                                {tipoLancamento === "DESPESA"
                                    ? " seu gasto."
                                    : " sua entrada."
                                }
                            </Text>

                        </View>

                    </View>

                    {/* DESPESA / RECEITA */}

                    <View style={estilos.inputContainer}>

                        <Text style={estilos.label}>
                            Lançamento
                        </Text>

                        <View style={estilos.typeContainer}>

                            {/* DESPESA */}

                            <TouchableOpacity
                                style={[
                                    estilos.typeButton,
                                    tipoLancamento === "DESPESA" &&
                                    estilos.typeButtonSelectedDespesa
                                ]}
                                onPress={() =>
                                    alterarTipoLancamento("DESPESA")
                                }
                            >

                                <Ionicons
                                    name="arrow-down"
                                    size={22}
                                    color={
                                        tipoLancamento === "DESPESA"
                                            ? Colors.error
                                            : Colors.textSecondary
                                    }
                                />

                                <Text
                                    style={[
                                        estilos.typeText,
                                        tipoLancamento === "DESPESA" &&
                                        estilos.typeTextSelectedDespesa
                                    ]}
                                >
                                    Despesa
                                </Text>

                            </TouchableOpacity>

                            {/* RECEITA */}

                            <TouchableOpacity
                                style={[
                                    estilos.typeButton,
                                    tipoLancamento === "RECEITA" &&
                                    estilos.typeButtonSelectedReceita
                                ]}
                                onPress={() =>
                                    alterarTipoLancamento("RECEITA")
                                }
                            >

                                <Ionicons
                                    name="arrow-up"
                                    size={22}
                                    color={
                                        tipoLancamento === "RECEITA"
                                            ? Colors.success
                                            : Colors.textSecondary
                                    }
                                />

                                <Text
                                    style={[
                                        estilos.typeText,
                                        tipoLancamento === "RECEITA" &&
                                        estilos.typeTextSelectedReceita
                                    ]}
                                >
                                    Receita
                                </Text>

                            </TouchableOpacity>

                        </View>

                    </View>

                    {/* NOME */}

                    <View style={estilos.inputContainer}>

                        <Text style={estilos.label}>
                            Nome
                        </Text>

                        <View style={estilos.inputWrapper}>

                            <Ionicons
                                name="pricetag-outline"
                                size={23}
                                color={Colors.textSecondary}
                            />

                            <TextInput
                                style={estilos.input}
                                placeholder={
                                    tipoLancamento === "DESPESA"
                                        ? "Ex.: Supermercado, Conta de luz..."
                                        : "Ex.: Salário, Freelance..."
                                }
                                placeholderTextColor={Colors.textSecondary}
                                value={nome}
                                onChangeText={setNome}
                            />

                        </View>

                        {mostrarMsgNome && (

                            <View style={estilos.errorContainer}>

                                <Ionicons
                                    name="alert-circle-outline"
                                    size={16}
                                    color={Colors.error}
                                />

                                <Text style={estilos.errorText}>
                                    {msgNome}
                                </Text>

                            </View>

                        )}

                    </View>

                    {/* DATA */}

                    <View style={estilos.inputContainer}>

                        <Text style={estilos.label}>
                            Data
                        </Text>

                        <TouchableOpacity
                            style={estilos.inputWrapper}
                            onPress={() => setMostrarDatePicker(true)}
                        >

                            <Ionicons
                                name="calendar-outline"
                                size={23}
                                color={Colors.textSecondary}
                            />

                            <Text style={estilos.dateText}>
                                {formatarData(data)}
                            </Text>

                            <Ionicons
                                name="calendar-outline"
                                size={23}
                                color={Colors.textSecondary}
                            />

                        </TouchableOpacity>

                        {mostrarDatePicker && (

                            <DateTimePicker
                                value={data}
                                mode="date"
                                display={
                                    Platform.OS === "ios"
                                        ? "spinner"
                                        : "default"
                                }
                                themeVariant={
                                    tema === "escuro"
                                        ? "dark"
                                        : "light"
                                }
                                onChange={alterarData}
                            />

                        )}

                    </View>

                    {/* TIPO DA ENTRADA / SAÍDA */}

                    <View style={estilos.inputContainer}>

                        <Text style={estilos.label}>
                            Tipo
                        </Text>

                        <View style={estilos.categoryContainer}>

                            {tipoLancamento === "DESPESA" ? (

                                <>

                                    {/* FIXO */}

                                    <TouchableOpacity
                                        style={[
                                            estilos.categoryButton,
                                            tipo === "FIXO" &&
                                            estilos.categorySelectedDespesa
                                        ]}
                                        onPress={() => setTipo("FIXO")}
                                    >

                                        <Ionicons
                                            name="repeat-outline"
                                            size={20}
                                            color={
                                                tipo === "FIXO"
                                                    ? Colors.error
                                                    : Colors.textSecondary
                                            }
                                        />

                                        <Text
                                            style={[
                                                estilos.categoryText,
                                                tipo === "FIXO" &&
                                                estilos.categoryTextSelectedDespesa
                                            ]}
                                        >
                                            Fixo
                                        </Text>

                                    </TouchableOpacity>

                                    {/* VARIÁVEL */}

                                    <TouchableOpacity
                                        style={[
                                            estilos.categoryButton,
                                            tipo === "VARIAVEL" &&
                                            estilos.categorySelectedDespesa
                                        ]}
                                        onPress={() => setTipo("VARIAVEL")}
                                    >

                                        <Ionicons
                                            name="swap-vertical-outline"
                                            size={20}
                                            color={
                                                tipo === "VARIAVEL"
                                                    ? Colors.error
                                                    : Colors.textSecondary
                                            }
                                        />

                                        <Text
                                            style={[
                                                estilos.categoryText,
                                                tipo === "VARIAVEL" &&
                                                estilos.categoryTextSelectedDespesa
                                            ]}
                                        >
                                            Variável
                                        </Text>

                                    </TouchableOpacity>

                                    {/* INVESTIMENTO */}

                                    <TouchableOpacity
                                        style={[
                                            estilos.categoryButton,
                                            tipo === "INVESTIMENTO" &&
                                            estilos.categorySelectedDespesa
                                        ]}
                                        onPress={() =>
                                            setTipo("INVESTIMENTO")
                                        }
                                    >

                                        <Ionicons
                                            name="trending-up-outline"
                                            size={20}
                                            color={
                                                tipo === "INVESTIMENTO"
                                                    ? Colors.error
                                                    : Colors.textSecondary
                                            }
                                        />

                                        <Text
                                            style={[
                                                estilos.categoryText,
                                                tipo === "INVESTIMENTO" &&
                                                estilos.categoryTextSelectedDespesa
                                            ]}
                                        >
                                            Investimento
                                        </Text>

                                    </TouchableOpacity>

                                </>

                            ) : (

                                <>

                                    {/* SALÁRIO */}

                                    <TouchableOpacity
                                        style={[
                                            estilos.categoryButton,
                                            tipo === "SALARIO" &&
                                            estilos.categorySelectedReceita
                                        ]}
                                        onPress={() => setTipo("SALARIO")}
                                    >

                                        <Ionicons
                                            name="briefcase-outline"
                                            size={20}
                                            color={
                                                tipo === "SALARIO"
                                                    ? Colors.success
                                                    : Colors.textSecondary
                                            }
                                        />

                                        <Text
                                            style={[
                                                estilos.categoryText,
                                                tipo === "SALARIO" &&
                                                estilos.categoryTextSelectedReceita
                                            ]}
                                        >
                                            Salário
                                        </Text>

                                    </TouchableOpacity>

                                    {/* EXTRA */}

                                    <TouchableOpacity
                                        style={[
                                            estilos.categoryButton,
                                            tipo === "EXTRA" &&
                                            estilos.categorySelectedReceita
                                        ]}
                                        onPress={() => setTipo("EXTRA")}
                                    >

                                        <Ionicons
                                            name="add-circle-outline"
                                            size={20}
                                            color={
                                                tipo === "EXTRA"
                                                    ? Colors.success
                                                    : Colors.textSecondary
                                            }
                                        />

                                        <Text
                                            style={[
                                                estilos.categoryText,
                                                tipo === "EXTRA" &&
                                                estilos.categoryTextSelectedReceita
                                            ]}
                                        >
                                            Extra
                                        </Text>

                                    </TouchableOpacity>

                                    {/* RENDIMENTO */}

                                    <TouchableOpacity
                                        style={[
                                            estilos.categoryButton,
                                            tipo === "RENDIMENTO" &&
                                            estilos.categorySelectedReceita
                                        ]}
                                        onPress={() =>
                                            setTipo("RENDIMENTO")
                                        }
                                    >

                                        <Ionicons
                                            name="trending-up-outline"
                                            size={20}
                                            color={
                                                tipo === "RENDIMENTO"
                                                    ? Colors.success
                                                    : Colors.textSecondary
                                            }
                                        />

                                        <Text
                                            style={[
                                                estilos.categoryText,
                                                tipo === "RENDIMENTO" &&
                                                estilos.categoryTextSelectedReceita
                                            ]}
                                        >
                                            Rendimento
                                        </Text>

                                    </TouchableOpacity>

                                </>

                            )}

                        </View>

                    </View>

                    {/* VALOR */}

                    <View style={estilos.inputContainer}>

                        <Text style={estilos.label}>
                            Valor
                        </Text>

                        <View style={estilos.inputWrapper}>

                            <Ionicons
                                name="cash-outline"
                                size={23}
                                color={Colors.textSecondary}
                            />

                            <TextInput
                                style={estilos.input}
                                placeholder="Ex.: 50,00"
                                placeholderTextColor={Colors.textSecondary}
                                value={valor}
                                onChangeText={setValor}
                                keyboardType="decimal-pad"
                            />

                        </View>

                        {mostrarMsgValor && (

                            <View style={estilos.errorContainer}>

                                <Ionicons
                                    name="alert-circle-outline"
                                    size={16}
                                    color={Colors.error}
                                />

                                <Text style={estilos.errorText}>
                                    {msgValor}
                                </Text>

                            </View>

                        )}

                    </View>

                    {/* OBSERVAÇÃO */}

                    <View style={estilos.inputContainer}>

                        <Text style={estilos.label}>
                            Observação
                        </Text>

                        <View
                            style={[
                                estilos.inputWrapper,
                                estilos.observacaoWrapper
                            ]}
                        >

                            <Ionicons
                                name="document-text-outline"
                                size={23}
                                color={Colors.textSecondary}
                            />

                            <TextInput
                                style={[
                                    estilos.input,
                                    estilos.observacaoInput
                                ]}
                                placeholder="Adicione uma observação (opcional)..."
                                placeholderTextColor={Colors.textSecondary}
                                value={observacao}
                                onChangeText={setObservacao}
                                multiline
                                textAlignVertical="top"
                            />

                        </View>

                        {mostrarMsgObservacao && (

                            <View style={estilos.errorContainer}>

                                <Ionicons
                                    name="alert-circle-outline"
                                    size={16}
                                    color={Colors.error}
                                />

                                <Text style={estilos.errorText}>
                                    {msgObservacao}
                                </Text>

                            </View>

                        )}

                    </View>

                    {/* SALVAR */}

                    <TouchableOpacity
                        style={estilos.saveButton}
                        onPress={salvar}
                    >

                        <Text style={estilos.saveButtonText}>
                            Salvar
                        </Text>

                    </TouchableOpacity>

                </ScrollView>

                {/* POP-UP DE SUCESSO */}

                {mostrarPopUp && (saidaSalva || entradaSalva) && (

                    <View style={estilos.overlay}>

                        <View style={estilos.popUp}>

                            <Image
                                style={estilos.imgPop}
                                source={require("../../assets/images/correct(2).png")}
                            />

                            <Text style={estilos.titlePop}>

                                {tipoLancamento === "DESPESA"
                                    ? "Saída"
                                    : "Entrada"
                                } registrada com sucesso!

                            </Text>

                            <Text style={estilos.subTitlePop}>

                                Sua {tipoLancamento === "DESPESA"
                                    ? "saída"
                                    : "entrada"
                                } foi adicionada ao seu saldo corretamente.

                            </Text>

                            <TouchableOpacity
                                style={estilos.okButton}
                                onPress={backDash}
                            >

                                <Text style={estilos.okButtonText}>
                                    Ok
                                </Text>

                            </TouchableOpacity>

                        </View>

                    </View>

                )}

            </View>

        </KeyboardAvoidingView>

    );

}

// =====================================================
// COMPONENTE PRINCIPAL COM THEME PROVIDER
// =====================================================

export default function Add() {

    return (

        <ThemeProvider>
            <AddContent />
        </ThemeProvider>

    );

}

// =====================================================
// ESTILOS DINÂMICOS
// =====================================================

const criarStyles = (
    Colors: ReturnType<typeof useTheme>["Colors"],
    tema: ReturnType<typeof useTheme>["tema"]
) => StyleSheet.create({

    // ESTRUTURA PRINCIPAL

    keyboardContainer: {
        flex: 1,
        backgroundColor: Colors.background,
    },

    tela: {
        flex: 1,
        backgroundColor: Colors.background,
    },

    container: {
        flex: 1,
        backgroundColor: Colors.background,
    },

    content: {
        paddingHorizontal: 20,
        paddingTop: 45,
        paddingBottom: 40,
    },

    // POP-UP

    overlay: {
        position: "absolute",
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        justifyContent: "center",
        alignItems: "center",

        backgroundColor:
            tema === "escuro"
                ? "rgba(0, 0, 0, 0.75)"
                : "rgba(15, 23, 42, 0.45)",
    },

    popUp: {
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        borderWidth: 1,
        borderColor: Colors.border,
        width: "70%",
        padding: 20,
        borderRadius: 20,
        backgroundColor: Colors.surface,
    },

    imgPop: {
        width: 50,
        height: 50,
    },

    titlePop: {
        fontFamily: "PlusJakartaBold",
        color: Colors.text,
        fontSize: 16,
        textAlign: "center",
        marginTop: 5,
        marginBottom: 5,
    },

    subTitlePop: {
        fontFamily: "PlusJakartaMedium",
        color: Colors.textSecondary,
        textAlign: "center",
        fontSize: 12,
    },

    okButton: {
        backgroundColor: Colors.primary,
        width: "100%",
        padding: 10,
        marginTop: 10,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 10,
    },

    okButtonText: {
        fontFamily: "PlusJakartaBold",
        color: Colors.surface,
    },

    // HEADER

    header: {
        flexDirection: "row",
        alignItems: "flex-start",
        marginBottom: 30,
    },

    backButton: {
        marginTop: 4,
        marginRight: 18,
    },

    headerText: {
        flex: 1,
    },

    title: {
        fontSize: 30,
        fontWeight: "700",
        color: Colors.text,
        marginBottom: 8,
    },

    subtitle: {
        fontSize: 16,
        lineHeight: 23,
        color: Colors.textSecondary,
    },

    // CONTAINERS

    inputContainer: {
        backgroundColor: Colors.surface,
        borderWidth: 1,
        borderColor: Colors.border,
        borderRadius: 18,
        padding: 18,
        marginBottom: 16,
    },

    label: {
        fontSize: 17,
        fontWeight: "600",
        color: Colors.textSecondary,
        marginBottom: 12,
    },

    // INPUT

    inputWrapper: {
        minHeight: 58,
        borderWidth: 1.5,
        borderColor: Colors.border,
        borderRadius: 16,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
    },

    input: {
        flex: 1,
        fontSize: 16,
        color: Colors.text,
        marginLeft: 13,
    },

    dateText: {
        flex: 1,
        fontSize: 16,
        color: Colors.text,
        marginLeft: 13,
    },

    // DESPESA / RECEITA

    typeContainer: {
        flexDirection: "row",
        backgroundColor: Colors.background,
        borderRadius: 17,
        padding: 4,
    },

    typeButton: {
        flex: 1,
        height: 52,
        borderRadius: 14,
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        gap: 8,
    },

    typeButtonSelectedDespesa: {
        backgroundColor: Colors.background,
        borderWidth: 1.5,
        borderColor: Colors.error,
    },

    typeButtonSelectedReceita: {
        backgroundColor: Colors.background,
        borderWidth: 1.5,
        borderColor: Colors.success,
    },

    typeText: {
        fontSize: 16,
        fontWeight: "600",
        color: Colors.textSecondary,
    },

    typeTextSelectedDespesa: {
        color: Colors.error,
    },

    typeTextSelectedReceita: {
        color: Colors.success,
    },

    // TIPO DA ENTRADA / SAÍDA

    categoryContainer: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },

    categoryButton: {
        flex: 1,
        minWidth: "30%",
        minHeight: 58,
        borderWidth: 1.5,
        borderColor: Colors.border,
        borderRadius: 14,
        justifyContent: "center",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 5,
    },

    categorySelectedDespesa: {
        backgroundColor: Colors.background,
        borderColor: Colors.error,
    },

    categorySelectedReceita: {
        backgroundColor: Colors.background,
        borderColor: Colors.success,
    },

    categoryText: {
        fontSize: 13,
        fontWeight: "600",
        color: Colors.textSecondary,
        textAlign: "center",
    },

    categoryTextSelectedDespesa: {
        color: Colors.error,
    },

    categoryTextSelectedReceita: {
        color: Colors.success,
    },

    // OBSERVAÇÃO

    observacaoWrapper: {
        minHeight: 110,
        alignItems: "flex-start",
        paddingTop: 16,
    },

    observacaoInput: {
        height: 90,
    },

    // ERROS

    errorContainer: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 8,
        gap: 5,
    },

    errorText: {
        flex: 1,
        color: Colors.error,
        fontSize: 13,
    },

    // BOTÃO

    saveButton: {
        height: 60,
        borderRadius: 18,
        backgroundColor: Colors.primary,
        justifyContent: "center",
        alignItems: "center",
        marginTop: 4,
    },

    saveButtonText: {
        color: Colors.surface,
        fontSize: 18,
        fontFamily: "PlusJakartaBold",
    },

});