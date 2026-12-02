import { API_URL } from '@/constants/api';
// ============================================================
// IMPORTS
// ============================================================

import React, { ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import {
    ActivityIndicator,
    Animated,
    Dimensions,
    Easing,
    Pressable,
    ScrollView,
    StyleProp,
    StyleSheet,
    Text,
    View,
    ViewStyle,
} from 'react-native';

import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useFonts } from '@expo-google-fonts/poppins';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import IlustracaoAuth from '@/components/IlustracaoAuth';
import { useTheme } from '@/context/ThemeContext';
import type { Tema } from '@/context/ThemeContext';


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

// O ThemeContext já entrega o tema e as cores validados
// (nulo ou inválido → tema escuro). Aqui só derivamos as cores da tela.

function criarPaleta(base: CoresTema & Partial<Espectro>, tema: Tema) {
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
    const primaria = garantirContraste(base.primary, fundosDeTexto, 3, texto);

    // As cores extras só existem (e só são usadas) no tema colorido.
    const cores = {} as Espectro;
    if (colorido) {
        (['violet', 'cyan', 'emerald', 'amber', 'coral', 'pink'] as (keyof Espectro)[]).forEach((chave) => {
            cores[chave] = garantirContraste(base[chave] as string, fundosDeTexto, 2.4, texto);
        });
    }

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

        cartaoFundo: escuro ? comAlfa(texto, 0.06) : base.surface,
        cartaoBorda: escuro ? comAlfa(texto, 0.12) : bordaClara,

        // Caixa de observação: um pouco mais destacada que o cartão.
        campoFundo: escuro ? comAlfa(texto, 0.05) : comAlfa(texto, 0.04),
        campoBorda: escuro ? comAlfa(texto, 0.14) : bordaClara,

        primaria,
        primariaFundo: comAlfa(primaria, 0.16),

        // Aviso de falha no envio do e-mail
        erro: garantirContraste(base.error, fundosDeTexto, 3, texto),

        blobs,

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
                            <RadialGradient key={i} id={`brilhoV${i}`} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry}>
                                <Stop offset="0" stopColor={b.cor} stopOpacity={b.op} />
                                <Stop offset="0.55" stopColor={b.cor} stopOpacity={b.op * 0.35} />
                                <Stop offset="1" stopColor={P.fundoBase} stopOpacity="0" />
                            </RadialGradient>
                        ))}
                    </Defs>
                    {P.blobs.map((_, i) => (
                        <Rect key={i} x={0} y={0} width={width} height={640} fill={`url(#brilhoV${i})`} />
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
// COMPONENTE
// ============================================================

export default function VerificacaoEmail() {

    // ========================================================
    // TEMA
    // ========================================================

    // A paleta vem pronta e validada do ThemeContext.

    const {
        tema,
        Colors,
        carregando,
    } = useTheme();

    const P = useMemo(
        () => criarPaleta(Colors, tema),
        [Colors, tema]
    );

    const estilos = useMemo(
        () => criarEstilos(P),
        [P]
    );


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

    // Andamento do envio do e-mail de confirmação (o cadastro não envia e-mail:
    // quem envia é esta tela, logo ao abrir).
    const [statusEnvio, setStatusEnvio] = useState<'enviando' | 'enviado' | 'erro'>('enviando');
    const enviandoRef = useRef(false);
    const envioInicialFeito = useRef(false);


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

        // Nunca dois envios ao mesmo tempo
        if (enviandoRef.current) {
            return;
        }

        enviandoRef.current = true;
        setStatusEnvio('enviando');

        try {

            const response = await fetch(
                `${API_URL}/confirmarCadastro`,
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

            // Resposta do back-end (ConfirmarCadastroResponse): { mensagem, sucesso }
            const resultado: { sucesso?: boolean; mensagem?: string } = await response.json();

            if (resultado.sucesso !== true) {
                throw new Error(resultado.mensagem || 'O servidor não conseguiu enviar o e-mail.');
            }

            setStatusEnvio('enviado');

            // Só libera um novo envio depois de 30 segundos
            setTempoReenvioCod(30);

        } catch (erro) {

            console.log(erro);
            setStatusEnvio('erro');

        } finally {

            enviandoRef.current = false;

        }
    };


    // ========================================================
    // ENVIO AUTOMÁTICO AO ABRIR A TELA (uma única vez)
    // ========================================================

    useEffect(() => {

        if (envioInicialFeito.current) {
            return;
        }

        envioInicialFeito.current = true;
        SendMail();

    }, []);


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

        if (tempoReenvioCod > 0 || statusEnvio === 'enviando') {
            return;
        }

        SendMail();

    };

    const reenvioBloqueado = tempoReenvioCod > 0 || statusEnvio === 'enviando';


    // ========================================================
    // AGUARDAR FONTES E TEMA
    // ========================================================

    if (!fontsLoaded || carregando) {
        return null;
    }


    // ========================================================
    // TELA
    // ========================================================

    return (

        <View style={estilos.container}>

            <FundoBrilho P={P} />

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={estilos.scrollContent}
            >

                {/* ==================================================
                    CARD PRINCIPAL
                ================================================== */}

                <Cartao estilos={estilos} style={estilos.divPrincipal}>

                    {P.colorido && (
                        <View style={estilos.faixa}>
                            <Mescla id="faixaVerificacao" cores={P.mesclaEspectro} direcao="horizontal" />
                        </View>
                    )}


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

                        <IlustracaoAuth
                            tipo="email"
                            tamanho={170}
                            primaria={P.primaria}
                            contorno={P.fundoBase}
                            gradiente={P.colorido ? [P.mesclaEspectro[0], P.mesclaEspectro[5]] : undefined}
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

                        {statusEnvio === 'enviando' && (
                            <>
                                <View style={estilos.statusEnvio}>
                                    <ActivityIndicator size="small" color={P.primaria} />
                                    <Text style={[estilos.statusEnvioTexto, { color: P.primaria }]}>
                                        Enviando e-mail…
                                    </Text>
                                </View>

                                <Text style={estilos.subTitle}>
                                    Estamos enviando um link de confirmação para{' '}
                                    <Text style={estilos.subTitleEmail}>{email}</Text>.
                                    {' '}Isso leva só alguns segundos.
                                </Text>
                            </>
                        )}

                        {statusEnvio === 'enviado' && (
                            <>
                                <View style={estilos.statusEnvio}>
                                    <Ionicons name="checkmark-circle" size={18} color={P.primaria} />
                                    <Text style={[estilos.statusEnvioTexto, { color: P.primaria }]}>
                                        E-mail enviado
                                    </Text>
                                </View>

                                <Text style={estilos.subTitle}>
                                    Enviamos um link de confirmação para{' '}
                                    <Text style={estilos.subTitleEmail}>{email}</Text>.
                                    {' '}Acesse o link para confirmar seu cadastro e ativar sua conta.
                                </Text>
                            </>
                        )}

                        {statusEnvio === 'erro' && (
                            <>
                                <View style={estilos.statusEnvio}>
                                    <Ionicons name="alert-circle" size={18} color={P.erro} />
                                    <Text style={[estilos.statusEnvioTexto, { color: P.erro }]}>
                                        Não conseguimos enviar
                                    </Text>
                                </View>

                                <Text style={estilos.subTitle}>
                                    Seu cadastro foi feito, mas o e-mail de confirmação para{' '}
                                    <Text style={estilos.subTitleEmail}>{email}</Text> não foi enviado.
                                    {' '}Toque em “Reenviar e-mail” para tentar de novo.
                                </Text>
                            </>
                        )}

                    </View>


                    {/* ==================================================
                        OBSERVAÇÃO
                    ================================================== */}

                    <View style={estilos.ContainerObs}>

                        <View style={estilos.SubContainerObs}>

                            <View style={estilos.iconObsBloco}>

                                <Ionicons
                                    name="information-circle-outline"
                                    size={22}
                                    color={P.primaria}
                                />

                            </View>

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
                                disabled={reenvioBloqueado}
                                hitSlop={8}
                                accessibilityRole="button"
                                accessibilityState={{ disabled: reenvioBloqueado }}
                                style={({ pressed }) => [
                                    estilos.subContainerBtn,
                                    reenvioBloqueado && estilos.subContainerBtnDesativado,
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

                </Cartao>

            </ScrollView>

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
        // CARD PRINCIPAL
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


        // ====================================================
        // LOGO
        // ====================================================

        containerLogo: {
            alignItems: 'center',
        },

        logo: {
            fontFamily: 'PlusJakartaBold',
            color: P.texto,
            fontSize: 18,
        },

        logoAzul: {
            fontFamily: 'PlusJakartaBold',
            color: P.primaria,
            fontSize: 18,
        },


        // ====================================================
        // IMAGEM
        // ====================================================

        containerImg: {
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 16,
            marginBottom: 16,
        },


        // ====================================================
        // TÍTULO
        // ====================================================

        title: {
            textAlign: 'center',
            color: P.texto,
            fontSize: 24,
            fontFamily: 'PlusJakartaBold',
        },


        // ====================================================
        // SUBTÍTULO
        // ====================================================

        divSubTitle: {
            marginTop: 12,
            marginBottom: 16,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 5,
        },

        // Selo do andamento do envio: "Enviando…", "E-mail enviado" ou erro
        statusEnvio: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            marginBottom: 8,
        },

        statusEnvioTexto: {
            fontFamily: 'PlusJakartaBold',
            fontSize: 13,
        },

        subTitle: {
            textAlign: 'center',
            color: P.textoSuave,
            fontFamily: 'PlusJakartaMedium',
            fontSize: 14,
            lineHeight: 21,
        },

        subTitleEmail: {
            fontFamily: 'PlusJakartaSemiBold',
            color: P.texto,
        },


        // ====================================================
        // OBSERVAÇÃO
        // ====================================================

        ContainerObs: {
            backgroundColor: P.campoFundo,
            width: '100%',
            marginTop: 6,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 22,
            padding: 16,
            borderWidth: 1,
            borderColor: P.campoBorda,
        },

        SubContainerObs: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: 12,
        },

        iconObsBloco: {
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: P.primariaFundo,
        },

        alinharText: {
            flex: 1,
        },

        titleObs: {
            fontFamily: 'PlusJakartaBold',
            color: P.texto,
            marginBottom: 4,
            fontSize: 13,
        },

        subTitleObs: {
            fontFamily: 'PlusJakartaMedium',
            color: P.textoSuave,
            fontSize: 12,
            lineHeight: 18,
        },


        // ====================================================
        // BOTÃO REENVIAR
        // ====================================================

        containerBtn: {
            alignItems: 'center',
            marginTop: 8,
        },

        subContainerBtn: {
            alignItems: 'center',
        },

        subContainerBtnDesativado: {
            opacity: 0.5,
        },

        subContainerBtnPressed: {
            opacity: 0.8,
        },

        reenviarMail: {
            marginTop: 10,
            color: P.primaria,
            fontFamily: 'PlusJakartaBold',
            fontSize: 13,
        },

        reenviarMailPress: {
            textDecorationLine: 'underline',
        },


        // ====================================================
        // CONTADOR DE REENVIO
        // ====================================================

        divConometroReenvio: {
            marginTop: 6,
        },

        textConometroReenvio: {
            color: P.textoSuave,
            fontSize: 12,
            fontFamily: 'PlusJakartaMedium',
        },

    });
}