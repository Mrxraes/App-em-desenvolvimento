// ============================================================
// POP-UP: POLÍTICA DE PRIVACIDADE E TERMOS DE USO
// Aberto pelo cadastro, pelas Configurações e pelo chat do assistente.
// O texto fica em constants/documentosLegais.ts (igual ao do site).
// ============================================================

import { Ionicons } from '@expo/vector-icons';
import { ComponentRef, ReactNode, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  BlocoLegal,
  DocumentoLegal,
  POLITICA_PRIVACIDADE,
  TERMOS_DE_USO,
} from '@/constants/documentosLegais';

export type AbaLegal = 'privacidade' | 'termos';

/** Só o que o pop-up usa da paleta da tela (as paletas das telas têm tudo isso). */
export type PaletaLegal = {
  escuro: boolean;
  fundoBase: string;
  texto: string;
  textoSuave: string;
  divisor: string;
  cartaoFundo: string;
  cartaoBorda: string;
  primaria: string;
  primariaFundo: string;
};

type Props = {
  visivel: boolean;
  aoFechar: () => void;
  P: PaletaLegal;
  /** Aba aberta primeiro (padrão: privacidade). */
  abaInicial?: AbaLegal;
};

const ABAS: { id: AbaLegal; rotulo: string; icone: keyof typeof Ionicons.glyphMap; doc: DocumentoLegal }[] = [
  { id: 'privacidade', rotulo: 'Privacidade', icone: 'shield-checkmark-outline', doc: POLITICA_PRIVACIDADE },
  { id: 'termos', rotulo: 'Termos de uso', icone: 'document-text-outline', doc: TERMOS_DE_USO },
];

/** Branco ou preto, o que ficar mais legível sobre a cor (mesma regra das telas). */
function textoSobre(fundo: string): string {
  const m = fundo.trim().match(/^#([0-9a-f]{6})/i) ?? fundo.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (!m) return '#FFFFFF';
  const rgb = m.length === 2
    ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16))
    : [Number(m[1]), Number(m[2]), Number(m[3])];
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (1.05) / (l + 0.05) >= (l + 0.05) / 0.05 ? '#FFFFFF' : '#000000';
}

/** Texto com trechos em **negrito**. */
function comNegrito(texto: string, estiloNegrito: object): ReactNode[] {
  return texto.split(/\*\*(.+?)\*\*/g).map((parte, i) =>
    i % 2 === 1 ? (
      <Text key={i} style={estiloNegrito}>
        {parte}
      </Text>
    ) : (
      parte
    ),
  );
}

