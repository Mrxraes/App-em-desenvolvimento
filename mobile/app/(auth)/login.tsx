import { API_URL } from '@/constants/api';
// ============================================================
// IMPORTS
// ============================================================

import React, { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
    AccessibilityInfo,
    ActivityIndicator,
    Animated,
    Dimensions,
    Easing,
    Image,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleProp,
    StyleSheet,
    Text,
    TextInput,
    useWindowDimensions,
    View,
    ViewStyle,
} from 'react-native';

import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import * as Armazenamento from '@/services/armazenamento';

import { Ionicons } from '@expo/vector-icons';
import { useFonts } from '@expo-google-fonts/poppins';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';

import { useTheme } from '@/context/ThemeContext';
import LayoutAuth from "@/components/design/LayoutAuth";
import type { Tema } from '@/context/ThemeContext';
import { useSessao } from '@/context/SessaoContext';
import { loginGoogle, loginGoogleSenha, obterIdTokenGoogle } from '@/services/googleAuth';
import BotaoGoogleWeb from '@/components/BotaoGoogleWeb';

// ============================================================
// TIPOS
// ============================================================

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

// ============================================================
// VALIDAÇÃO DO TEMA
// ============================================================

const TEMAS_VALIDOS: Tema[] = ['claro', 'escuro', 'colorido'];

/** Ausente, nulo ou inválido → "escuro". */
function validarTema(tema: unknown): Tema {
    return TEMAS_VALIDOS.includes(tema as Tema) ? (tema as Tema) : 'escuro';
}

// ============================================================
// UTILITÁRIOS DE COR
// ============================================================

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

// ============================================================
// PALETA DERIVADA DO TEMA
// ============================================================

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
                `[Login] Cor "${chave}" ausente ou em formato não suportado. Usando valor padrão.`
            );
        }
    });
    return resultado;
}

/**
 * Mesma lógica das demais telas: o NOME do tema decide a identidade
 * (no 'colorido' entram as cores extras) e a luminância decide a legibilidade.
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
    const verde = garantirContraste(base.success, fundosDeTexto, 3, texto);
    const vermelho = garantirContraste(base.error, fundosDeTexto, 3, texto);

    const cores = {} as Espectro;
    (Object.keys(ESPECTRO_PADRAO) as (keyof Espectro)[]).forEach((chave) => {
        const valor = bruto?.[chave];
        const valida = typeof valor === 'string' && paraRgb(valor) ? valor : null;
        if (colorido && !valida && __DEV__) {
            console.warn(`[Login] Tema colorido sem a cor "${chave}". Usando valor padrão.`);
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

        // Campos de texto: um pouco mais destacados que o cartão.
        campoFundo: escuro ? comAlfa(texto, 0.05) : comAlfa(texto, 0.04),
        campoBorda: escuro ? comAlfa(texto, 0.14) : bordaClara,

        primaria,
        primariaFundo: comAlfa(primaria, 0.16),

        verde,
        verdeFundo: comAlfa(verde, 0.12),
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

// ============================================================
// COMPONENTES VISUAIS
// ============================================================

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
                            <RadialGradient key={i} id={`brilhoL${i}`} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry}>
                                <Stop offset="0" stopColor={b.cor} stopOpacity={b.op} />
                                <Stop offset="0.55" stopColor={b.cor} stopOpacity={b.op * 0.35} />
                                <Stop offset="1" stopColor={P.fundoBase} stopOpacity="0" />
                            </RadialGradient>
                        ))}
                    </Defs>
                    {P.blobs.map((_, i) => (
                        <Rect key={i} x={0} y={0} width={width} height={640} fill={`url(#brilhoL${i})`} />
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

// ============================================================
// FOGUETE ANIMADO (cabeçalho, atrás do título "Bem-vindo!")
// ============================================================

/**
 * Um único relógio (`ciclo`, 0 → 1 em 10 s) comanda a decolagem inteira.
 * Todas as propriedades (subida, chama, brilho, anéis e partículas)
 * são derivadas dele por interpolação, tudo no driver nativo.
 *
 *   0,00 – 0,30  (0–3 s)    flutuação suave, propulsão baixa
 *   0,30 – 0,60  (3–6 s)    propulsão e brilho aumentam
 *   0,60 – 0,82  (6–8,2 s)  decolagem: acelera, inclina, anéis e partículas
 *   0,84 – 1,00  (8,4–10 s) retorno suave à posição inicial
 *
 * Em t = 1 todos os valores voltam a ser iguais aos de t = 0,
 * por isso o reinício do ciclo não dá "salto".
 */

const DURACAO_CICLO = 10000;

type MedidasFoguete = {
    largura: number;   // largura do foguete
    corpo: number;     // altura do corpo
    chama: number;     // altura base da chama
    subida: number;    // quanto ele sobe na decolagem
    topo: number;      // folga no topo do palco
    palco: number;     // altura total da região do cabeçalho
    centroY: number;   // centro do corpo em repouso (relativo ao palco)
};

/** Todas as medidas são proporcionais à largura da tela. */
function medidasFoguete(larguraTela: number): MedidasFoguete {
    const largura = Math.round(Math.min(Math.max(larguraTela * 0.13, 46), 60));
    const corpo = Math.round(largura * 1.2);
    const chama = Math.round(largura * 0.62);
    const subida = Math.round(largura * 0.42);
    const topo = 2;
    const palco = topo + subida + corpo + Math.round(chama * 1.25) + 6;
    const centroY = topo + subida + corpo / 2;
    return { largura, corpo, chama, subida, topo, palco, centroY };
}

const suave = (x: number) => {
    const v = Math.min(Math.max(x, 0), 1);
    return v * v * (3 - 2 * v);
};

/** Fração da subida (0 = repouso, 1 = topo). Acelera e chega ao topo sem tranco. */
const curvaSubida = (t: number) => {
    if (t < 0.6) return 0;
    if (t < 0.82) return suave(Math.pow((t - 0.6) / 0.22, 1.6));
    if (t < 0.84) return 1;
    if (t < 1) return 1 - suave((t - 0.84) / 0.16);
    return 0;
};

/** Intensidade da propulsão (0,35 em repouso → 1 na decolagem). */
const curvaIntensidade = (t: number) => {
    if (t < 0.3) return 0.35;
    if (t < 0.6) return 0.35 + 0.3 * suave((t - 0.3) / 0.3);
    if (t < 0.8) return 0.65 + 0.35 * suave((t - 0.6) / 0.2);
    return 1 - 0.65 * suave((t - 0.8) / 0.2);
};

const normalizada = (i: number) => (i - 0.35) / 0.65;

/** Leve inclinação (graus) durante a aceleração. */
const curvaInclinacao = (t: number) =>
    t > 0.6 && t < 0.84 ? 3.5 * Math.sin((Math.PI * (t - 0.6)) / 0.24) : 0;

