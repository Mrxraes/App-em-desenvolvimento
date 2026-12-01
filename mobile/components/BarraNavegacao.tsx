// ============================================================
// IMPORTS
// ============================================================

import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { BottomTabBarProps, BottomTabViewRoute } from 'expo-router/build/layouts/Tabs';
import { ComponentProps, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/context/ThemeContext';
import { useDesktop } from '@/hooks/use-desktop';

// ============================================================
// TIPOS E CONSTANTES
// ============================================================

type NomeIcone = ComponentProps<typeof Ionicons>['name'];
type TipoLancamento = 'RECEITA' | 'DESPESA' | 'INVESTIMENTO';

/** Ícone de cada aba: [selecionada, normal]. */
const ICONES: Record<string, [NomeIcone, NomeIcone]> = {
  index: ['home', 'home-outline'],
  Transacoes: ['swap-horizontal', 'swap-horizontal-outline'],
  Relatorios: ['pie-chart', 'pie-chart-outline'],
  Configuracoes: ['settings', 'settings-outline'],
};

const MARGEM_LATERAL = 16;
const ALTURA_BARRA = 68;
const RAIO_BARRA = 28;
const LARGURA_ESPACO_CENTRAL = 78;

const TAMANHO_BOTAO = 60;
/** Distância entre a base da barra e a base do botão central. */
const BASE_BOTAO = 26;
/** Quanto o botão sobe acima da borda de cima da barra. */
const SALIENCIA = BASE_BOTAO + TAMANHO_BOTAO - ALTURA_BARRA;

// ============================================================
// UTILITÁRIOS DE COR
// ============================================================

function comAlfa(cor: string, alfa: number): string {
  const h = (cor ?? '').trim().replace('#', '');
  if (h.length < 6) return cor;
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return cor;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alfa})`;
}

function vibrar() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

// ============================================================
// COMPONENTE
// ============================================================

export default function BarraNavegacao({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { Colors, tema } = useTheme();
  const insets = useSafeAreaInsets();
  const desktop = useDesktop();

  const [menuAberto, setMenuAberto] = useState(false);
  const animacao = useRef(new Animated.Value(0)).current;

  const distanciaBase = Math.max(insets.bottom, 12) + 6;

  // Gradiente do botão central conforme o tema.
  const gradiente = useMemo<[string, string]>(() => {
    if ('pink' in Colors) return [Colors.violet, Colors.pink];
    return [Colors.primary, Colors.primaryDark];
  }, [Colors]);

  const estilos = useMemo(() => criarEstilos(Colors, tema === 'escuro'), [Colors, tema]);

  useEffect(() => {
    Animated.timing(animacao, {
      toValue: menuAberto ? 1 : 0,
      duration: menuAberto ? 260 : 180,
      easing: menuAberto ? Easing.out(Easing.back(1.4)) : Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [animacao, menuAberto]);

  // ───── Navegação entre abas (mesmo comportamento da barra padrão) ─────
  function aoPressionarAba(rota: BottomTabViewRoute, selecionada: boolean) {
    const evento = emitter.emit({ type: 'tabPress', target: rota.key, canPreventDefault: true });

    if (!selecionada && !evento.defaultPrevented) {
      vibrar();
      navigateToTab(rota.key);
    }
  }

  function alternarMenu() {
    vibrar();
    setMenuAberto((aberto) => !aberto);
  }

  function novoLancamento(escolha: TipoLancamento) {
    setMenuAberto(false);
    // O token vem da sessão dentro da tela Add (não vai pela URL, que fica visível na web).
    router.push({ pathname: '/Add', params: { escolha } });
  }

  // ───── Computador: menu lateral à esquerda ─────
  if (desktop) {
    return (
      <MenuLateral
        state={state}
        descriptors={descriptors}
        aoPressionarAba={aoPressionarAba}
        aoLongPressionarAba={(rota) => emitter.emit({ type: 'tabLongPress', target: rota.key })}
        novoLancamento={novoLancamento}
        gradiente={gradiente}
        escuro={tema === 'escuro'}
      />
    );
  }

  // ───── Abas ─────
  const renderizarAba =(rota: BottomTabViewRoute, indice: number) => {
    const { options } = descriptors[rota.key];
    const selecionada = state.index === indice;
    const rotulo = typeof options.title === 'string' ? options.title : rota.name;
    const [iconeAtivo, iconeNormal] = ICONES[rota.name] ?? ['ellipse', 'ellipse-outline'];
    const cor = selecionada ? Colors.primary : Colors.textSecondary;

    return (
      <Pressable
        key={rota.key}
        onPress={() => aoPressionarAba(rota, selecionada)}
        onLongPress={() => emitter.emit({ type: 'tabLongPress', target: rota.key })}
        style={estilos.aba}
        accessibilityRole="tab"
        accessibilityState={{ selected: selecionada }}
        accessibilityLabel={rotulo}
      >
        <View style={[estilos.iconeAba, selecionada && estilos.iconeAbaAtivo]}>
          <Ionicons name={selecionada ? iconeAtivo : iconeNormal} size={21} color={cor} />
        </View>
        <Text style={[estilos.rotuloAba, { color: cor }, selecionada && estilos.rotuloAbaAtivo]} numberOfLines={1}>
          {rotulo}
        </Text>
      </Pressable>
    );
  };

  const meio = Math.ceil(state.routes.length / 2);

  // ───── Botão central (usado na barra e por cima do menu aberto) ─────
  const rotacao = animacao.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '45deg'] });

  const botaoCentral = (
    <View pointerEvents="box-none" style={[estilos.linhaBotao, { bottom: distanciaBase + BASE_BOTAO }]}>
      <View style={estilos.halo} pointerEvents="none" />
      <Pressable
        onPress={alternarMenu}
        style={({ pressed }) => [estilos.botaoSombra, pressed && { transform: [{ scale: 0.94 }] }]}
        accessibilityRole="button"
        accessibilityLabel={menuAberto ? 'Fechar menu de lançamentos' : 'Novo lançamento'}
        accessibilityState={{ expanded: menuAberto }}
      >
        <LinearGradient colors={gradiente} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={estilos.botao}>
          <Animated.View style={{ transform: [{ rotate: rotacao }] }}>
            <Ionicons name="add" size={32} color="#FFFFFF" />
          </Animated.View>
        </LinearGradient>
      </Pressable>
    </View>
  );

  // ───── Opções do menu ─────
  const opcoes: { tipo: TipoLancamento; rotulo: string; descricao: string; icone: NomeIcone; cor: string }[] = [
    { tipo: 'RECEITA', rotulo: 'Nova receita', descricao: 'Dinheiro que entrou', icone: 'arrow-down', cor: Colors.success },
    { tipo: 'DESPESA', rotulo: 'Nova despesa', descricao: 'Dinheiro que saiu', icone: 'arrow-up', cor: Colors.error },
    { tipo: 'INVESTIMENTO', rotulo: 'Novo investimento', descricao: 'Dinheiro aplicado', icone: 'rocket-outline', cor: Colors.primary },
  ];

  return (
    <View style={[estilos.container, { height: distanciaBase + ALTURA_BARRA + SALIENCIA + 8 }]}>
      {/* Pílula com as abas */}
      <View style={[estilos.barra, { bottom: distanciaBase }]}>
        <View style={estilos.grupoAbas}>{state.routes.slice(0, meio).map((r, i) => renderizarAba(r, i))}</View>
        <View style={{ width: LARGURA_ESPACO_CENTRAL }} />
        <View style={estilos.grupoAbas}>
          {state.routes.slice(meio).map((r, i) => renderizarAba(r, i + meio))}
        </View>
      </View>

      {botaoCentral}

      {/* Menu: receita / despesa */}
      <Modal
        visible={menuAberto}
        transparent
        animationType="none"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setMenuAberto(false)}
      >
        <Animated.View style={[StyleSheet.absoluteFill, estilos.fundoMenu, { opacity: animacao }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setMenuAberto(false)}
            accessibilityLabel="Fechar menu"
          />
        </Animated.View>

        <View
          pointerEvents="box-none"
          style={[estilos.opcoes, { bottom: distanciaBase + ALTURA_BARRA + SALIENCIA + 18 }]}
        >
          {opcoes.map((opcao, i) => {
            // A opção de baixo aparece primeiro, a de cima logo depois.
            const ultima = i === opcoes.length - 1;
            const progresso = animacao.interpolate({
              inputRange: ultima ? [0, 0.7] : [0.3, 1],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            });

            return (
              <Animated.View
                key={opcao.tipo}
                style={{
                  opacity: progresso,
                  transform: [
                    { translateY: progresso.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
                    { scale: progresso.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
                  ],
                }}
              >
                <Pressable
                  onPress={() => novoLancamento(opcao.tipo)}
                  style={({ pressed }) => [estilos.opcao, pressed && estilos.opcaoPressionada]}
                  accessibilityRole="button"
                  accessibilityLabel={opcao.rotulo}
                >
                  <View style={[estilos.opcaoIcone, { backgroundColor: comAlfa(opcao.cor, 0.15) }]}>
                    <Ionicons name={opcao.icone} size={20} color={opcao.cor} />
                  </View>
                  <View style={estilos.opcaoTextos}>
                    <Text style={estilos.opcaoRotulo}>{opcao.rotulo}</Text>
                    <Text style={estilos.opcaoDescricao}>{opcao.descricao}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={Colors.textSecondary} />
                </Pressable>
              </Animated.View>
            );
          })}
        </View>

        {botaoCentral}
      </Modal>
    </View>
  );
}

// ============================================================
// MENU LATERAL (COMPUTADOR)
// ============================================================

type PropsMenuLateral = {
  state: BottomTabBarProps['state'];
  descriptors: BottomTabBarProps['descriptors'];
  aoPressionarAba: (rota: BottomTabViewRoute, selecionada: boolean) => void;
  aoLongPressionarAba: (rota: BottomTabViewRoute) => void;
  novoLancamento: (escolha: TipoLancamento) => void;
  gradiente: [string, string];
  escuro: boolean;
};

function MenuLateral({
  state,
  descriptors,
  aoPressionarAba,
  aoLongPressionarAba,
  novoLancamento,
  gradiente,
  escuro,
}: PropsMenuLateral) {
  const { Colors } = useTheme();
  const estilos = useMemo(() => criarEstilosLateral(Colors, escuro), [Colors, escuro]);

  const [opcoesAbertas, setOpcoesAbertas] = useState(false);
  const [emFoco, setEmFoco] = useState<string | null>(null);
  const animacao = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animacao, {
      toValue: opcoesAbertas ? 1 : 0,
      duration: 200,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [animacao, opcoesAbertas]);

  const rotacao = animacao.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '45deg'] });

  const opcoes: { tipo: TipoLancamento; rotulo: string; icone: NomeIcone; cor: string }[] = [
    { tipo: 'RECEITA', rotulo: 'Nova receita', icone: 'arrow-down', cor: Colors.success },
    { tipo: 'DESPESA', rotulo: 'Nova despesa', icone: 'arrow-up', cor: Colors.error },
    { tipo: 'INVESTIMENTO', rotulo: 'Novo investimento', icone: 'rocket-outline', cor: Colors.primary },
  ];

  return (
    <View style={estilos.container}>
      {/* Marca */}
      <View style={estilos.marca}>
        <LinearGradient colors={gradiente} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={estilos.marcaIcone}>
          <Ionicons name="wallet" size={20} color="#FFFFFF" />
        </LinearGradient>
        <View>
          <Text style={estilos.marcaNome}>MyFinances</Text>
          <Text style={estilos.marcaSub}>Finanças pessoais</Text>
        </View>
      </View>

      {/* Novo lançamento */}
      <Pressable
        onPress={() => setOpcoesAbertas((aberto) => !aberto)}
        onHoverIn={() => setEmFoco('novo')}
        onHoverOut={() => setEmFoco(null)}
        style={({ pressed }) => [
          estilos.botaoNovo,
          emFoco === 'novo' && estilos.botaoNovoFoco,
          pressed && { transform: [{ scale: 0.98 }] },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Novo lançamento"
        accessibilityState={{ expanded: opcoesAbertas }}
      >
        <LinearGradient
          colors={gradiente}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View style={{ transform: [{ rotate: rotacao }] }}>
          <Ionicons name="add" size={22} color="#FFFFFF" />
        </Animated.View>
        <Text style={estilos.botaoNovoTexto}>Novo lançamento</Text>
      </Pressable>

      {opcoesAbertas && (
        <Animated.View
          style={[
            estilos.opcoes,
            {
              opacity: animacao,
              transform: [{ translateY: animacao.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }],
            },
          ]}
        >
          {opcoes.map((opcao) => (
            <Pressable
              key={opcao.tipo}
              onPress={() => {
                setOpcoesAbertas(false);
                novoLancamento(opcao.tipo);
              }}
              onHoverIn={() => setEmFoco(opcao.tipo)}
              onHoverOut={() => setEmFoco(null)}
              style={[estilos.opcao, emFoco === opcao.tipo && estilos.itemFoco]}
              accessibilityRole="button"
              accessibilityLabel={opcao.rotulo}
            >
              <View style={[estilos.opcaoIcone, { backgroundColor: comAlfa(opcao.cor, 0.15) }]}>
                <Ionicons name={opcao.icone} size={16} color={opcao.cor} />
              </View>
              <Text style={estilos.opcaoTexto}>{opcao.rotulo}</Text>
            </Pressable>
          ))}
        </Animated.View>
      )}

      {/* Navegação */}
      <Text style={estilos.secao}>MENU</Text>

      <View style={estilos.lista}>
        {state.routes.map((rota, indice) => {
          const { options } = descriptors[rota.key];
          const selecionada = state.index === indice;
          const rotulo = typeof options.title === 'string' ? options.title : rota.name;
          const [iconeAtivo, iconeNormal] = ICONES[rota.name] ?? ['ellipse', 'ellipse-outline'];
          const cor = selecionada ? Colors.primary : Colors.textSecondary;

          return (
            <Pressable
              key={rota.key}
              onPress={() => aoPressionarAba(rota, selecionada)}
              onLongPress={() => aoLongPressionarAba(rota)}
              onHoverIn={() => setEmFoco(rota.key)}
              onHoverOut={() => setEmFoco(null)}
              style={[
                estilos.item,
                emFoco === rota.key && !selecionada && estilos.itemFoco,
                selecionada && estilos.itemAtivo,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: selecionada }}
              accessibilityLabel={rotulo}
            >
              {selecionada && <View style={estilos.indicador} />}
              <Ionicons name={selecionada ? iconeAtivo : iconeNormal} size={20} color={cor} />
              <Text style={[estilos.itemTexto, { color: selecionada ? Colors.primary : Colors.text }]}>
                {rotulo}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function criarEstilosLateral(Colors: ReturnType<typeof useTheme>['Colors'], escuro: boolean) {
  return StyleSheet.create({
    container: {
      width: 256,
      height: '100%',
      paddingTop: 28,
      paddingBottom: 24,
      paddingHorizontal: 18,
      backgroundColor: Colors.surface,
      borderRightWidth: 1,
      borderRightColor: Colors.border,
    },

    /* Marca */
    marca: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 6, marginBottom: 28 },
    marcaIcone: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    marcaNome: { fontFamily: 'PlusJakartaBold', fontSize: 18, color: Colors.text },
    marcaSub: { fontFamily: 'PlusJakartaMedium', fontSize: 12, color: Colors.textSecondary, marginTop: 1 },

    /* Novo lançamento */
    botaoNovo: {
      height: 48,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      borderRadius: 16,
      overflow: 'hidden',
      shadowColor: Colors.primary,
      shadowOpacity: escuro ? 0.45 : 0.25,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
    },
    botaoNovoFoco: { opacity: 0.92 },
    botaoNovoTexto: { fontFamily: 'PlusJakartaBold', fontSize: 14, color: '#FFFFFF' },

    opcoes: {
      marginTop: 8,
      padding: 6,
      gap: 2,
      borderRadius: 16,
      backgroundColor: Colors.background,
      borderWidth: 1,
      borderColor: Colors.border,
    },
    opcao: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 42, paddingHorizontal: 8, borderRadius: 12 },
    opcaoIcone: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    opcaoTexto: { fontFamily: 'PlusJakartaSemiBold', fontSize: 13, color: Colors.text },

    /* Navegação */
    secao: {
      fontFamily: 'PlusJakartaBold',
      fontSize: 11,
      letterSpacing: 1.2,
      color: Colors.textSecondary,
      marginTop: 28,
      marginBottom: 10,
      paddingHorizontal: 12,
    },
    lista: { gap: 4 },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      height: 46,
      paddingHorizontal: 12,
      borderRadius: 14,
    },
    itemFoco: { backgroundColor: comAlfa(Colors.text, escuro ? 0.06 : 0.04) },
    itemAtivo: { backgroundColor: comAlfa(Colors.primary, escuro ? 0.18 : 0.1) },
    indicador: {
      position: 'absolute',
      left: 0,
      top: 11,
      bottom: 11,
      width: 3,
      borderRadius: 2,
      backgroundColor: Colors.primary,
    },
    itemTexto: { fontFamily: 'PlusJakartaSemiBold', fontSize: 14 },
  });
}

// ============================================================
// ESTILOS
// ============================================================

function criarEstilos(Colors: ReturnType<typeof useTheme>['Colors'], escuro: boolean) {
  return StyleSheet.create({
    container: { backgroundColor: Colors.background },

    /* Pílula */
    barra: {
      position: 'absolute',
      left: MARGEM_LATERAL,
      right: MARGEM_LATERAL,
      height: ALTURA_BARRA,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 6,
      borderRadius: RAIO_BARRA,
      backgroundColor: Colors.surface,
      borderWidth: 1,
      borderColor: Colors.border,
      shadowColor: '#000000',
      shadowOpacity: escuro ? 0.45 : 0.1,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
      elevation: 10,
    },
    grupoAbas: { flex: 1, flexDirection: 'row' },

    /* Abas */
    aba: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 6 },
    iconeAba: { width: 40, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    iconeAbaAtivo: { backgroundColor: comAlfa(Colors.primary, escuro ? 0.2 : 0.12) },
    rotuloAba: { fontFamily: 'PlusJakartaMedium', fontSize: 10 },
    rotuloAbaAtivo: { fontFamily: 'PlusJakartaBold' },

    /* Botão central */
    linhaBotao: {
      position: 'absolute',
      left: 0,
      right: 0,
      height: TAMANHO_BOTAO,
      alignItems: 'center',
      justifyContent: 'center',
    },
    halo: {
      position: 'absolute',
      width: TAMANHO_BOTAO + 14,
      height: TAMANHO_BOTAO + 14,
      borderRadius: (TAMANHO_BOTAO + 14) / 2,
      backgroundColor: Colors.background,
      borderWidth: 1,
      borderColor: comAlfa(Colors.primary, 0.35),
    },
    botaoSombra: {
      borderRadius: TAMANHO_BOTAO / 2,
      shadowColor: Colors.primary,
      shadowOpacity: 0.6,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 4 },
      elevation: 12,
    },
    botao: {
      width: TAMANHO_BOTAO,
      height: TAMANHO_BOTAO,
      borderRadius: TAMANHO_BOTAO / 2,
      alignItems: 'center',
      justifyContent: 'center',
    },

    /* Menu */
    fundoMenu: { backgroundColor: escuro ? 'rgba(0,0,0,0.6)' : 'rgba(20,16,40,0.35)' },
    opcoes: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 10 },
    opcao: {
      width: 240,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: 22,
      backgroundColor: Colors.surface,
      borderWidth: 1,
      borderColor: Colors.border,
      shadowColor: '#000000',
      shadowOpacity: escuro ? 0.4 : 0.12,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
      elevation: 8,
    },
    opcaoPressionada: { opacity: 0.85, transform: [{ scale: 0.98 }] },
    opcaoIcone: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    opcaoTextos: { flex: 1 },
    opcaoRotulo: { fontFamily: 'PlusJakartaBold', fontSize: 14, color: Colors.text },
    opcaoDescricao: { fontFamily: 'PlusJakartaMedium', fontSize: 11, color: Colors.textSecondary, marginTop: 1 },
  });
}
