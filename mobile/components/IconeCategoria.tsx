// ============================================================
// ÍCONE DE CATEGORIA
// ============================================================
//
// O ícone da categoria (Moradia, Alimentação...) dentro de um círculo na
// cor do GRUPO (Entrada fixa, Gasto variável...). Opcionalmente, um selo
// pequeno com o ícone do grupo no canto, para identificar o grupo à primeira
// vista nas listas de transações.

import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

import type { NomeIcone } from '@/services/categorias';

function comAlfa(cor: string, alfa: number): string {
    const c = (cor ?? '').trim();
    let rgb: number[] | null = null;
    if (c.startsWith('#')) {
        let h = c.slice(1);
        if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join('');
        const n = parseInt(h.slice(0, 6), 16);
        if (!Number.isNaN(n)) rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    } else {
        const m = c.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
        if (m) rgb = [Number(m[1]), Number(m[2]), Number(m[3])];
    }
    return rgb ? `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alfa})` : cor;
}

type Props = {
    icone: NomeIcone;
    /** Cor do grupo (corDoGrupo). */
    cor: string;
    tamanho?: number;
    /** Ícone do grupo exibido como selo no canto (opcional). */
    iconeGrupo?: NomeIcone;
    /** Cor de fundo da tela, para o selo "recortar" o círculo. */
    corFundo?: string;
    destaque?: boolean;
    style?: StyleProp<ViewStyle>;
};

export default function IconeCategoria({
    icone,
    cor,
    tamanho = 42,
    iconeGrupo,
    corFundo,
    destaque = false,
    style,
}: Props) {
    const selo = Math.round(tamanho * 0.46);

    return (
        <View style={[{ width: tamanho, height: tamanho }, style]}>
            <View
                style={[
                    estilos.circulo,
                    {
                        width: tamanho,
                        height: tamanho,
                        borderRadius: tamanho / 2,
                        backgroundColor: comAlfa(cor, destaque ? 0.24 : 0.15),
                        borderColor: comAlfa(cor, destaque ? 0.9 : 0.35),
                    },
                ]}
            >
                <Ionicons name={icone} size={Math.round(tamanho * 0.48)} color={cor} />
            </View>

            {iconeGrupo ? (
                <View
                    style={[
                        estilos.selo,
                        {
                            width: selo,
                            height: selo,
                            borderRadius: selo / 2,
                            backgroundColor: cor,
                            borderColor: corFundo ?? 'transparent',
                        },
                    ]}
                >
                    <Ionicons name={iconeGrupo} size={Math.round(selo * 0.6)} color="#FFFFFF" />
                </View>
            ) : null}
        </View>
    );
}

const estilos = StyleSheet.create({
    circulo: {
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    selo: {
        position: 'absolute',
        right: -3,
        bottom: -3,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
    },
});
