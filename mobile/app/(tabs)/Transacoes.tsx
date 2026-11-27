import React, { useCallback, useEffect, useMemo, useState } from "react";

import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as SecureStore from "expo-secure-store";
import { useLocalSearchParams } from "expo-router";
import { useTheme } from "@/context/ThemeContext";

const API_URL = "http://192.168.15.6:8080/api";

type Movimentacao = {
    id: number;
    nome: string;
    dataRegistro: string;
    valor: string;
    tipo: string;
    tabela: string;
    obs: string | null;
};

type TipoPopup = "visualizar" | "editar" | "excluir";

type RespostaOperacao = {
    sucesso: boolean;
    mensagem: string;
};

const TIPOS_ENTRADA = [
    { label: "Salário", value: "SALARIO" },
    { label: "Extra", value: "EXTRA" },
    { label: "Rendimentos", value: "RENDIMENTOS" },
];

const TIPOS_SAIDA = [
    { label: "Fixa", value: "FIXA" },
    { label: "Variável", value: "VARIAVEL" },
    { label: "Investimentos", value: "INVESTIMENTOS" },
];

function converterData(data: string): Date {
    if (!data) {
        return new Date(NaN);
    }

    const dataNormalizada = data.includes("T")
        ? data
        : data.replace(" ", "T");

    const correspondencia = dataNormalizada.match(
        /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/
    );

    if (correspondencia) {
        const [
            ,
            ano,
            mes,
            dia,
            hora,
            minuto,
            segundo = "0",
            milissegundos = "0",
        ] = correspondencia;

        const resultado = new Date(
            Number(ano),
            Number(mes) - 1,
            Number(dia),
            Number(hora),
            Number(minuto),
            Number(segundo),
            Number(milissegundos.padEnd(3, "0").slice(0, 3))
        );

        if (
            resultado.getFullYear() !== Number(ano) ||
            resultado.getMonth() !== Number(mes) - 1 ||
            resultado.getDate() !== Number(dia)
        ) {
            return new Date(NaN);
        }

        return resultado;
    }

    return new Date(dataNormalizada);
}

function formatarData(data: string): string {
    const dataConvertida = converterData(data);

    if (Number.isNaN(dataConvertida.getTime())) {
        return "Data não definida";
    }

    const hoje = new Date();

    const inicioHoje = new Date(
        hoje.getFullYear(),
        hoje.getMonth(),
        hoje.getDate()
    );

    const inicioDataMovimentacao = new Date(
        dataConvertida.getFullYear(),
        dataConvertida.getMonth(),
        dataConvertida.getDate()
    );

    const diferencaEmDias = Math.round(
        (inicioHoje.getTime() - inicioDataMovimentacao.getTime()) /
            (24 * 60 * 60 * 1000)
    );

    if (diferencaEmDias === 0) return "Hoje";
    if (diferencaEmDias === 1) return "Ontem";

    return dataConvertida.toLocaleDateString("pt-BR");
}

function formatarHorario(data: string): string {
    const dataConvertida = converterData(data);

    if (Number.isNaN(dataConvertida.getTime())) {
        return "--:--";
    }

    return dataConvertida.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
    });
}

function formatarDataHora(data: Date): string {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");
    const hora = String(data.getHours()).padStart(2, "0");
    const minuto = String(data.getMinutes()).padStart(2, "0");
    const segundo = String(data.getSeconds()).padStart(2, "0");

    return `${ano}-${mes}-${dia}T${hora}:${minuto}:${segundo}`;
}

function formatarMes(data: Date): string {
    const mes = data.toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric",
    });

    return mes.charAt(0).toUpperCase() + mes.slice(1);
}

function formatarMoeda(valor: string | number): string {
    const numero = Number(valor);

    return (Number.isFinite(numero) ? numero : 0).toLocaleString(
        "pt-BR",
        {
            style: "currency",
            currency: "BRL",
        }
    );
}

function converterValor(valor: string): number {
    const normalizado = valor
        .trim()
        .replace(/\s/g, "")
        .replace(/\./g, "")
        .replace(",", ".");

    return Number(normalizado);
}

function normalizarTabela(tabela: string): string {
    return tabela.trim().toLowerCase();
}

function obterNomeTipo(tipo: string): string {
    const nomes: Record<string, string> = {
        SALARIO: "Salário",
        EXTRA: "Extra",
        RENDIMENTO: "Rendimentos",
        RENDIMENTOS: "Rendimentos",
        FIXO: "Fixa",
        FIXA: "Fixa",
        VARIAVEL: "Variável",
        INVESTIMENTO: "Investimentos",
        INVESTIMENTOS: "Investimentos",
    };

    return nomes[tipo.toUpperCase()] ?? tipo;
}

