import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    Easing,
    Modal,
    ScrollView,
    StyleProp,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    useWindowDimensions,
    View,
    ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import BotaoAssistente from '@/components/design/BotaoAssistente';
import DocumentosLegais from '@/components/DocumentosLegais';
import { usePaleta } from '@/components/design/paleta';
import { FONTE, LARGURA_CONTEUDO } from '@/components/design/tokens';
import { useAssistente } from '@/context/AssistenteContext';
import { useSessao } from '@/context/SessaoContext';
import { LogoSaldin, NOME_COMPLETO_APP } from '@/components/design/LogoSaldin';
import { useLayout, type TipoLayout } from '@/hooks/use-layout';
import {
    confirmarExclusaoConta,
    consultarStatusSenha,
    definirSenha,
    solicitarExclusaoConta,
    type StatusSenha,
} from '@/services/conta';

import { LightColors, DarkColors, RainbowColors } from '@/constants/Colors';
import { useTheme, type Tema, type ThemeColors } from '../../context/ThemeContext';

/* ───────────────────────── TIPOS ───────────────────────── */
type CoresTema = {
    primary: string;
    primaryDark: string;
    background: string;
    surface: string;
    text: string;
    textSecondary: string;
    border: string;
    success: string;
    error: string;
};

/** Cores extras que só o tema "colorido" (RainbowColors) possui. */
type Espectro = {
    violet: string;
    cyan: string;
    emerald: string;
    amber: string;
    coral: string;
    pink: string;
};

/* ───────────────────────── VALIDAÇÃO DO TEMA ───────────────────────── */
const OPCOES_TEMA: Tema[] = ['claro', 'escuro', 'colorido'];

const ehTemaValido = (valor: unknown): valor is Tema =>
    OPCOES_TEMA.includes(valor as Tema);

const NOME_TEMA: Record<Tema, string> = {
    claro: 'Claro',
    escuro: 'Escuro',
    colorido: 'Colorido',
};

type ItemSobre = { icone: keyof typeof Ionicons.glyphMap; titulo: string; texto: string };

/** Aba "Visão geral" do pop-up "Sobre o Saldin": tudo o que o app oferece hoje. */
const SOBRE_RECURSOS: ItemSobre[] = [
    { icone: 'home-outline', titulo: 'Painel', texto: 'Saldo do mês, entradas, gastos e investimentos em um só lugar.' },
    { icone: 'swap-vertical-outline', titulo: 'Transações', texto: 'Histórico completo com filtros por tipo, natureza e categoria. Veja, edite ou exclua cada lançamento.' },
    { icone: 'trending-up-outline', titulo: 'Entradas', texto: 'Salário, renda extra e rendimentos, separados em fixas e variáveis.' },
    { icone: 'trending-down-outline', titulo: 'Gastos', texto: 'Despesas fixas e variáveis organizadas por categoria.' },
    { icone: 'wallet-outline', titulo: 'Investimentos', texto: 'Aportes, rendimentos e projeções da sua carteira. Veja a aba Investimentos.' },
    { icone: 'stats-chart-outline', titulo: 'Relatórios e insights', texto: 'Evolução mês a mês em tabela ou gráficos, com insights sobre o que mudou.' },
    { icone: 'chatbubbles-outline', titulo: 'Consultor financeiro', texto: 'Tire dúvidas sobre as suas finanças em uma conversa, direto do painel.' },
    { icone: 'shield-checkmark-outline', titulo: 'Segurança', texto: 'Entre com e-mail e código de verificação ou com a sua conta Google.' },
    { icone: 'color-palette-outline', titulo: 'Aparência', texto: 'Escolha entre os temas claro, escuro e colorido.' },
];

/** Aba "Investimentos": tipos que o Saldin acompanha (os mesmos da tabela categoria). */
const SOBRE_TIPOS_INVESTIMENTO: ItemSobre[] = [
    { icone: 'shield-checkmark-outline', titulo: 'Reserva de Emergência', texto: 'Projeção pelo CDI.' },
    { icone: 'bar-chart-outline', titulo: 'Renda Fixa', texto: 'CDB, Tesouro e similares. Projeção pelo CDI ou pela taxa que você informar.' },
    { icone: 'pie-chart-outline', titulo: 'Fundos de Investimento', texto: 'Projeção pelo CDI ou pela taxa que você informar.' },
    { icone: 'pulse-outline', titulo: 'Renda Variável', texto: 'Ações, FIIs e ETFs. Projeção pela taxa que você informar.' },
    { icone: 'logo-bitcoin', titulo: 'Criptomoedas', texto: 'Projeção pela taxa que você informar.' },
    { icone: 'ellipsis-horizontal-circle-outline', titulo: 'Outros investimentos', texto: 'Para o que não se encaixa nos tipos acima.' },
];

/** Aba "Investimentos": o que dá para fazer com eles. */
const SOBRE_RECURSOS_INVESTIMENTO: ItemSobre[] = [
    { icone: 'add-circle-outline', titulo: 'Aportes', texto: 'Registre cada aplicação com valor, data e, se quiser, a taxa e o prazo.' },
    { icone: 'cash-outline', titulo: 'Rendimentos', texto: 'Lance o que cada investimento rendeu. Ele entra como entrada, ligado ao investimento.' },
    { icone: 'analytics-outline', titulo: 'Projeções', texto: 'Veja quanto cada aporte deve render, pela taxa dele ou por tipo, em 6, 12 ou 24 meses.' },
    { icone: 'business-outline', titulo: 'Taxas do Banco Central', texto: 'Selic, CDI, Poupança e IPCA atualizados todo dia, direto da fonte oficial.' },
];

/** O que é apagado ao excluir a conta (mostrado no aviso). */
const ITENS_EXCLUIDOS: { icone: keyof typeof Ionicons.glyphMap; texto: string }[] = [
    { icone: 'person-outline', texto: 'Seus dados pessoais e o acesso à conta' },
    { icone: 'trending-up-outline', texto: 'Todas as entradas registradas' },
    { icone: 'trending-down-outline', texto: 'Todas as saídas e investimentos' },
    { icone: 'stats-chart-outline', texto: 'Relatórios e histórico financeiro' },
    { icone: 'phone-portrait-outline', texto: 'Sessões abertas em todos os aparelhos' },
];

const ICONE_TEMA: Record<Tema, keyof typeof Ionicons.glyphMap> = {
    claro: 'sunny-outline',
    escuro: 'moon-outline',
    colorido: 'color-palette-outline',
};

