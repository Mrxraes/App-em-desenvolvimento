import { ReactNode, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleProp, ViewStyle } from 'react-native';

/**
 * Animação discreta de entrada: o conteúdo sobe 10px enquanto aparece.
 * `ordem` escalona os cartões (um logo após o outro). Respeita a opção
 * "reduzir movimento" do sistema (aparece direto, sem animar).
 */
export default function Entrada({
  children,
  ordem = 0,
  style,
}: {
  children: ReactNode;
  ordem?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [progresso] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let ativo = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduzir) => {
        if (!ativo) return;
        if (reduzir) {
          progresso.setValue(1);
          return;
        }
        Animated.timing(progresso, {
          toValue: 1,
          duration: 380,
          delay: 40 + ordem * 55,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      });
    return () => {
      ativo = false;
    };
  }, [progresso, ordem]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progresso,
          transform: [{ translateY: progresso.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