export default function Transacoes() {
    const {
        token: tokenParametro,
        modoGerenciamento: modoGerenciamentoParametro,
    } = useLocalSearchParams<{
        token?: string;
        modoGerenciamento?: string;
    }>();

    const { Colors } = useTheme();

    const estilos = useMemo(() => styles(Colors), [Colors]);

    const [token, setToken] = useState<string | null>(null);

    const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([]);

    const [dataSelecionada, setDataSelecionada] = useState(new Date());

    const [filtro, setFiltro] = useState<
        "TODAS" | "ENTRADAS" | "SAIDAS"
    >("TODAS");

    const [modoGerenciamento, setModoGerenciamento] = useState(false);

    function setarModoGerenciamento() {
        if (modoGerenciamentoParametro === "true") {
            setModoGerenciamento(true);
        }
    }

    const [carregando, setCarregando] = useState(false);
    const [salvando, setSalvando] = useState(false);

    const [popupVisivel, setPopupVisivel] = useState(false);
    const [popupVisivelMsg, setPopupVisivelMsg] = useState(false);
    const [popupSucesso, setPopupSucesso] = useState(false);
    const [popupTitulo, setPopupTitulo] = useState("");
    const [popupSubtitulo, setPopupSubtitulo] = useState("");

    const exibirPopup = (
        sucesso: boolean,
        titulo: string,
        subtitulo: string
    ) => {
        setPopupSucesso(sucesso);
        setPopupTitulo(titulo);
        setPopupSubtitulo(subtitulo);
        setPopupVisivelMsg(true);
    };

    const [tipoPopup, setTipoPopup] =
        useState<TipoPopup>("visualizar");

    const [movimentacaoSelecionada, setMovimentacaoSelecionada] =
        useState<Movimentacao | null>(null);

    const [novoNome, setNovoNome] = useState("");
    const [novoValor, setNovoValor] = useState("");
    const [novoTipo, setNovoTipo] = useState("");
    const [novaObservacao, setNovaObservacao] = useState("");

    const [novaData, setNovaData] = useState(new Date());
    const [mostrarSeletorData, setMostrarSeletorData] = useState(false);
    const [mostrarSeletorHora, setMostrarSeletorHora] = useState(false);

    useEffect(() => {
        async function carregarToken() {
            if (tokenParametro) {
                setToken(String(tokenParametro));
                return;
            }

            try {
                const tokenSalvo =
                    await SecureStore.getItemAsync("tokenLogin");

                setToken(tokenSalvo);
            } catch (erro) {
                console.error("Erro ao recuperar token:", erro);
                setToken(null);
            }
        }

        carregarToken();
        setarModoGerenciamento();
    }, [tokenParametro, modoGerenciamentoParametro]);

    const buscarMovimentacoes = useCallback(async () => {
        if (!token) {
            return;
        }

        setCarregando(true);

        try {
            const response = await fetch(
                `${API_URL}/allMovimentacoes`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        token,
                        data: formatarDataHora(dataSelecionada),
                    }),
                }
            );

            if (!response.ok) {
                throw new Error(
                    `Não foi possível consultar as movimentações (${response.status}).`
                );
            }

            const dados: Movimentacao[] = await response.json();

            const dadosTratados = dados.map((movimento) => ({
                id: Number(movimento.id),
                nome: movimento.nome ?? "Sem nome",
                dataRegistro: movimento.dataRegistro ?? "",
                valor: String(movimento.valor ?? "0"),
                tipo: movimento.tipo ?? "",
                tabela: normalizarTabela(movimento.tabela ?? ""),
                obs: movimento.obs ?? null,
            }));

            dadosTratados.sort(
                (a, b) =>
                    converterData(b.dataRegistro).getTime() -
                    converterData(a.dataRegistro).getTime()
            );

            setMovimentacoes(dadosTratados);
        } catch (erro) {
            console.error("Erro ao carregar movimentações:", erro);

            exibirPopup(
                false,
                "Ops! Algo deu errado",
                "Não foi possível carregar as movimentações. Tente novamente."
            );
        } finally {
            setCarregando(false);
        }
    }, [token, dataSelecionada]);

    useEffect(() => {
        buscarMovimentacoes();
        setarModoGerenciamento();
    }, [buscarMovimentacoes, modoGerenciamentoParametro]);

    const movimentacoesFiltradas = useMemo(() => {
        if (filtro === "ENTRADAS") {
            return movimentacoes.filter(
                (movimento) => movimento.tabela === "entrada"
            );
        }

        if (filtro === "SAIDAS") {
            return movimentacoes.filter(
                (movimento) => movimento.tabela === "saida"
            );
        }

        return movimentacoes;
    }, [movimentacoes, filtro]);

    const totalEntradas = useMemo(() => {
        return movimentacoes
            .filter((movimento) => movimento.tabela === "entrada")
            .reduce(
                (total, movimento) =>
                    total + (Number(movimento.valor) || 0),
                0
            );
    }, [movimentacoes]);

    const totalSaidas = useMemo(() => {
        return movimentacoes
            .filter((movimento) => movimento.tabela === "saida")
            .reduce(
                (total, movimento) =>
                    total + (Number(movimento.valor) || 0),
                0
            );
    }, [movimentacoes]);

    const saldo = totalEntradas - totalSaidas;

    function mudarMes(diferenca: number) {
        setDataSelecionada((dataAtual) => {
            const nova = new Date(dataAtual);

            nova.setDate(1);
            nova.setMonth(nova.getMonth() + diferenca);

            return nova;
        });
    }

    function abrirVisualizacao(movimento: Movimentacao) {
        setMovimentacaoSelecionada(movimento);
        setTipoPopup("visualizar");
        setPopupVisivel(true);
    }

    function abrirEdicao(movimento: Movimentacao) {
        setMovimentacaoSelecionada(movimento);

        setNovoNome(movimento.nome);
        setNovoValor(String(movimento.valor).replace(".", ","));
        setNovoTipo(movimento.tipo);
        setNovaObservacao(movimento.obs ?? "");

        setNovaData(converterData(movimento.dataRegistro));

        setMostrarSeletorData(false);
        setMostrarSeletorHora(false);

        setTipoPopup("editar");
        setPopupVisivel(true);
    }

    function abrirExclusao(movimento: Movimentacao) {
        setMovimentacaoSelecionada(movimento);
        setTipoPopup("excluir");
        setPopupVisivel(true);
    }

    function fecharPopup() {
        if (salvando) {
            return;
        }

        setPopupVisivel(false);
        setMostrarSeletorData(false);
        setMostrarSeletorHora(false);
    }

    function validarEdicao(): boolean {
        if (!movimentacaoSelecionada) {
            return false;
        }

        if (!novoNome.trim()) {
            exibirPopup(
                false,
                "Campo obrigatório.",
                "Informe o nome da movimentação."
            );

            return false;
        }

        const valorNumerico = converterValor(novoValor);

        if (!Number.isFinite(valorNumerico) || valorNumerico <= 0) {
            exibirPopup(
                false,
                "Valor inválido",
                "Informe um valor numérico maior que zero."
            );

            return false;
        }

        if (!novoTipo.trim()) {
            exibirPopup(
                false,
                "Campo obrigatório",
                "Selecione uma categoria para a movimentação."
            );

            return false;
        }

        return true;
    }

    async function salvarAlteracao() {
        if (!token || !movimentacaoSelecionada) {
            exibirPopup(
                false,
                "Erro",
                "Não foi possível identificar a movimentação."
            );

            return;
        }

        if (!validarEdicao()) {
            return;
        }

        const original = movimentacaoSelecionada;
        const valorNumerico = converterValor(novoValor);

        const corpo = {
            token,
            tabela: original.tabela,
            id: original.id,

            nomeOriginal: original.nome,
            tipoOriginal: original.tipo,
            valorOriginal: Number(original.valor),
            dataRegistroOriginal: original.dataRegistro.replace(" ", "T"),
            obsOriginal: original.obs,

            novoNome: novoNome.trim(),
            novoValor: valorNumerico,
            novoTipo,
            novaDataRegistro: formatarDataHora(novaData),
            novaObs: novaObservacao.trim() || null,
        };

        setSalvando(true);

        try {
            const response = await fetch(
                `${API_URL}/alterarMovimentacao`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(corpo),
                }
            );

            const resultado: RespostaOperacao = await response.json();

            if (!response.ok || !resultado.sucesso) {
                exibirPopup(
                    false,
                    "Não foi possível alterar",
                    resultado.mensagem ??
                        "Confira os dados e tente novamente."
                );

                return;
            }

            setPopupVisivel(false);

            await buscarMovimentacoes();

            exibirPopup(
                true,
                "Sucesso",
                resultado.mensagem || "Movimentação alterada com sucesso."
            );
        } catch (erro) {
            console.error("Erro ao alterar movimentação:", erro);

            exibirPopup(
                false,
                "Erro",
                "Não foi possível salvar a alteração. Verifique sua conexão."
            );
        } finally {
            setSalvando(false);
        }
    }

    async function confirmarExclusao() {
        if (!token || !movimentacaoSelecionada) {
            exibirPopup(
                false,
                "Erro",
                "Não foi possível identificar a movimentação."
            );

            return;
        }

        const original = movimentacaoSelecionada;

        const corpo = {
            token,
            tabela: original.tabela,
            id: original.id,

            nomeOriginal: original.nome,
            tipoOriginal: original.tipo,
            valorOriginal: Number(original.valor),
            dataRegistroOriginal: original.dataRegistro.replace(" ", "T"),
            obsOriginal: original.obs,
        };

        setSalvando(true);

        try {
            const response = await fetch(
                `${API_URL}/removerMovimentacao`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(corpo),
                }
            );

            const resultado: RespostaOperacao = await response.json();

            if (!response.ok || !resultado.sucesso) {
                exibirPopup(
                    false,
                    "Não foi possível excluir",
                    resultado.mensagem ??
                        "Atualize a lista e tente novamente."
                );

                return;
            }

            setPopupVisivel(false);

            await buscarMovimentacoes();

            exibirPopup(
                true,
                "Sucesso",
                resultado.mensagem || "Movimentação excluída com sucesso."
            );
        } catch (erro) {
            console.error("Erro ao excluir movimentação:", erro);

            exibirPopup(
                false,
                "Erro",
                "Não foi possível excluir a movimentação. Verifique sua conexão."
            );
        } finally {
            setSalvando(false);
        }
    }

    function alterarDataSelecionada(_evento: unknown, data?: Date) {
        setMostrarSeletorData(false);

        if (data) {
            setNovaData((atual) => {
                const nova = new Date(atual);

                nova.setFullYear(
                    data.getFullYear(),
                    data.getMonth(),
                    data.getDate()
                );

                return nova;
            });
        }
    }

    function alterarHoraSelecionada(_evento: unknown, data?: Date) {
        setMostrarSeletorHora(false);

        if (data) {
            setNovaData((atual) => {
                const nova = new Date(atual);

                nova.setHours(
                    data.getHours(),
                    data.getMinutes(),
                    0,
                    0
                );

                return nova;
            });
        }
    }

    const tiposDisponiveis =
        movimentacaoSelecionada?.tabela === "entrada"
            ? TIPOS_ENTRADA
            : TIPOS_SAIDA;

    function renderizarCampo(
        titulo: string,
        valor: string,
        alterar: (texto: string) => void,
        opcoes: {
            teclado?: "default" | "decimal-pad";
            multiline?: boolean;
        } = {}
    ) {
        return (
            <View style={estilos.campoContainer}>
                <Text style={estilos.label}>{titulo}</Text>

                <TextInput
                    value={valor}
                    onChangeText={alterar}
                    style={[
                        estilos.input,
                        opcoes.multiline && estilos.inputMultiline,
                    ]}
                    keyboardType={opcoes.teclado ?? "default"}
                    multiline={opcoes.multiline ?? false}
                    textAlignVertical={opcoes.multiline ? "top" : "center"}
                    placeholderTextColor={Colors.textSecondary}
                />
            </View>
        );
    }

    function renderizarDetalhes() {
        if (!movimentacaoSelecionada) {
            return null;
        }

        const movimento = movimentacaoSelecionada;
        const ehEntrada = movimento.tabela === "entrada";

        return (
            <View>
                <View style={estilos.detalheDestaque}>
                    <View
                        style={[
                            estilos.iconeGrande,
                            {
                                backgroundColor: ehEntrada
                                    ? "#DCFCE7"
                                    : "#FEE2E2",
                            },
                        ]}
                    >
                        <Ionicons
                            name={ehEntrada ? "arrow-down" : "arrow-up"}
                            size={28}
                            color={ehEntrada ? Colors.success : Colors.error}
                        />
                    </View>

                    <Text style={estilos.detalheNome}>
                        {movimento.nome}
                    </Text>

                    <Text
                        style={[
                            estilos.detalheValor,
                            {
                                color: ehEntrada
                                    ? Colors.success
                                    : Colors.error,
                            },
                        ]}
                    >
                        {ehEntrada ? "+" : "-"}
                        {formatarMoeda(movimento.valor)}
                    </Text>

                    <Text style={estilos.detalheSubtitulo}>
                        {ehEntrada ? "Entrada" : "Saída"}
                    </Text>
                </View>

                <View style={estilos.detalhesLista}>
                    <LinhaDetalhe
                        icone="pricetag-outline"
                        titulo="Categoria"
                        valor={obterNomeTipo(movimento.tipo)}
                    />

                    <LinhaDetalhe
                        icone="calendar-outline"
                        titulo="Data"
                        valor={formatarData(movimento.dataRegistro)}
                    />

                    <LinhaDetalhe
                        icone="time-outline"
                        titulo="Horário"
                        valor={formatarHorario(movimento.dataRegistro)}
                    />

                    <LinhaDetalhe
                        icone="document-text-outline"
                        titulo="Observações"
                        valor={
                            movimento.obs?.trim()
                                ? movimento.obs
                                : "Nenhuma observação"
                        }
                    />

                    <LinhaDetalhe
                        icone="finger-print-outline"
                        titulo="Identificador"
                        valor={String(movimento.id)}
                    />

                    <LinhaDetalhe
                        icone="server-outline"
                        titulo="Origem"
                        valor={
                            ehEntrada
                                ? "Tabela de entradas"
                                : "Tabela de saídas"
                        }
                    />
                </View>

                {modoGerenciamento && (
                    <View style={estilos.acoesDetalhes}>
                        <Pressable
                            style={estilos.botaoSecundario}
                            onPress={() => abrirEdicao(movimento)}
                        >
                            <Ionicons
                                name="create-outline"
                                size={19}
                                color={Colors.primary}
                            />

                            <Text style={estilos.textoBotaoSecundario}>
                                Editar
                            </Text>
                        </Pressable>

                        <Pressable
                            style={estilos.botaoExcluir}
                            onPress={() => abrirExclusao(movimento)}
                        >
                            <Ionicons
                                name="trash-outline"
                                size={19}
                                color={Colors.error}
                            />

                            <Text style={estilos.textoBotaoExcluir}>
                                Excluir
                            </Text>
                        </Pressable>
                    </View>
                )}
            </View>
        );
    }

    function renderizarEdicao() {
        if (!movimentacaoSelecionada) {
            return null;
        }

        return (
            <View>
                <View style={estilos.avisoEdicao}>
                    <Ionicons
                        name="information-circle-outline"
                        size={21}
                        color={Colors.primary}
                    />

                    <Text style={estilos.avisoEdicaoTexto}>
                        Modifique os campos desejados. Os dados originais
                        serão conferidos antes de salvar.
                    </Text>
                </View>

                {renderizarCampo(
                    "Nome da movimentação",
                    novoNome,
                    setNovoNome
                )}

                {renderizarCampo(
                    "Valor (R$)",
                    novoValor,
                    setNovoValor,
                    { teclado: "decimal-pad" }
                )}

                <View style={estilos.campoContainer}>
                    <Text style={estilos.label}>Categoria</Text>

                    <View style={estilos.opcoesTipo}>
                        {tiposDisponiveis.map((tipo) => {
                            const selecionado = novoTipo === tipo.value;

                            return (
                                <Pressable
                                    key={tipo.value}
                                    onPress={() => setNovoTipo(tipo.value)}
                                    style={[
                                        estilos.opcaoTipo,
                                        selecionado &&
                                            estilos.opcaoTipoSelecionada,
                                    ]}
                                >
                                    <Text
                                        style={[
                                            estilos.textoOpcaoTipo,
                                            selecionado &&
                                                estilos.textoOpcaoTipoSelecionada,
                                        ]}
                                    >
                                        {tipo.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>

                <View style={estilos.campoContainer}>
                    <Text style={estilos.label}>Data</Text>

                    <Pressable
                        style={estilos.campoData}
                        onPress={() => setMostrarSeletorData(true)}
                    >
                        <Text style={estilos.campoDataTexto}>
                            {novaData.toLocaleDateString("pt-BR")}
                        </Text>

                        <Ionicons
                            name="calendar-outline"
                            size={20}
                            color={Colors.textSecondary}
                        />
                    </Pressable>
                </View>

                <View style={estilos.campoContainer}>
                    <Text style={estilos.label}>Horário</Text>

                    <Pressable
                        style={estilos.campoData}
                        onPress={() => setMostrarSeletorHora(true)}
                    >
                        <Text style={estilos.campoDataTexto}>
                            {novaData.toLocaleTimeString("pt-BR", {
                                hour: "2-digit",
                                minute: "2-digit",
                            })}
                        </Text>

                        <Ionicons
                            name="time-outline"
                            size={20}
                            color={Colors.textSecondary}
                        />
                    </Pressable>
                </View>

                {mostrarSeletorData && (
                    <DateTimePicker
                        value={novaData}
                        mode="date"
                        display={
                            Platform.OS === "ios" ? "spinner" : "default"
                        }
                        onChange={alterarDataSelecionada}
                    />
                )}

                {mostrarSeletorHora && (
                    <DateTimePicker
                        value={novaData}
                        mode="time"
                        is24Hour
                        display={
                            Platform.OS === "ios" ? "spinner" : "default"
                        }
                        onChange={alterarHoraSelecionada}
                    />
                )}

                {renderizarCampo(
                    "Observações",
                    novaObservacao,
                    setNovaObservacao,
                    { multiline: true }
                )}

                <View style={estilos.botoesRodape}>
                    <Pressable
                        style={estilos.botaoCancelar}
                        onPress={fecharPopup}
                        disabled={salvando}
                    >
                        <Text style={estilos.textoBotaoCancelar}>
                            Cancelar
                        </Text>
                    </Pressable>

                    <Pressable
                        style={estilos.botaoPrincipal}
                        onPress={salvarAlteracao}
                        disabled={salvando}
                    >
                        {salvando ? (
                            <ActivityIndicator color="#FFFFFF" />
                        ) : (
                            <>
                                <Ionicons
                                    name="checkmark-circle-outline"
                                    size={20}
                                    color="#FFFFFF"
                                />

                                <Text style={estilos.textoBotaoPrincipal}>
                                    Salvar alterações
                                </Text>
                            </>
                        )}
                    </Pressable>
                </View>
            </View>
        );
    }

    function renderizarConfirmacaoExclusao() {
        if (!movimentacaoSelecionada) {
            return null;
        }

        return (
            <View style={estilos.confirmacaoContainer}>
                <View style={estilos.iconeExclusao}>
                    <Ionicons
                        name="trash-outline"
                        size={30}
                        color={Colors.error}
                    />
                </View>

                <Text style={estilos.confirmacaoTitulo}>
                    Excluir movimentação?
                </Text>

                <Text style={estilos.confirmacaoTexto}>
                    Você está prestes a excluir{" "}
                    <Text style={estilos.textoNegrito}>
                        {movimentacaoSelecionada.nome}
                    </Text>
                    , no valor de{" "}
                    <Text style={estilos.textoNegrito}>
                        {formatarMoeda(movimentacaoSelecionada.valor)}
                    </Text>
                    .
                </Text>

                <Text style={estilos.confirmacaoAviso}>
                    Essa operação não poderá ser desfeita.
                </Text>

                <View style={estilos.botoesRodape}>
                    <Pressable
                        style={estilos.botaoCancelar}
                        onPress={fecharPopup}
                        disabled={salvando}
                    >
                        <Text style={estilos.textoBotaoCancelar}>
                            Cancelar
                        </Text>
                    </Pressable>

                    <Pressable
                        style={estilos.botaoExcluirConfirmacao}
                        onPress={confirmarExclusao}
                        disabled={salvando}
                    >
                        {salvando ? (
                            <ActivityIndicator color="#FFFFFF" />
                        ) : (
                            <>
                                <Ionicons
                                    name="trash-outline"
                                    size={18}
                                    color="#FFFFFF"
                                />

                                <Text style={estilos.textoBotaoPrincipal}>
                                    Excluir
                                </Text>
                            </>
                        )}
                    </Pressable>
                </View>
            </View>
        );
    }

    function renderizarMovimentacao({
        item,
    }: {
        item: Movimentacao;
    }) {
        const ehEntrada = item.tabela === "entrada";

        return (
            <View style={estilos.movimentacaoCard}>
                <View
                    style={[
                        estilos.iconeMovimentacao,
                        {
                            backgroundColor: ehEntrada
                                ? "#DCFCE7"
                                : "#FEE2E2",
                        },
                    ]}
                >
                    <Ionicons
                        name={ehEntrada ? "arrow-down" : "arrow-up"}
                        size={21}
                        color={ehEntrada ? Colors.success : Colors.error}
                    />
                </View>

                <Pressable
                    style={estilos.movimentacaoConteudo}
                    onPress={() => abrirVisualizacao(item)}
                >
                    <Text
                        style={estilos.movimentacaoNome}
                        numberOfLines={1}
                    >
                        {item.nome}
                    </Text>

                    <Text style={estilos.movimentacaoDescricao}>
                        {obterNomeTipo(item.tipo)} ·{" "}
                        {formatarData(item.dataRegistro)}
                    </Text>

                    <Text style={estilos.movimentacaoHorario}>
                        {formatarHorario(item.dataRegistro)}
                    </Text>
                </Pressable>

                <View style={estilos.movimentacaoLadoDireito}>
                    <Text
                        style={[
                            estilos.movimentacaoValor,
                            {
                                color: ehEntrada
                                    ? Colors.success
                                    : Colors.error,
                            },
                        ]}
                    >
                        {ehEntrada ? "+" : "-"}
                        {formatarMoeda(item.valor)}
                    </Text>

                    {modoGerenciamento && (
                        <View style={estilos.acoesMovimentacao}>
                            <Pressable
                                style={estilos.acaoIcone}
                                onPress={() => abrirVisualizacao(item)}
                                accessibilityLabel="Ver movimentação"
                            >
                                <Ionicons
                                    name="eye-outline"
                                    size={19}
                                    color={Colors.primary}
                                />
                            </Pressable>

                            <Pressable
                                style={estilos.acaoIcone}
                                onPress={() => abrirEdicao(item)}
                                accessibilityLabel="Editar movimentação"
                            >
                                <Ionicons
                                    name="create-outline"
                                    size={19}
                                    color={Colors.primary}
                                />
                            </Pressable>

                            <Pressable
                                style={estilos.acaoIcone}
                                onPress={() => abrirExclusao(item)}
                                accessibilityLabel="Excluir movimentação"
                            >
                                <Ionicons
                                    name="close-circle-outline"
                                    size={21}
                                    color={Colors.error}
                                />
                            </Pressable>
                        </View>
                    )}
                </View>
            </View>
        );
    }

    return (
        <View style={estilos.container}>
            <ScrollView
                contentContainerStyle={estilos.conteudo}
                showsVerticalScrollIndicator={false}
            >
                <View style={estilos.cabecalho}>
                    <View>
                        <Text style={estilos.titulo}>Transações</Text>

                        <Text style={estilos.subtitulo}>
                            Acompanhe suas movimentações
                        </Text>
                    </View>

                    <Pressable
                        style={[
                            estilos.botaoGerenciar,
                            modoGerenciamento &&
                                estilos.botaoGerenciarAtivo,
                        ]}
                        onPress={() => {
                            setModoGerenciamento((atual) => !atual);
                        }}
                    >
                        <Ionicons
                            name={
                                modoGerenciamento
                                    ? "checkmark-outline"
                                    : "settings-outline"
                            }
                            size={19}
                            color={
                                modoGerenciamento
                                    ? "#FFFFFF"
                                    : Colors.primary
                            }
                        />

                        <Text
                            style={[
                                estilos.textoBotaoGerenciar,
                                modoGerenciamento &&
                                    estilos.textoBotaoGerenciarAtivo,
                            ]}
                        >
                            {modoGerenciamento ? "Concluir" : "Gerenciar"}
                        </Text>
                    </Pressable>
                </View>

                <View style={estilos.seletorMes}>
                    <Pressable
                        onPress={() => mudarMes(-1)}
                        style={estilos.botaoMes}
                    >
                        <Ionicons
                            name="chevron-back"
                            size={22}
                            color={Colors.primary}
                        />
                    </Pressable>

                    <View style={estilos.mesCentro}>
                        <Ionicons
                            name="calendar-outline"
                            size={19}
                            color={Colors.primary}
                        />

                        <Text style={estilos.textoMes}>
                            {formatarMes(dataSelecionada)}
                        </Text>
                    </View>

                    <Pressable
                        onPress={() => mudarMes(1)}
                        style={estilos.botaoMes}
                    >
                        <Ionicons
                            name="chevron-forward"
                            size={22}
                            color={Colors.primary}
                        />
                    </Pressable>
                </View>

                <View style={estilos.resumoContainer}>
                    <View style={estilos.resumoCard}>
                        <View style={estilos.resumoIconeEntrada}>
                            <Ionicons
                                name="arrow-down"
                                size={18}
                                color={Colors.success}
                            />
                        </View>

                        <Text style={estilos.resumoTitulo}>
                            Entradas
                        </Text>

                        <Text
                            style={[
                                estilos.resumoValor,
                                { color: Colors.success },
                            ]}
                        >
                            {formatarMoeda(totalEntradas)}
                        </Text>
                    </View>

                    <View style={estilos.resumoCard}>
                        <View style={estilos.resumoIconeSaida}>
                            <Ionicons
                                name="arrow-up"
                                size={18}
                                color={Colors.error}
                            />
                        </View>

                        <Text style={estilos.resumoTitulo}>
                            Saídas
                        </Text>

                        <Text
                            style={[
                                estilos.resumoValor,
                                { color: Colors.error },
                            ]}
                        >
                            {formatarMoeda(totalSaidas)}
                        </Text>
                    </View>
                </View>

                <View style={estilos.saldoCard}>
                    <View>
                        <Text style={estilos.saldoTitulo}>
                            Saldo do mês
                        </Text>

                        <Text style={estilos.saldoDescricao}>
                            Entradas menos saídas
                        </Text>
                    </View>

                    <Text
                        style={[
                            estilos.saldoValor,
                            {
                                color:
                                    saldo >= 0
                                        ? Colors.success
                                        : Colors.error,
                            },
                        ]}
                    >
                        {formatarMoeda(saldo)}
                    </Text>
                </View>

                <View style={estilos.filtros}>
                    {[
                        { label: "Todas", value: "TODAS" },
                        { label: "Entradas", value: "ENTRADAS" },
                        { label: "Saídas", value: "SAIDAS" },
                    ].map((opcao) => {
                        const selecionado = filtro === opcao.value;

                        return (
                            <Pressable
                                key={opcao.value}
                                onPress={() =>
                                    setFiltro(
                                        opcao.value as
                                            | "TODAS"
                                            | "ENTRADAS"
                                            | "SAIDAS"
                                    )
                                }
                                style={[
                                    estilos.filtroBotao,
                                    selecionado &&
                                        estilos.filtroBotaoSelecionado,
                                ]}
                            >
                                <Text
                                    style={[
                                        estilos.filtroTexto,
                                        selecionado &&
                                            estilos.filtroTextoSelecionado,
                                    ]}
                                >
                                    {opcao.label}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>

                <View style={estilos.listaCabecalho}>
                    <Text style={estilos.listaTitulo}>
                        Movimentações
                    </Text>

                    <Text style={estilos.listaQuantidade}>
                        {movimentacoesFiltradas.length} registro(s)
                    </Text>
                </View>

                {modoGerenciamento && (
                    <View style={estilos.avisoGerenciamento}>
                        <Ionicons
                            name="information-circle-outline"
                            size={19}
                            color={Colors.primary}
                        />

                        <Text style={estilos.avisoGerenciamentoTexto}>
                            Toque em uma movimentação para visualizar os
                            detalhes ou use os ícones para editar e excluir.
                        </Text>
                    </View>
                )}

                {carregando ? (
                    <View style={estilos.estadoVazio}>
                        <ActivityIndicator
                            size="large"
                            color={Colors.primary}
                        />

                        <Text style={estilos.estadoVazioTexto}>
                            Carregando movimentações...
                        </Text>
                    </View>
                ) : movimentacoesFiltradas.length === 0 ? (
                    <View style={estilos.estadoVazio}>
                        <View style={estilos.estadoVazioIcone}>
                            <Ionicons
                                name="receipt-outline"
                                size={30}
                                color={Colors.textSecondary}
                            />
                        </View>

                        <Text style={estilos.estadoVazioTitulo}>
                            Nenhuma movimentação
                        </Text>

                        <Text style={estilos.estadoVazioTexto}>
                            Não há registros para esse mês e filtro.
                        </Text>
                    </View>
                ) : (
                    <FlatList
                        data={movimentacoesFiltradas}
                        keyExtractor={(item) =>
                            `${item.tabela}-${item.id}`
                        }
                        renderItem={renderizarMovimentacao}
                        scrollEnabled={false}
                    />
                )}
            </ScrollView>

            <Modal
                visible={popupVisivel}
                transparent
                animationType="fade"
                onRequestClose={fecharPopup}
                statusBarTranslucent
            >
                <View style={estilos.modalFundo}>
                    <KeyboardAvoidingView
                        behavior={
                            Platform.OS === "ios" ? "padding" : undefined
                        }
                        style={estilos.modalCentralizador}
                    >
                        <View style={estilos.modalCartao}>
                            <View style={estilos.modalCabecalho}>
                                <Text style={estilos.modalTitulo}>
                                    {tipoPopup === "visualizar"
                                        ? "Detalhes da movimentação"
                                        : tipoPopup === "editar"
                                          ? "Editar movimentação"
                                          : "Confirmar exclusão"}
                                </Text>

                                <Pressable
                                    onPress={fecharPopup}
                                    disabled={salvando}
                                    style={estilos.fecharModal}
                                >
                                    <Ionicons
                                        name="close"
                                        size={23}
                                        color={Colors.textSecondary}
                                    />
                                </Pressable>
                            </View>

                            <ScrollView
                                style={estilos.modalConteudo}
                                contentContainerStyle={
                                    estilos.modalConteudoInterno
                                }
                                keyboardShouldPersistTaps="handled"
                                showsVerticalScrollIndicator={false}
                            >
                                {tipoPopup === "visualizar" &&
                                    renderizarDetalhes()}

                                {tipoPopup === "editar" &&
                                    renderizarEdicao()}

                                {tipoPopup === "excluir" &&
                                    renderizarConfirmacaoExclusao()}
                            </ScrollView>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            <Modal
                visible={popupVisivelMsg}
                transparent
                animationType="fade"
                onRequestClose={() => setPopupVisivelMsg(false)}
            >
                <View style={estilos.popupOverlay}>
                    <View style={estilos.popupContainer}>
                        <View
                            style={[
                                estilos.popupIcone,
                                {
                                    backgroundColor: popupSucesso
                                        ? Colors.success
                                        : Colors.error,
                                },
                            ]}
                        >
                            <Ionicons
                                name={popupSucesso ? "checkmark" : "close"}
                                size={34}
                                color="#FFFFFF"
                            />
                        </View>

                        <Text style={estilos.popupTitulo}>
                            {popupTitulo}
                        </Text>

                        <Text style={estilos.popupSubtitulo}>
                            {popupSubtitulo}
                        </Text>

                        <Pressable
                            style={[
                                estilos.popupBotao,
                                {
                                    backgroundColor: popupSucesso
                                        ? Colors.success
                                        : Colors.error,
                                },
                            ]}
                            onPress={() => setPopupVisivelMsg(false)}
                        >
                            <Text style={estilos.popupBotaoTexto}>
                                Entendi
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

function LinhaDetalhe({
    icone,
    titulo,
    valor,
}: {
    icone: React.ComponentProps<typeof Ionicons>["name"];
    titulo: string;
    valor: string;
}) {
    const { Colors } = useTheme();

    const estilos = useMemo(() => styles(Colors), [Colors]);

    return (
        <View style={estilos.linhaDetalhe}>
            <View style={estilos.linhaDetalheEsquerda}>
                <View style={estilos.linhaDetalheIcone}>
                    <Ionicons
                        name={icone}
                        size={18}
                        color={Colors.textSecondary}
                    />
                </View>

                <Text style={estilos.linhaDetalheTitulo}>
                    {titulo}
                </Text>
            </View>

            <Text style={estilos.linhaDetalheValor}>
                {valor}
            </Text>
        </View>
    );
}

const styles = (Colors: any) =>
    StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: Colors.background,
            paddingTop: 25,
        },

        conteudo: {
            padding: 20,
            paddingBottom: 40,
        },

        cabecalho: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 22,
        },

        titulo: {
            fontSize: 26,
            fontWeight: "700",
            color: Colors.text,
        },

        subtitulo: {
            marginTop: 4,
            fontSize: 13,
            color: Colors.textSecondary,
        },

        botaoGerenciar: {
            flexDirection: "row",
            alignItems: "center",
            gap: 7,
            paddingHorizontal: 12,
            paddingVertical: 10,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: Colors.border,
            backgroundColor: Colors.surface,
        },

        botaoGerenciarAtivo: {
            backgroundColor: Colors.primary,
            borderColor: Colors.primary,
        },

        textoBotaoGerenciar: {
            fontSize: 13,
            fontWeight: "600",
            color: Colors.primary,
        },

        textoBotaoGerenciarAtivo: {
            color: "#FFFFFF",
        },

        seletorMes: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: Colors.surface,
            borderWidth: 1,
            borderColor: Colors.border,
            borderRadius: 16,
            paddingHorizontal: 8,
            paddingVertical: 7,
            marginBottom: 18,
        },

        botaoMes: {
            width: 40,
            height: 40,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 12,
        },

        mesCentro: {
            flexDirection: "row",
            alignItems: "center",
            gap: 9,
        },

        textoMes: {
            fontSize: 15,
            fontWeight: "600",
            color: Colors.text,
        },

        resumoContainer: {
            flexDirection: "row",
            gap: 12,
            marginBottom: 12,
        },

        resumoCard: {
            flex: 1,
            backgroundColor: Colors.surface,
            padding: 15,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: Colors.border,
        },

        resumoIconeEntrada: {
            width: 32,
            height: 32,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 10,
            backgroundColor: "#DCFCE7",
            marginBottom: 12,
        },

        resumoIconeSaida: {
            width: 32,
            height: 32,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 10,
            backgroundColor: "#FEE2E2",
            marginBottom: 12,
        },

        resumoTitulo: {
            fontSize: 12,
            color: Colors.textSecondary,
            marginBottom: 5,
        },

        resumoValor: {
            fontSize: 16,
            fontWeight: "700",
        },

        saldoCard: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            padding: 18,
            borderRadius: 16,
            backgroundColor: Colors.surface,
            borderWidth: 1,
            borderColor: Colors.border,
            marginBottom: 22,
        },

        saldoTitulo: {
            fontSize: 15,
            fontWeight: "700",
            color: Colors.text,
        },

        saldoDescricao: {
            fontSize: 12,
            color: Colors.textSecondary,
            marginTop: 5,
        },

        saldoValor: {
            fontSize: 17,
            fontWeight: "700",
        },

        filtros: {
            flexDirection: "row",
            gap: 8,
            marginBottom: 22,
        },

        filtroBotao: {
            paddingVertical: 10,
            paddingHorizontal: 16,
            borderRadius: 12,
            backgroundColor: Colors.surface,
            borderWidth: 1,
            borderColor: Colors.border,
        },

        filtroBotaoSelecionado: {
            backgroundColor: Colors.primary,
            borderColor: Colors.primary,
        },

        filtroTexto: {
            fontSize: 13,
            fontWeight: "600",
            color: Colors.textSecondary,
        },

        filtroTextoSelecionado: {
            color: "#FFFFFF",
        },

        listaCabecalho: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 12,
        },

        listaTitulo: {
            fontSize: 18,
            fontWeight: "700",
            color: Colors.text,
        },

        listaQuantidade: {
            fontSize: 12,
            color: Colors.textSecondary,
        },

        avisoGerenciamento: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 8,
            backgroundColor: "#EFF6FF",
            borderRadius: 12,
            padding: 12,
            marginBottom: 14,
        },

        avisoGerenciamentoTexto: {
            flex: 1,
            fontSize: 12,
            lineHeight: 18,
            color: Colors.primaryDark,
        },

        movimentacaoCard: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: Colors.surface,
            padding: 13,
            borderRadius: 15,
            borderWidth: 1,
            borderColor: Colors.border,
            marginBottom: 10,
            gap: 11,
        },

        iconeMovimentacao: {
            width: 43,
            height: 43,
            borderRadius: 13,
            alignItems: "center",
            justifyContent: "center",
        },

        movimentacaoConteudo: {
            flex: 1,
            minWidth: 0,
        },

        movimentacaoNome: {
            fontSize: 14,
            fontWeight: "700",
            color: Colors.text,
        },

        movimentacaoDescricao: {
            fontSize: 11,
            color: Colors.textSecondary,
            marginTop: 5,
        },

        movimentacaoHorario: {
            fontSize: 11,
            color: Colors.textSecondary,
            marginTop: 3,
        },

        movimentacaoLadoDireito: {
            alignItems: "flex-end",
            gap: 8,
        },

        movimentacaoValor: {
            fontSize: 13,
            fontWeight: "700",
        },

        acoesMovimentacao: {
            flexDirection: "row",
            alignItems: "center",
            gap: 2,
        },

        acaoIcone: {
            width: 28,
            height: 30,
            alignItems: "center",
            justifyContent: "center",
        },

        estadoVazio: {
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: 42,
            backgroundColor: Colors.surface,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: Colors.border,
        },

        estadoVazioIcone: {
            width: 58,
            height: 58,
            borderRadius: 18,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: Colors.background,
            marginBottom: 14,
        },

        estadoVazioTitulo: {
            fontSize: 15,
            fontWeight: "700",
            color: Colors.text,
        },

        estadoVazioTexto: {
            marginTop: 7,
            fontSize: 12,
            color: Colors.textSecondary,
            textAlign: "center",
            paddingHorizontal: 20,
        },

        modalFundo: {
            flex: 1,
            backgroundColor: "rgba(15, 23, 42, 0.55)",
            justifyContent: "center",
            padding: 18,
        },

        modalCentralizador: {
            width: "100%",
            maxHeight: "90%",
            alignSelf: "center",
            justifyContent: "center",
        },

        modalCartao: {
            width: "100%",
            maxHeight: "100%",
            backgroundColor: Colors.surface,
            borderRadius: 22,
            overflow: "hidden",
        },

        modalCabecalho: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 20,
            paddingVertical: 17,
            borderBottomWidth: 1,
            borderBottomColor: Colors.border,
        },

        modalTitulo: {
            flex: 1,
            fontSize: 17,
            fontWeight: "700",
            color: Colors.text,
        },

        fecharModal: {
            width: 34,
            height: 34,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 10,
            backgroundColor: Colors.background,
            marginLeft: 12,
        },

        modalConteudo: {
            flexGrow: 0,
        },

        modalConteudoInterno: {
            padding: 20,
            paddingBottom: 24,
        },

        detalheDestaque: {
            alignItems: "center",
            paddingVertical: 10,
            paddingBottom: 25,
        },

        iconeGrande: {
            width: 62,
            height: 62,
            borderRadius: 20,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 15,
        },

        detalheNome: {
            fontSize: 20,
            fontWeight: "700",
            color: Colors.text,
            textAlign: "center",
        },

        detalheValor: {
            fontSize: 26,
            fontWeight: "800",
            marginTop: 10,
        },

        detalheSubtitulo: {
            fontSize: 12,
            color: Colors.textSecondary,
            marginTop: 6,
        },

        detalhesLista: {
            borderTopWidth: 1,
            borderTopColor: Colors.border,
        },

        linhaDetalhe: {
            flexDirection: "row",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 12,
            paddingVertical: 14,
            borderBottomWidth: 1,
            borderBottomColor: Colors.border,
        },

        linhaDetalheEsquerda: {
            flexDirection: "row",
            alignItems: "center",
            gap: 9,
            flexShrink: 0,
        },

        linhaDetalheIcone: {
            width: 30,
            height: 30,
            borderRadius: 9,
            backgroundColor: Colors.background,
            alignItems: "center",
            justifyContent: "center",
        },

        linhaDetalheTitulo: {
            fontSize: 12,
            color: Colors.textSecondary,
        },

        linhaDetalheValor: {
            flex: 1,
            fontSize: 12,
            fontWeight: "600",
            color: Colors.text,
            textAlign: "right",
            lineHeight: 19,
        },

        acoesDetalhes: {
            flexDirection: "row",
            gap: 10,
            marginTop: 22,
        },

        botaoSecundario: {
            flex: 1,
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 7,
            paddingVertical: 13,
            borderRadius: 12,
            backgroundColor: "#EFF6FF",
        },

        textoBotaoSecundario: {
            fontSize: 13,
            fontWeight: "700",
            color: Colors.primary,
        },

        botaoExcluir: {
            flex: 1,
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 7,
            paddingVertical: 13,
            borderRadius: 12,
            backgroundColor: "#FEF2F2",
        },

        textoBotaoExcluir: {
            fontSize: 13,
            fontWeight: "700",
            color: Colors.error,
        },

        avisoEdicao: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 8,
            padding: 12,
            backgroundColor: "#EFF6FF",
            borderRadius: 12,
            marginBottom: 18,
        },

        avisoEdicaoTexto: {
            flex: 1,
            fontSize: 12,
            lineHeight: 18,
            color: Colors.primaryDark,
        },

        campoContainer: {
            marginBottom: 16,
        },

        label: {
            fontSize: 13,
            fontWeight: "600",
            color: Colors.text,
            marginBottom: 8,
        },

        input: {
            minHeight: 47,
            borderWidth: 1,
            borderColor: Colors.border,
            borderRadius: 12,
            paddingHorizontal: 13,
            fontSize: 14,
            color: Colors.text,
            backgroundColor: Colors.surface,
        },

        inputMultiline: {
            minHeight: 100,
            paddingTop: 13,
        },

        opcoesTipo: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 8,
        },

        opcaoTipo: {
            borderWidth: 1,
            borderColor: Colors.border,
            backgroundColor: Colors.surface,
            borderRadius: 10,
            paddingHorizontal: 12,
            paddingVertical: 10,
        },

        opcaoTipoSelecionada: {
            backgroundColor: "#EFF6FF",
            borderColor: Colors.primary,
        },

        textoOpcaoTipo: {
            fontSize: 12,
            fontWeight: "600",
            color: Colors.textSecondary,
        },

        textoOpcaoTipoSelecionada: {
            color: Colors.primary,
        },

        campoData: {
            minHeight: 47,
            borderWidth: 1,
            borderColor: Colors.border,
            borderRadius: 12,
            paddingHorizontal: 13,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: Colors.surface,
        },

        campoDataTexto: {
            fontSize: 14,
            color: Colors.text,
        },

        botoesRodape: {
            flexDirection: "row",
            gap: 10,
            marginTop: 10,
        },

        botaoCancelar: {
            flex: 1,
            minHeight: 47,
            justifyContent: "center",
            alignItems: "center",
            borderWidth: 1,
            borderColor: Colors.border,
            borderRadius: 12,
            backgroundColor: Colors.surface,
        },

        textoBotaoCancelar: {
            fontSize: 13,
            fontWeight: "600",
            color: Colors.textSecondary,
        },

        botaoPrincipal: {
            flex: 1.5,
            minHeight: 47,
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 7,
            borderRadius: 12,
            backgroundColor: Colors.primary,
            paddingHorizontal: 10,
        },

        textoBotaoPrincipal: {
            fontSize: 13,
            fontWeight: "700",
            color: "#FFFFFF",
        },

        botaoExcluirConfirmacao: {
            flex: 1.2,
            minHeight: 47,
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 7,
            borderRadius: 12,
            backgroundColor: Colors.error,
        },

        confirmacaoContainer: {
            alignItems: "center",
            paddingTop: 10,
        },

        iconeExclusao: {
            width: 62,
            height: 62,
            borderRadius: 20,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#FEE2E2",
            marginBottom: 17,
        },

        confirmacaoTitulo: {
            fontSize: 19,
            fontWeight: "700",
            color: Colors.text,
            textAlign: "center",
        },

        confirmacaoTexto: {
            fontSize: 14,
            lineHeight: 22,
            color: Colors.textSecondary,
            textAlign: "center",
            marginTop: 12,
        },

        textoNegrito: {
            fontWeight: "700",
            color: Colors.text,
        },

        confirmacaoAviso: {
            fontSize: 12,
            color: Colors.error,
            marginTop: 12,
            textAlign: "center",
        },

        popupOverlay: {
            flex: 1,
            backgroundColor: "rgba(15, 23, 42, 0.45)",
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 24,
        },

        popupContainer: {
            width: "100%",
            maxWidth: 340,
            backgroundColor: Colors.surface,
            borderRadius: 24,
            paddingHorizontal: 24,
            paddingTop: 30,
            paddingBottom: 24,
            alignItems: "center",
            elevation: 10,
            shadowColor: "#000000",
            shadowOffset: {
                width: 0,
                height: 5,
            },
            shadowOpacity: 0.12,
            shadowRadius: 15,
        },

        popupIcone: {
            width: 72,
            height: 72,
            borderRadius: 100,
            justifyContent: "center",
            alignItems: "center",
            marginBottom: 20,
        },

        popupTitulo: {
            fontSize: 21,
            fontWeight: "700",
            color: Colors.text,
            textAlign: "center",
            marginBottom: 10,
        },

        popupSubtitulo: {
            fontSize: 14,
            lineHeight: 22,
            color: Colors.textSecondary,
            textAlign: "center",
            marginBottom: 26,
        },

        popupBotao: {
            width: "100%",
            minHeight: 48,
            borderRadius: 14,
            justifyContent: "center",
            alignItems: "center",
        },

        popupBotaoTexto: {
            fontSize: 15,
            fontWeight: "600",
            color: "#FFFFFF",
        },
    });