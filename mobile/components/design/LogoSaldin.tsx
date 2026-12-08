// Identidade visual do Saldin (Saldin Personal).
// Símbolo copiado dos SVGs oficiais em assets/brand/ (guia: assets/brand/saldin-guia-construcao.svg).
// Nome escrito na fonte Sora (SALDIN em Sora Bold, PERSONAL em Sora Regular), convertida em
// desenho para não depender de a fonte estar carregada. Licença da fonte: SIL Open Font License.
//
// - <SimboloSaldin />  só o símbolo (o "S" com as barras do cifrão)
// - <LogoSaldin />     símbolo + SALDIN + PERSONAL, na horizontal
//
// `fundoEscuro` troca para as cores pensadas para fundo escuro (gradiente mais claro e letras brancas).
import { useId } from 'react';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

export const NOME_APP = 'Saldin';
export const NOME_COMPLETO_APP = 'Saldin Personal';

/** Cores oficiais da marca. */
export const CORES_SALDIN = {
  roxo: '#7C3AED',
  roxoEscuro: '#5B21B6',
  roxoClaro: '#A78BFA',
  ameixa: '#3B0764',
  tinta: '#0F172A',
  cinza: '#64748B',
  cinzaClaro: '#CBD5E1',
} as const;

const S_PATH = 'M72 26H44A17 17 0 0 0 44 60H56A17 17 0 0 1 56 94H28';
const BARRAS: [number, number][] = [
  [4, 12.5],
  [35.5, 15],
  [69.5, 15],
  [103.5, 12.5],
];

// ---------- Nome em Sora (gerado a partir da fonte) ----------
// SALDIN: maiúsculas com altura 50 (y 0..50), começando em x 0.
// PERSONAL: maiúsculas com altura 11.2 (y 62..73.2), letras espaçadas de x 0 até o fim de SALDIN.
const LARGURA_NOME = 265.68;
const ALTURA_NOME = 73.2;
const SALDIN_D =
  'M20.89 51.30Q14.11 51.30 9.45 49.14Q4.79 46.99 2.40 43.25Q0 39.52 0 34.66L10.89 34.66Q10.89 36.58 11.95 38.22Q13.01 39.86 15.21 40.86Q17.40 41.85 20.89 41.85Q24.04 41.85 26.16 41.03Q28.29 40.21 29.38 38.73Q30.48 37.26 30.48 35.34Q30.48 32.95 28.42 31.54Q26.37 30.14 21.78 29.73L18.01 29.38Q10.55 28.77 6.10 24.73Q1.64 20.68 1.64 14.04Q1.64 9.25 3.94 5.75Q6.23 2.26 10.34 0.38Q14.45-1.51 20.07-1.51Q25.96-1.51 30.17 0.51Q34.38 2.53 36.64 6.20Q38.90 9.86 38.90 14.79L27.95 14.79Q27.95 12.95 27.05 11.40Q26.16 9.86 24.42 8.90Q22.67 7.95 20.07 7.95Q17.60 7.95 15.92 8.77Q14.25 9.59 13.42 10.99Q12.60 12.40 12.60 14.04Q12.60 16.16 14.11 17.74Q15.62 19.32 19.04 19.59L22.88 19.93Q28.36 20.41 32.53 22.29Q36.71 24.18 39.08 27.43Q41.44 30.68 41.44 35.34Q41.44 40.14 38.94 43.73Q36.44 47.33 31.85 49.32Q27.26 51.30 20.89 51.30M55.41 50L44.18 50L60.68 0L78.84 0L95.96 50L84.32 50L70.48 7.74L74.04 9.18L65.21 9.18L68.90 7.74L55.41 50M83.22 37.60L56.71 37.60L60.14 28.29L79.73 28.29L83.22 37.60M113.70 50L102.47 50L102.47 0L113.70 0L113.70 50M133.29 50L112.33 50L112.33 40.14L133.29 40.14L133.29 50M159.25 50.27L150.55 50.27L150.55 39.79L159.86 39.79Q163.36 39.79 166.16 38.73Q168.97 37.67 170.96 35.72Q172.95 33.77 173.97 30.99Q175 28.22 175 24.86Q175 21.37 173.97 18.63Q172.95 15.89 170.96 13.97Q168.97 12.05 166.16 11.06Q163.36 10.07 159.86 10.07L150.55 10.07L150.55-0.41L159.25-0.41Q166.03-0.41 171.10 1.58Q176.16 3.56 179.59 6.99Q183.01 10.41 184.69 14.83Q186.37 19.25 186.37 24.11L186.37 25.62Q186.37 30.14 184.69 34.55Q183.01 38.97 179.59 42.50Q176.16 46.03 171.10 48.15Q166.03 50.27 159.25 50.27M151.92 50.27L140.68 50.27L140.68-0.41L151.92-0.41L151.92 50.27M205.55 50L194.32 50L194.32 0L205.55 0L205.55 50M227.33 50L216.92 50L216.92 0L235.34 0L254.18 40.89L256.51 40.89L255.14 42.12L255.14 0L265.68 0L265.68 50L247.12 50L228.29 9.11L225.96 9.11L227.33 7.88';
