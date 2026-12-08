// ============================================================
// IDENTIDADE VISUAL DO "A PAGAR" (despesas futuras)
// ============================================================
//
// Quem decide se uma despesa é "a pagar" é o back-end (data posterior a hoje).
// Aqui fica só a aparência, igual em Início, Transações, Relatórios e Novo lançamento.
//
// Laranja: diferente do verde/ciano (entradas), coral/âmbar (gastos) e violeta
// (investimentos). No tema claro usa um tom mais escuro para manter o contraste.

import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export const ROTULO_A_PAGAR = 'A pagar';

export const ICONE_A_PAGAR: ComponentProps<typeof Ionicons>['name'] = 'time-outline';

/** Cor do "A pagar" no tema atual. */
export function corAPagar(escuro: boolean): string {
  return escuro ? '#FB923C' : '#EA580C';
}

/** Explicação mostrada no Novo lançamento. */
export const EXPLICACAO_A_PAGAR =
  'Utilize esta opção para registrar uma despesa que ainda vai acontecer. Ela será identificada como A pagar e aparecerá separadamente das despesas já realizadas.';
