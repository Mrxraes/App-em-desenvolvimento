// ============================================================
// ARMAZENAMENTO LOCAL (token de login, tema, preferências)
// ============================================================
//
// Cada plataforma guarda dados de um jeito diferente, então primeiro
// identificamos onde o MyFinances está rodando e escolhemos o meio certo:
//
// - Celular (Android / iOS) → expo-secure-store, o cofre seguro do aparelho
//   (Keystore no Android, Keychain no iOS). É o comportamento que já existia.
// - Navegador (web)          → localStorage. O cofre do celular não existe no
//   navegador; por isso o SecureStore falhava com
//   "getValueWithKeyAsync is not a function".
// - Outros (ou web sem localStorage, ex.: aba anônima bloqueada ou
//   renderização no servidor) → memória. Funciona enquanto o app está aberto,
//   mas é perdido ao fechar.
//
// As funções têm os mesmos nomes do SecureStore (getItemAsync, setItemAsync,
// deleteItemAsync), então as telas só trocam o import.

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export type MeioArmazenamento = 'cofre-seguro' | 'navegador' | 'memoria';

const memoria = new Map<string, string>();

function localStorageDisponivel(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const teste = '__myfinances_teste__';
    window.localStorage.setItem(teste, '1');
    window.localStorage.removeItem(teste);
    return true;
  } catch {
    return false;
  }
}

function detectarMeio(): MeioArmazenamento {
  if (Platform.OS === 'android' || Platform.OS === 'ios') return 'cofre-seguro';
  if (Platform.OS === 'web' && localStorageDisponivel()) return 'navegador';
  return 'memoria';
}

let meioAtual: MeioArmazenamento | null = null;

/** Meio usado neste dispositivo (detectado uma vez e reaproveitado). */
export function meioArmazenamento(): MeioArmazenamento {
  if (meioAtual === null) meioAtual = detectarMeio();
  return meioAtual;
}

// ============================================================
// API (mesmos nomes do expo-secure-store)
// ============================================================

export async function getItemAsync(chave: string): Promise<string | null> {
  switch (meioArmazenamento()) {
    case 'cofre-seguro':
      return SecureStore.getItemAsync(chave);
    case 'navegador':
      try {
        return window.localStorage.getItem(chave);
      } catch {
        return memoria.get(chave) ?? null;
      }
    default:
      return memoria.get(chave) ?? null;
  }
}

export async function setItemAsync(chave: string, valor: string): Promise<void> {
  switch (meioArmazenamento()) {
    case 'cofre-seguro':
      await SecureStore.setItemAsync(chave, valor);
      return;
    case 'navegador':
      try {
        window.localStorage.setItem(chave, valor);
      } catch {
        // Cota cheia ou armazenamento bloqueado: guarda ao menos nesta sessão.
        memoria.set(chave, valor);
      }
      return;
    default:
      memoria.set(chave, valor);
  }
}

export async function deleteItemAsync(chave: string): Promise<void> {
  switch (meioArmazenamento()) {
    case 'cofre-seguro':
      await SecureStore.deleteItemAsync(chave);
      return;
    case 'navegador':
      try {
        window.localStorage.removeItem(chave);
      } catch {
        // Ignora: o item também é removido da memória abaixo.
      }
      memoria.delete(chave);
      return;
    default:
      memoria.delete(chave);
  }
}
