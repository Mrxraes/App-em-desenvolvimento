// ============================================================
// LAYOUT DAS TELAS DE ACESSO (login, cadastro, recuperação de senha...)
// ============================================================
//
// No computador: painel da marca à esquerda (o que o Saldin faz) e o
// formulário da tela à direita, em vez de um cartão solto no meio da página.
// No celular e no tablet: só o formulário, como antes.

import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { LogoSaldin } from '@/components/design/LogoSaldin';
import { comAlfa, usePaleta, type Paleta } from '@/components/design/paleta';
import { FONTE } from '@/components/design/tokens';
import { useLayout } from '@/hooks/use-layout';

type Recurso = { icone: keyof typeof Ionicons.glyphMap; titulo: string; texto: string };

// Só recursos que o app realmente tem.
const RECURSOS: Recurso[] = [
  {
    icone: 'swap-vertical',
    titulo: 'Tudo organizado',
    texto: 'Entradas, gastos e investimentos separados por categoria.',
  },
  {
    icone: 'pie-chart-outline',
    titulo: 'Relatórios do mês',
    texto: 'Gráficos e comparações para ver para onde vai o seu dinheiro.',
  },
  {
    icone: 'trending-up',
    titulo: 'Projeção de investimentos',
    texto: 'Veja quanto um investimento pode render com o tempo.',
  },
  {
    icone: 'sparkles',
    titulo: 'Assistente com IA',
    texto: 'Tire dúvidas sobre as suas finanças a qualquer momento.',
  },
];

/** Logo do Saldin Personal (o mesmo da barra superior). */
function Marca({ P, compacta = false }: { P: Paleta; compacta?: boolean }) {
  const estilos = useMemo(() => criarEstilos(P), [P]);

  return (
    <View style={[estilos.marca, compacta && estilos.marcaCompacta]} accessibilityRole="header">
      <LogoSaldin altura={compacta ? 46 : 60} fundoEscuro={P.escuro} colorido={P.colorido} />
    </View>
  );
}

function PainelMarca({ P }: { P: Paleta }) {
  const estilos = useMemo(() => criarEstilos(P), [P]);

  return (
    <View style={estilos.painel}>
      <Marca P={P} />

      <Text style={estilos.sobretitulo}>Suas finanças em um só lugar</Text>
      <Text style={estilos.titulo}>Entenda para onde vai o seu dinheiro.</Text>
      <Text style={estilos.texto}>
        Registre o que entra e o que sai, acompanhe o mês e tome decisões com mais calma.
      </Text>

      <View style={estilos.recursos}>
        {RECURSOS.map((r, i) => {
          const cor = P.colorido ? P.espectro[i % P.espectro.length] : P.primaria;
          return (
            <View key={r.titulo} style={estilos.recurso}>
              <View style={[estilos.recursoIcone, { backgroundColor: comAlfa(cor, 0.16) }]}>
                <Ionicons name={r.icone} size={19} color={cor} />
              </View>
              <View style={estilos.recursoTextos}>
                <Text style={estilos.recursoTitulo}>{r.titulo}</Text>
                <Text style={estilos.recursoTexto}>{r.texto}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Envolve o formulário da tela de acesso. No computador, adiciona o painel da marca ao lado. */
export default function LayoutAuth({ children }: { children: ReactNode }) {
  const { tipo } = useLayout();
  const P = usePaleta();
  const estilos = useMemo(() => criarEstilos(P), [P]);

  // Celular e tablet: só a marca, pequena, acima do formulário.
  if (tipo !== 'desktop') {
    return (
      <>
        <Marca P={P} compacta />
        {children}
      </>
    );
  }

  return (
    <View style={estilos.duplo}>
      <PainelMarca P={P} />
      <View style={estilos.colunaFormulario}>{children}</View>
    </View>
  );
}

function criarEstilos(P: Paleta) {
  return StyleSheet.create({
    duplo: {
      width: '100%',
      maxWidth: 1080,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 64,
    },
    colunaFormulario: { width: 420, alignItems: 'center' },

    painel: { flex: 1, minWidth: 0 },
    marca: { flexDirection: 'row', alignItems: 'center' },
    marcaCompacta: { marginBottom: 20, alignSelf: 'center' },

    sobretitulo: {
      fontFamily: FONTE.negrito,
      fontSize: 12,
      letterSpacing: 1,
      textTransform: 'uppercase',
      color: P.primaria,
      marginTop: 44,
    },
    titulo: {
      fontFamily: FONTE.negrito,
      fontSize: 42,
      lineHeight: 50,
      letterSpacing: -1.2,
      color: P.texto,
      marginTop: 12,
      maxWidth: 520,
    },
    texto: {
      fontFamily: FONTE.regular,
      fontSize: 16,
      lineHeight: 25,
      color: P.textoSuave,
      marginTop: 14,
      maxWidth: 480,
    },

    recursos: { marginTop: 36, gap: 18 },
    recurso: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
    recursoIcone: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    recursoTextos: { flex: 1, minWidth: 0, paddingTop: 1 },
    recursoTitulo: { fontFamily: FONTE.semi, fontSize: 15, color: P.texto },
    recursoTexto: { fontFamily: FONTE.regular, fontSize: 13, lineHeight: 19, color: P.textoSuave, marginTop: 2 },
  });
}
