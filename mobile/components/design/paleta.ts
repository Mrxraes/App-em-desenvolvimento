// ============================================================
// PALETA COMPARTILHADA (base visual do redesign)
// ============================================================
//
// Deriva, a partir das cores do tema escolhido (claro | escuro | colorido),
// todas as cores que as telas usam: texto com contraste garantido, cartões,
// cores de destaque e o espectro do tema colorido.
//
// É a mesma lógica que já existia dentro do Início; agora fica num lugar só
// para as próximas telas do redesign usarem também. As telas antigas que
// ainda têm a sua própria cópia continuam funcionando igual.

import { useMemo } from 'react';

import { useTheme, type Tema } from '@/context/ThemeContext';

/* ───────────────────────── TIPOS ───────────────────────── */
type CoresTema = {
  primary: string;
  primaryDark: string;
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  border: string;
  success: string;
  error: string;
};

/** Cores extras que só o tema "colorido" possui. */
export type Espectro = { violet: string; cyan: string; emerald: string; amber: string; coral: string; pink: string };

/* ───────────────────────── UTILITÁRIOS DE COR ───────────────────────── */
export function paraRgb(cor: string): [number, number, number] | null {
  const c = (cor ?? '').trim();
  if (c.startsWith('#')) {
    let h = c.slice(1);
    if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join('');
    if (h.length >= 6) {
      const n = parseInt(h.slice(0, 6), 16);
      if (!Number.isNaN(n)) return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    return null;
  }
  const m = c.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

export function comAlfa(cor: string, alfa: number): string {
  const rgb = paraRgb(cor);
  return rgb ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alfa})` : cor;
}

/** Luminância relativa (WCAG), de 0 (preto) a 1 (branco). */
export function luminanciaRelativa(cor: string): number {
  const rgb = paraRgb(cor);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste (WCAG) entre duas cores: de 1 (igual) a 21 (preto x branco). */
export function contraste(a: string, b: string): number {
  const la = luminanciaRelativa(a);
  const lb = luminanciaRelativa(b);
  const [claro, escuro] = la > lb ? [la, lb] : [lb, la];
  return (claro + 0.05) / (escuro + 0.05);
}

export function misturar(a: string, b: string, t: number): string {
  const ra = paraRgb(a);
  const rb = paraRgb(b);
  if (!ra || !rb) return a;
  const m = ra.map((v, i) => Math.round(v + (rb[i] - v) * t));
  return `rgb(${m[0]},${m[1]},${m[2]})`;
}

/**
 * Se `cor` não for legível sobre os fundos informados, aproxima-a da cor de
 * referência (o texto do tema) aos poucos, até atingir o contraste mínimo.
 */
export function garantirContraste(cor: string, fundos: string[], minimo: number, referencia: string): string {
  const ok = (c: string) => fundos.every((f) => contraste(c, f) >= minimo);
  if (ok(cor)) return cor;
  for (let t = 0.15; t <= 1.0001; t += 0.15) {
    const candidata = misturar(cor, referencia, t);
    if (ok(candidata)) return candidata;
  }
  return referencia;
}

/* ───────────────────────── VALIDAÇÃO DO TEMA ───────────────────────── */
const CORES_PADRAO: CoresTema = {
  primary: '#6366F1',
  primaryDark: '#4F46E5',
  background: '#0B0A1A',
  surface: '#15132B',
  text: '#FFFFFF',
  textSecondary: '#A8A4C8',
  border: '#2A2745',
  success: '#34D399',
  error: '#F87171',
};

const ESPECTRO_PADRAO: Espectro = {
  violet: '#8B5CF6',
  cyan: '#06B6D4',
  emerald: '#10B981',
  amber: '#F59E0B',
  coral: '#F43F5E',
  pink: '#EC4899',
};

/**
 * Garante que todas as chaves do tema existam e estejam em formato entendido
 * (#RGB, #RRGGBB, rgb() ou rgba()). Chave inválida usa um valor padrão.
 */
function normalizarCores(bruto: Partial<CoresTema> | undefined): CoresTema {
  const resultado: CoresTema = { ...CORES_PADRAO };
  (Object.keys(CORES_PADRAO) as (keyof CoresTema)[]).forEach((chave) => {
    const valor = bruto?.[chave];
    if (typeof valor === 'string' && paraRgb(valor)) {
      resultado[chave] = valor;
    } else if (__DEV__) {
      console.warn(`[Paleta] Cor "${chave}" ausente ou em formato não suportado. Usando valor padrão.`);
    }
  });
  return resultado;
}

/* ───────────────────────── PALETA DERIVADA DO TEMA ───────────────────────── */
/**
 * Recebe o NOME do tema ('claro' | 'escuro' | 'colorido') e as cores dele.
 *
 * - O nome decide a identidade: no 'colorido' entram as cores extras (violet, cyan...).
 * - A luminância garante legibilidade: "escuro" aqui significa texto mais claro que o fundo
 *   (cartões translúcidos e brilho); caso contrário, cartões sólidos com borda fina e sombra leve.
 * - Textos e cores de destaque passam por checagem de contraste e são ajustados se ficarem apagados.
 */
export function criarPaleta(bruto: CoresTema & Partial<Espectro> & { warning?: string }, tema: Tema) {
  const base = normalizarCores(bruto);
  const fundo = base.background;
  const escuro = luminanciaRelativa(base.text) > luminanciaRelativa(fundo);
  const colorido = tema === 'colorido';

  const fundosDeTexto = escuro ? [fundo] : [fundo, base.surface];

  const texto =
    contraste(base.text, fundo) >= 4.5
      ? base.text
      : contraste('#FFFFFF', fundo) >= contraste('#000000', fundo)
        ? '#FFFFFF'
        : '#000000';

  const textoSuave = garantirContraste(base.textSecondary, fundosDeTexto, 4.5, texto);
  const textoFraco = garantirContraste(base.textSecondary, fundosDeTexto, 3.2, texto);
  const primaria = garantirContraste(base.primary, fundosDeTexto, 3, texto);
  const verde = garantirContraste(base.success, fundosDeTexto, 3, texto);
  const vermelho = garantirContraste(base.error, fundosDeTexto, 3, texto);
  const alertaTema = typeof bruto?.warning === 'string' && paraRgb(bruto.warning) ? bruto.warning : null;
  const amarelo = alertaTema ?? '#FBBF24';

  const cores = {} as Espectro;
  (Object.keys(ESPECTRO_PADRAO) as (keyof Espectro)[]).forEach((chave) => {
    const valor = bruto?.[chave];
    const valida = typeof valor === 'string' && paraRgb(valor) ? valor : null;
    cores[chave] = garantirContraste(valida ?? ESPECTRO_PADRAO[chave], fundosDeTexto, 2.4, texto);
  });
  const espectro = [cores.violet, cores.cyan, cores.emerald, cores.amber, cores.coral, cores.pink];

  const corBrilho = contraste(primaria, fundo) >= 1.6 ? primaria : texto;

  // Manchas de luz do fundo: uma só cor nos temas claro/escuro; várias no colorido.
  const blobs = colorido
    ? [
        { cor: cores.violet, cx: '58%', cy: '22%', rx: '80%', ry: '38%', op: 0.26 },
        { cor: cores.cyan, cx: '0%', cy: '44%', rx: '62%', ry: '28%', op: 0.18 },
        { cor: cores.pink, cx: '100%', cy: '12%', rx: '58%', ry: '26%', op: 0.18 },
      ]
    : [
        { cor: corBrilho, cx: '58%', cy: '30%', rx: '80%', ry: '46%', op: escuro ? 0.5 : 0.1 },
        { cor: corBrilho, cx: '8%', cy: '6%', rx: '60%', ry: '28%', op: escuro ? 0.3 : 0.06 },
      ];

  const bordaClara = contraste(base.border, base.surface) >= 1.1 ? base.border : comAlfa(texto, 0.14);

  // Cartão de destaque (saldo): roxo profundo com texto branco em todos os temas.
  // No colorido, o degradê vai do violeta ao rosa (escurecidos para o branco ser legível).
  const destaque: [string, string] = colorido
    ? [misturar(cores.violet, '#000000', 0.32), misturar(cores.pink, '#000000', 0.3)]
    : escuro
      ? [misturar(base.primaryDark, '#000000', 0.2), misturar(base.primary, '#000000', 0.18)]
      : [misturar(base.primaryDark, '#000000', 0.12), base.primary];

  return {
    tema,
    colorido,
    escuro,
    fundoBase: fundo,
    superficie: base.surface,
    texto,
    textoSuave,
    textoFraco,
    divisor: comAlfa(texto, escuro ? 0.12 : 0.1),
    botaoSuave: comAlfa(texto, 0.07),
    trilho: comAlfa(texto, escuro ? 0.12 : 0.09),

    cartaoFundo: escuro ? comAlfa(texto, 0.06) : base.surface,
    cartaoBorda: escuro ? comAlfa(texto, 0.12) : bordaClara,
    /** Fundo de pílulas e campos dentro de cartões. */
    campoFundo: escuro ? comAlfa(texto, 0.05) : misturar(base.background, base.surface, 0.35),

    primaria,
    primariaFundo: comAlfa(primaria, 0.16),

    verde,
    verdeFundo: comAlfa(verde, 0.14),
    vermelho,
    vermelhoFundo: comAlfa(vermelho, 0.14),
    amarelo,

    cores,
    espectro,
    blobs,
    corBrilho,
    corTransacoes: colorido ? cores.cyan : primaria,
    corRelatorios: colorido ? cores.violet : primaria,

    mesclaEspectro: espectro,
    mesclaResumo: [cores.emerald, cores.cyan, cores.coral],

    destaque,
    /** Cores legíveis sobre o cartão de destaque (sempre escuro). */
    sobreDestaque: {
      texto: '#FFFFFF',
      suave: 'rgba(255,255,255,0.74)',
      divisor: 'rgba(255,255,255,0.16)',
      fundoSuave: 'rgba(255,255,255,0.12)',
      verde: '#86EFAC',
      vermelho: '#FCA5A5',
    },

    // Números grandes: fino quando há contraste de sobra; mais firme nos demais casos.
    fonteNumero: escuro && contraste(texto, fundo) >= 7 ? 'PlusJakartaExtraLight' : 'PlusJakartaMedium',
  };
}

export type Paleta = ReturnType<typeof criarPaleta>;

/** Paleta do tema atual, recalculada só quando o tema muda. */
export function usePaleta(): Paleta {
  const { Colors, tema } = useTheme();
  return useMemo(() => criarPaleta(Colors, tema), [Colors, tema]);
}
