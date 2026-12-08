import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Stack, router, useRootNavigationState, useSegments } from 'expo-router';
import { useFonts } from 'expo-font';

import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { SessaoProvider, useSessao } from '@/context/SessaoContext';

// ============================================================
// REGRAS DE ACESSO
// ============================================================
//
// - Grupo (auth): sempre acessível sem login (login, cadastro, verificação,
//   recuperação de senha).
// - Todo o resto — (tabs), (movimentacoes), (dadosSecurity) — exige sessão válida.
// - Quem já está logado e abre login/cadastro/verificação vai direto para as abas.
//   (Recuperação de senha continua acessível, pois vem de links do e-mail.)

const GRUPO_PUBLICO = '(auth)';

const TELAS_SO_PARA_DESLOGADOS = new Set([
    'login',
    'cadastro',
    'verificacaoUser',
]);

// ============================================================
// GUARDA DE ROTAS
// ============================================================

function GuardaRotas() {
    const { status } = useSessao();
    const { Colors } = useTheme();
    const segmentos = useSegments() as string[];
    const navegacaoPronta = !!useRootNavigationState()?.key;

    useEffect(() => {
        // Espera o navegador montar e a sessão ser verificada antes de decidir.
        if (!navegacaoPronta || status === 'verificando') return;

        const grupo = segmentos[0];
        const tela = segmentos[1];
        const emTelaPublica = grupo === GRUPO_PUBLICO;

        if (status === 'anonimo' && !emTelaPublica) {
            // Ex.: abriu "/" ou digitou "/Transacoes" na barra do navegador sem login.
            router.replace('/login');
            return;
        }

        if (status === 'autenticado' && emTelaPublica && TELAS_SO_PARA_DESLOGADOS.has(tela)) {
            router.replace('/');
        }
    }, [navegacaoPronta, status, segmentos]);

    // Enquanto a sessão é verificada, cobre a tela para não "piscar" conteúdo protegido.
    if (status !== 'verificando') return null;

    return (
        <View style={[StyleSheet.absoluteFill, estilos.carregando, { backgroundColor: Colors.background }]}>
            <ActivityIndicator size="large" color={Colors.primary} />
        </View>
    );
}

// ============================================================
// LAYOUT RAIZ
// ============================================================

// Fontes do app carregadas uma vez só, na raiz: assim toda tela (inclusive as
// abertas direto pela URL) já nasce com a Plus Jakarta Sans.
const FONTES = {
    PlusJakartaExtraLight: require('../assets/fonts/PlusJakartaSans-ExtraLight.ttf'),
    PlusJakartaMedium: require('../assets/fonts/PlusJakartaSans-Medium.ttf'),
    PlusJakartaBold: require('../assets/fonts/PlusJakartaSans-Bold.ttf'),
    PlusJakartaSemiBold: require('../assets/fonts/PlusJakartaSans-SemiBold.ttf'),
    PlusJakartaExtraLignItalic: require('../assets/fonts/PlusJakartaSans-ExtraLightItalic.ttf'),
};

export default function RootLayout() {
    const [fontesCarregadas, erroFontes] = useFonts(FONTES);

    // Se a fonte falhar, segue com a fonte do sistema em vez de travar o app.
    if (!fontesCarregadas && !erroFontes) return null;

    return (
        <ThemeProvider>
            <SessaoProvider>
                <Stack
                    screenOptions={{
                        headerShown: false,
                        animation: 'default',
                    }}
                >
                    <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                    <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                    <Stack.Screen name="(dadosSecurity)" options={{ headerShown: false }} />
                    <Stack.Screen name="(movimentacoes)" options={{ headerShown: false }} />
                </Stack>

                <GuardaRotas />
            </SessaoProvider>
        </ThemeProvider>
    );
}

const estilos = StyleSheet.create({
    carregando: { alignItems: 'center', justifyContent: 'center', zIndex: 10 },
});