const PERSONAL_D =
  'M3.42 69.30L1.20 69.30L1.20 67.98L3.70 67.98Q4.50 67.98 5.02 67.67Q5.54 67.35 5.81 66.82Q6.08 66.28 6.08 65.62Q6.08 64.95 5.81 64.41Q5.54 63.87 5.02 63.56Q4.50 63.26 3.70 63.26L1.20 63.26L1.20 61.94L3.42 61.94Q4.80 61.94 5.73 62.38Q6.66 62.81 7.13 63.61Q7.61 64.41 7.61 65.50L7.61 65.74Q7.61 66.82 7.13 67.62Q6.66 68.43 5.73 68.87Q4.80 69.30 3.42 69.30M1.50 73.20L0 73.20L0 61.94L1.50 61.94M37.04 73.20L35.54 73.20L35.54 62L37.04 62L37.04 73.20M42.16 73.20L36.73 73.20L36.73 71.85L42.16 71.85L42.16 73.20M41.69 68.18L36.73 68.18L36.73 66.83L41.69 66.83L41.69 68.18M42.01 63.35L36.73 63.35L36.73 62L42.01 62M71.59 73.20L70.09 73.20L70.09 61.94L71.59 61.94L71.59 73.20M78.83 73.20L77.01 73.20L73.30 68.21L75.06 68.21L78.83 73.20M73.76 69.15L71.02 69.15L71.02 67.81L74.03 67.81Q74.74 67.81 75.24 67.52Q75.75 67.23 76.03 66.72Q76.30 66.20 76.30 65.54Q76.30 64.88 76.03 64.37Q75.75 63.86 75.24 63.56Q74.74 63.26 74.03 63.26L71.02 63.26L71.02 61.94L73.76 61.94Q74.98 61.94 75.90 62.31Q76.82 62.68 77.33 63.44Q77.84 64.21 77.84 65.42L77.84 65.67Q77.84 66.88 77.32 67.65Q76.81 68.41 75.90 68.78Q74.98 69.15 73.76 69.15M111.16 73.48Q109.77 73.48 108.78 73.02Q107.80 72.56 107.28 71.74Q106.76 70.93 106.76 69.90L108.26 69.90Q108.26 70.41 108.53 70.91Q108.80 71.42 109.44 71.76Q110.07 72.10 111.16 72.10Q112.18 72.10 112.82 71.80Q113.46 71.50 113.77 71.01Q114.08 70.53 114.08 69.96Q114.08 69.27 113.48 68.82Q112.88 68.37 111.73 68.26L110.49 68.15Q109 68.03 108.11 67.23Q107.22 66.43 107.22 65.13Q107.22 64.10 107.72 63.33Q108.22 62.57 109.11 62.13Q110 61.69 111.18 61.69Q112.34 61.69 113.23 62.12Q114.12 62.55 114.62 63.33Q115.12 64.10 115.12 65.18L113.62 65.18Q113.62 64.64 113.36 64.16Q113.11 63.69 112.57 63.38Q112.04 63.07 111.18 63.07Q110.35 63.07 109.80 63.37Q109.26 63.66 108.99 64.12Q108.72 64.59 108.72 65.13Q108.72 65.74 109.20 66.22Q109.67 66.69 110.61 66.77L111.85 66.88Q113 66.97 113.84 67.36Q114.68 67.75 115.13 68.41Q115.58 69.06 115.58 69.96Q115.58 70.99 115.03 71.79Q114.48 72.59 113.48 73.03Q112.48 73.48 111.16 73.48M149.29 73.48Q147.79 73.48 146.70 72.94Q145.61 72.40 144.90 71.53Q144.20 70.65 143.85 69.66Q143.51 68.66 143.51 67.74L143.51 67.40Q143.51 66.40 143.86 65.39Q144.21 64.38 144.93 63.54Q145.65 62.71 146.74 62.20Q147.82 61.69 149.29 61.69Q150.76 61.69 151.85 62.20Q152.93 62.71 153.65 63.54Q154.37 64.38 154.72 65.39Q155.07 66.40 155.07 67.40L155.07 67.74Q155.07 68.66 154.73 69.66Q154.38 70.65 153.68 71.53Q152.97 72.40 151.88 72.94Q150.79 73.48 149.29 73.48M149.29 72.10Q150.27 72.10 151.06 71.73Q151.85 71.36 152.41 70.72Q152.96 70.09 153.25 69.28Q153.54 68.47 153.54 67.58Q153.54 66.65 153.25 65.84Q152.96 65.02 152.41 64.40Q151.85 63.78 151.06 63.43Q150.27 63.07 149.29 63.07Q148.31 63.07 147.52 63.43Q146.73 63.78 146.18 64.40Q145.62 65.02 145.33 65.84Q145.04 66.65 145.04 67.58Q145.04 68.47 145.33 69.28Q145.62 70.09 146.18 70.72Q146.73 71.36 147.52 71.73Q148.31 72.10 149.29 72.10M184.41 73.20L183 73.20L183 62L185.45 62L191.15 71.85L191.64 71.85L191.33 72.13L191.33 62L192.77 62L192.77 73.20L190.29 73.20L184.60 63.35L184.10 63.35L184.41 63.07M222.20 73.20L220.70 73.20L224.73 62L227.28 62L231.44 73.20L229.89 73.20L226.13 62.98L226.87 63.35L225.06 63.35L225.84 62.98L222.20 73.20M228.95 69.86L223.11 69.86L223.61 68.51L228.45 68.51M260.87 73.20L259.36 73.20L259.36 62L260.87 62L260.87 73.20M265.68 73.20L260.56 73.20L260.56 71.85L265.68 71.85';

