// Identidade visual do Saldin (Saldin Personal).
// Imagens oficiais em assets/brand/ (os originais *-original.jpg são os arquivos criados pelo dono do
// projeto; os PNGs são as mesmas artes sem o fundo, para funcionar no tema claro e no escuro).
//
// - <SimboloSaldin />  só o cifrão
// - <LogoSaldin />     cifrão + SALDIN + PERSONAL (preferido); comLinha={false} tira o PERSONAL;
//                       colorido={true} usa o cifrão colorido (tema colorido)
//
// `fundoEscuro` escolhe a versão com o nome branco (fundo escuro) ou escuro (fundo claro).
// O cifrão é azul nos temas claro e escuro, e colorido no tema colorido.
import { Image } from 'react-native';

export const NOME_APP = 'Saldin';
export const NOME_COMPLETO_APP = 'Saldin Personal';

/** Cores da marca (tiradas das artes oficiais). */
export const CORES_SALDIN = {
  azul: '#136CFC',
  marinho: '#02061A',
  tinta: '#0F172A',
} as const;

type Arte = { fonte: number; proporcao: number };
type Versao = { claro: Arte; escuro: Arte };

const LOGO: Record<'personal' | 'semPersonal' | 'colorido', Versao> = {
  personal: {
    claro: { fonte: require('@/assets/brand/saldin-logo-fundo-claro.png'), proporcao: 982 / 256 },
    escuro: { fonte: require('@/assets/brand/saldin-logo-fundo-escuro.png'), proporcao: 982 / 256 },
  },
  semPersonal: {
    claro: { fonte: require('@/assets/brand/saldin-logo-sem-personal-fundo-claro.png'), proporcao: 1196 / 298 },
    escuro: { fonte: require('@/assets/brand/saldin-logo-sem-personal-fundo-escuro.png'), proporcao: 1196 / 298 },
  },
  // Tema colorido: cifrão com as cores do espectro. No fundo escuro mantém o brilho em volta.
  colorido: {
    claro: { fonte: require('@/assets/brand/saldin-logo-colorido-fundo-claro.png'), proporcao: 980 / 255 },
    escuro: { fonte: require('@/assets/brand/saldin-logo-colorido-fundo-escuro.png'), proporcao: 1044 / 319 },
  },
};

const SIMBOLO = {
  cor: require('@/assets/brand/saldin-simbolo.png'),
  branco: require('@/assets/brand/saldin-simbolo-branco.png'),
  proporcao: 556 / 586,
};

type PropsSimbolo = {
  /** Altura em pixels (a largura acompanha a proporção da arte). */
  altura?: number;
  /** Versão toda branca (para fundos coloridos). */
  branco?: boolean;
};

/** Só o cifrão do Saldin. */
export function SimboloSaldin({ altura = 32, branco = false }: PropsSimbolo) {
  return (
    <Image
      source={branco ? SIMBOLO.branco : SIMBOLO.cor}
      style={{ width: altura * SIMBOLO.proporcao, height: altura }}
      resizeMode="contain"
      accessibilityLabel={NOME_APP}
    />
  );
}

type PropsLogo = {
  /** Altura total em pixels. */
  altura?: number;
  fundoEscuro?: boolean;
  /** Mostra a linha PERSONAL embaixo de SALDIN (padrão: sim). */
  comLinha?: boolean;
  /** Tema colorido: usa a versão com o cifrão colorido (só existe com PERSONAL). */
  colorido?: boolean;
};

/** Logo horizontal: cifrão + SALDIN (+ PERSONAL). */
export function LogoSaldin({ altura = 36, fundoEscuro = false, comLinha = true, colorido = false }: PropsLogo) {
  const versao = !comLinha ? LOGO.semPersonal : colorido ? LOGO.colorido : LOGO.personal;
  const arte = fundoEscuro ? versao.escuro : versao.claro;
  return (
    <Image
      source={arte.fonte}
      style={{ width: altura * arte.proporcao, height: altura }}
      resizeMode="contain"
      accessibilityLabel={comLinha ? NOME_COMPLETO_APP : NOME_APP}
    />
  );
}