/** Converte uma função do ciclo em pontos de interpolação. */
const PASSOS = 48;
function amostrar(f: (t: number) => number) {
    const inputRange: number[] = [];
    const outputRange: number[] = [];
    for (let i = 0; i <= PASSOS; i++) {
        const t = i / PASSOS;
        inputRange.push(t);
        outputRange.push(f(t));
    }
    return { inputRange, outputRange };
}

/** Partículas lançadas pelo escapamento durante a decolagem (valores fixos, sem Math.random). */
const PARTICULAS = [
    { t: 0.62, x: -5, dx: -12, d: 26, s: 2.5, c: 0 },
    { t: 0.64, x: 6, dx: 10, d: 30, s: 2, c: 1 },
    { t: 0.655, x: -2, dx: -6, d: 36, s: 3, c: 2 },
    { t: 0.67, x: 9, dx: 16, d: 24, s: 2, c: 0 },
    { t: 0.685, x: -8, dx: -16, d: 32, s: 2.5, c: 1 },
    { t: 0.7, x: 3, dx: 4, d: 40, s: 3, c: 2 },
    { t: 0.715, x: -4, dx: -10, d: 28, s: 2, c: 0 },
    { t: 0.73, x: 7, dx: 12, d: 34, s: 2.5, c: 1 },
    { t: 0.745, x: -6, dx: -14, d: 30, s: 2, c: 2 },
    { t: 0.76, x: 2, dx: 8, d: 38, s: 2.5, c: 0 },
];
const DURACAO_PARTICULA = 0.13;

/** Cores do foguete, sempre derivadas da paleta `P` do tema. */
function paletaFoguete(P: Paleta) {
    const { cores } = P;

    if (P.colorido) {
        const nucleo = misturar(cores.amber, '#FFFFFF', 0.55);
        return {
            traco: [cores.cyan, cores.violet, cores.pink],
            chama: [cores.amber, cores.coral, cores.pink],
            nucleo,
            halo: cores.violet,
            haloAlfa: 0.5,
            anel: cores.cyan,
            particulas: [cores.amber, cores.cyan, cores.pink],
            preenche: P.texto,
        };
    }

    if (P.escuro) {
        const nucleo = misturar(P.primaria, P.texto, 0.65);
        return {
            traco: [cores.cyan, P.primaria, cores.violet],
            chama: [nucleo, P.primaria, cores.violet],
            nucleo,
            halo: P.primaria,
            haloAlfa: 0.55,
            anel: cores.cyan,
            particulas: [cores.cyan, P.primaria, nucleo],
            preenche: P.texto,
        };
    }

    // Tema claro: iluminação mais suave e traço com bom contraste.
    const nucleo = misturar(P.primaria, '#FFFFFF', 0.4);
    return {
        traco: [P.primaria, cores.violet, P.primaria],
        chama: [cores.violet, P.primaria, P.primaria],
        nucleo,
        halo: P.primaria,
        haloAlfa: 0.22,
        anel: P.primaria,
        particulas: [P.primaria, cores.violet, cores.cyan],
        preenche: P.primaria,
    };
}