/** Ids únicos por desenho: no navegador, gradientes com o mesmo id em dois SVGs se misturam. */
function useIdsSvg() {
  const base = useId().replace(/[^a-zA-Z0-9]/g, '');
  return { fita: `saldinFita${base}`, barra: `saldinBarra${base}` };
}

function coresDoSimbolo(fundoEscuro: boolean) {
  return fundoEscuro
    ? { fita: [CORES_SALDIN.roxoClaro, CORES_SALDIN.roxo], barra: [CORES_SALDIN.roxo, CORES_SALDIN.roxoClaro] }
    : { fita: [CORES_SALDIN.roxo, CORES_SALDIN.roxoEscuro], barra: [CORES_SALDIN.roxoEscuro, CORES_SALDIN.roxo] };
}

/** Gradientes + desenho do símbolo, no sistema de coordenadas original (100 × 120). */
function DesenhoSimbolo({ ids, fundoEscuro, cor }: { ids: ReturnType<typeof useIdsSvg>; fundoEscuro: boolean; cor?: string }) {
  const c = coresDoSimbolo(fundoEscuro);
  return (
    <>
      {!cor && (
        <Defs>
          <LinearGradient id={ids.fita} gradientUnits="userSpaceOnUse" x1="22" y1="20" x2="78" y2="100">
            <Stop offset="0" stopColor={c.fita[0]} />
            <Stop offset="1" stopColor={c.fita[1]} />
          </LinearGradient>
          <LinearGradient id={ids.barra} gradientUnits="userSpaceOnUse" x1="50" y1="4" x2="50" y2="116">
            <Stop offset="0" stopColor={c.barra[0]} />
            <Stop offset="1" stopColor={c.barra[1]} />
          </LinearGradient>
        </Defs>
      )}
      <G fill={cor ?? `url(#${ids.barra})`}>
        {BARRAS.map(([y, h]) => (
          <Rect key={y} x={45} y={y} width={10} height={h} rx={1.2} />
        ))}
      </G>
      <Path d={S_PATH} fill="none" stroke={cor ?? `url(#${ids.fita})`} strokeWidth={13} strokeLinecap="round" />
    </>
  );
}

