import {
    createContext,
    useContext,
    useState,
    useCallback,
    useEffect,
    useRef,
} from 'react';

import type { ReactNode } from 'react';

import { useColorScheme } from 'react-native';

import * as SecureStore from 'expo-secure-store';

import { LightColors, DarkColors } from '@/constants/Colors';

const THEME_MODULE_ID = Math.random().toString(36).substring(2, 10);

// ============================================================
// TIPOS
// ============================================================

type Tema = 'claro' | 'escuro';

type ThemeColors =
    | typeof LightColors
    | typeof DarkColors;

interface ThemeContextType {
    tema: Tema;
    setTema: (novoTema: Tema) => Promise<void>;
    carregarTema: () => Promise<void>;
    Colors: ThemeColors;
    carregando: boolean;
}

// ============================================================
// CONTEXT
// ============================================================

const ThemeContext = createContext<ThemeContextType | null>(null);

// ============================================================
// VALIDAÇÃO
// ============================================================

function validarTema(tema: unknown): tema is Tema {
    return tema === 'claro' || tema === 'escuro';
}

// ============================================================
// TEMA DO DISPOSITIVO
// ============================================================

function converterTemaDispositivo(
    temaDispositivo: 'light' | 'dark' | null | undefined
): Tema {

    if (temaDispositivo === 'light') {
        return 'claro';
    }

    if (temaDispositivo === 'dark') {
        return 'escuro';
    }

    // Padrão para null ou undefined.
    return 'escuro';
}

// ============================================================
// PROVIDER
// ============================================================

export function ThemeProvider({
    children,
}: {
    children: ReactNode;
}) {

    console.log('[THEME PROVIDER]', THEME_MODULE_ID);

    // ========================================================
    // TEMA DO DISPOSITIVO
    // ========================================================

    const temaDispositivo = useColorScheme();

    // ========================================================
    // ESTADOS
    // ========================================================

    const [tema, setTemaState] = useState<Tema>('escuro');

    const [carregando, setCarregando] = useState(true);

    // Impede que o carregamento inicial seja repetido.
    const carregamentoInicial = useRef(false);

    // ========================================================
    // CARREGAR TEMA SALVO
    // ========================================================

    const carregarTema = useCallback(async () => {

        setCarregando(true);

        try {

            const temaSalvo: string | null =
                await SecureStore.getItemAsync('temaAplicativo');

            // A preferência salva sempre tem prioridade.
            if (validarTema(temaSalvo)) {

                setTemaState(temaSalvo);

                return;
            }

            // Sem preferência salva, utiliza o tema do dispositivo.
            const temaInicial = converterTemaDispositivo(
                temaDispositivo
            );

            setTemaState(temaInicial);

        } catch (error) {

            console.error(
                'Erro ao carregar tema:',
                error
            );

            setTemaState('escuro');

        } finally {

            setCarregando(false);

        }

    }, [temaDispositivo]);

    // ========================================================
    // EXECUÇÃO INICIAL
    // ========================================================

    useEffect(() => {

        if (carregamentoInicial.current) {
            return;
        }

        carregamentoInicial.current = true;

        void carregarTema();

    }, [carregarTema]);

    // ========================================================
    // ALTERAR TEMA GLOBAL
    // ========================================================

    const setTema = useCallback(async (novoTema: Tema) => {

        // Proteção contra valores inválidos.
        const temaValidado: Tema = validarTema(novoTema)
            ? novoTema
            : 'escuro';

        try {

            // 1. Salva a preferência.
            await SecureStore.setItemAsync(
                'temaAplicativo',
                temaValidado
            );

            // 2. Atualiza o estado global.
            setTemaState(temaValidado);

        } catch (error) {

            console.error(
                'Erro ao salvar tema:',
                error
            );

            // Mantém o tema atual se a persistência falhar.
            throw error;

        }

    }, []);

    // ========================================================
    // SELECIONAR PALETA DE CORES
    // ========================================================

    const Colors: ThemeColors =
        tema === 'claro'
            ? LightColors
            : DarkColors;

    // ========================================================
    // PROVIDER
    // ========================================================

    return (
        <ThemeContext.Provider
            value={{
                tema,
                setTema,
                carregarTema,
                Colors,
                carregando,
            }}
        >
            {children}
        </ThemeContext.Provider>
    );

}

// ============================================================
// HOOK
// ============================================================

export function useTheme() {

    const contexto = useContext(ThemeContext);

    console.log(
        '[THEME HOOK]',
        THEME_MODULE_ID,
        contexto ? 'CONTEXTO ENCONTRADO' : 'CONTEXTO NULL'
    );

    if (!contexto) {

        throw new Error(
            'useTheme precisa estar dentro de ThemeProvider.'
        );

    }

    return {
        ...contexto,
        Colors: contexto.Colors ?? DarkColors,
    };

}