/* ───────────────────────── UTILITÁRIOS DE COR ───────────────────────── */
function paraRgb(cor: string): [number, number, number] | null {
    const c = (cor ?? '').trim();
    if (c.startsWith('#')) {
        let h = c.slice(1);
        if (h.length === 3 || h.length === 4) {
            h = h.split('').map((x) => x + x).join('');
        }
        if (h.length >= 6) {
            const n = parseInt(h.slice(0, 6), 16);
            if (!Number.isNaN(n)) {
                return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
            }
        }
        return null;
    }
    const m = c.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function comAlfa(cor: string, alfa: number): string {
    const rgb = paraRgb(cor);
    return rgb ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alfa})` : cor;
}

function luminanciaRelativa(cor: string): number {
    const rgb = paraRgb(cor);
    if (!rgb) return 0;
    const [r, g, b] = rgb.map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string): number {
    const la = luminanciaRelativa(a);
    const lb = luminanciaRelativa(b);
    const [claro, escuro] = la > lb ? [la, lb] : [lb, la];
    return (claro + 0.05) / (escuro + 0.05);
}

function misturar(a: string, b: string, t: number): string {
    const ra = paraRgb(a);
    const rb = paraRgb(b);
    if (!ra || !rb) return a;
    const m = ra.map((v, i) => Math.round(v + (rb[i] - v) * t));
    return `rgb(${m[0]},${m[1]},${m[2]})`;
}

function garantirContraste(
    cor: string,
    fundos: string[],
    minimo: number,
    referencia: string
): string {
    const ok = (c: string) => fundos.every((f) => contraste(c, f) >= minimo);
    if (ok(cor)) return cor;
    for (let t = 0.15; t <= 1.0001; t += 0.15) {
        const candidata = misturar(cor, referencia, t);
        if (ok(candidata)) return candidata;
    }
    return referencia;
}

/** Cor de texto (branco ou preto) que fica legível sobre `fundo`. */
function textoSobre(fundo: string): string {
    return contraste('#FFFFFF', fundo) >= contraste('#000000', fundo)
        ? '#FFFFFF'
        : '#000000';
}

/* ───────────────────────── PALETA DERIVADA DO TEMA ───────────────────────── */
const CORES_PADRAO: CoresTema = {
    primary: '#6366F1',
    primaryDark: '#4F46E5',
    background: '#0B0A1A',
    surface: '#15132B',
    text: '#FFFFFF',
    textSecondary: '#A8A4C8',
    border: '#2A2745',
    success: '#34D399',
    error: '#F87171',
};

const ESPECTRO_PADRAO: Espectro = {
    violet: '#8B5CF6',
    cyan: '#06B6D4',
    emerald: '#10B981',
    amber: '#F59E0B',
    coral: '#F43F5E',
    pink: '#EC4899',
};

function normalizarCores(bruto: Partial<CoresTema> | undefined): CoresTema {
    const resultado: CoresTema = { ...CORES_PADRAO };
    (Object.keys(CORES_PADRAO) as (keyof CoresTema)[]).forEach((chave) => {
        const valor = bruto?.[chave];
        if (typeof valor === 'string' && paraRgb(valor)) {
            resultado[chave] = valor;
        } else if (__DEV__) {
            console.warn(
                `[Configuracoes] Cor "${chave}" ausente ou em formato não suportado. Usando valor padrão.`
            );
        }
    });
    return resultado;
}

/**
 * Mesma lógica da Home, de Transações e de Relatórios: o NOME do tema decide a
 * identidade (no 'colorido' entram as cores extras) e a luminância decide a legibilidade.
 */
function criarPaleta(bruto: CoresTema & Partial<Espectro>, tema: Tema) {
    const base = normalizarCores(bruto);
    const fundo = base.background;
    const escuro = luminanciaRelativa(base.text) > luminanciaRelativa(fundo);
    const colorido = tema === 'colorido';

    const fundosDeTexto = escuro ? [fundo] : [fundo, base.surface];

    const texto =
        contraste(base.text, fundo) >= 4.5
            ? base.text
            : contraste('#FFFFFF', fundo) >= contraste('#000000', fundo)
              ? '#FFFFFF'
              : '#000000';

    const textoSuave = garantirContraste(base.textSecondary, fundosDeTexto, 4.5, texto);
    const textoFraco = garantirContraste(base.textSecondary, fundosDeTexto, 3.2, texto);
    const primaria = garantirContraste(base.primary, fundosDeTexto, 3, texto);
    const vermelho = garantirContraste(base.error, fundosDeTexto, 3, texto);

    const cores = {} as Espectro;
    (Object.keys(ESPECTRO_PADRAO) as (keyof Espectro)[]).forEach((chave) => {
        const valor = bruto?.[chave];
        const valida = typeof valor === 'string' && paraRgb(valor) ? valor : null;
        if (colorido && !valida && __DEV__) {
            console.warn(`[Configuracoes] Tema colorido sem a cor "${chave}". Usando valor padrão.`);
        }
        cores[chave] = garantirContraste(valida ?? ESPECTRO_PADRAO[chave], fundosDeTexto, 2.4, texto);
    });

    const corBrilho = contraste(primaria, fundo) >= 1.6 ? primaria : texto;

    const blobs = colorido
        ? [
              { cor: cores.violet, cx: '58%', cy: '22%', rx: '80%', ry: '38%', op: 0.26 },
              { cor: cores.cyan, cx: '0%', cy: '44%', rx: '62%', ry: '28%', op: 0.18 },
              { cor: cores.pink, cx: '100%', cy: '12%', rx: '58%', ry: '26%', op: 0.18 },
          ]
        : [
              { cor: corBrilho, cx: '58%', cy: '30%', rx: '80%', ry: '46%', op: escuro ? 0.5 : 0.1 },
              { cor: corBrilho, cx: '8%', cy: '6%', rx: '60%', ry: '28%', op: escuro ? 0.3 : 0.06 },
          ];

    const bordaClara = contraste(base.border, base.surface) >= 1.1 ? base.border : comAlfa(texto, 0.14);

    return {
        tema,
        colorido,
        escuro,
        fundoBase: fundo,
        texto,
        textoSuave,
        textoFraco,
        divisor: comAlfa(texto, escuro ? 0.12 : 0.1),
        botaoSuave: comAlfa(texto, 0.07),

        cartaoFundo: escuro ? comAlfa(texto, 0.06) : base.surface,
        cartaoBorda: escuro ? comAlfa(texto, 0.12) : bordaClara,

        // Fundo sólido (o pop-up não pode ser translúcido sobre o escurecimento).
        superficie: base.surface,

        primaria,
        primariaFundo: comAlfa(primaria, 0.16),

        vermelho,
        vermelhoFundo: comAlfa(vermelho, 0.12),

        cores,
        blobs,
        corBrilho,

        mesclaEspectro: [cores.violet, cores.cyan, cores.emerald, cores.amber, cores.coral, cores.pink],
    };
}

type Paleta = ReturnType<typeof criarPaleta>;
type Estilos = ReturnType<typeof criarEstilos>;

/* ───────────────────────── COMPONENTES VISUAIS ───────────────────────── */
function FundoBrilho({ P }: { P: Paleta }) {
    const { width } = Dimensions.get('window');
    const respiro = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(respiro, { toValue: 1, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
                Animated.timing(respiro, { toValue: 0, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            ])
        );
        loop.start();
        return () => loop.stop();
    }, [respiro]);

    const opacidade = respiro.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] });

    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Animated.View style={{ opacity: opacidade }}>
                <Svg width={width} height={640}>
                    <Defs>
                        {P.blobs.map((b, i) => (
                            <RadialGradient key={i} id={`brilhoC${i}`} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry}>
                                <Stop offset="0" stopColor={b.cor} stopOpacity={b.op} />
                                <Stop offset="0.55" stopColor={b.cor} stopOpacity={b.op * 0.35} />
                                <Stop offset="1" stopColor={P.fundoBase} stopOpacity="0" />
                            </RadialGradient>
                        ))}
                    </Defs>
                    {P.blobs.map((_, i) => (
                        <Rect key={i} x={0} y={0} width={width} height={640} fill={`url(#brilhoC${i})`} />
                    ))}
                </Svg>
            </Animated.View>
        </View>
    );
}

function Cartao({
    children,
    style,
    estilos,
}: {
    children: ReactNode;
    style?: StyleProp<ViewStyle>;
    estilos: Estilos;
}) {
    return <View style={[estilos.cartao, style]}>{children}</View>;
}

/**
 * Degradê que preenche o elemento pai (que deve ter overflow: 'hidden' e borderRadius).
 * Só use quando P.colorido for verdadeiro. O `id` precisa ser único para cada degradê na tela.
 */
function Mescla({
    id,
    cores,
    opacidade = 1,
    direcao = 'diagonal',
}: {
    id: string;
    cores: string[];
    opacidade?: number;
    direcao?: 'horizontal' | 'diagonal';
}) {
    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
                <Defs>
                    <LinearGradient id={id} x1="0" y1="0" x2="1" y2={direcao === 'diagonal' ? '1' : '0'}>
                        {cores.map((cor, i) => (
                            <Stop
                                key={i}
                                offset={cores.length > 1 ? i / (cores.length - 1) : 0}
                                stopColor={cor}
                                stopOpacity={opacidade}
                            />
                        ))}
                    </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
            </Svg>
        </View>
    );
}

/** Linha de configuração: ícone circular + textos + valor opcional + seta. */
function ItemConfiguracao({
    id,
    icone,
    cor,
    titulo,
    descricao,
    valor,
    onPress,
    ultimo = false,
    P,
    estilos,
}: {
    id: string;
    icone: keyof typeof Ionicons.glyphMap;
    cor: string;
    titulo: string;
    descricao?: string;
    valor?: string;
    onPress?: () => void;
    ultimo?: boolean;
    P: Paleta;
    estilos: Estilos;
}) {
    return (
        <TouchableOpacity
            style={[estilos.item, ultimo && estilos.itemUltimo]}
            activeOpacity={0.7}
            onPress={onPress}
            disabled={!onPress}
            accessibilityRole={onPress ? 'button' : undefined}
            accessibilityLabel={valor ? `${titulo}: ${valor}` : titulo}
        >
            <View style={[estilos.itemIcone, { backgroundColor: comAlfa(cor, 0.14) }]}>
                {P.colorido && <Mescla id={`iconeItem-${id}`} cores={[cor, P.cores.pink]} opacidade={0.22} />}
                <Ionicons name={icone} size={20} color={cor} />
            </View>

            <View style={estilos.itemTextos}>
                <Text style={estilos.itemTitulo}>{titulo}</Text>
                {descricao ? <Text style={estilos.itemDescricao}>{descricao}</Text> : null}
            </View>

            {valor ? (
                <View style={estilos.itemValorPill}>
                    <Text style={estilos.itemValor}>{valor}</Text>
                </View>
            ) : null}

            {onPress ? <Ionicons name="chevron-forward" size={19} color={P.textoFraco} /> : null}
        </TouchableOpacity>
    );
}

