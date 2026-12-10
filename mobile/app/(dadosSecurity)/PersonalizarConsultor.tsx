// ============================================================
// TELA: PERSONALIZAR SEU CONSULTOR (aberta pelas Configurações)
// ============================================================
//
// O conteúdo é o mesmo do painel da engrenagem do chat (components/PersonalizarConsultor).
// Aqui a seta volta para as Configurações.

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import PersonalizarConsultor from '@/components/PersonalizarConsultor';
import { usePaleta, type Paleta } from '@/components/design/paleta';
import { FONTE } from '@/components/design/tokens';
import { API_BASE_URL } from '@/constants/api';
import { useSessao } from '@/context/SessaoContext';
import { useLayout } from '@/hooks/use-layout';

export default function TelaPersonalizarConsultor() {
  const P = usePaleta();
  const { token } = useSessao();
  const { tipo } = useLayout();
  const celular = tipo === 'celular';
  const estilos = useMemo(() => criarEstilos(P, celular), [P, celular]);

  const voltar = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/Configuracoes');
  };

  return (
    <View style={estilos.tela}>
      <View style={estilos.coluna}>
        <View style={estilos.cabecalho}>
          <Pressable
            onPress={voltar}
            style={({ pressed }) => [estilos.botaoVoltar, pressed && { opacity: 0.7 }]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Voltar para as configurações"
          >
            <Ionicons name="arrow-back" size={22} color={P.texto} />
          </Pressable>
          <View style={estilos.textos}>
            <Text style={estilos.sobretitulo}>Consultor financeiro</Text>
            <Text style={estilos.titulo}>Personalizar seu consultor</Text>
          </View>
        </View>

        <PersonalizarConsultor P={P} apiUrl={API_BASE_URL} token={token} />
      </View>
    </View>
  );
}

function criarEstilos(P: Paleta, celular: boolean) {
  return StyleSheet.create({
    tela: { flex: 1, backgroundColor: P.fundoBase },
    // Conteúdo centralizado e com largura máxima no computador
    coluna: { flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center' },
    cabecalho: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingHorizontal: 20,
      paddingTop: celular ? 54 : 36,
      paddingBottom: 6,
    },
    botaoVoltar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
    },
    textos: { flex: 1 },
    sobretitulo: { fontFamily: FONTE.semi, fontSize: 12, color: P.textoSuave, textTransform: 'uppercase', letterSpacing: 1 },
    titulo: { fontFamily: FONTE.negrito, fontSize: 22, color: P.texto },
  });
}
