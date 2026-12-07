import { useWindowDimensions } from 'react-native';

import { LARGURA_DESKTOP } from './use-desktop';

/** A partir desta largura o layout deixa de ser o de celular (cartões lado a lado). */
export const LARGURA_TABLET = 640;

export type TipoLayout = 'celular' | 'tablet' | 'desktop';

/**
 * Faixa de tela atual, para cada tela organizar o conteúdo do jeito certo
 * em vez de só esticar ou espremer:
 * - celular: uma coluna;
 * - tablet: cartões em duas colunas quando couber;
 * - desktop (>= 1024): grade larga e barra superior com o menu.
 */
export function useLayout(): { tipo: TipoLayout; largura: number; altura: number } {
  const { width, height } = useWindowDimensions();
  const tipo: TipoLayout = width >= LARGURA_DESKTOP ? 'desktop' : width >= LARGURA_TABLET ? 'tablet' : 'celular';
  return { tipo, largura: width, altura: height };
}
