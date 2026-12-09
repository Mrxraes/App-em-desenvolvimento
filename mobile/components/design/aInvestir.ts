// ============================================================
// IDENTIDADE VISUAL DO "A INVESTIR" (aportes agendados)
// ============================================================
//
// Quem decide se um aporte é "a investir" é o back-end (data posterior a hoje).
// Aqui fica só a aparência, igual em Início e Transações.
//
// Violeta dos investimentos + ícone de relógio: é investimento, só que ainda vai
// acontecer. No tema claro usa um tom mais escuro para manter o contraste.

import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export const ROTULO_A_INVESTIR = 'A investir';

export const ICONE_A_INVESTIR: ComponentProps<typeof Ionicons>['name'] = 'time-outline';

/** Cor do "A investir" no tema atual. */
export function corAInvestir(escuro: boolean): string {
  return escuro ? '#A78BFA' : '#7C3AED';
}

/** Explicação mostrada no Novo lançamento. */
export const EXPLICACAO_A_INVESTIR =
  'Utilize esta opção para agendar um aporte que ainda vai acontecer. Ele será identificado como A investir e aparecerá separadamente do que já foi investido.';

/** Tom mais claro para o cartão de saldo (fundo azul forte), onde o violeta normal perde contraste. */
export const COR_A_INVESTIR_DESTAQUE = '#C4B5FD';
