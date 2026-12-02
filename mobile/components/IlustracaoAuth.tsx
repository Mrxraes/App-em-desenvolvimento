import { useMemo } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

/**
 * Ilustração das telas de autenticação (verificar e-mail, confirmar cadastro,
 * redefinir senha), desenhada em SVG com as cores do tema — substitui os PNGs antigos.
 *
 * tipo      -> "email" (envelope) | "senha" (cadeado)
 * primaria  -> cor principal do tema (traços, halo e selo)
 * contorno  -> cor do fundo atrás da ilustração (anel que separa o selo ✓ do desenho)
 * gradiente -> no tema colorido, [cor inicial, cor final] dos traços e do selo
 */
type Props = {
    tipo: "email" | "senha";
    primaria: string;
    contorno: string;
    gradiente?: [string, string];
    corSelo?: string; // cor do ✓ (padrão: branco)
    tamanho?: number;
};

let contador = 0;

export default function IlustracaoAuth({
    tipo,
    primaria,
    contorno,
    gradiente,
    corSelo = "#FFFFFF",
    tamanho = 150,
}: Props) {
    // ids únicos: duas ilustrações na mesma tela não compartilham gradientes
    const id = useMemo(() => `ilu${tipo}${++contador}`, [tipo]);
    const [corA, corB] = gradiente ?? [primaria, primaria];
    const traco = `url(#${id}traco)`;

    return (
        <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={tipo === "email" ? "Ilustração de e-mail" : "Ilustração de cadeado"}
            style={{ width: tamanho, height: tamanho }}
        >
            <Svg width={tamanho} height={tamanho} viewBox="0 0 200 200">
                <Defs>
                    <RadialGradient id={`${id}halo`} cx="50%" cy="50%" r="50%">
                        <Stop offset="0" stopColor={primaria} stopOpacity={0.3} />
                        <Stop offset="0.7" stopColor={primaria} stopOpacity={0.08} />
                        <Stop offset="1" stopColor={primaria} stopOpacity={0} />
                    </RadialGradient>
                    <LinearGradient id={`${id}traco`} x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0" stopColor={corA} />
                        <Stop offset="1" stopColor={corB} />
                    </LinearGradient>
                </Defs>

                {/* Halo + disco */}
                <Circle cx={100} cy={102} r={96} fill={`url(#${id}halo)`} />
                <Circle cx={100} cy={102} r={68} fill={primaria} fillOpacity={0.12} stroke={primaria} strokeOpacity={0.3} strokeWidth={1.5} />

                {/* Brilhos */}
                <Path d="M40 52 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3 z" fill={corA} fillOpacity={0.55} />
                <Path d="M166 136 l2 5.5 l5.5 2 l-5.5 2 l-2 5.5 l-2 -5.5 l-5.5 -2 l5.5 -2 z" fill={corB} fillOpacity={0.5} />
                <Circle cx={34} cy={132} r={3.5} fill={corB} fillOpacity={0.4} />

                {tipo === "email" ? (
                    <G>
                        {/* Envelope */}
                        <Rect x={54} y={72} width={92} height={64} rx={12} fill={primaria} fillOpacity={0.14} stroke={traco} strokeWidth={6} />
                        <Path d="M60 80 L100 109 L140 80" fill="none" stroke={traco} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
                        <Path d="M62 128 L86 106 M138 128 L114 106" fill="none" stroke={traco} strokeWidth={4} strokeOpacity={0.55} strokeLinecap="round" />
                    </G>
                ) : (
                    <G>
                        {/* Cadeado */}
                        <Path d="M76 94 V80 a24 24 0 0 1 48 0 V94" fill="none" stroke={traco} strokeWidth={7} strokeLinecap="round" />
                        <Rect x={60} y={94} width={80} height={58} rx={14} fill={primaria} fillOpacity={0.14} stroke={traco} strokeWidth={6} />
                        <Circle cx={100} cy={117} r={7.5} fill={traco} />
                        <Rect x={96.25} y={119} width={7.5} height={17} rx={3.75} fill={traco} />
                    </G>
                )}

                {/* Selo ✓ */}
                <Circle cx={147} cy={62} r={23} fill={traco} stroke={contorno} strokeWidth={5} />
                <Path d="M136.5 62 l7 7 l14 -14.5" fill="none" stroke={corSelo} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
        </View>
    );
}
