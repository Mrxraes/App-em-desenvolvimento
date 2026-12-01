// ============================================================
// BOTÃO OFICIAL DO GOOGLE (somente WEB)
// ============================================================
//
// Na web, o login usa o Google Identity Services (script oficial e gratuito:
// https://accounts.google.com/gsi/client). O Google exige que o botão seja
// desenhado por ele mesmo (renderButton), por isso aqui não usamos o botão
// personalizado do app.
//
// Ao escolher a conta, o Google devolve um idToken (o mesmo tipo do celular),
// que a tela envia para /api/loginGoogle — o back-end é o mesmo.
//
// Requisito no Google Cloud (Client Web → "Origens JavaScript autorizadas"):
//   http://localhost:8081, http://localhost e o domínio publicado.

import { useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';

import { WEB_CLIENT_ID } from '@/services/googleAuth';

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const LARGURA_MAXIMA = 400; // limite do próprio Google

// Tipos mínimos da API google.accounts.id usados aqui.
type RespostaCredencial = { credential?: string };

type GoogleId = {
    initialize: (opcoes: {
        client_id: string;
        callback: (resposta: RespostaCredencial) => void;
        auto_select?: boolean;
        cancel_on_tap_outside?: boolean;
        ux_mode?: 'popup' | 'redirect';
    }) => void;
    renderButton: (elemento: HTMLElement, opcoes: Record<string, unknown>) => void;
    disableAutoSelect: () => void;
};

type JanelaComGoogle = Window & { google?: { accounts?: { id?: GoogleId } } };

// ------------------------------------------------------------
// Carregamento único do script e da inicialização
// ------------------------------------------------------------

let promessaScript: Promise<GoogleId> | null = null;
let inicializado = false;

// A inicialização acontece uma vez; o callback atual fica nesta variável.
let callbackAtual: ((idToken: string) => void) | null = null;

function carregarScript(): Promise<GoogleId> {
    if (promessaScript) return promessaScript;

    promessaScript = new Promise<GoogleId>((resolve, reject) => {
        const janela = window as JanelaComGoogle;

        if (janela.google?.accounts?.id) {
            resolve(janela.google.accounts.id);
            return;
        }

        const script = document.createElement('script');
        script.src = SCRIPT_URL;
        script.async = true;
        script.defer = true;
        script.onload = () => {
            const api = (window as JanelaComGoogle).google?.accounts?.id;
            if (api) resolve(api);
            else reject(new Error('Google Identity Services não carregou.'));
        };
        script.onerror = () => {
            promessaScript = null; // permite tentar de novo
            reject(new Error('Falha ao carregar o script do Google.'));
        };
        document.head.appendChild(script);
    });

    return promessaScript;
}

function inicializar(api: GoogleId) {
    if (inicializado) return;

    api.initialize({
        client_id: WEB_CLIENT_ID,
        ux_mode: 'popup',
        auto_select: false,
        cancel_on_tap_outside: true,
        callback: (resposta) => {
            if (resposta.credential && callbackAtual) {
                callbackAtual(resposta.credential);
            }
        },
    });

    inicializado = true;
}

// ------------------------------------------------------------
// Componente
// ------------------------------------------------------------

type Props = {
    /** Recebe o idToken do Google quando a pessoa escolhe a conta. */
    onIdToken: (idToken: string) => void;
    /** Tema escuro do app → botão escuro do Google. */
    escuro: boolean;
    /** Bloqueia novos cliques enquanto o login está em andamento. */
    desabilitado?: boolean;
    style?: StyleProp<ViewStyle>;
    estiloErro?: StyleProp<TextStyle>;
};

const ID_CONTAINER = 'myfinances-botao-google';

export default function BotaoGoogleWeb({ onIdToken, escuro, desabilitado, style, estiloErro }: Props) {
    const [largura, setLargura] = useState(0);
    const [erro, setErro] = useState('');
    const onIdTokenRef = useRef(onIdToken);

    // Sempre aponta para a versão mais recente do callback da tela.
    useEffect(() => {
        onIdTokenRef.current = onIdToken;
        callbackAtual = (idToken) => onIdTokenRef.current(idToken);
        return () => {
            callbackAtual = null;
        };
    }, [onIdToken]);

    // Desenha (ou redesenha) o botão quando a largura ou o tema mudam.
    useEffect(() => {
        if (Platform.OS !== 'web' || largura <= 0) return;

        let ativo = true;

        carregarScript()
            .then((api) => {
                if (!ativo) return;

                inicializar(api);

                const container = document.getElementById(ID_CONTAINER);
                if (!container) return;

                container.innerHTML = '';
                api.renderButton(container, {
                    type: 'standard',
                    theme: escuro ? 'filled_black' : 'outline',
                    size: 'large',
                    shape: 'pill',
                    text: 'signin_with',
                    logo_alignment: 'center',
                    locale: 'pt-BR',
                    width: Math.min(Math.floor(largura), LARGURA_MAXIMA),
                });
                setErro('');
            })
            .catch((falha) => {
                console.warn(falha);
                if (ativo) setErro('Não foi possível carregar o login com Google. Verifique sua conexão.');
            });

        return () => {
            ativo = false;
        };
    }, [largura, escuro]);

    if (Platform.OS !== 'web') return null;

    return (
        <View
            style={[{ width: '100%', alignItems: 'center', minHeight: 44 }, style]}
            onLayout={(e) => setLargura(e.nativeEvent.layout.width)}
            pointerEvents={desabilitado ? 'none' : 'auto'}
        >
            <View nativeID={ID_CONTAINER} style={{ opacity: desabilitado ? 0.6 : 1 }} />
            {!!erro && <Text style={estiloErro}>{erro}</Text>}
        </View>
    );
}
