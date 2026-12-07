import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/**
 * Degradê que preenche o elemento pai (que deve ter overflow: 'hidden' e borderRadius).
 * Usado nos detalhes do tema colorido. O `id` precisa ser único na tela.
 */
export default function Mescla({
  id,
  cores,
  opacidade = 1,
  direcao = 'diagonal',
}: {
  id: string;
  cores: string[];
  opacidade?: number;
  direcao?: 'horizontal' | 'diagonal';
}) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2={direcao === 'diagonal' ? '1' : '0'}>
            {cores.map((cor, i) => (
              <Stop
                key={i}
                offset={cores.length > 1 ? i / (cores.length - 1) : 0}
                stopColor={cor}
                stopOpacity={opacidade}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
