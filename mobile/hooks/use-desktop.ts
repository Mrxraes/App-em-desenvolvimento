import { useWindowDimensions } from 'react-native';

/** A partir desta largura o app usa o layout de computador (menu lateral, painéis). */
export const LARGURA_DESKTOP = 1024;

/** Largura máxima do conteúdo das telas em telas largas (evita linhas esticadas demais). */
export const LARGURA_MAXIMA_CONTEUDO = 960;

/**
 * Indica se a janela é larga o suficiente para o layout de computador.
 * Usa useWindowDimensions, então reage ao redimensionar a janela do navegador
 * (e também vale para tablets na horizontal).
 */
export function useDesktop(): boolean {
  const { width } = useWindowDimensions();
  return width >= LARGURA_DESKTOP;
}