function FogueteAnimado({ P, m }: { P: Paleta; m: MedidasFoguete }) {
    const ciclo = useRef(new Animated.Value(0)).current;
    const flutua = useRef(new Animated.Value(0)).current;
    const cintila = useRef(new Animated.Value(0)).current;

    // null = ainda consultando. Só muda 1 vez (ou quando o usuário altera a configuração).
    const [reduzir, setReduzir] = useState<boolean | null>(null);

    // ---------------- Acessibilidade: "reduzir movimento" ----------------
    useEffect(() => {
        let ativo = true;

        AccessibilityInfo.isReduceMotionEnabled()
            .then((valor) => {
                if (ativo) setReduzir(valor);
            })
            .catch(() => {
                if (ativo) setReduzir(false);
            });

        const assinatura = AccessibilityInfo.addEventListener('reduceMotionChanged', (valor) => {
            setReduzir(valor);
        });

        return () => {
            ativo = false;
            assinatura.remove();
        };
    }, []);

    // ---------------- Ciclo de vida: roda só com a tela em foco ----------------
    useFocusEffect(
        useCallback(() => {
            // Com "reduzir movimento" (ou ainda sem resposta), fica a versão estática.
            if (reduzir !== false) return undefined;

            const animCiclo = Animated.loop(
                Animated.timing(ciclo, {
                    toValue: 1,
                    duration: DURACAO_CICLO,
                    easing: Easing.linear,
                    useNativeDriver: true,
                })
            );

            const animFlutua = Animated.loop(
                Animated.sequence([
                    Animated.timing(flutua, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
                    Animated.timing(flutua, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
                ])
            );

            const animCintila = Animated.loop(
                Animated.sequence([
                    Animated.timing(cintila, { toValue: 1, duration: 150, easing: Easing.linear, useNativeDriver: true }),
                    Animated.timing(cintila, { toValue: 0, duration: 190, easing: Easing.linear, useNativeDriver: true }),
                ])
            );

            animCiclo.start();
            animFlutua.start();
            animCintila.start();

            return () => {
                animCiclo.stop();
                animFlutua.stop();
                animCintila.stop();
                ciclo.setValue(0);
                flutua.setValue(0);
                cintila.setValue(0);
            };
        }, [reduzir, ciclo, flutua, cintila])
    );

    // ---------------- Cores e interpolações ----------------
    const cor = useMemo(() => paletaFoguete(P), [P]);

    const anim = useMemo(() => {
        const subidaY = ciclo.interpolate({
            ...amostrar((t) => -m.subida * curvaSubida(t)),
            extrapolate: 'clamp',
        });
        const flutuaY = flutua.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });

        const incl = amostrar(curvaInclinacao);

        return {
            sobe: Animated.add(subidaY, flutuaY),
            inclina: ciclo.interpolate({
                inputRange: incl.inputRange,
                outputRange: incl.outputRange.map((v) => `${v.toFixed(2)}deg`),
                extrapolate: 'clamp',
            }),

            // Chama: cresce para baixo (o topo fica preso ao bocal).
            chamaEsc: ciclo.interpolate({
                ...amostrar((t) => 0.6 + 0.9 * curvaIntensidade(t)),
                extrapolate: 'clamp',
            }),
            chamaDesloc: ciclo.interpolate({
                ...amostrar((t) => (m.chama * (0.6 + 0.9 * curvaIntensidade(t) - 1)) / 2),
                extrapolate: 'clamp',
            }),
            chamaOp: ciclo.interpolate({
                ...amostrar((t) => 0.55 + 0.45 * curvaIntensidade(t)),
                extrapolate: 'clamp',
            }),
            cintilaX: cintila.interpolate({ inputRange: [0, 1], outputRange: [1, 0.88] }),

            // Brilho ao redor do foguete.
            haloOp: ciclo.interpolate({
                ...amostrar((t) => 0.25 + 0.75 * normalizada(curvaIntensidade(t))),
                extrapolate: 'clamp',
            }),
            haloEsc: ciclo.interpolate({
                ...amostrar((t) => 0.85 + 0.2 * normalizada(curvaIntensidade(t))),
                extrapolate: 'clamp',
            }),
            respira: flutua.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }),

            // Anéis de energia (crescem e somem antes de tocar as bordas do palco).
            anel1Esc: ciclo.interpolate({ inputRange: [0, 0.6, 0.86, 1], outputRange: [0.35, 0.35, 1, 1] }),
            anel1Op: ciclo.interpolate({ inputRange: [0, 0.6, 0.66, 0.86, 1], outputRange: [0, 0, 0.5, 0, 0] }),
            anel2Esc: ciclo.interpolate({ inputRange: [0, 0.67, 0.92, 1], outputRange: [0.35, 0.35, 1, 1] }),
            anel2Op: ciclo.interpolate({ inputRange: [0, 0.67, 0.73, 0.92, 1], outputRange: [0, 0, 0.35, 0, 0] }),

            // Partículas: nascem no bocal (acompanhando a subida) e se espalham para baixo.
            particulas: PARTICULAS.map((p) => {
                const yIni = m.topo + m.subida + m.corpo + 2 - m.subida * curvaSubida(p.t);
                const yFim = Math.min(yIni + p.d, m.palco - 8);
                const fim = p.t + DURACAO_PARTICULA;
                return {
                    ...p,
                    ty: ciclo.interpolate({
                        inputRange: [0, p.t, fim, 1],
                        outputRange: [yIni, yIni, yFim, yFim],
                    }),
                    tx: ciclo.interpolate({
                        inputRange: [0, p.t, fim, 1],
                        outputRange: [p.x, p.x, p.x + p.dx, p.x + p.dx],
                    }),
                    op: ciclo.interpolate({
                        inputRange: [0, p.t, p.t + 0.015, fim, 1],
                        outputRange: [0, 0, 0.9, 0, 0],
                    }),
                };
            }),
        };
    }, [ciclo, flutua, cintila, m]);

    // ---------------- Estilos que dependem das medidas ----------------
    const haloD = Math.round(m.largura * 1.9);
    const chamaL = Math.round(m.largura * 0.55);
    const anelD = Math.round(2 * Math.min(m.centroY, m.palco - m.centroY) - 8);

    const ef = useMemo(
        () =>
            StyleSheet.create({
                grupoPos: {
                    position: 'absolute',
                    top: m.topo + m.subida,
                    left: 0,
                    right: 0,
                    alignItems: 'center',
                },
                grupo: {
                    width: m.largura,
                    height: m.corpo,
                },
                haloPos: {
                    position: 'absolute',
                    top: m.corpo / 2 - haloD / 2,
                    left: m.largura / 2 - haloD / 2,
                    width: haloD,
                    height: haloD,
                },
                chama: {
                    position: 'absolute',
                    top: Math.round((m.corpo * 66) / 72) - 1,
                    left: (m.largura - chamaL) / 2,
                    width: chamaL,
                    height: m.chama,
                },
                anel: {
                    position: 'absolute',
                    top: m.centroY - anelD / 2,
                    left: '50%',
                    marginLeft: -anelD / 2,
                    width: anelD,
                    height: anelD,
                    borderRadius: anelD / 2,
                    borderWidth: 1.5,
                },
                particula: {
                    position: 'absolute',
                    top: 0,
                    left: '50%',
                },
            }),
        [m, haloD, chamaL, anelD]
    );

    return (
        <View
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
        >
            {/* ---------- anéis de energia (atrás de tudo) ---------- */}
            <Animated.View
                style={[
                    ef.anel,
                    { borderColor: cor.anel, opacity: anim.anel1Op, transform: [{ scale: anim.anel1Esc }] },
                ]}
            />
            <Animated.View
                style={[
                    ef.anel,
                    { borderColor: cor.anel, opacity: anim.anel2Op, transform: [{ scale: anim.anel2Esc }] },
                ]}
            />

            {/* ---------- foguete: halo + chama + corpo ---------- */}
            <View style={ef.grupoPos}>
                <Animated.View
                    style={[
                        ef.grupo,
                        { transform: [{ translateY: anim.sobe }, { rotate: anim.inclina }] },
                    ]}
                >
                    {/* brilho radial */}
                    <View style={ef.haloPos}>
                        <Animated.View style={{ opacity: anim.haloOp, transform: [{ scale: anim.haloEsc }] }}>
                            <Animated.View style={{ transform: [{ scale: anim.respira }] }}>
                                <Svg width={haloD} height={haloD}>
                                    <Defs>
                                        <RadialGradient id="fgHalo" cx="50%" cy="50%" rx="50%" ry="50%">
                                            <Stop offset="0" stopColor={cor.halo} stopOpacity={cor.haloAlfa} />
                                            <Stop offset="0.5" stopColor={cor.halo} stopOpacity={cor.haloAlfa * 0.4} />
                                            <Stop offset="1" stopColor={cor.halo} stopOpacity={0} />
                                        </RadialGradient>
                                    </Defs>
                                    <Rect x={0} y={0} width={haloD} height={haloD} fill="url(#fgHalo)" />
                                </Svg>
                            </Animated.View>
                        </Animated.View>
                    </View>

                    {/* chama da propulsão */}
                    <Animated.View
                        style={[
                            ef.chama,
                            {
                                opacity: anim.chamaOp,
                                transform: [
                                    { translateY: anim.chamaDesloc },
                                    { scaleY: anim.chamaEsc },
                                    { scaleX: anim.cintilaX },
                                ],
                            },
                        ]}
                    >
                        <Svg width={chamaL} height={m.chama} viewBox="0 0 30 40" preserveAspectRatio="none">
                            <Defs>
                                <LinearGradient id="fgChama" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="40">
                                    <Stop offset="0" stopColor={cor.chama[0]} stopOpacity={1} />
                                    <Stop offset="0.5" stopColor={cor.chama[1]} stopOpacity={0.85} />
                                    <Stop offset="1" stopColor={cor.chama[2]} stopOpacity={0} />
                                </LinearGradient>
                            </Defs>
                            <Path d="M9 0 L21 0 C25 12 22 28 15 40 C8 28 5 12 9 0 Z" fill="url(#fgChama)" />
                            <Path d="M11 0 L19 0 C21 8 19 18 15 26 C11 18 9 8 11 0 Z" fill={cor.nucleo} opacity={0.9} />
                        </Svg>
                    </Animated.View>

                    {/* corpo do foguete (traço luminoso, preenchimento translúcido) */}
                    <Svg width={m.largura} height={m.corpo} viewBox="0 0 60 72">
                        <Defs>
                            <LinearGradient id="fgTraco" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="72">
                                {cor.traco.map((c, i) => (
                                    <Stop
                                        key={i}
                                        offset={i / (cor.traco.length - 1)}
                                        stopColor={c}
                                        stopOpacity={1}
                                    />
                                ))}
                            </LinearGradient>
                            <LinearGradient id="fgCorpo" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="72">
                                <Stop offset="0" stopColor={cor.preenche} stopOpacity={0.2} />
                                <Stop offset="1" stopColor={cor.preenche} stopOpacity={0.05} />
                            </LinearGradient>
                        </Defs>

                        {/* aletas */}
                        <Path
                            d="M15 40 L5 58 L5 67 L16 61 Z"
                            fill="url(#fgCorpo)"
                            stroke="url(#fgTraco)"
                            strokeWidth={1.6}
                            strokeLinejoin="round"
                        />
                        <Path
                            d="M45 40 L55 58 L55 67 L44 61 Z"
                            fill="url(#fgCorpo)"
                            stroke="url(#fgTraco)"
                            strokeWidth={1.6}
                            strokeLinejoin="round"
                        />

                        {/* bocal */}
                        <Path
                            d="M21 56 L39 56 L37 66 L23 66 Z"
                            fill="url(#fgCorpo)"
                            stroke="url(#fgTraco)"
                            strokeWidth={1.6}
                            strokeLinejoin="round"
                        />

                        {/* corpo */}
                        <Path
                            d="M30 2 C39 11 46 25 46 42 L46 56 L14 56 L14 42 C14 25 21 11 30 2 Z"
                            fill="url(#fgCorpo)"
                            stroke="url(#fgTraco)"
                            strokeWidth={1.6}
                            strokeLinejoin="round"
                        />

                        {/* janela */}
                        <Circle cx={30} cy={30} r={6.5} fill="none" stroke="url(#fgTraco)" strokeWidth={1.6} />

                        {/* faixa central */}
                        <Rect x={28.6} y={42} width={2.8} height={12} rx={1.4} fill="url(#fgTraco)" opacity={0.8} />
                    </Svg>
                </Animated.View>
            </View>

            {/* ---------- partículas do escapamento ---------- */}
            {anim.particulas.map((p, i) => (
                <Animated.View
                    key={i}
                    style={[
                        ef.particula,
                        {
                            width: p.s,
                            height: p.s,
                            borderRadius: p.s / 2,
                            marginLeft: -p.s / 2,
                            backgroundColor: cor.particulas[p.c % cor.particulas.length],
                            opacity: p.op,
                            transform: [{ translateX: p.tx }, { translateY: p.ty }],
                        },
                    ]}
                />
            ))}
        </View>
    );
}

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
        tema,
        Colors,
        carregando,
    } = useTheme();

    // ========================================================
    // ESTILOS DINÂMICOS
    // ========================================================

    // Sempre que o ThemeContext alterar a paleta,
    // a aparência desta tela será reconstruída.

    const temaAtivo = validarTema(tema);

    const P = useMemo(
        () => criarPaleta(Colors, temaAtivo),
        [Colors, temaAtivo]
    );

    const estilos = useMemo(
        () => criarEstilos(P),
        [P]
    );

    // ========================================================
    // MEDIDAS DO FOGUETE (proporcionais à largura da tela)
    // ========================================================

    const { width: larguraTela } = useWindowDimensions();

    const medidas = useMemo(
        () => medidasFoguete(larguraTela),
        [larguraTela]
    );

    // ========================================================
    // ESTADOS
    // ========================================================

    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');

    const [mostrarSenha, setSenhaMostrar] = useState(false);

    const [mensagem, setMsg] = useState('');
    const [passarPag, setpassarPag] = useState<boolean | null>(null);

    // Apenas visual: destaca a borda do campo que está em foco.
    const [campoFocado, setCampoFocado] = useState<'email' | 'senha' | null>(null);

    // ========================================================
    // LOGIN EM ETAPAS
    // 'email': só o e-mail aparece (botão "Continuar").
    // 'senha': o back-end pediu a senha; o campo surge com animação.
    // (Conta do Google sem senha vai direto para a tela do código.)
    // ========================================================

    const [etapa, setEtapa] = useState<'email' | 'senha'>('email');
    const [identificando, setIdentificando] = useState(false);

    // useState (e não useRef) para o lint não acusar leitura de ref na renderização
    const [animSenha] = useState(() => new Animated.Value(0));

    const mostrarCampoSenha = (mostrar: boolean) => {
        Animated.timing(animSenha, {
            toValue: mostrar ? 1 : 0,
            duration: mostrar ? 320 : 160,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: Platform.OS !== 'web',
        }).start();
    };

    // Mudou o e-mail depois de identificar: volta para a 1ª etapa
    const alterarEmail = (texto: string) => {
        setEmail(texto);
        if (etapa === 'senha') {
            setEtapa('email');
            setSenha('');
            setMsg('');
            mostrarCampoSenha(false);
        }
    };

    // ========================================================
    // ESTADOS DO POPUP
    // ========================================================

    const [mensagemMostrar, setMensagemMostrar] = useState('');
    const [titleMostrar, setTitleMostrar] = useState('');
    const [sucessoMsg, setSucessoMsg] = useState(false);
    const [popUpMostrar, setPopUpMostrar] = useState(false);

    // ========================================================
    // ESTADOS DO LOGIN COM GOOGLE
    // ========================================================

    const [carregandoGoogle, setCarregandoGoogle] = useState(false);

    // idToken fica só em memória enquanto a senha é pedida (nunca é salvo).
    const [idTokenPendente, setIdTokenPendente] = useState<string | null>(null);
    const [senhaGoogle, setSenhaGoogle] = useState('');
    const [mostrarSenhaGoogle, setMostrarSenhaGoogle] = useState(false);
    const [erroSenhaGoogle, setErroSenhaGoogle] = useState('');
    const [enviandoSenhaGoogle, setEnviandoSenhaGoogle] = useState(false);

    // ========================================================
    // PARÂMETROS DA ROTA
    // ========================================================

    const { entrar } = useSessao();

    const {
        mensagemErro,
        sucessoRedefinicao,
        sucessoCadastro,
        codigoLogin,
    } = useLocalSearchParams<{
        mensagemErro?: string;
        sucessoRedefinicao?: string;
        sucessoCadastro?: string;
        codigoLogin?: string;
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

    // O link de confirmação de e-mail traz só um CÓDIGO de uso único (5 min),
    // nunca o token de sessão. Aqui ele é trocado pelo token no servidor
    // (o token vem no corpo da resposta, não na URL). Mesmo fluxo no app e no site.
    // Devolve true se a sessão foi aberta.
    const trocarCodigoLogin = async (): Promise<boolean> => {

        if (
            typeof codigoLogin !== 'string' ||
            codigoLogin.trim() === ''
        ) {
            return false;
        }

        try {

            const response = await fetch(
                `${API_URL}/trocarCodigoLogin`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        codigo: codigoLogin
                    })
                }
            );

            const resposta = await response.json();

            if (
                resposta?.sucesso === true &&
                typeof resposta.token === 'string'
            ) {
                // Libera a sessão; o GuardaRotas (app/_layout.tsx) leva para as abas.
                await entrar(resposta.token);
                return true;
            }

            // Código vencido ou já usado: a conta está ativa, basta entrar normalmente.
            setPopUpMostrar(true);
            setTitleMostrar('Conta confirmada!');
            setMensagemMostrar('Sua conta já está ativa. Faça login para continuar.');
            setSucessoMsg(true);

        } catch (error) {

            console.log('Erro ao trocar o código de login');

        }

        return false;

    };

    // ========================================================
    // VALIDAR TOKEN SALVO
    // ========================================================

    const getTokenLogin = async () => {

        try {

            const token = await Armazenamento.getItemAsync(
                'tokenLogin'
            );

            // Sem token válido, nada é enviado ao servidor.

            if (
                !token ||
                token.trim() === ''
            ) {
                return;
            }

            const response = await fetch(
                `${API_URL}/validarTokenLogin`,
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

            if (tokenValido) {

                // Libera a sessão; o GuardaRotas (app/_layout.tsx) leva para as abas.
                await entrar(token);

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

        // Primeiro tenta o código do link; se não houver (ou falhar),
        // tenta a sessão já salva no aparelho.
        trocarCodigoLogin().then((entrou) => {
            if (!entrou) {
                getTokenLogin();
            }
        });

    }, [
        mensagemErro,
        sucessoRedefinicao,
        sucessoCadastro,
        codigoLogin,
    ]);

    // ========================================================
    // FECHAR POPUP
    // ========================================================

    const fecharPopup = () => {

        setPopUpMostrar(false);

    };

    // ========================================================
    // 1ª ETAPA: IDENTIFICAR O E-MAIL
    // O back-end responde SENHA, CODIGO ou ERRO — sem dizer se a conta existe.
    // ========================================================

    const handleContinuar = async () => {

        const emailLimpo = (email ?? '').trim();

        if (emailLimpo === '') {
            setMsg('Digite o seu e-mail.');
            return;
        }

        if (identificando) {
            return;
        }

        setMsg('');
        setIdentificando(true);

        try {

            const response = await fetch(
                `${API_URL}/identificarLogin`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ email: emailLimpo }),
                }
            );

            if (!response.ok) {
                const erro = await response.json().catch(() => null);
                setMsg(
                    erro?.mensagem ||
                    `Erro no servidor (código ${response.status}). Tente novamente em instantes.`
                );
                return;
            }

            const resultado: { proximoPasso?: string; mensagem?: string } = await response.json();

            if (resultado.proximoPasso === 'SENHA') {

                setEtapa('senha');
                mostrarCampoSenha(true);

            } else if (resultado.proximoPasso === 'CODIGO') {

                // Código já enviado: segue para a verificação
                router.push({
                    pathname: '/verificacaoUser',
                    params: { email: emailLimpo },
                });

            } else {

                setMsg(resultado.mensagem || 'Não foi possível continuar. Tente novamente.');

            }

        } catch (error) {

            setMsg('Não foi possível se conectar ao servidor');
            console.log(error);

        } finally {

            setIdentificando(false);

        }
    };

    // ========================================================
    // LOGIN (2ª ETAPA: SENHA)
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
                `${API_URL}/login`,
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

            // Erro do servidor (500, 429...): mostra o erro em vez de
            // ficar parado em silêncio. Usa a mensagem do back-end, se houver.

            if (!response.ok) {

                const erro = await response.json().catch(() => null);

                setpassarPag(false);

                setMsg(
                    erro?.mensagem ||
                    `Erro no servidor (código ${response.status}). Tente novamente em instantes.`
                );

                return;
            }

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
    // LOGIN COM GOOGLE
    // ========================================================

    // Envia o idToken do Google ao servidor (comum ao celular e à web).
    const processarIdTokenGoogle = async (idToken: string) => {

        const resultado = await loginGoogle(idToken);

        // Conta com senha configurada: Google + senha.
        if (resultado.exigeSenha) {
            setSenhaGoogle('');
            setErroSenhaGoogle('');
            setMostrarSenhaGoogle(false);
            setIdTokenPendente(idToken);
            return;
        }

        if (resultado.sucesso && resultado.token) {
            // Libera a sessão; o GuardaRotas (app/_layout.tsx) leva para as abas.
            await entrar(resultado.token);
            return;
        }

        setMsg(resultado.mensagem || 'Não foi possível entrar com o Google.');

    };

    // Passo 1 no CELULAR: abre a escolha de conta nativa do Google.
    const handleLoginGoogle = async () => {

        if (carregandoGoogle) {
            return;
        }

        setMsg('');
        setCarregandoGoogle(true);

        try {

            const google = await obterIdTokenGoogle();

            if (google.tipo === 'cancelado') {
                return;
            }

            if (google.tipo === 'erro') {
                setMsg(google.mensagem);
                return;
            }

            await processarIdTokenGoogle(google.idToken);

        } catch (error) {

            console.log(error);
            setMsg('Não foi possível se conectar ao servidor');

        } finally {

            setCarregandoGoogle(false);

        }

    };

    // Passo 1 na WEB: o botão oficial do Google já entrega o idToken.
    const handleIdTokenWeb = async (idToken: string) => {

        if (carregandoGoogle) {
            return;
        }

        setMsg('');
        setCarregandoGoogle(true);

        try {

            await processarIdTokenGoogle(idToken);

        } catch (error) {

            console.log(error);
            setMsg('Não foi possível se conectar ao servidor');

        } finally {

            setCarregandoGoogle(false);

        }

    };

    // Passo 2: confirma a senha da conta (somente quando exigida).
    const confirmarSenhaGoogle = async () => {

        if (!idTokenPendente || enviandoSenhaGoogle) {
            return;
        }

        if (senhaGoogle.trim() === '') {
            setErroSenhaGoogle('Digite sua senha.');
            return;
        }

        setErroSenhaGoogle('');
        setEnviandoSenhaGoogle(true);

        try {

            const resultado = await loginGoogleSenha(idTokenPendente, senhaGoogle);

            if (resultado.sucesso && resultado.token) {
                setIdTokenPendente(null);
                setSenhaGoogle('');
                await entrar(resultado.token);
                return;
            }

            // Sessão do Google expirou: fecha e pede para entrar de novo.
            if (!resultado.exigeSenha) {
                setIdTokenPendente(null);
                setMsg(resultado.mensagem || 'Entre com o Google novamente.');
                return;
            }

            setErroSenhaGoogle(resultado.mensagem || 'Senha incorreta.');

        } catch (error) {

            console.log(error);
            setErroSenhaGoogle('Não foi possível se conectar ao servidor');

        } finally {

            setEnviandoSenhaGoogle(false);

        }

    };

    const cancelarSenhaGoogle = () => {

        setIdTokenPendente(null);
        setSenhaGoogle('');
        setErroSenhaGoogle('');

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

    const corPopup = sucessoMsg ? P.verde : P.vermelho;

    return (

        <View style={estilos.container}>

            <FundoBrilho P={P} />

            <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={estilos.scrollContent}
            >

                <LayoutAuth>

                {/* ==================================================
                    POPUP
                ================================================== */}

                {!!mensagemMostrar && popUpMostrar && (

                    <View
                        style={[
                            estilos.popup,
                            { borderColor: comAlfa(corPopup, 0.5) },
                        ]}
                        accessibilityRole="alert"
                    >

                        <View
                            style={[
                                estilos.popupIcone,
                                { backgroundColor: comAlfa(corPopup, 0.16) },
                            ]}
                        >

                            <Ionicons
                                name={
                                    sucessoMsg
                                        ? 'checkmark-circle-outline'
                                        : 'alert-circle-outline'
                                }
                                size={22}
                                color={corPopup}
                            />

                        </View>

                        <View style={estilos.popupTextos}>

                            <Text style={estilos.popupTitulo}>
                                {titleMostrar}
                            </Text>

                            <Text style={estilos.popupTexto}>
                                {mensagemMostrar}
                            </Text>

                        </View>

                        <Pressable
                            style={estilos.popupFechar}
                            onPress={fecharPopup}
                            hitSlop={10}
                            accessibilityRole="button"
                            accessibilityLabel="Fechar aviso"
                        >

                            <Ionicons
                                name="close"
                                size={18}
                                color={P.textoSuave}
                            />

                        </Pressable>

                    </View>

                )}

                {/* ==================================================
                    CARD PRINCIPAL
                ================================================== */}

                <Cartao estilos={estilos} style={estilos.divPrincipal}>

                    {P.colorido && (
                        <View style={estilos.faixa}>
                            <Mescla id="faixaLogin" cores={P.mesclaEspectro} direcao="horizontal" />
                        </View>
                    )}

                    {/* ==================================================
                        CABEÇALHO: FOGUETE ACIMA DO TÍTULO
                        O foguete tem o próprio palco; título e subtítulo vêm
                        logo abaixo, sem o foguete passar por cima do texto.
                    ================================================== */}

                    <View style={estilos.cabecalho}>

                        <View style={[estilos.palcoFoguete, { height: medidas.palco }]}>
                            <FogueteAnimado P={P} m={medidas} />
                        </View>

                        <Text style={estilos.title}>
                            Bem-vindo!
                        </Text>

                        <Text style={estilos.subTitle}>
                            Faça login para acessar sua conta.
                        </Text>

                    </View>

                    <View style={estilos.loginContent}>

                        {/* ==================================================
                            E-MAIL
                        ================================================== */}

                        <Text style={estilos.textInput}>
                            E-mail
                        </Text>

                        <View
                            style={[
                                estilos.inputBloco,
                                campoFocado === 'email' && estilos.inputBlocoFoco,
                            ]}
                        >

                            <Ionicons
                                style={estilos.simboloInput}
                                name="mail-outline"
                                size={20}
                                color={campoFocado === 'email' ? P.primaria : P.textoSuave}
                            />

                            <TextInput
                                style={estilos.input}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoCorrect={false}
                                placeholder="seu@gmail.com"
                                placeholderTextColor={P.textoFraco}
                                value={email}
                                onChangeText={alterarEmail}
                                onFocus={() => setCampoFocado('email')}
                                onBlur={() => setCampoFocado(null)}
                                returnKeyType={etapa === 'email' ? 'next' : 'done'}
                                onSubmitEditing={etapa === 'email' ? handleContinuar : undefined}
                            />

                        </View>

                        {/* ==================================================
                            SENHA (2ª etapa: surge com animação quando o
                            back-end pede a senha)
                        ================================================== */}

                        {etapa === 'senha' && (
                        <Animated.View
                            style={{
                                // Largura total: o pai alinha à esquerda e, sem isso, o campo encolhia.
                                width: '100%',
                                opacity: animSenha,
                                transform: [{
                                    translateY: animSenha.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: [-12, 0],
                                    }),
                                }],
                            }}
                        >

                        <View style={estilos.AlinhaSenhaText}>

                            <Text style={estilos.textInput}>
                                Senha
                            </Text>

                            <Pressable
                                onPress={irRecuperacaoSenha}
                                hitSlop={8}
                                accessibilityRole="button"
                            >

                                <Text style={estilos.textEsqueceuSenha}>
                                    Esqueceu sua senha?
                                </Text>

                            </Pressable>

                        </View>

                        <View
                            style={[
                                estilos.inputBloco,
                                campoFocado === 'senha' && estilos.inputBlocoFoco,
                            ]}
                        >

                            <Ionicons
                                style={estilos.simboloInput}
                                name="lock-closed-outline"
                                size={20}
                                color={campoFocado === 'senha' ? P.primaria : P.textoSuave}
                            />

                            <TextInput
                                style={estilos.input}
                                secureTextEntry={!mostrarSenha}
                                placeholder="Sua Senha"
                                placeholderTextColor={P.textoFraco}
                                value={senha}
                                onChangeText={setSenha}
                                onFocus={() => setCampoFocado('senha')}
                                onBlur={() => setCampoFocado(null)}
                                autoFocus
                                returnKeyType="done"
                                onSubmitEditing={handleLogin}
                            />

                            <Pressable
                                onPress={() =>
                                    setSenhaMostrar(!mostrarSenha)
                                }
                                hitSlop={10}
                                accessibilityRole="button"
                                accessibilityLabel={
                                    mostrarSenha
                                        ? 'Ocultar senha'
                                        : 'Mostrar senha'
                                }
                            >

                                <Ionicons
                                    style={estilos.buttonEye}
                                    name={
                                        mostrarSenha
                                            ? 'eye-off-outline'
                                            : 'eye-outline'
                                    }
                                    size={20}
                                    color={P.textoSuave}
                                />

                            </Pressable>

                        </View>

                        </Animated.View>
                        )}

                        {/* ==================================================
                            ERRO
                        ================================================== */}

                        {!!mensagem && (

                            <View style={estilos.msgErrorView}>

                                <Ionicons
                                    name="alert-circle-outline"
                                    size={18}
                                    color={P.vermelho}
                                />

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
                            onPress={etapa === 'email' ? handleContinuar : handleLogin}
                            disabled={identificando}
                            accessibilityRole="button"
                            accessibilityState={{ busy: identificando }}
                        >

                            {identificando ? (
                                <ActivityIndicator size="small" color={textoSobre(P.primaria)} />
                            ) : (
                                <Text style={estilos.buttonText}>
                                    {etapa === 'email' ? 'Continuar' : 'Entrar'}
                                </Text>
                            )}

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

                        {Platform.OS === 'web' ? (

                            // WEB: botão oficial do Google (Google Identity Services)
                            <>
                                <BotaoGoogleWeb
                                    onIdToken={handleIdTokenWeb}
                                    escuro={P.escuro}
                                    desabilitado={carregandoGoogle}
                                    style={estilos.googleWeb}
                                    estiloErro={estilos.TextLine}
                                />

                                {carregandoGoogle && (
                                    <View style={estilos.googleWebCarregando}>
                                        <ActivityIndicator size="small" color={P.textoSuave} />
                                        <Text style={estilos.TextLine}>Conectando...</Text>
                                    </View>
                                )}
                            </>

                        ) : (

                            // CELULAR: botão do app + login nativo do Google
                            <Pressable
                                style={({ pressed }) => [
                                    estilos.buttonGoogle,
                                    (pressed || carregandoGoogle) && estilos.buttonGooglePressed
                                ]}
                                onPress={handleLoginGoogle}
                                disabled={carregandoGoogle}
                                accessibilityRole="button"
                                accessibilityState={{ busy: carregandoGoogle }}
                            >

                                {carregandoGoogle ? (
                                    <ActivityIndicator size="small" color={P.texto} />
                                ) : (
                                    <Image
                                        style={estilos.imgGoolge}
                                        source={require('../../assets/images/google.png')}
                                    />
                                )}

                                <Text style={estilos.buttonTextGoogle}>
                                    {carregandoGoogle ? 'Conectando...' : 'Entrar com Google'}
                                </Text>

                            </Pressable>

                        )}

                        {/* ==================================================
                            CADASTRO
                        ================================================== */}

                        <View style={estilos.OrganizaBlocoCads}>

                            <Text style={estilos.TextLine}>
                                Não tem uma conta?
                            </Text>

                            <Pressable
                                onPress={irCadastro}
                                hitSlop={8}
                                accessibilityRole="button"
                            >

                                <Text style={estilos.TextLine1}>
                                    Cadastre-se
                                </Text>

                            </Pressable>

                        </View>

                    </View>

                </Cartao>

                {/* ==================================================
                    TEXTO INFERIOR
                ================================================== */}

                <View style={estilos.textBottomDiv}>

                    <Ionicons
                        name="shield-checkmark-outline"
                        size={16}
                        color={P.textoSuave}
                    />

                    <Text style={estilos.textBottom}>
                        Seus dados estão seguros conosco
                    </Text>

                </View>

                </LayoutAuth>

            </ScrollView>

            {/* ==================================================
                SENHA DA CONTA (Google + senha)
                Aparece só quando a conta Google tem senha configurada.
            ================================================== */}

            <Modal
                visible={idTokenPendente !== null}
                transparent
                animationType="fade"
                onRequestClose={cancelarSenhaGoogle}
            >

                <View style={estilos.modalFundo}>

                    <View style={estilos.modalCartao}>

                        <View style={estilos.modalIcone}>
                            <Ionicons name="lock-closed-outline" size={22} color={P.primaria} />
                        </View>

                        <Text style={estilos.modalTitulo}>
                            Confirme sua senha
                        </Text>

                        <Text style={estilos.modalTexto}>
                            Sua conta Google está protegida com uma senha do MyFinances. Digite-a para concluir o login.
                        </Text>

                        <View style={[estilos.inputBloco, estilos.modalInput]}>

                            <Ionicons
                                style={estilos.simboloInput}
                                name="key-outline"
                                size={20}
                                color={P.textoSuave}
                            />

                            <TextInput
                                style={estilos.input}
                                secureTextEntry={!mostrarSenhaGoogle}
                                placeholder="Sua senha"
                                placeholderTextColor={P.textoFraco}
                                value={senhaGoogle}
                                onChangeText={setSenhaGoogle}
                                onSubmitEditing={confirmarSenhaGoogle}
                                autoFocus
                            />

                            <Pressable
                                onPress={() => setMostrarSenhaGoogle(!mostrarSenhaGoogle)}
                                hitSlop={10}
                                accessibilityRole="button"
                                accessibilityLabel={mostrarSenhaGoogle ? 'Ocultar senha' : 'Mostrar senha'}
                            >
                                <Ionicons
                                    style={estilos.buttonEye}
                                    name={mostrarSenhaGoogle ? 'eye-off-outline' : 'eye-outline'}
                                    size={20}
                                    color={P.textoSuave}
                                />
                            </Pressable>

                        </View>

                        {!!erroSenhaGoogle && (
                            <View style={estilos.msgErrorView}>
                                <Ionicons name="alert-circle-outline" size={18} color={P.vermelho} />
                                <Text style={estilos.msgError}>{erroSenhaGoogle}</Text>
                            </View>
                        )}

                        <Pressable
                            style={({ pressed }) => [
                                estilos.button,
                                (pressed || enviandoSenhaGoogle) && estilos.buttonPressed
                            ]}
                            onPress={confirmarSenhaGoogle}
                            disabled={enviandoSenhaGoogle}
                            accessibilityRole="button"
                        >
                            {enviandoSenhaGoogle ? (
                                <ActivityIndicator size="small" color={textoSobre(P.primaria)} />
                            ) : (
                                <Text style={estilos.buttonText}>Entrar</Text>
                            )}
                        </Pressable>

                        <Pressable
                            style={estilos.modalCancelar}
                            onPress={cancelarSenhaGoogle}
                            hitSlop={8}
                            accessibilityRole="button"
                        >
                            <Text style={estilos.TextLine}>Cancelar</Text>
                        </Pressable>

                    </View>

                </View>

            </Modal>

        </View>

    );

}