type PropsSimbolo = {
  /** Altura em pixels (a largura acompanha a proporção do desenho). */
  altura?: number;
  fundoEscuro?: boolean;
  /** Cor única (versão monocromática). Sem ela, usa o gradiente oficial. */
  cor?: string;
};

/** Só o símbolo do Saldin. */
export function SimboloSaldin({ altura = 32, fundoEscuro = false, cor }: PropsSimbolo) {
  const ids = useIdsSvg();
  return (
    <Svg width={(altura * 61) / 112} height={altura} viewBox="19.5 4 61 112" accessibilityLabel={NOME_APP}>
      <DesenhoSimbolo ids={ids} fundoEscuro={fundoEscuro} cor={cor} />
    </Svg>
  );
}

// ---------- Montagem do logo horizontal ----------
// Símbolo com a mesma altura do nome (SALDIN + PERSONAL). Área do desenho do símbolo: x 21.5..78.5, y 4..116.
const ESCALA_SIMBOLO = ALTURA_NOME / 112;
const LARGURA_SIMBOLO = 57 * ESCALA_SIMBOLO;
const ESPACO_SIMBOLO_NOME = 16;
const X_NOME = LARGURA_SIMBOLO + ESPACO_SIMBOLO_NOME;
const MARGEM = 2;
const VIEWBOX_W = X_NOME + LARGURA_NOME + MARGEM * 2;
const VIEWBOX_H = ALTURA_NOME + MARGEM * 2;

type PropsLogo = {
  /** Altura total em pixels (símbolo e nome têm a mesma altura). */
  altura?: number;
  fundoEscuro?: boolean;
  /** Mostra a linha PERSONAL embaixo de SALDIN. */
  comLinha?: boolean;
};

/** Logo horizontal: símbolo + SALDIN + PERSONAL (símbolo na mesma altura do nome). */
export function LogoSaldin({ altura = 28, fundoEscuro = false, comLinha = true }: PropsLogo) {
  const ids = useIdsSvg();
  const corNome = fundoEscuro ? '#FFFFFF' : CORES_SALDIN.tinta;
  // PERSONAL com menos destaque: menor, mais leve e cinza
  const corLinha = fundoEscuro ? CORES_SALDIN.cinzaClaro : CORES_SALDIN.cinza;
  const largura = (altura * VIEWBOX_W) / VIEWBOX_H;

  return (
    <Svg
      width={largura}
      height={altura}
      viewBox={`${-MARGEM} ${-MARGEM} ${VIEWBOX_W} ${VIEWBOX_H}`}
      accessibilityLabel={comLinha ? NOME_COMPLETO_APP : NOME_APP}
    >
      <G transform={`translate(${-21.5 * ESCALA_SIMBOLO} ${-4 * ESCALA_SIMBOLO}) scale(${ESCALA_SIMBOLO})`}>
        <DesenhoSimbolo ids={ids} fundoEscuro={fundoEscuro} />
      </G>
      <G transform={`translate(${X_NOME} 0)`}>
        <Path d={SALDIN_D} fill={corNome} />
        {comLinha && <Path d={PERSONAL_D} fill={corLinha} />}
      </G>
    </Svg>
  );
}