export default function DocumentosLegais({ visivel, aoFechar, P, abaInicial = 'privacidade' }: Props) {
  const estilos = useMemo(() => criarEstilos(P), [P]);
  const { height: alturaTela } = useWindowDimensions();
  const [aba, setAba] = useState<AbaLegal>(abaInicial);
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null);

  // Cada vez que abre, começa pela aba pedida (ex.: "Termos de uso" no cadastro).
  // Ajuste durante a renderização, como o React recomenda para estado que segue uma prop.
  const [estavaVisivel, setEstavaVisivel] = useState(visivel);
  if (visivel !== estavaVisivel) {
    setEstavaVisivel(visivel);
    if (visivel) setAba(abaInicial);
  }

  const doc = (ABAS.find((a) => a.id === aba) ?? ABAS[0]).doc;

  const trocarAba = (id: AbaLegal) => {
    setAba(id);
    rolagem.current?.scrollTo({ y: 0, animated: false });
  };

  const renderizarBloco = (bloco: BlocoLegal, chave: string) => {
    if (bloco.tipo === 'lista') {
      return (
        <View key={chave} style={estilos.lista}>
          {bloco.itens.map((item, i) => (
            <View key={i} style={estilos.item}>
              <Text style={estilos.marcador}>•</Text>
              <Text style={[estilos.texto, estilos.itemTexto]}>{comNegrito(item, estilos.negrito)}</Text>
            </View>
          ))}
        </View>
      );
    }
    if (bloco.tipo === 'destaque') {
      return (
        <View key={chave} style={estilos.destaque}>
          <Text style={estilos.texto}>{comNegrito(bloco.texto, estilos.negrito)}</Text>
        </View>
      );
    }
    return (
      <Text key={chave} style={estilos.texto}>
        {comNegrito(bloco.texto, estilos.negrito)}
      </Text>
    );
  };

  return (
    <Modal
      visible={visivel}
      transparent
      animationType="fade"
      onRequestClose={aoFechar}
    >
      <Pressable style={estilos.fundo} onPress={aoFechar} accessibilityLabel="Fechar">
        {/* Tocar dentro do cartão não fecha o pop-up */}
        <View style={[estilos.cartao, { maxHeight: Math.round(alturaTela * 0.9) }]} onStartShouldSetResponder={() => true}>
          <View style={estilos.cabecalho}>
            <Text style={estilos.titulo}>{doc.titulo}</Text>
            <Pressable onPress={aoFechar} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fechar">
              <Ionicons name="close" size={22} color={P.textoSuave} />
            </Pressable>
          </View>

          <View style={estilos.abas} accessibilityRole="tablist">
            {ABAS.map((a) => {
              const ativa = a.id === aba;
              return (
                <Pressable
                  key={a.id}
                  style={[estilos.aba, ativa && estilos.abaAtiva]}
                  onPress={() => trocarAba(a.id)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: ativa }}
                >
                  <Ionicons name={a.icone} size={15} color={ativa ? P.primaria : P.textoSuave} />
                  <Text style={[estilos.abaTexto, ativa && estilos.abaTextoAtivo]}>{a.rotulo}</Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView
            ref={rolagem}
            style={estilos.rolagem}
            contentContainerStyle={estilos.rolagemConteudo}
            showsVerticalScrollIndicator
          >
            <Text style={estilos.data}>Última atualização: {doc.atualizacao}</Text>
            {doc.introducao.map((b, i) => renderizarBloco(b, `intro-${i}`))}

            {doc.secoes.map((secao) => (
              <View key={secao.titulo} style={estilos.secao}>
                <Text style={estilos.secaoTitulo}>{secao.titulo}</Text>
                {secao.blocos.map((b, i) => renderizarBloco(b, `${secao.titulo}-${i}`))}
              </View>
            ))}
          </ScrollView>

          <Pressable
            style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
            onPress={aoFechar}
            accessibilityRole="button"
          >
            <Text style={estilos.botaoTexto}>Fechar</Text>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

function criarEstilos(P: PaletaLegal) {
  return StyleSheet.create({
    fundo: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 16,
      backgroundColor: 'rgba(0,0,0,0.55)',
    },
    cartao: {
      width: '100%',
      maxWidth: 640,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
      // Fundo sólido: o cartão das telas pode ser translúcido no tema escuro
      backgroundColor: P.escuro ? P.fundoBase : P.cartaoFundo,
      paddingTop: 18,
      paddingHorizontal: 18,
      paddingBottom: 14,
      overflow: 'hidden',
    },
    cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    titulo: { flex: 1, fontFamily: 'PlusJakartaBold', fontSize: 19, color: P.texto },

    abas: { flexDirection: 'row', gap: 8, marginTop: 14, marginBottom: 10 },
    aba: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: P.divisor,
    },
    abaAtiva: { backgroundColor: P.primariaFundo, borderColor: P.primaria },
    abaTexto: { fontFamily: 'PlusJakartaSemiBold', fontSize: 13, color: P.textoSuave },
    abaTextoAtivo: { color: P.primaria },

    rolagem: { flexGrow: 0, flexShrink: 1 },
    rolagemConteudo: { paddingBottom: 8, gap: 10 },
    data: { fontFamily: 'PlusJakartaMedium', fontSize: 12, color: P.textoSuave },
    texto: { fontFamily: 'PlusJakartaMedium', fontSize: 13.5, lineHeight: 20, color: P.texto },
    negrito: { fontFamily: 'PlusJakartaBold' },
    destaque: {
      padding: 12,
      borderRadius: 14,
      backgroundColor: P.primariaFundo,
      borderLeftWidth: 3,
      borderLeftColor: P.primaria,
    },
    secao: { gap: 8, marginTop: 6 },
    secaoTitulo: { fontFamily: 'PlusJakartaBold', fontSize: 15, color: P.texto },
    lista: { gap: 6 },
    item: { flexDirection: 'row', gap: 8 },
    marcador: { fontFamily: 'PlusJakartaBold', fontSize: 13.5, lineHeight: 20, color: P.primaria },
    itemTexto: { flex: 1 },

    botao: {
      marginTop: 12,
      minHeight: 46,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: P.primaria,
    },
    botaoTexto: { fontFamily: 'PlusJakartaBold', fontSize: 15, color: textoSobre(P.primaria) },
  });
}
