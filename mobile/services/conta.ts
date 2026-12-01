// ============================================================
// CONTA DO USUÁRIO (senha opcional, segurança)
// ============================================================
//
// Chamadas usadas pela tela de Configurações.
// O back-end identifica o usuário pelo token de login (SessaoContext).

import { API_URL } from '@/constants/api';

export type StatusSenha = {
    possuiSenha: boolean;
    /** 'LOCAL' (e-mail e senha) ou 'GOOGLE'. Nulo se a sessão for inválida. */
    provedorLogin: 'LOCAL' | 'GOOGLE' | null;
};

export type RespostaStatus = {
    sucesso: boolean;
    mensagem: string;
};

async function postar<T>(rota: string, corpo: object): Promise<T> {
    const response = await fetch(`${API_URL}/${rota}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(corpo),
    });

    if (!response.ok) {
        throw new Error(`Servidor respondeu ${response.status}`);
    }

    return (await response.json()) as T;
}

/** A conta tem senha? Veio do Google ou do cadastro local? */
export function consultarStatusSenha(token: string) {
    return postar<StatusSenha>('statusSenha', { token });
}

/** Define a senha opcional (somente contas que ainda não têm senha). */
export function definirSenha(token: string, novaSenha: string, confirmarSenha: string) {
    return postar<RespostaStatus>('definirSenha', { token, novaSenha, confirmarSenha });
}

/** Exclusão de conta — passo 1: envia o código de 6 dígitos para o e-mail. */
export function solicitarExclusaoConta(token: string) {
    return postar<RespostaStatus>('solicitarExclusaoConta', { token });
}

/** Exclusão de conta — passo 2: confirma o código e apaga tudo definitivamente. */
export function confirmarExclusaoConta(token: string, codigo: string) {
    return postar<RespostaStatus>('confirmarExclusaoConta', { token, codigo });
}
