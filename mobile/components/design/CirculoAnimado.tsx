// ============================================================
// CÍRCULO SVG ANIMADO (seguro na web)
// ============================================================
// Na web, o Animated repassa `collapsable={false}` ao componente animado, e o
// SVG o transforma num atributo HTML inválido ("Received `false` for a
// non-boolean attribute `collapsable`"). Aqui ele é descartado antes de chegar
// ao <circle>. No celular, o Circle original é usado sem mudanças.

import type { ComponentProps } from 'react';
import { Animated, Platform } from 'react-native';
import { Circle } from 'react-native-svg';

function CirculoWeb({ collapsable: _ignorado, ...props }: ComponentProps<typeof Circle> & { collapsable?: boolean }) {
  return <Circle {...props} />;
}

const CirculoAnimado = Animated.createAnimatedComponent(Platform.OS === 'web' ? CirculoWeb : Circle);

export default CirculoAnimado;
