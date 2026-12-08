// Identidade visual do Saldin (Saldin Personal).
// Desenhos copiados dos SVGs oficiais em assets/brand/ — não altere as medidas aqui
// sem atualizar os arquivos de lá (guia: assets/brand/saldin-guia-construcao.svg).
//
// - <SimboloSaldin />  só o símbolo (o "S" com as barras do cifrão)
// - <LogoSaldin />     símbolo + SALDIN + PERSONAL, na horizontal
//
// `fundoEscuro` troca para as cores pensadas para fundo escuro (gradiente mais claro e letras brancas).
import { useId } from 'react';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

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

// Letras de SALDIN (traço 9) — cada item: deslocamento x + traços
const SALDIN: [number, string[]][] = [
  [0, ['M32 4.5H14.75A10.25 10.25 0 0 0 14.75 25H21.25A10.25 10.25 0 0 1 21.25 45.5H4']],
  [44, ['M2.5 54L21 -4', 'M39.5 54L21 -4', 'M8.9 34H33.1']],
  [92, ['M4.5 -1V45.5H29']],
  [128, ['M4.5 4.5H18A20.5 20.5 0 0 1 18 45.5H4.5Z']],
  [180, ['M4.5 -1V51']],
  [198, ['M4.5 -1V51', 'M35.5 -1V51', 'M4.5 -3L35.5 53']],
];

// Letras de PERSONAL (traço 2.2)
const PERSONAL: [number, string[]][] = [
  [0, ['M1.1 -0.5V14.5', 'M1.1 1.1H5.5A3.6 3.6 0 0 1 5.5 8.3H1.1']],
  [18.8, ['M1.1 -0.5V14.5', 'M1.1 1.1H9', 'M1.1 7H8', 'M1.1 12.9H9']],
  [36.4, ['M1.1 -0.5V14.5', 'M1.1 1.1H5.5A3.6 3.6 0 0 1 5.5 8.3H1.1', 'M5 8.3L10 14.5']],
  [55.5, ['M9.4 1.1H4.05A2.95 2.95 0 0 0 4.05 7H5.95A2.95 2.95 0 0 1 5.95 12.9H0.6']],
  [74.1, ['M1.1 7A5.9 5.9 0 1 0 12.9 7A5.9 5.9 0 1 0 1.1 7Z']],
  [96.7, ['M1.1 -0.5V14.5', 'M9.9 -0.5V14.5', 'M1.1 -1L9.9 15']],
  [116.3, ['M0.6 15.5L6 -1.5', 'M11.4 15.5L6 -1.5', 'M2.6 9.6H9.4']],
  [136.9, ['M1.1 -0.5V12.9H8.5']],
];

/** Ids únicos por desenho: no navegador, gradientes com o mesmo id em dois SVGs se misturam. */
function useIdsSvg() {
  const base = useId().replace(/[^a-zA-Z0-9]/g, '');
  return { fita: `saldinFita${base}`, barra: `saldinBarra${base}`, c1: `saldinC1${base}`, c2: `saldinC2${base}` };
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

type PropsLogo = {
  /** Altura total em pixels (símbolo + nome). */
  altura?: number;
  fundoEscuro?: boolean;
  /** Mostra a linha PERSONAL embaixo de SALDIN. */
  comLinha?: boolean;
};

/** Logo horizontal: símbolo + SALDIN + PERSONAL. */
export function LogoSaldin({ altura = 36, fundoEscuro = false, comLinha = true }: PropsLogo) {
  const ids = useIdsSvg();
  const corNome = fundoEscuro ? '#FFFFFF' : CORES_SALDIN.tinta;
  const corLinha = fundoEscuro ? CORES_SALDIN.cinzaClaro : CORES_SALDIN.cinza;
  // Mesmo enquadramento do arquivo oficial (saldin-horizontal.svg)
  const largura = (altura * 325.23) / 113.09;

  return (
    <Svg
      width={largura}
      height={altura}
      viewBox="-4 -18.54 325.23 113.09"
      accessibilityLabel={comLinha ? NOME_COMPLETO_APP : NOME_APP}
    >
      <G transform="translate(-18.3 -18.3) scale(0.94)">
        <DesenhoSimbolo ids={ids} fundoEscuro={fundoEscuro} />
      </G>
      <G transform="translate(79.23 0)">
        <Defs>
          <ClipPath id={ids.c1}>
            <Rect x={-5} y={0} width={248} height={50} />
          </ClipPath>
          <ClipPath id={ids.c2}>
            <Rect x={-5} y={62} width={248} height={14} />
          </ClipPath>
        </Defs>
        <G fill="none" stroke={corNome} strokeWidth={9} clipPath={`url(#${ids.c1})`}>
          {SALDIN.map(([x, tracos]) => (
            <G key={x} transform={`translate(${x} 0)`}>
              {tracos.map((d) => (
                <Path key={d} d={d} />
              ))}
            </G>
          ))}
        </G>
        {comLinha && (
          <G fill="none" stroke={corLinha} strokeWidth={2.2} clipPath={`url(#${ids.c2})`}>
            {PERSONAL.map(([x, tracos]) => (
              <G key={x} transform={`translate(${x} 62)`}>
                {tracos.map((d) => (
                  <Path key={d} d={d} />
                ))}
              </G>
            ))}
          </G>
        )}
      </G>
    </Svg>
  );
}
