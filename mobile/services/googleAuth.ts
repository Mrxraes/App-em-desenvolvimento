// ============================================================
// LOGIN COM GOOGLE (somente Android / iOS)
// ============================================================
//
// Usa @react-native-google-signin/google-signin (login nativo, recomendado pelo Expo).
// Fluxo:
//   1. obterIdTokenGoogle() abre a escolha de conta do Google e devolve o idToken.
//   2. A tela envia o idToken para POST /api/loginGoogle (o back-end valida com o Google).
//   3. Se a conta tiver senha, a tela pede a senha e chama POST /api/loginGoogleSenha.
//
// O idToken NUNCA é salvo no aparelho: ele só vive na memória durante o login.
//
// Precisa de um build nativo (expo-dev-client / EAS) gerado DEPOIS da instalação
// da biblioteca. Não funciona no Expo Go. Na web, o login usa o
// components/BotaoGoogleWeb.tsx (Google Identity Services) e esta biblioteca
// nunca é carregada.
//
// IMPORTANTE: a biblioteca NÃO é importada no topo do arquivo. Se o app instalado
// não tiver o módulo nativo (build antigo, Expo Go), importar no topo derruba o
// app inteiro na abertura. Ela só é carregada quando o módulo nativo existe.

import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

import { API_URL } from '@/constants/api';

type ModuloGoogleSignIn = typeof import('@react-native-google-signin/google-signin');

// undefined = ainda não verificado · null = indisponível neste app
let moduloGoogle: ModuloGoogleSignIn | null | undefined;

function moduloNativoPresente(): boolean {
    try {
        return (
            TurboModuleRegistry.get('RNGoogleSignin') != null ||
            NativeModules.RNGoogleSignin != null
        );
    } catch {
        return false;
    }
}

/** Carrega a biblioteca só se o módulo nativo estiver no app instalado. */
function carregarModuloGoogle(): ModuloGoogleSignIn | null {
    if (moduloGoogle !== undefined) return moduloGoogle;

    if (!googleDisponivel() || !moduloNativoPresente()) {
        moduloGoogle = null;
        return moduloGoogle;
    }

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    moduloGoogle = require('@react-native-google-signin/google-signin') as ModuloGoogleSignIn;
    return moduloGoogle;
}

// Client ID do tipo "Aplicativo da Web" (é a audiência que o back-end confere).
// Pode ser trocado por EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID no mobile/.env.local.
const WEB_CLIENT_ID_PADRAO =
    '939799095978-7309r4oj2vdtj5kuql8vi0g4eq1dardu.apps.googleusercontent.com';

// Usado no celular (webClientId) e na web (Google Identity Services).
export const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || WEB_CLIENT_ID_PADRAO;

export type RespostaLoginGoogle = {
    sucesso: boolean;
    mensagem: string;
    exigeSenha: boolean;
    novoCadastro: boolean;
    possuiSenha: boolean;
    token: string | null;
};

export type ResultadoGoogle =
    | { tipo: 'sucesso'; idToken: string }
    | { tipo: 'cancelado' }
    | { tipo: 'erro'; mensagem: string };

let configurado = false;

export function googleDisponivel(): boolean {
    return Platform.OS === 'android' || Platform.OS === 'ios';
}

/** Abre a escolha de conta do Google e devolve o idToken. */
export async function obterIdTokenGoogle(): Promise<ResultadoGoogle> {
    if (!googleDisponivel()) {
        return { tipo: 'erro', mensagem: 'O login com Google está disponível apenas no aplicativo.' };
    }

    const modulo = carregarModuloGoogle();

    if (!modulo) {
        return {
            tipo: 'erro',
            mensagem: 'Login com Google indisponível nesta versão do app. Instale a versão atualizada.',
        };
    }

    const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = modulo;

    try {
        if (!configurado) {
            GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
            configurado = true;
        }

        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

        const resposta = await GoogleSignin.signIn();

        if (!isSuccessResponse(resposta)) {
            return { tipo: 'cancelado' };
        }

        const idToken = resposta.data.idToken;

        // Encerra a sessão local do Google: o MyFinances usa o próprio token de login,
        // e assim a escolha de conta aparece de novo no próximo login.
        await GoogleSignin.signOut().catch(() => {});

        if (!idToken) {
            return { tipo: 'erro', mensagem: 'O Google não retornou a identificação da conta.' };
        }

        return { tipo: 'sucesso', idToken };
    } catch (erro) {
        if (isErrorWithCode(erro)) {
            switch (erro.code) {
                case statusCodes.SIGN_IN_CANCELLED:
                    return { tipo: 'cancelado' };
                case statusCodes.IN_PROGRESS:
                    return { tipo: 'erro', mensagem: 'O login com Google já está em andamento.' };
                case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
                    return { tipo: 'erro', mensagem: 'Google Play Services indisponível ou desatualizado.' };
            }
        }
        console.log('Erro no login com Google:', erro);
        return { tipo: 'erro', mensagem: 'Não foi possível entrar com o Google. Tente novamente.' };
    }
}

async function postar(rota: string, corpo: object): Promise<RespostaLoginGoogle> {
    const response = await fetch(`${API_URL}/${rota}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(corpo),
    });

    if (!response.ok) {
        throw new Error(`Servidor respondeu ${response.status}`);
    }

    return (await response.json()) as RespostaLoginGoogle;
}

/** Passo 1: envia o idToken para o back-end (cadastra/vincula/entra). */
export function loginGoogle(idToken: string) {
    return postar('loginGoogle', { idToken });
}

/** Passo 2: Google + senha (somente contas com senha configurada). */
export function loginGoogleSenha(idToken: string, senha: string) {
    return postar('loginGoogleSenha', { idToken, senha });
}
