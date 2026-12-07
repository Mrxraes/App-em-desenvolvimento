// ============================================================
// BOTÃO DO ASSISTENTE (entrada destacada para o consultor financeiro)
// ============================================================
// Pílula com uma esfera roxa e uma frase que muda conforme a tela.
// Só abre o chat que já existe (ChatFinanceiro); não envia nada sozinho.

import { Ionicons } from '@expo/vector-icons';
import { useEffect, useId, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { comAlfa, type Paleta } from './paleta';
import { FONTE } from './tokens';

/** Frase de cada tela (convite; o chat responde a qualquer pergunta). */
const FRASES: Record<string, string> = {
  inicio: 'Como estão minhas finanças este mês?',
  transacoes: 'Onde estou gastando mais?',
  relatorios: 'Me ajude a entender meus relatórios',
  configuracoes: 'Como o consultor pode me ajudar?',
};

/** Versões curtas, para a barra superior do computador (espaço menor). */
const FRASES_CURTAS: Record<string, string> = {
  inicio: 'Como está meu mês?',
  transacoes: 'Onde gasto mais?',
  relatorios: 'Explique meus relatórios',
  configuracoes: 'Como posso ajudar?',
};

/** Esfera em degradê (inspirada na referência), sempre nos tons do app. */
export function OrbeAssistente({ P, tamanho = 28 }: { P: Paleta; tamanho?: number }) {
  const r = tamanho / 2;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const corpo = P.colorido ? [P.cores.pink, P.cores.violet] : ['#C4B5FD', P.primaria];
  const fundo = P.colorido ? '#3B0764' : '#2E1065';
  return (
    <View style={{ width: tamanho, height: tamanho, borderRadius: r }}>
      <Svg width={tamanho} height={tamanho}>
        <Defs>
          <RadialGradient id={`corpo${id}`} cx="66%" cy="58%" rx="70%" ry="70%">
            <Stop offset="0" stopColor={corpo[0]} />
            <Stop offset="0.55" stopColor={corpo[1]} />
            <Stop offset="1" stopColor={fundo} />
          </RadialGradient>
          <RadialGradient id={`brilho${id}`} cx="32%" cy="26%" rx="42%" ry="42%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
            <Stop offset="0.45" stopColor={P.colorido ? P.cores.cyan : '#DDD6FE'} stopOpacity="0.55" />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill={`url(#corpo${id})`} />
        <Circle cx={r} cy={r} r={r} fill={`url(#brilho${id})`} />
      </Svg>
    </View>
  );
}

export default function BotaoAssistente({
  P,
  pagina,
  onPress,
  maxWidth,
  compacto = false,
}: {
  P: Paleta;
  pagina: string;
  onPress: () => void;
  maxWidth?: number;
  /** Usa a frase curta (barra superior do computador). */
  compacto?: boolean;
}) {
  const estilos = useMemo(() => criarEstilos(P), [P]);
  const [foco, setFoco] = useState(false);
  const frases = compacto ? FRASES_CURTAS : FRASES;
  const frase = frases[pagina] ?? frases.inicio;

  // A frase aparece suavemente quando a tela muda.
  const [opacidade] = useState(() => new Animated.Value(1));
  useEffect(() => {
    opacidade.setValue(0);
    Animated.timing(opacidade, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [frase, opacidade]);

  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setFoco(true)}
      onHoverOut={() => setFoco(false)}
      style={({ pressed }) => [
        estilos.pilula,
        maxWidth ? { maxWidth } : null,
        foco && estilos.pilulaFoco,
        pressed && { transform: [{ scale: 0.99 }] },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Abrir o consultor financeiro. Sugestão: ${frase}`}
    >
      <OrbeAssistente P={P} />
      <Animated.Text style={[estilos.frase, { opacity: opacidade }]} numberOfLines={1}>
        {frase}
      </Animated.Text>
      <View style={estilos.etiqueta}>
        <Ionicons name="sparkles" size={12} color={P.primaria} />
        <Text style={estilos.etiquetaTexto}>IA</Text>
      </View>
    </Pressable>
  );
}

function criarEstilos(P: Paleta) {
  return StyleSheet.create({
    pilula: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 46,
      width: '100%',
      paddingLeft: 9,
      paddingRight: 9,
      borderRadius: 999,
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: comAlfa(P.primaria, P.escuro ? 0.34 : 0.26),
      shadowColor: P.primaria,
      shadowOpacity: P.escuro ? 0.28 : 0.12,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 4 },
    },
    pilulaFoco: { backgroundColor: comAlfa(P.primaria, P.escuro ? 0.14 : 0.07) },
    frase: { flex: 1, minWidth: 0, fontFamily: FONTE.semi, fontSize: 13.5, color: P.texto },
    etiqueta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      height: 26,
      paddingHorizontal: 9,
      borderRadius: 13,
      backgroundColor: P.primariaFundo,
    },
    etiquetaTexto: { fontFamily: FONTE.negrito, fontSize: 11, color: P.primaria, letterSpacing: 0.4 },
  });
}
