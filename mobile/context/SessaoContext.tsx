// ============================================================
// SESSÃO DO USUÁRIO (login) — vale para celular e web
// ============================================================
//
// Fonte única da verdade sobre "a pessoa está logada?":
// 1. Ao abrir o app, lê o token salvo (cofre do celular ou localStorage da web,
//    via services/armazenamento) e confirma no servidor se ainda é válido.
// 2. `entrar(token)` é chamado depois do login (e-mail + senha + código):
//    salva o token e libera as telas protegidas.
// 3. `sair()` apaga o token e volta para a autenticação.
//
// O redirecionamento entre telas fica no GuardaRotas (app/_layout.tsx).

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { API_URL } from '@/constants/api';
import * as Armazenamento from '@/services/armazenamento';

const CHAVE_TOKEN = 'tokenLogin';

export type StatusSessao = 'verificando' | 'autenticado' | 'anonimo';

type SessaoContextType = {
  status: StatusSessao;
  token: string | null;
  entrar: (token: string) => Promise<void>;
  sair: () => Promise<void>;
  /** true logo depois de um login feito agora (não ao reabrir o app com sessão salva). */
  loginRecente: boolean;
  /** Chamado pela tela inicial depois de avisar o servidor sobre o login. */
  confirmarAvisoLogin: () => void;
};

const SessaoContext = createContext<SessaoContextType | null>(null);

/** Pergunta ao servidor se o token ainda vale. `null` = não foi possível verificar. */
async function validarNoServidor(token: string): Promise<boolean | null> {
  try {
    const response = await fetch(`${API_URL}/validarTokenLogin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    if (!response.ok) return null;
    const resposta = await response.json();
    return resposta?.tokenValido === true;
  } catch (erro) {
    // Servidor fora do ar ou reiniciando: não é erro do app. O token salvo é
    // mantido e a validação é tentada de novo na próxima abertura.
    console.warn('Servidor indisponível; a sessão será validada na próxima abertura.', erro);
    return null;
  }
}

/**
 * Pede ao servidor para revogar o token (logout). Espera no máximo 5 s:
 * se o servidor não responder, o app sai do mesmo jeito (o token apagado do
 * celular não é mais usado e vence sozinho no prazo de 30 dias).
 */
async function revogarNoServidor(token: string): Promise<void> {
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), 5000);
  try {
    await fetch(`${API_URL}/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
      signal: controle.signal,
    });
  } catch (erro) {
    console.warn('Não foi possível encerrar a sessão no servidor.', erro);
  } finally {
    clearTimeout(limite);
  }
}

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<StatusSessao>('verificando');
  const [token, setToken] = useState<string | null>(null);
  const [loginRecente, setLoginRecente] = useState(false);

  // Verificação inicial: existe token salvo e ele ainda é válido?
  useEffect(() => {
    let ativo = true;

    (async () => {
      let salvo: string | null = null;
      try {
        salvo = await Armazenamento.getItemAsync(CHAVE_TOKEN);
      } catch (erro) {
        console.error('Erro ao recuperar token:', erro);
      }

      if (!salvo || salvo.trim() === '') {
        if (ativo) setStatus('anonimo');
        return;
      }

      const valido = await validarNoServidor(salvo);
      if (!ativo) return;

      if (valido) {
        setToken(salvo);
        setStatus('autenticado');
        return;
      }

      // Recusado pelo servidor (expirado/revogado): apaga. Se o servidor só estava
      // fora do ar (null), mantém o token salvo para tentar de novo depois.
      if (valido === false) {
        await Armazenamento.deleteItemAsync(CHAVE_TOKEN).catch(() => {});
      }
      setStatus('anonimo');
    })();

    return () => {
      ativo = false;
    };
  }, []);

  const entrar = useCallback(async (novoToken: string) => {
    await Armazenamento.setItemAsync(CHAVE_TOKEN, novoToken);
    setToken(novoToken);
    setStatus('autenticado');
    setLoginRecente(true);
  }, []);

  const sair = useCallback(async () => {
    // Encerra a sessão no servidor: o token é revogado e deixa de valer na hora.
    const salvo = await Armazenamento.getItemAsync(CHAVE_TOKEN).catch(() => null);
    if (salvo) {
      await revogarNoServidor(salvo);
    }
    await Armazenamento.deleteItemAsync(CHAVE_TOKEN).catch(() => {});
    setLoginRecente(false);
    setToken(null);
    setStatus('anonimo');
  }, []);

  const confirmarAvisoLogin = useCallback(() => setLoginRecente(false), []);

  const valor = useMemo(
    () => ({ status, token, entrar, sair, loginRecente, confirmarAvisoLogin }),
    [status, token, entrar, sair, loginRecente, confirmarAvisoLogin]
  );

  return <SessaoContext.Provider value={valor}>{children}</SessaoContext.Provider>;
}

export function useSessao(): SessaoContextType {
  const contexto = useContext(SessaoContext);
  if (!contexto) {
    throw new Error('useSessao precisa estar dentro de <SessaoProvider>.');
  }
  return contexto;
}
