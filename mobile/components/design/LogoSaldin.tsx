// Identidade visual do Saldin (Saldin Personal).
// Imagens oficiais em assets/brand/ (os originais *-original.jpg são os arquivos criados pelo dono do
// projeto; os PNGs são as mesmas artes sem o fundo, para funcionar no tema claro e no escuro).
//
// - <SimboloSaldin />  só o cifrão
// - <LogoSaldin />     cifrão + SALDIN + PERSONAL (preferido); comLinha={false} tira o PERSONAL
//
// `fundoEscuro` escolhe a versão com o nome branco (fundo escuro) ou escuro (fundo claro).
// O cifrão é azul nas duas versões.
import { Image } from 'react-native';

export const NOME_APP = 'Saldin';
export const NOME_COMPLETO_APP = 'Saldin Personal';

/** Cores da marca (tiradas das artes oficiais). */
export const CORES_SALDIN = {
  azul: '#136CFC',
  marinho: '#02061A',
  tinta: '#0F172A',
} as const;

const LOGO = {
  personal: {
    claro: require('@/assets/brand/saldin-logo-fundo-claro.png'),
    escuro: require('@/assets/brand/saldin-logo-fundo-escuro.png'),
    proporcao: 982 / 256,
  },
  semPersonal: {
    claro: require('@/assets/brand/saldin-logo-sem-personal-fundo-claro.png'),
    escuro: require('@/assets/brand/saldin-logo-sem-personal-fundo-escuro.png'),
    proporcao: 1196 / 298,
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
};

/** Logo horizontal: cifrão + SALDIN (+ PERSONAL). */
export function LogoSaldin({ altura = 36, fundoEscuro = false, comLinha = true }: PropsLogo) {
  const arte = comLinha ? LOGO.personal : LOGO.semPersonal;
  return (
    <Image
      source={fundoEscuro ? arte.escuro : arte.claro}
      style={{ width: altura * arte.proporcao, height: altura }}
      resizeMode="contain"
      accessibilityLabel={comLinha ? NOME_COMPLETO_APP : NOME_APP}
    />
  );
}