/* ───────────────────────── TELA ───────────────────────── */
export default function Configuracoes() {

    const contextoTema = useTheme();
    const { sair, token } = useSessao();

    // Tema atual: qualquer valor inválido, null ou undefined usa o escuro.
    const tema: Tema = ehTemaValido(contextoTema.tema) ? contextoTema.tema : 'escuro';

    const paletas: Record<Tema, ThemeColors> = {
        claro: LightColors,
        escuro: DarkColors,
        colorido: RainbowColors,
    };

    const Colors: ThemeColors = contextoTema.Colors ?? paletas[tema];
    const setTema = contextoTema.setTema;
    const carregando = contextoTema.carregando;

    const P = useMemo(() => criarPaleta(Colors, tema), [Colors, tema]);
    const { tipo: tipoLayout } = useLayout();
    const desktop = tipoLayout === 'desktop';
    const celular = tipoLayout === 'celular';
    const styles = useMemo(() => criarEstilos(P, tipoLayout), [P, tipoLayout]);
    const { abrirAssistente } = useAssistente();
    const PD = usePaleta(); // paleta da base visual (botão do assistente)

    // Cores de cada pré-visualização do pop-up (cada opção mostra a própria paleta).
    const previas = useMemo(
        () =>
            OPCOES_TEMA.map((opcao) => {
                const p = normalizarCores(paletas[opcao]);
                const bruta = paletas[opcao] as unknown as Partial<Espectro>;
                const arco = [
                    bruta.violet ?? ESPECTRO_PADRAO.violet,
                    bruta.cyan ?? ESPECTRO_PADRAO.cyan,
                    bruta.emerald ?? ESPECTRO_PADRAO.emerald,
                    bruta.amber ?? ESPECTRO_PADRAO.amber,
                    bruta.coral ?? ESPECTRO_PADRAO.coral,
                    bruta.pink ?? ESPECTRO_PADRAO.pink,
                ];
                return { opcao, fundo: p.background, superficie: p.surface, primaria: p.primary, borda: p.border, arco };
            }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        []
    );

    //////////////////
    // ESTADOS DO POP-UP DE APARÊNCIA
    //////////////////

    const [modalAparencia, setModalAparencia] = useState(false);
    const [temaSelecionado, setTemaSelecionado] = useState<Tema>(tema);

    // Pop-ups informativos.
    const [modalSobre, setModalSobre] = useState(false);
    const [modalLegal, setModalLegal] = useState(false);
    const { height: alturaTela } = useWindowDimensions();
    const [abaSobre, setAbaSobre] = useState<'geral' | 'investimentos'>('geral');
    const [modalSair, setModalSair] = useState(false);

    // Mantém a seleção do modal sincronizada com o tema validado.
    useEffect(() => {
        setTemaSelecionado(tema);
    }, [tema]);

    //////////////////
    // SAIR DA CONTA
    //////////////////

    const abrirSair = () => setModalSair(true);

    const confirmarSair = async () => {
        setModalSair(false);

        try {
            // Apaga o token e encerra a sessão; o GuardaRotas (app/_layout.tsx) leva para o login.
            await sair();
        } catch (error) {
            Alert.alert('Erro', 'Não foi possível sair da sua conta.');
        }
    };

    //////////////////
    // SENHA OPCIONAL (contas Google)
    //////////////////

    // null = ainda carregando ou servidor indisponível (a seção não aparece).
    const [statusSenha, setStatusSenha] = useState<StatusSenha | null>(null);

    const [modalSenha, setModalSenha] = useState(false);
    const [novaSenha, setNovaSenha] = useState('');
    const [confirmarSenha, setConfirmarSenha] = useState('');
    const [mostrarNovaSenha, setMostrarNovaSenha] = useState(false);
    const [erroSenha, setErroSenha] = useState('');
    const [salvandoSenha, setSalvandoSenha] = useState(false);

    // Atualiza sempre que a aba Configurações recebe o foco.
    useFocusEffect(
        useCallback(() => {
            if (!token) return;

            let ativo = true;

            consultarStatusSenha(token)
                .then((status) => {
                    if (ativo) setStatusSenha(status);
                })
                .catch((erro) => {
                    console.warn('Não foi possível consultar a senha da conta:', erro);
                });

            return () => {
                ativo = false;
            };
        }, [token])
    );

    const contaGoogle = statusSenha?.provedorLogin === 'GOOGLE';

    const abrirDefinirSenha = () => {
        setNovaSenha('');
        setConfirmarSenha('');
        setMostrarNovaSenha(false);
        setErroSenha('');
        setModalSenha(true);
    };

    const fecharDefinirSenha = () => {
        if (salvandoSenha) return;
        setModalSenha(false);
        setNovaSenha('');
        setConfirmarSenha('');
    };

    const salvarSenha = async () => {
        if (!token || salvandoSenha) return;

        if (novaSenha.trim() === '' || confirmarSenha.trim() === '') {
            setErroSenha('Preencha a senha e a confirmação.');
            return;
        }

        if (novaSenha !== confirmarSenha) {
            setErroSenha('As senhas não coincidem.');
            return;
        }

        setErroSenha('');
        setSalvandoSenha(true);

        try {
            const resposta = await definirSenha(token, novaSenha, confirmarSenha);

            if (!resposta.sucesso) {
                setErroSenha(resposta.mensagem || 'Não foi possível definir a senha.');
                return;
            }

            setStatusSenha((atual) => (atual ? { ...atual, possuiSenha: true } : atual));
            setModalSenha(false);
            setNovaSenha('');
            setConfirmarSenha('');

            Alert.alert(
                'Senha definida',
                'A partir de agora, ao entrar com o Google, sua senha também será pedida. Você também pode entrar com e-mail e senha.'
            );
        } catch (erro) {
            console.warn(erro);
            setErroSenha('Não foi possível se conectar ao servidor.');
        } finally {
            setSalvandoSenha(false);
        }
    };

    //////////////////
    // EXCLUIR CONTA (aviso → código por e-mail → exclusão definitiva)
    //////////////////

    const [modalExcluir, setModalExcluir] = useState(false);
    const [etapaExcluir, setEtapaExcluir] = useState<'aviso' | 'codigo'>('aviso');
    const [cienteExclusao, setCienteExclusao] = useState(false);
    const [codigoExclusao, setCodigoExclusao] = useState('');
    const [erroExclusao, setErroExclusao] = useState('');
    const [infoExclusao, setInfoExclusao] = useState('');
    const [processandoExclusao, setProcessandoExclusao] = useState(false);

    const abrirExcluir = () => {
        setEtapaExcluir('aviso');
        setCienteExclusao(false);
        setCodigoExclusao('');
        setErroExclusao('');
        setInfoExclusao('');
        setModalExcluir(true);
    };

    const fecharExcluir = () => {
        if (processandoExclusao) return;
        setModalExcluir(false);
        setCodigoExclusao('');
    };

    // Passo 1 (e "reenviar"): envia o código de 6 dígitos para o e-mail.
    const enviarCodigoExclusao = async () => {
        if (!token || processandoExclusao) return;

        setErroExclusao('');
        setInfoExclusao('');
        setProcessandoExclusao(true);

        try {
            const resposta = await solicitarExclusaoConta(token);

            if (!resposta.sucesso) {
                setErroExclusao(resposta.mensagem || 'Não foi possível enviar o código.');
                return;
            }

            setCodigoExclusao('');
            setInfoExclusao(resposta.mensagem || 'Código enviado para o seu e-mail.');
            setEtapaExcluir('codigo');
        } catch (erro) {
            console.warn(erro);
            setErroExclusao('Não foi possível se conectar ao servidor.');
        } finally {
            setProcessandoExclusao(false);
        }
    };

    // Passo 2: confirma o código e exclui tudo definitivamente.
    const confirmarExclusao = async () => {
        if (!token || processandoExclusao) return;

        if (!/^\d{6}$/.test(codigoExclusao)) {
            setErroExclusao('Digite o código de 6 dígitos.');
            return;
        }

        setErroExclusao('');
        setProcessandoExclusao(true);

        try {
            const resposta = await confirmarExclusaoConta(token, codigoExclusao);

            if (!resposta.sucesso) {
                setErroExclusao(resposta.mensagem || 'Não foi possível excluir a conta.');
                setProcessandoExclusao(false);
                return;
            }

            // Conta apagada: encerra a sessão; o GuardaRotas leva para o login.
            setModalExcluir(false);
            setProcessandoExclusao(false);
            await sair();
        } catch (erro) {
            console.warn(erro);
            setErroExclusao('Não foi possível se conectar ao servidor.');
            setProcessandoExclusao(false);
        }
    };

    //////////////////
    // ALTERAR TEMA
    //////////////////

    const alterarTema = async (novoTema: Tema) => {
        const temaValidado: Tema = ehTemaValido(novoTema) ? novoTema : 'escuro';

        try {
            // O ThemeContext atualiza todas as telas que o utilizam; não precisa recarregar.
            await setTema(temaValidado);
        } catch (error) {
            Alert.alert('Erro', 'Não foi possível alterar o tema do aplicativo.');
        }
    };

    const abrirAparencia = () => {
        // Evita alterações durante o carregamento inicial.
        if (carregando) {
            Alert.alert('Aguarde', 'Estamos carregando as preferências do aplicativo.');
            return;
        }

        setTemaSelecionado(tema);
        setModalAparencia(true);
    };

    const confirmarAparencia = async () => {
        setModalAparencia(false);

        const temaValidado: Tema = ehTemaValido(temaSelecionado) ? temaSelecionado : 'escuro';

        // Só envia ao contexto se o tema escolhido for diferente do atual.
        if (temaValidado !== tema) {
            await alterarTema(temaValidado);
        }
    };

    const abrirSobre = () => {
        setAbaSobre('geral');
        setModalSobre(true);
    };

    /** Uma linha de recurso do pop-up "Sobre" (ícone + título + texto). */
    const renderItemSobre = (item: ItemSobre, i: number, prefixo: string) => {
        const cor = P.colorido ? P.mesclaEspectro[i % P.mesclaEspectro.length] : P.primaria;
        return (
            <View key={`${prefixo}-${item.titulo}`} style={styles.sobreLinha}>
                <View style={[styles.sobreIcone, { backgroundColor: comAlfa(cor, 0.14) }]}>
                    {P.colorido && (
                        <Mescla id={`sobreIcone-${prefixo}-${i}`} cores={[cor, P.cores.pink]} opacidade={0.22} />
                    )}
                    <Ionicons name={item.icone} size={18} color={cor} />
                </View>

                <View style={styles.sobreTextos}>
                    <Text style={styles.sobreTitulo}>{item.titulo}</Text>
                    <Text style={styles.sobreRecursoTexto}>{item.texto}</Text>
                </View>
            </View>
        );
    };

    function irParaConta() {
        router.push('../(dadosSecurity)/DadosPessoais');
    }

    // Mesma tela da engrenagem do chat (personalidade e emojis do consultor)
    function irParaConsultor() {
        router.push('../(dadosSecurity)/PersonalizarConsultor');
    }

    // Cada item ganha uma cor do espectro no tema colorido; nos demais usa a primária.
    const corConta = P.colorido ? P.cores.violet : P.primaria;
    const corAparencia = P.colorido ? P.cores.pink : P.primaria;
    const corConsultor = P.colorido ? P.cores.amber : P.primaria;
    const corSobre = P.colorido ? P.cores.cyan : P.primaria;
    const corVersao = P.colorido ? P.cores.emerald : P.primaria;
    const corPrivacidade = P.colorido ? P.cores.violet : P.primaria;
    const corSeguranca = P.colorido ? P.cores.amber : P.primaria;

    //////////////////
    // TELA
    //////////////////

    // Botão do assistente (no computador ele fica na barra superior)
    const assistente = (
        <BotaoAssistente
            P={PD}
            pagina="configuracoes"
            onPress={() => abrirAssistente('configuracoes')}
            compacto={celular}
        />
    );

    const cabecalho = (
        <View style={styles.topo}>
            {celular && (
                <TouchableOpacity
                    style={styles.botaoVoltar}
                    onPress={() => router.back()}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel="Voltar"
                >
                    <Ionicons name="arrow-back" size={21} color={P.texto} />
                </TouchableOpacity>
            )}

            <View style={styles.topoTextos}>
                <Text style={styles.sobretitulo} numberOfLines={1}>
                    Personalize sua experiência
                </Text>
                <Text style={styles.titulo} numberOfLines={1}>
                    Configurações
                </Text>
            </View>
        </View>
    );

    // Minha conta
    const blocoConta = (
        <View style={styles.secao}>
            <Text style={styles.tituloSecao}>Conta</Text>

            <TouchableOpacity
                activeOpacity={0.8}
                onPress={irParaConta}
                accessibilityRole="button"
                accessibilityLabel="Minha conta"
            >
                <Cartao estilos={styles} style={styles.contaCartao}>
                    {P.colorido && (
                        <View style={styles.faixa}>
                            <Mescla id="faixaConta" cores={P.mesclaEspectro} direcao="horizontal" />
                        </View>
                    )}
    
                    <View style={[styles.avatar, { backgroundColor: comAlfa(corConta, 0.14) }]}>
                        {P.colorido && <Mescla id="avatarConta" cores={[corConta, P.cores.pink]} opacidade={0.22} />}
                        <Ionicons name="person" size={26} color={corConta} />
                    </View>
    
                    <View style={styles.contaTextos}>
                        <Text style={styles.contaTitulo}>Minha conta</Text>
                        <Text style={styles.contaDescricao}>
                            Gerencie seus dados e sua segurança.
                        </Text>
                    </View>
    
                    <View style={styles.contaSeta}>
                        <Ionicons name="chevron-forward" size={19} color={corConta} />
                    </View>
                </Cartao>
            </TouchableOpacity>
        </View>
    );

    // Segurança — somente contas criadas pelo Google
    const blocoSeguranca = contaGoogle ? (
        <View style={styles.secao}>
            <Text style={styles.tituloSecao}>Segurança</Text>

            <Cartao estilos={styles} style={styles.listaCartao}>
                {statusSenha?.possuiSenha ? (
                    <ItemConfiguracao
                        id="senhaConta"
                        icone="shield-checkmark-outline"
                        cor={corSeguranca}
                        titulo="Senha da conta"
                        descricao="Ao entrar com o Google, sua senha também é pedida."
                        valor="Ativa"
                        ultimo
                        P={P}
                        estilos={styles}
                    />
                ) : (
                    <ItemConfiguracao
                        id="definirSenha"
                        icone="key-outline"
                        cor={corSeguranca}
                        titulo="Definir senha"
                        descricao="Opcional. Proteja seu login Google com uma senha."
                        valor="Opcional"
                        onPress={abrirDefinirSenha}
                        ultimo
                        P={P}
                        estilos={styles}
                    />
                )}
            </Cartao>
        </View>
    ) : null;

    const blocoPreferencias = (
        <View style={styles.secao}>
            <Text style={styles.tituloSecao}>Preferências</Text>

            <Cartao estilos={styles} style={styles.listaCartao}>
                <ItemConfiguracao
                    id="consultor"
                    icone="sparkles-outline"
                    cor={corConsultor}
                    titulo="Personalizar seu consultor"
                    descricao="Personalidade e emojis do consultor financeiro."
                    onPress={irParaConsultor}
                    P={P}
                    estilos={styles}
                />
                <ItemConfiguracao
                    id="aparencia"
                    icone="color-palette-outline"
                    cor={corAparencia}
                    titulo="Aparência"
                    descricao="Tema do aplicativo."
                    valor={NOME_TEMA[tema]}
                    onPress={abrirAparencia}
                    ultimo
                    P={P}
                    estilos={styles}
                />
            </Cartao>
        </View>
    );

    const blocoSobre = (
        <View style={styles.secao}>
            <Text style={styles.tituloSecao}>Sobre</Text>

            <Cartao estilos={styles} style={styles.listaCartao}>
                <ItemConfiguracao
                    id="sobre"
                    icone="information-circle-outline"
                    cor={corSobre}
                    titulo="Sobre o Saldin"
                    descricao="Informações sobre o aplicativo."
                    onPress={abrirSobre}
                    P={P}
                    estilos={styles}
                />

                <ItemConfiguracao
                    id="privacidade"
                    icone="shield-checkmark-outline"
                    cor={corPrivacidade}
                    titulo="Privacidade e termos"
                    descricao="Política de privacidade e termos de uso."
                    onPress={() => setModalLegal(true)}
                    P={P}
                    estilos={styles}
                />

                <ItemConfiguracao
                    id="versao"
                    icone="code-slash-outline"
                    cor={corVersao}
                    titulo="Versão do aplicativo"
                    descricao={NOME_COMPLETO_APP}
                    valor="1.0.0"
                    ultimo
                    P={P}
                    estilos={styles}
                />
            </Cartao>
        </View>
    );

    // Sair e excluir conta
    const blocoSaida = (
        <View>
            <TouchableOpacity
                style={styles.botaoSair}
                onPress={abrirSair}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Sair da conta"
            >
                <Ionicons name="log-out-outline" size={21} color={P.vermelho} />
                <Text style={styles.textoBotaoSair}>Sair da conta</Text>
            </TouchableOpacity>

            <Text style={styles.sairDescricao}>
                Encerra sua sessão neste aparelho. Seus dados continuam salvos na sua conta.
            </Text>

            {/* EXCLUIR MINHA CONTA — cor neutra para não confundir com "Sair" */}

            <TouchableOpacity
                style={styles.botaoExcluir}
                onPress={abrirExcluir}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Excluir minha conta"
            >
                <Ionicons name="trash-outline" size={20} color={P.textoSuave} />
                <Text style={styles.textoBotaoExcluir}>Excluir minha conta</Text>
            </TouchableOpacity>

            <Text style={styles.sairDescricao}>
                Apaga definitivamente sua conta e todos os seus dados. Pediremos uma confirmação por e-mail.
            </Text>
        </View>
    );

    return (
        <View style={styles.container}>
            <FundoBrilho P={P} />

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                {desktop ? (
                    <>
                        {cabecalho}
                        {/* Computador: conta e preferências à esquerda; sobre e saída à direita */}
                        <View style={styles.linha}>
                            <View style={styles.colunaMetade}>
                                {blocoConta}
                                {blocoSeguranca}
                                {blocoPreferencias}
                            </View>
                            <View style={styles.colunaMetade}>
                                {blocoSobre}
                                {blocoSaida}
                            </View>
                        </View>
                    </>
                ) : (
                    <>
                        {assistente}
                        {cabecalho}
                        {blocoConta}
                        {blocoSeguranca}
                        {blocoPreferencias}
                        {blocoSobre}
                        {blocoSaida}
                    </>
                )}

                <Text style={styles.rodape}>{NOME_COMPLETO_APP}</Text>
            </ScrollView>

            {/* POP-UP DE APARÊNCIA */}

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
                    {/* activeOpacity={1} evita fechar ao tocar dentro da caixa */}
                    <TouchableOpacity style={styles.modalCartao} activeOpacity={1}>
                        {P.colorido && (
                            <View style={styles.faixa}>
                                <Mescla id="faixaModal" cores={P.mesclaEspectro} direcao="horizontal" />
                            </View>
                        )}

                        <View style={styles.modalIcone}>
                            <Ionicons name="color-palette-outline" size={24} color={P.primaria} />
                        </View>

                        <Text style={styles.modalTitulo}>Aparência</Text>
                        <Text style={styles.modalDescricao}>
                            Escolha a paleta de cores do aplicativo.
                        </Text>

                        <View style={styles.opcoesContainer}>
                            {previas.map((previa) => {
                                const selecionado = temaSelecionado === previa.opcao;

                                return (
                                    <TouchableOpacity
                                        key={previa.opcao}
                                        style={[styles.opcaoTema, selecionado && styles.opcaoTemaSelecionada]}
                                        activeOpacity={0.7}
                                        onPress={() => setTemaSelecionado(previa.opcao)}
                                        accessibilityRole="radio"
                                        accessibilityState={{ selected: selecionado }}
                                        accessibilityLabel={`Tema ${NOME_TEMA[previa.opcao]}`}
                                    >
                                        {/* Miniatura da paleta */}
                                        <View
                                            style={[
                                                styles.opcaoPrevia,
                                                { backgroundColor: previa.fundo, borderColor: previa.borda },
                                            ]}
                                        >
                                            {previa.opcao === 'colorido' ? (
                                                <Mescla id="previaColorido" cores={previa.arco} direcao="horizontal" opacidade={0.9} />
                                            ) : (
                                                <>
                                                    <View style={[styles.previaBarra, { backgroundColor: previa.superficie, borderColor: previa.borda }]} />
                                                    <View style={[styles.previaPonto, { backgroundColor: previa.primaria }]} />
                                                </>
                                            )}
                                        </View>

                                        <View style={styles.opcaoRotulo}>
                                            <Ionicons
                                                name={ICONE_TEMA[previa.opcao]}
                                                size={15}
                                                color={selecionado ? P.primaria : P.textoSuave}
                                            />
                                            <Text style={[styles.opcaoTexto, selecionado && styles.opcaoTextoSelecionado]}>
                                                {NOME_TEMA[previa.opcao]}
                                            </Text>
                                        </View>

                                        {selecionado && (
                                            <Ionicons
                                                name="checkmark-circle"
                                                size={20}
                                                color={P.primaria}
                                                style={styles.opcaoCheck}
                                            />
                                        )}
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        <View style={styles.modalBotoes}>
                            <TouchableOpacity
                                style={styles.botaoCancelar}
                                activeOpacity={0.7}
                                onPress={() => setModalAparencia(false)}
                                accessibilityRole="button"
                            >
                                <Text style={styles.textoBotaoCancelar}>Cancelar</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.botaoConfirmar}
                                activeOpacity={0.7}
                                onPress={confirmarAparencia}
                                accessibilityRole="button"
                            >
                                <Text style={styles.textoBotaoConfirmar}>Confirmar</Text>
                            </TouchableOpacity>
                        </View>
                    </TouchableOpacity>
                </TouchableOpacity>
            </Modal>

            {/* POP-UP: SOBRE O MYFINANCES */}

            <Modal
                visible={modalSobre}
                transparent
                animationType="fade"
                onRequestClose={() => setModalSobre(false)}
            >
                <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setModalSobre(false)}
                >
                    {/* View que "segura" o toque: tocar dentro não fecha o pop-up,
                        e a rolagem do conteúdo continua funcionando. */}
                    <View
                        style={[styles.modalCartao, styles.sobreCartao]}
                        onStartShouldSetResponder={() => true}
                    >
                        {P.colorido && (
                            <View style={styles.faixa}>
                                <Mescla id="faixaSobre" cores={P.mesclaEspectro} direcao="horizontal" />
                            </View>
                        )}

                        <View style={styles.sobreLogo}>
                            <LogoSaldin altura={64} fundoEscuro={P.escuro} colorido={P.colorido} />
                        </View>
                        <Text style={styles.sobreVersao}>Versão 1.0.0</Text>

                        {/* ABAS */}
                        <View style={styles.sobreAbas} accessibilityRole="tablist">
                            {([
                                { id: 'geral', rotulo: 'Visão geral', icone: 'apps-outline' },
                                { id: 'investimentos', rotulo: 'Investimentos', icone: 'wallet-outline' },
                            ] as const).map((aba) => {
                                const ativa = abaSobre === aba.id;
                                return (
                                    <TouchableOpacity
                                        key={aba.id}
                                        style={[styles.sobreAba, ativa && styles.sobreAbaAtiva]}
                                        activeOpacity={0.7}
                                        onPress={() => setAbaSobre(aba.id)}
                                        accessibilityRole="tab"
                                        accessibilityState={{ selected: ativa }}
                                    >
                                        <Ionicons
                                            name={aba.icone}
                                            size={15}
                                            color={ativa ? textoSobre(P.primaria) : P.textoSuave}
                                        />
                                        <Text style={[styles.sobreAbaTexto, ativa && styles.sobreAbaTextoAtivo]}>
                                            {aba.rotulo}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* CONTEÚDO (rola quando não cabe na tela) */}
                        <ScrollView
                            // Altura máxima explícita: o pop-up inteiro ocupa até 88% da tela,
                            // descontando cabeçalho + abas (~190) e o botão (~70).
                            style={[styles.sobreRolagem, { maxHeight: Math.max(180, Math.round(alturaTela * 0.88) - 260) }]}
                            contentContainerStyle={styles.sobreRolagemConteudo}
                            showsVerticalScrollIndicator={false}
                        >
                            {abaSobre === 'geral' ? (
                                <>
                                    <Text style={styles.sobreTexto}>
                                        O Saldin é um aplicativo de gerenciamento financeiro pessoal. Registre o
                                        que entra, o que sai e o que você investe, descubra para onde vai o seu
                                        dinheiro e acompanhe como suas finanças evoluem ao longo do ano.
                                    </Text>

                                    <View style={styles.sobreLista}>
                                        {SOBRE_RECURSOS.map((item, i) => renderItemSobre(item, i, 'geral'))}
                                    </View>
                                </>
                            ) : (
                                <>
                                    <Text style={styles.sobreTexto}>
                                        Acompanhe a sua carteira: quanto você já aplicou, quanto rendeu e quanto
                                        cada aporte deve render daqui para frente.
                                    </Text>

                                    <Text style={styles.sobreSubtitulo}>Tipos que você pode acompanhar</Text>
                                    <View style={styles.sobreLista}>
                                        {SOBRE_TIPOS_INVESTIMENTO.map((item, i) => renderItemSobre(item, i, 'tipo'))}
                                    </View>

                                    <Text style={styles.sobreSubtitulo}>O que dá para fazer</Text>
                                    <View style={styles.sobreLista}>
                                        {SOBRE_RECURSOS_INVESTIMENTO.map((item, i) => renderItemSobre(item, i + 2, 'recurso'))}
                                    </View>

                                    <Text style={styles.sobreAviso}>
                                        As projeções são estimativas e não garantem rentabilidade futura.
                                    </Text>
                                </>
                            )}
                        </ScrollView>

                        {/* Botão sempre visível, fora da rolagem */}
                        <TouchableOpacity
                            style={styles.sobreBotao}
                            activeOpacity={0.7}
                            onPress={() => setModalSobre(false)}
                            accessibilityRole="button"
                        >
                            <Text style={styles.textoBotaoConfirmar}>Entendi</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* POP-UP: PRIVACIDADE E TERMOS */}
            <DocumentosLegais visivel={modalLegal} aoFechar={() => setModalLegal(false)} P={P} />

            {/* POP-UP: SAIR DA CONTA */}

            <Modal
                visible={modalSair}
                transparent
                animationType="fade"
                onRequestClose={() => setModalSair(false)}
            >
                <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setModalSair(false)}
                >
                    <TouchableOpacity style={styles.modalCartao} activeOpacity={1}>
                        <View style={styles.modalIconeSair}>
                            <Ionicons name="log-out-outline" size={24} color={P.vermelho} />
                        </View>

                        <Text style={styles.modalTitulo}>Sair da conta?</Text>
                        <Text style={styles.modalDescricao}>
                            Você será desconectado deste aparelho e precisará entrar novamente para ver as
                            suas finanças. Seus dados continuam salvos na sua conta.
                        </Text>

                        <View style={styles.modalBotoes}>
                            <TouchableOpacity
                                style={styles.botaoCancelar}
                                activeOpacity={0.7}
                                onPress={() => setModalSair(false)}
                                accessibilityRole="button"
                            >
                                <Text style={styles.textoBotaoCancelar}>Cancelar</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.botaoSairConfirmar}
                                activeOpacity={0.7}
                                onPress={confirmarSair}
                                accessibilityRole="button"
                            >
                                <Text style={styles.textoBotaoSairConfirmar}>Sair</Text>
                            </TouchableOpacity>
                        </View>
                    </TouchableOpacity>
                </TouchableOpacity>
            </Modal>

            {/* POP-UP: EXCLUIR CONTA */}

            <Modal
                visible={modalExcluir}
                transparent
                animationType="fade"
                onRequestClose={fecharExcluir}
            >
                <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={fecharExcluir}
                >
                    <TouchableOpacity style={styles.modalCartao} activeOpacity={1}>
                        <View style={styles.modalIconeSair}>
                            <Ionicons
                                name={etapaExcluir === 'aviso' ? 'warning-outline' : 'mail-unread-outline'}
                                size={24}
                                color={P.vermelho}
                            />
                        </View>

                        {etapaExcluir === 'aviso' ? (
                            <>
                                <Text style={styles.modalTitulo}>Excluir sua conta?</Text>
                                <Text style={styles.modalDescricao}>
                                    Esta ação é <Text style={styles.textoForte}>permanente</Text> e{' '}
                                    <Text style={styles.textoForte}>não pode ser desfeita</Text>. Tudo o que
                                    está na sua conta será destruído e não será possível recuperar:
                                </Text>

                                <View style={styles.excluirLista}>
                                    {ITENS_EXCLUIDOS.map((item) => (
                                        <View key={item.texto} style={styles.excluirLinha}>
                                            <Ionicons name={item.icone} size={17} color={P.vermelho} />
                                            <Text style={styles.excluirLinhaTexto}>{item.texto}</Text>
                                        </View>
                                    ))}
                                </View>

                                {/* Confirmação consciente antes de enviar o código */}
                                <TouchableOpacity
                                    style={styles.cienteLinha}
                                    activeOpacity={0.7}
                                    onPress={() => setCienteExclusao(!cienteExclusao)}
                                    accessibilityRole="checkbox"
                                    accessibilityState={{ checked: cienteExclusao }}
                                >
                                    <Ionicons
                                        name={cienteExclusao ? 'checkbox' : 'square-outline'}
                                        size={22}
                                        color={cienteExclusao ? P.vermelho : P.textoSuave}
                                    />
                                    <Text style={styles.cienteTexto}>
                                        Entendo que todos os meus dados serão apagados para sempre.
                                    </Text>
                                </TouchableOpacity>
                            </>
                        ) : (
                            <>
                                <Text style={styles.modalTitulo}>Confirme a exclusão</Text>
                                <Text style={styles.modalDescricao}>
                                    {infoExclusao || 'Enviamos um código de 6 dígitos para o seu e-mail.'} O código
                                    vale por 10 minutos. Ao confirmar, sua conta será excluída imediatamente.
                                </Text>

                                <View style={styles.senhaCampo}>
                                    <Ionicons name="keypad-outline" size={19} color={P.textoSuave} />
                                    <TextInput
                                        style={[styles.senhaInput, styles.codigoInput]}
                                        placeholder="000000"
                                        placeholderTextColor={P.textoFraco}
                                        value={codigoExclusao}
                                        onChangeText={(texto) => setCodigoExclusao(texto.replace(/\D/g, '').slice(0, 6))}
                                        keyboardType="number-pad"
                                        maxLength={6}
                                        autoFocus
                                        accessibilityLabel="Código de confirmação"
                                    />
                                </View>

                                <TouchableOpacity
                                    onPress={enviarCodigoExclusao}
                                    disabled={processandoExclusao}
                                    hitSlop={8}
                                    accessibilityRole="button"
                                >
                                    <Text style={styles.reenviarTexto}>Não recebeu? Reenviar código</Text>
                                </TouchableOpacity>
                            </>
                        )}

                        {!!erroExclusao && (
                            <View style={[styles.senhaErro, styles.excluirErro]}>
                                <Ionicons name="alert-circle-outline" size={17} color={P.vermelho} />
                                <Text style={styles.senhaErroTexto}>{erroExclusao}</Text>
                            </View>
                        )}

                        <View style={[styles.modalBotoes, styles.senhaBotoes]}>
                            <TouchableOpacity
                                style={styles.botaoCancelar}
                                activeOpacity={0.7}
                                onPress={fecharExcluir}
                                disabled={processandoExclusao}
                                accessibilityRole="button"
                            >
                                <Text style={styles.textoBotaoCancelar}>Cancelar</Text>
                            </TouchableOpacity>

                            {etapaExcluir === 'aviso' ? (
                                <TouchableOpacity
                                    style={[
                                        styles.botaoSairConfirmar,
                                        (!cienteExclusao || processandoExclusao) && styles.botaoOcupado,
                                    ]}
                                    activeOpacity={0.7}
                                    onPress={enviarCodigoExclusao}
                                    disabled={!cienteExclusao || processandoExclusao}
                                    accessibilityRole="button"
                                    accessibilityState={{ disabled: !cienteExclusao || processandoExclusao }}
                                >
                                    {processandoExclusao ? (
                                        <ActivityIndicator size="small" color={textoSobre(P.vermelho)} />
                                    ) : (
                                        <Text style={styles.textoBotaoSairConfirmar}>Enviar código</Text>
                                    )}
                                </TouchableOpacity>
                            ) : (
                                <TouchableOpacity
                                    style={[
                                        styles.botaoSairConfirmar,
                                        (codigoExclusao.length !== 6 || processandoExclusao) && styles.botaoOcupado,
                                    ]}
                                    activeOpacity={0.7}
                                    onPress={confirmarExclusao}
                                    disabled={codigoExclusao.length !== 6 || processandoExclusao}
                                    accessibilityRole="button"
                                >
                                    {processandoExclusao ? (
                                        <ActivityIndicator size="small" color={textoSobre(P.vermelho)} />
                                    ) : (
                                        <Text style={styles.textoBotaoSairConfirmar}>Excluir de vez</Text>
                                    )}
                                </TouchableOpacity>
                            )}
                        </View>
                    </TouchableOpacity>
                </TouchableOpacity>
            </Modal>

            {/* POP-UP: DEFINIR SENHA (opcional, contas Google) */}

            <Modal
                visible={modalSenha}
                transparent
                animationType="fade"
                onRequestClose={fecharDefinirSenha}
            >
                <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={fecharDefinirSenha}
                >
                    <TouchableOpacity style={styles.modalCartao} activeOpacity={1}>
                        <View style={styles.modalIcone}>
                            <Ionicons name="key-outline" size={24} color={P.primaria} />
                        </View>

                        <Text style={styles.modalTitulo}>Definir senha</Text>
                        <Text style={styles.modalDescricao}>
                            Isso é opcional. Com uma senha, todo login com o Google também pedirá a sua
                            senha do Saldin, como uma segunda verificação. Se preferir não definir,
                            você continua entrando normalmente só com o Google.
                        </Text>

                        <View style={styles.senhaCampo}>
                            <Ionicons name="lock-closed-outline" size={19} color={P.textoSuave} />
                            <TextInput
                                style={styles.senhaInput}
                                secureTextEntry={!mostrarNovaSenha}
                                placeholder="Nova senha"
                                placeholderTextColor={P.textoFraco}
                                value={novaSenha}
                                onChangeText={setNovaSenha}
                                autoCapitalize="none"
                                autoCorrect={false}
                            />
                            <TouchableOpacity
                                onPress={() => setMostrarNovaSenha(!mostrarNovaSenha)}
                                hitSlop={10}
                                accessibilityRole="button"
                                accessibilityLabel={mostrarNovaSenha ? 'Ocultar senha' : 'Mostrar senha'}
                            >
                                <Ionicons
                                    name={mostrarNovaSenha ? 'eye-off-outline' : 'eye-outline'}
                                    size={19}
                                    color={P.textoSuave}
                                />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.senhaCampo}>
                            <Ionicons name="lock-closed-outline" size={19} color={P.textoSuave} />
                            <TextInput
                                style={styles.senhaInput}
                                secureTextEntry={!mostrarNovaSenha}
                                placeholder="Confirme a senha"
                                placeholderTextColor={P.textoFraco}
                                value={confirmarSenha}
                                onChangeText={setConfirmarSenha}
                                onSubmitEditing={salvarSenha}
                                autoCapitalize="none"
                                autoCorrect={false}
                            />
                        </View>

                        {!!erroSenha && (
                            <View style={styles.senhaErro}>
                                <Ionicons name="alert-circle-outline" size={17} color={P.vermelho} />
                                <Text style={styles.senhaErroTexto}>{erroSenha}</Text>
                            </View>
                        )}

                        <View style={[styles.modalBotoes, styles.senhaBotoes]}>
                            <TouchableOpacity
                                style={styles.botaoCancelar}
                                activeOpacity={0.7}
                                onPress={fecharDefinirSenha}
                                disabled={salvandoSenha}
                                accessibilityRole="button"
                            >
                                <Text style={styles.textoBotaoCancelar}>Agora não</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.botaoConfirmar, salvandoSenha && styles.botaoOcupado]}
                                activeOpacity={0.7}
                                onPress={salvarSenha}
                                disabled={salvandoSenha}
                                accessibilityRole="button"
                            >
                                {salvandoSenha ? (
                                    <ActivityIndicator size="small" color={textoSobre(P.primaria)} />
                                ) : (
                                    <Text style={styles.textoBotaoConfirmar}>Salvar senha</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </TouchableOpacity>
                </TouchableOpacity>
            </Modal>
        </View>
    );
}

/* ───────────────────────── ESTILOS (gerados a partir da paleta do tema) ───────────────────────── */
function criarEstilos(P: Paleta, tipo: TipoLayout) {
    const desktop = tipo === 'desktop';
    const celular = tipo === 'celular';
    const vao = desktop ? 20 : 16;

    return StyleSheet.create({
        container: { flex: 1, backgroundColor: P.fundoBase },
        // Largura máxima por faixa de tela (mesmo ritmo das outras abas).
        scrollContent: {
            width: '100%',
            maxWidth: desktop ? LARGURA_CONTEUDO.desktop : tipo === 'tablet' ? LARGURA_CONTEUDO.tablet : undefined,
            alignSelf: 'center',
            paddingHorizontal: desktop ? 24 : celular ? 18 : 28,
            paddingTop: desktop ? 28 : celular ? 54 : 40,
            paddingBottom: 48,
            gap: vao,
        },

        /* Grade */
        linha: { flexDirection: 'row', alignItems: 'flex-start', gap: vao },
        colunaMetade: { flex: 1, minWidth: 0, gap: vao },
        secao: { gap: 12 },

        cartao: {
            borderRadius: 28,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            backgroundColor: P.cartaoFundo,
            overflow: 'hidden',
            ...(P.escuro
                ? {}
                : { shadowColor: '#000000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 2 }),
        },

        /* Faixa colorida fina (só no tema colorido) */
        faixa: { position: 'absolute', top: 0, left: 0, right: 0, height: 3 },

        /* Topo */
        topo: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: celular ? 6 : 0 },
        botaoVoltar: {
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: P.cartaoFundo,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
        },
        topoTextos: { flex: 1, minWidth: 0 },
        sobretitulo: {
            fontFamily: FONTE.negrito,
            fontSize: 11.5,
            letterSpacing: 0.9,
            textTransform: 'uppercase',
            color: P.primaria,
        },
        titulo: {
            fontFamily: FONTE.negrito,
            fontSize: desktop ? 30 : celular ? 22 : 26,
            letterSpacing: -0.6,
            color: P.texto,
            marginTop: 4,
        },

        /* Minha conta */
        contaCartao: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
            padding: desktop ? 22 : 18,
        },
        avatar: {
            width: 54,
            height: 54,
            borderRadius: 27,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
        },
        contaTextos: { flex: 1, minWidth: 0 },
        contaTitulo: { fontFamily: 'PlusJakartaBold', fontSize: 16, color: P.texto },
        contaDescricao: { fontFamily: 'PlusJakartaMedium', fontSize: 12, color: P.textoSuave, marginTop: 3 },
        contaSeta: {
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: P.botaoSuave,
        },

        /* Seções */
        tituloSecao: {
            fontFamily: 'PlusJakartaBold',
            fontSize: 18,
            color: P.texto,
            marginTop: 4,
        },
        listaCartao: { paddingHorizontal: 18, paddingVertical: 4 },

        /* Itens */
        item: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            minHeight: 72,
            paddingVertical: 12,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: P.divisor,
        },
        itemUltimo: { borderBottomWidth: 0 },
        itemIcone: {
            width: 42,
            height: 42,
            borderRadius: 21,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
        },
        itemTextos: { flex: 1, minWidth: 0 },
        itemTitulo: { fontFamily: 'PlusJakartaSemiBold', fontSize: 15, color: P.texto },
        itemDescricao: { fontFamily: 'PlusJakartaMedium', fontSize: 12, color: P.textoSuave, marginTop: 2 },
        itemValorPill: {
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 14,
            backgroundColor: P.botaoSuave,
        },
        itemValor: { fontFamily: 'PlusJakartaSemiBold', fontSize: 12, color: P.textoSuave },

        /* Sair */
        botaoSair: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            minHeight: 56,
            borderRadius: 28,
            borderWidth: 1,
            borderColor: comAlfa(P.vermelho, 0.5),
            backgroundColor: P.vermelhoFundo,
        },
        textoBotaoSair: { fontFamily: 'PlusJakartaBold', fontSize: 14, color: P.vermelho },

        rodape: {
            fontFamily: 'PlusJakartaMedium',
            fontSize: 11,
            color: P.textoFraco,
            textAlign: 'center',
            marginTop: 8,
        },

        /* Pop-up de aparência */
        modalOverlay: {
            flex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.6)',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 22,
        },
        modalCartao: {
            width: '100%',
            maxWidth: 420, // no computador não estica pela tela toda
            backgroundColor: P.superficie,
            borderRadius: 28,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            padding: 22,
            alignItems: 'center',
            overflow: 'hidden',
        },
        modalIcone: {
            width: 52,
            height: 52,
            borderRadius: 26,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: P.primariaFundo,
            marginBottom: 14,
        },
        sobreLogo: { marginBottom: 6 },
        modalTitulo: { fontFamily: 'PlusJakartaBold', fontSize: 19, color: P.texto },
        modalDescricao: {
            fontFamily: 'PlusJakartaMedium',
            fontSize: 12,
            color: P.textoSuave,
            textAlign: 'center',
            marginTop: 6,
            marginBottom: 20,
        },

        opcoesContainer: { flexDirection: 'row', gap: 10, width: '100%', marginBottom: 22 },
        opcaoTema: {
            flex: 1,
            alignItems: 'center',
            gap: 10,
            paddingHorizontal: 8,
            paddingTop: 12,
            paddingBottom: 12,
            borderRadius: 22,
            borderWidth: 1.5,
            borderColor: P.cartaoBorda,
            backgroundColor: P.botaoSuave,
        },
        opcaoTemaSelecionada: { borderColor: P.primaria, backgroundColor: P.primariaFundo },
        opcaoPrevia: {
            width: '100%',
            height: 52,
            borderRadius: 14,
            borderWidth: 1,
            overflow: 'hidden',
            justifyContent: 'center',
            paddingHorizontal: 8,
        },
        previaBarra: { height: 14, borderRadius: 7, borderWidth: StyleSheet.hairlineWidth, width: '78%' },
        previaPonto: { position: 'absolute', right: 8, bottom: 8, width: 12, height: 12, borderRadius: 6 },
        opcaoRotulo: { flexDirection: 'row', alignItems: 'center', gap: 5 },
        opcaoTexto: { fontFamily: 'PlusJakartaSemiBold', fontSize: 12, color: P.textoSuave },
        opcaoTextoSelecionado: { fontFamily: 'PlusJakartaBold', color: P.texto },
        opcaoCheck: { position: 'absolute', top: -8, right: -8 },

        modalBotoes: { flexDirection: 'row', gap: 12, width: '100%' },
        botaoCancelar: {
            flex: 1,
            height: 50,
            borderRadius: 25,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: P.botaoSuave,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
        },
        textoBotaoCancelar: { fontFamily: 'PlusJakartaBold', fontSize: 14, color: P.texto },
        botaoConfirmar: {
            flex: 1,
            height: 50,
            borderRadius: 25,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: P.primaria,
        },
        textoBotaoConfirmar: { fontFamily: 'PlusJakartaBold', fontSize: 14, color: textoSobre(P.primaria) },
        botaoUnico: { flex: 0, width: '100%' },

        /* Sair: descrição e pop-up */
        sairDescricao: {
            fontFamily: 'PlusJakartaMedium',
            fontSize: 12,
            lineHeight: 18,
            color: P.textoSuave,
            textAlign: 'center',
            marginTop: 12,
            paddingHorizontal: 12,
        },
        modalIconeSair: {
            width: 52,
            height: 52,
            borderRadius: 26,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: P.vermelhoFundo,
            marginBottom: 14,
        },
        botaoSairConfirmar: {
            flex: 1,
            height: 50,
            borderRadius: 25,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: P.vermelho,
        },
        textoBotaoSairConfirmar: { fontFamily: 'PlusJakartaBold', fontSize: 14, color: textoSobre(P.vermelho) },

        /* Definir senha (contas Google) */
        senhaCampo: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            width: '100%',
            height: 50,
            paddingHorizontal: 16,
            marginBottom: 10,
            borderRadius: 25,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            backgroundColor: P.botaoSuave,
        },
        senhaInput: {
            flex: 1,
            minWidth: 0, // na web o <input> não encolhe sem isso
            fontFamily: 'PlusJakartaMedium',
            fontSize: 14,
            color: P.texto,
        },
        senhaErro: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            width: '100%',
            padding: 12,
            marginBottom: 6,
            borderRadius: 18,
            backgroundColor: P.vermelhoFundo,
        },
        senhaErroTexto: { flex: 1, fontFamily: 'PlusJakartaMedium', fontSize: 12, color: P.vermelho },
        senhaBotoes: { marginTop: 8 },
        botaoOcupado: { opacity: 0.5 },

        /* Excluir conta — botão neutro (sem vermelho) */
        botaoExcluir: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            minHeight: 52,
            marginTop: 22,
            borderRadius: 26,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            backgroundColor: P.botaoSuave,
        },
        textoBotaoExcluir: { fontFamily: 'PlusJakartaSemiBold', fontSize: 14, color: P.textoSuave },

        /* Excluir conta — pop-up */
        textoForte: { fontFamily: 'PlusJakartaBold', color: P.texto },
        excluirLista: {
            width: '100%',
            gap: 8,
            padding: 14,
            marginBottom: 14,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: comAlfa(P.vermelho, 0.35),
            backgroundColor: P.vermelhoFundo,
        },
        excluirLinha: { flexDirection: 'row', alignItems: 'center', gap: 10 },
        excluirLinhaTexto: { flex: 1, fontFamily: 'PlusJakartaMedium', fontSize: 12, color: P.texto },
        cienteLinha: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            width: '100%',
            paddingVertical: 6,
            marginBottom: 6,
        },
        cienteTexto: { flex: 1, fontFamily: 'PlusJakartaSemiBold', fontSize: 12, color: P.texto },
        codigoInput: { fontFamily: 'PlusJakartaBold', fontSize: 18, letterSpacing: 6 },
        reenviarTexto: {
            fontFamily: 'PlusJakartaBold',
            fontSize: 12,
            color: P.primaria,
            marginTop: 4,
            marginBottom: 6,
        },
        excluirErro: { marginTop: 6 },

        /* Sobre o Saldin */
        sobreVersao: { fontFamily: 'PlusJakartaMedium', fontSize: 12, color: P.textoSuave, marginTop: 4 },
        sobreTexto: {
            fontFamily: 'PlusJakartaMedium',
            fontSize: 13,
            lineHeight: 20,
            color: P.textoSuave,
            textAlign: 'center',
            marginTop: 16,
            marginBottom: 18,
        },
        sobreLista: { width: '100%', gap: 10, marginBottom: 20 },
        sobreLinha: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 12,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            backgroundColor: P.botaoSuave,
        },
        sobreIcone: {
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
        },
        sobreTextos: { flex: 1, minWidth: 0 },
        sobreTitulo: { fontFamily: 'PlusJakartaBold', fontSize: 13, color: P.texto },
        sobreRecursoTexto: { fontFamily: 'PlusJakartaMedium', fontSize: 11, lineHeight: 16, color: P.textoSuave, marginTop: 1 },

        // Pop-up "Sobre": a altura máxima vem da tela (no JSX); o conteúdo rola por dentro
        sobreCartao: { paddingBottom: 18 },
        sobreAbas: {
            flexDirection: 'row',
            gap: 6,
            width: '100%',
            padding: 4,
            marginTop: 16,
            borderRadius: 22,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            backgroundColor: P.botaoSuave,
        },
        sobreAba: {
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            height: 38,
            borderRadius: 18,
        },
        sobreAbaAtiva: { backgroundColor: P.primaria },
        sobreAbaTexto: { fontFamily: 'PlusJakartaSemiBold', fontSize: 13, color: P.textoSuave },
        sobreAbaTextoAtivo: { fontFamily: 'PlusJakartaBold', color: textoSobre(P.primaria) },
        sobreRolagem: { width: '100%', flexGrow: 0, flexShrink: 0 },
        sobreRolagemConteudo: { paddingBottom: 4 },
        sobreSubtitulo: {
            fontFamily: 'PlusJakartaBold',
            fontSize: 13,
            color: P.texto,
            marginBottom: 10,
        },
        sobreAviso: {
            fontFamily: 'PlusJakartaMedium',
            fontSize: 11,
            lineHeight: 16,
            color: P.textoFraco,
            textAlign: 'center',
            marginBottom: 4,
        },
        // Estilo próprio, SEM flex: 1. O flex: 1 do botaoConfirmar (feito para dois
        // botões lado a lado) deixava o navegador encolher o botão até altura zero
        // quando o conteúdo não cabia: sobrava só o texto, sem o fundo.
        sobreBotao: {
            width: '100%',
            height: 50,
            minHeight: 50,
            flexGrow: 0,
            flexShrink: 0,
            flexBasis: 'auto',
            marginTop: 14,
            borderRadius: 25,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: P.primaria,
            ...(P.escuro
                ? {}
                : { shadowColor: P.primaria, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 10, elevation: 3 }),
        },
    });
}