// ============================================================
// ESTILOS (gerados a partir da paleta do tema)
// ============================================================

function criarEstilos(P: Paleta) {
    return StyleSheet.create({

        // ====================================================
        // FUNDO
        // ====================================================

        container: {
            flex: 1,
            backgroundColor: P.fundoBase,
        },

        scrollContent: {
            flexGrow: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 22,
            paddingTop: 58,
            paddingBottom: 40,
        },

        // ====================================================
        // CARD
        // ====================================================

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

        divPrincipal: {
            width: '100%',
            maxWidth: 400,
            padding: 24,
            alignItems: 'center',
        },

        loginContent: {
            width: '100%',
            alignItems: 'flex-start',
            paddingTop: 10,
        },

        // ====================================================
        // CABEÇALHO (palco do foguete + título)
        // ====================================================

        // A altura é definida na tela (medidas do foguete, proporcionais à largura).
        cabecalho: {
            width: '100%',
            alignItems: 'center',
            justifyContent: 'center',
        },

        palcoFoguete: {
            width: '100%',
            marginBottom: 6,
        },

        // ====================================================
        // TÍTULOS
        // ====================================================

        // O leve contorno (sombra sem deslocamento) mantém o texto legível sobre o foguete.
        title: {
            textAlign: 'center',
            color: P.texto,
            fontSize: 24,
            fontFamily: 'PlusJakartaBold',
            textShadowColor: comAlfa(P.fundoBase, 0.9),
            textShadowOffset: { width: 0, height: 0 },
            textShadowRadius: 10,
        },

        subTitle: {
            textAlign: 'center',
            color: P.textoSuave,
            fontSize: 14,
            marginTop: 4,
            fontFamily: 'PlusJakartaMedium',
            textShadowColor: comAlfa(P.fundoBase, 0.9),
            textShadowOffset: { width: 0, height: 0 },
            textShadowRadius: 8,
        },

        // ====================================================
        // INPUTS
        // ====================================================

        textInput: {
            fontFamily: 'PlusJakartaSemiBold',
            color: P.texto,
            marginTop: 16,
            marginBottom: 8,
            fontSize: 12,
        },

        inputBloco: {
            flexDirection: 'row',
            alignItems: 'center',
            borderColor: P.campoBorda,
            backgroundColor: P.campoFundo,
            borderWidth: 1,
            borderRadius: 26,
            width: '100%',
            height: 52,
            paddingHorizontal: 16,
        },

        inputBlocoFoco: {
            borderColor: P.primaria,
            backgroundColor: P.primariaFundo,
        },

        input: {
            flex: 1,
            minWidth: 0, // na web o <input> não encolhe sem isso
            color: P.texto,
            fontFamily: 'PlusJakartaMedium',
            fontSize: 14,
        },

        simboloInput: {
            width: 30,
        },

        buttonEye: {
            width: 30,
            textAlign: 'right',
        },

        // ====================================================
        // SENHA
        // ====================================================

        AlinhaSenhaText: {
            flexDirection: 'row',
            width: '100%',
            justifyContent: 'space-between',
            alignItems: 'center',
        },

        textEsqueceuSenha: {
            fontSize: 11,
            marginTop: 16,
            marginBottom: 8,
            color: P.primaria,
            fontFamily: 'PlusJakartaBold',
        },

        // ====================================================
        // BOTÃO
        // ====================================================

        button: {
            backgroundColor: P.primaria,
            width: '100%',
            alignItems: 'center',
            justifyContent: 'center',
            height: 54,
            marginTop: 20,
            borderRadius: 27,
        },

        buttonPressed: {
            opacity: 0.85,
        },

        buttonText: {
            color: textoSobre(P.primaria),
            fontFamily: 'PlusJakartaBold',
            textAlign: 'center',
            fontSize: 15,
        },

        // ====================================================
        // GOOGLE
        // ====================================================

        buttonGoogle: {
            flexDirection: 'row',
            backgroundColor: P.botaoSuave,
            width: '100%',
            justifyContent: 'center',
            alignItems: 'center',
            height: 54,
            marginTop: 10,
            borderRadius: 27,
            gap: 10,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
        },

        buttonGooglePressed: {
            opacity: 0.8,
        },

        buttonTextGoogle: {
            color: P.texto,
            fontFamily: 'PlusJakartaSemiBold',
            fontSize: 14,
        },

        imgGoolge: {
            width: 20,
            height: 20,
        },

        googleWeb: {
            marginTop: 10,
        },

        googleWebCarregando: {
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 8,
            marginTop: 8,
        },

        // ====================================================
        // DIVISORES
        // ====================================================

        OrganizaBloco: {
            width: '100%',
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 8,
            marginTop: 18,
            marginBottom: 8,
        },

        line: {
            height: StyleSheet.hairlineWidth,
            flex: 1,
            backgroundColor: P.divisor,
        },

        TextLine: {
            color: P.textoSuave,
            fontSize: 12,
            fontFamily: 'PlusJakartaMedium',
        },

        // ====================================================
        // CADASTRO
        // ====================================================

        OrganizaBlocoCads: {
            width: '100%',
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 6,
            marginTop: 20,
        },

        TextLine1: {
            color: P.primaria,
            fontSize: 12,
            fontFamily: 'PlusJakartaBold',
        },

        // ====================================================
        // ERRO
        // ====================================================

        msgError: {
            flex: 1,
            color: P.vermelho,
            fontSize: 12,
            fontFamily: 'PlusJakartaMedium',
        },

        msgErrorView: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: P.vermelhoFundo,
            width: '100%',
            marginTop: 14,
            padding: 12,
            borderRadius: 20,
        },

        // ====================================================
        // POPUP
        // ====================================================

        popup: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            width: '100%',
            maxWidth: 400,
            marginBottom: 18,
            padding: 14,
            paddingRight: 36,
            borderRadius: 24,
            borderWidth: 1,
            backgroundColor: P.escuro ? P.fundoBase : P.cartaoFundo,
            overflow: 'hidden',
        },

        popupIcone: {
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: 'center',
            justifyContent: 'center',
        },

        popupTextos: {
            flex: 1,
            minWidth: 0,
        },

        popupTitulo: {
            fontSize: 14,
            fontFamily: 'PlusJakartaBold',
            color: P.texto,
        },

        popupTexto: {
            fontSize: 12,
            lineHeight: 17,
            marginTop: 2,
            fontFamily: 'PlusJakartaMedium',
            color: P.textoSuave,
        },

        popupFechar: {
            position: 'absolute',
            right: 12,
            top: 12,
        },

        // ====================================================
        // MODAL: SENHA DA CONTA GOOGLE
        // ====================================================

        modalFundo: {
            flex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.55)',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 22,
        },

        modalCartao: {
            width: '100%',
            maxWidth: 400,
            padding: 22,
            borderRadius: 28,
            borderWidth: 1,
            borderColor: P.cartaoBorda,
            backgroundColor: P.escuro ? P.fundoBase : P.cartaoFundo,
        },

        modalIcone: {
            width: 44,
            height: 44,
            borderRadius: 22,
            alignSelf: 'center',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: P.primariaFundo,
            marginBottom: 12,
        },

        modalTitulo: {
            textAlign: 'center',
            color: P.texto,
            fontSize: 18,
            fontFamily: 'PlusJakartaBold',
        },

        modalTexto: {
            textAlign: 'center',
            color: P.textoSuave,
            fontSize: 13,
            lineHeight: 18,
            marginTop: 6,
            fontFamily: 'PlusJakartaMedium',
        },

        modalInput: {
            marginTop: 18,
        },

        modalCancelar: {
            alignSelf: 'center',
            marginTop: 14,
        },

        // ====================================================
        // RODAPÉ
        // ====================================================

        textBottomDiv: {
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 6,
            marginTop: 24,
        },

        textBottom: {
            color: P.textoSuave,
            fontSize: 12,
            fontFamily: 'PlusJakartaMedium',
        },

    });
}