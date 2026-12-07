// ============================================================
// MEDIDAS PADRÃO DO REDESIGN
// ============================================================
// Espaçamentos, raios e tamanhos de texto em um lugar só, para as telas
// novas terem o mesmo ritmo visual. Fonte: Plus Jakarta Sans (já usada no app).

export const ESPACO = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

export const RAIO = { campo: 12, cartao: 22, pilula: 999 } as const;

export const FONTE = {
  regular: 'PlusJakartaMedium',
  semi: 'PlusJakartaSemiBold',
  negrito: 'PlusJakartaBold',
  fina: 'PlusJakartaExtraLight',
} as const;

/** Larguras máximas do conteúdo por faixa de tela (evita conteúdo esticado). */
export const LARGURA_CONTEUDO = { tablet: 880, desktop: 1240 } as const;

/** Altura da barra superior no computador. */
export const ALTURA_BARRA_SUPERIOR = 68;
