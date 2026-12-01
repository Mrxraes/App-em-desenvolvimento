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

import * as Armazenamento from '@/services/armazenamento';

import {
    LightColors,
    DarkColors,
    RainbowColors,
} from '@/constants/Colors';

const THEME_MODULE_ID = Math.random().toString(36).substring(2, 10);

// ============================================================
// TIPOS
// ============================================================

export type Tema = 'claro' | 'escuro' | 'colorido';

export type ThemeColors =
    | typeof LightColors
    | typeof DarkColors
    | typeof RainbowColors;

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
// VALIDAÇÃO DO TEMA
// ============================================================

function validarTema(tema: unknown): tema is Tema {

    return (
        tema === 'claro' ||
        tema === 'escuro' ||
        tema === 'colorido'
    );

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

    const carregamentoInicial = useRef(false);

    // ========================================================
    // CARREGAR TEMA SALVO
    // ========================================================

    const carregarTema = useCallback(async () => {

        setCarregando(true);

        try {

            const temaSalvo: string | null =
                await Armazenamento.getItemAsync('temaAplicativo');

            // Preferência salva tem prioridade.
            if (validarTema(temaSalvo)) {

                setTemaState(temaSalvo);

                return;

            }

            // Sem preferência válida, utiliza o dispositivo.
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

        const temaValidado: Tema = validarTema(novoTema)
            ? novoTema
            : 'escuro';

        try {

            await Armazenamento.setItemAsync(
                'temaAplicativo',
                temaValidado
            );

            setTemaState(temaValidado);

        } catch (error) {

            console.error(
                'Erro ao salvar tema:',
                error
            );

            throw error;

        }

    }, []);

    // ========================================================
    // SELECIONAR PALETA DE CORES
    // ========================================================

    const Colors: ThemeColors = {

        claro: LightColors,

        escuro: DarkColors,

        colorido: RainbowColors,

    }[tema] ?? DarkColors;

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