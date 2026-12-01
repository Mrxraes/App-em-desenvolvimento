// ============================================================
// CATEGORIAS (Entradas, Gastos e Investimentos)
// ============================================================
//
// A árvore vem do back-end (GET /api/categorias) — fonte única dos nomes,
// códigos e ícones. Fica em memória depois da primeira consulta.
//
// Dois níveis de ícone:
//   - GRUPO     → Entrada fixa, Entrada variável, Gasto fixo, Gasto variável,
//                 Investimento (identificação rápida, com uma cor por grupo)
//   - CATEGORIA → o detalhe (Moradia, Alimentação...), desenhado dentro de um
//                 círculo na cor do grupo.

import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

import { API_URL } from '@/constants/api';

export type NomeIcone = ComponentProps<typeof Ionicons>['name'];

export type Movimento = 'ENTRADA' | 'GASTO' | 'INVESTIMENTO';
export type Natureza = 'FIXA' | 'VARIAVEL';

export type Categoria = {
    movimento: Movimento;
    natureza: Natureza | null;
    codigo: string;
    nome: string;
    icone: NomeIcone;
};

export type Grupo = {
    movimento: Movimento;
    natureza: Natureza | null;
    nome: string;
    icone: NomeIcone;
};

export type ArvoreCategorias = {
    grupos: Grupo[];
    categorias: Categoria[];
};

export const RENDIMENTOS_INVESTIMENTOS = 'RENDIMENTOS_INVESTIMENTOS';

let cache: ArvoreCategorias | null = null;
let emAndamento: Promise<ArvoreCategorias> | null = null;

/** Busca a árvore no servidor (uma vez por sessão do app). */
export function carregarCategorias(): Promise<ArvoreCategorias> {
    if (cache) return Promise.resolve(cache);
    if (emAndamento) return emAndamento;

    emAndamento = fetch(`${API_URL}/categorias`)
        .then(async (response) => {
            if (!response.ok) throw new Error(`Servidor respondeu ${response.status}`);
            const dados = (await response.json()) as ArvoreCategorias;
            cache = {
                grupos: Array.isArray(dados?.grupos) ? dados.grupos : [],
                categorias: Array.isArray(dados?.categorias) ? dados.categorias : [],
            };
            return cache;
        })
        .finally(() => {
            emAndamento = null;
        });

    return emAndamento;
}

export function categoriasDoGrupo(
    arvore: ArvoreCategorias | null,
    movimento: Movimento,
    natureza: Natureza | null
): Categoria[] {
    if (!arvore) return [];
    return arvore.categorias.filter(
        (c) => c.movimento === movimento && (movimento === 'INVESTIMENTO' || c.natureza === natureza)
    );
}

export function grupoDe(
    arvore: ArvoreCategorias | null,
    movimento: Movimento,
    natureza: Natureza | null
): Grupo | undefined {
    return arvore?.grupos.find(
        (g) => g.movimento === movimento && (movimento === 'INVESTIMENTO' || g.natureza === natureza)
    );
}

// ------------------------------------------------------------
// Cores dos grupos (vêm do espectro do tema de cada tela)
// ------------------------------------------------------------

export type CoresEspectro = {
    violet: string;
    cyan: string;
    emerald: string;
    amber: string;
    coral: string;
};

/**
 * Entrada fixa → esmeralda · Entrada variável → ciano
 * Gasto fixo → coral · Gasto variável → âmbar · Investimento → violeta
 */
export function corDoGrupo(
    movimento: string | null | undefined,
    natureza: string | null | undefined,
    cores: CoresEspectro
): string {
    if (movimento === 'INVESTIMENTO') return cores.violet;
    if (movimento === 'ENTRADA') return natureza === 'VARIAVEL' ? cores.cyan : cores.emerald;
    if (movimento === 'GASTO') return natureza === 'VARIAVEL' ? cores.amber : cores.coral;
    return cores.violet;
}

/** Ícone do grupo sem depender da árvore (listas de transações). */
export function iconeDoGrupo(movimento: string | null | undefined, natureza: string | null | undefined): NomeIcone {
    if (movimento === 'INVESTIMENTO') return 'rocket-outline';
    if (movimento === 'ENTRADA') return natureza === 'VARIAVEL' ? 'flash-outline' : 'wallet-outline';
    if (movimento === 'GASTO') return natureza === 'VARIAVEL' ? 'cart-outline' : 'calendar-outline';
    return 'ellipse-outline';
}
