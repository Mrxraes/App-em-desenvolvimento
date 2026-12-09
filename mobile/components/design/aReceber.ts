// ============================================================
// IDENTIDADE VISUAL DO "A RECEBER" (entradas futuras)
// ============================================================
//
// Quem decide se uma entrada é "a receber" é o back-end (data posterior a hoje).
// Aqui fica só a aparência, igual em Início, Transações, Relatórios e Novo lançamento.
//
// Rosa: diferente do verde/ciano (entradas), coral/âmbar (gastos), violeta
// (investimentos) e laranja (A pagar). No tema claro usa um tom mais escuro para
// manter o contraste.

import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export const ROTULO_A_RECEBER = 'A receber';

export const ICONE_A_RECEBER: ComponentProps<typeof Ionicons>['name'] = 'hourglass-outline';

/** Cor do "A receber" no tema atual. */
export function corAReceber(escuro: boolean): string {
  return escuro ? '#F472B6' : '#DB2777';
}

/** Tom mais claro para o cartão de saldo (fundo azul forte), onde o rosa normal perde contraste. */
export const COR_A_RECEBER_DESTAQUE = '#F9A8D4';

/** Explicação mostrada no Novo lançamento. */
export const EXPLICACAO_A_RECEBER =
  'Utilize esta opção para registrar uma entrada que ainda vai acontecer. Ela será identificada como A receber e aparecerá separadamente das entradas já recebidas.';
