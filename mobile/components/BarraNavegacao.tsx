// ============================================================
// IMPORTS
// ============================================================

import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { BottomTabBarProps, BottomTabViewRoute } from 'expo-router/build/layouts/Tabs';
import { ComponentProps, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import BotaoAssistente from '@/components/design/BotaoAssistente';
import { usePaleta } from '@/components/design/paleta';
import { ALTURA_BARRA_SUPERIOR, LARGURA_CONTEUDO } from '@/components/design/tokens';
import { useAssistente } from '@/context/AssistenteContext';
import { useTheme, type Tema } from '@/context/ThemeContext';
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
  const [animacao] = useState(() => new Animated.Value(0));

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

  // ───── Computador: barra superior com o menu e o assistente ─────
  if (desktop) {
    return (
      <BarraSuperior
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
// BARRA SUPERIOR (COMPUTADOR)
// ============================================================

/** Página que o chat recebe para cada aba (para "Sobre esta tela"). */
const PAGINA_DA_ROTA: Record<string, string> = {
  index: 'inicio',
  Transacoes: 'transacoes',
  Relatorios: 'relatorios',
  Configuracoes: 'configuracoes',
};

const ORDEM_TEMAS: Tema[] = ['claro', 'escuro', 'colorido'];
const INFO_TEMA: Record<Tema, { nome: string; icone: NomeIcone }> = {
  claro: { nome: 'claro', icone: 'sunny-outline' },
  escuro: { nome: 'escuro', icone: 'moon-outline' },
  colorido: { nome: 'colorido', icone: 'color-palette-outline' },
};

type PropsBarraSuperior = {
  state: BottomTabBarProps['state'];
  descriptors: BottomTabBarProps['descriptors'];
  aoPressionarAba: (rota: BottomTabViewRoute, selecionada: boolean) => void;
  aoLongPressionarAba: (rota: BottomTabViewRoute) => void;
  novoLancamento: (escolha: TipoLancamento) => void;
  gradiente: [string, string];
  escuro: boolean;
};

function BarraSuperior({
  state,
  descriptors,
  aoPressionarAba,
  aoLongPressionarAba,
  novoLancamento,
  gradiente,
  escuro,
}: PropsBarraSuperior) {
  const { Colors, tema, setTema } = useTheme();
  const P = usePaleta();
  const { abrirAssistente } = useAssistente();
  const estilos = useMemo(() => criarEstilosSuperior(Colors, escuro), [Colors, escuro]);

  const [opcoesAbertas, setOpcoesAbertas] = useState(false);
  const [emFoco, setEmFoco] = useState<string | null>(null);

  // ───── Destaque que desliza até a aba selecionada ─────
  const [posicoes, setPosicoes] = useState<Record<string, { x: number; largura: number }>>({});
  const [destaqueX] = useState(() => new Animated.Value(0));
  const [destaqueLargura] = useState(() => new Animated.Value(0));
  const [destaquePronto, setDestaquePronto] = useState(false);
  const rotaAtual = state.routes[state.index];
  const posicaoAtual = rotaAtual ? posicoes[rotaAtual.key] : undefined;

  // A primeira posição é definida na medição da aba (onLayout); depois, só anima.
  useEffect(() => {
    if (!posicaoAtual || !destaquePronto) return;
    const config = { duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false };
    Animated.parallel([
      Animated.timing(destaqueX, { toValue: posicaoAtual.x, ...config }),
      Animated.timing(destaqueLargura, { toValue: posicaoAtual.largura, ...config }),
    ]).start();
  }, [posicaoAtual, destaquePronto, destaqueX, destaqueLargura]);

  const pagina = PAGINA_DA_ROTA[rotaAtual?.name ?? 'index'] ?? 'inicio';

  const proximoTema = ORDEM_TEMAS[(ORDEM_TEMAS.indexOf(tema) + 1) % ORDEM_TEMAS.length];

  const opcoes: { tipo: TipoLancamento; rotulo: string; descricao: string; icone: NomeIcone; cor: string }[] = [
    { tipo: 'RECEITA', rotulo: 'Nova receita', descricao: 'Dinheiro que entrou', icone: 'arrow-down', cor: Colors.success },
    { tipo: 'DESPESA', rotulo: 'Nova despesa', descricao: 'Dinheiro que saiu', icone: 'arrow-up', cor: Colors.error },
    { tipo: 'INVESTIMENTO', rotulo: 'Novo investimento', descricao: 'Dinheiro aplicado', icone: 'rocket-outline', cor: Colors.primary },
  ];

  const indiceInicio = state.routes.findIndex((r) => r.name === 'index');

  return (
    <View style={estilos.container}>
      <View style={estilos.conteudo}>
        {/* Marca (volta ao Início) */}
        <Pressable
          onPress={() => {
            const rota = state.routes[indiceInicio];
            if (rota) aoPressionarAba(rota, state.index === indiceInicio);
          }}
          style={estilos.marca}
          accessibilityRole="button"
          accessibilityLabel="MyFinances, ir para o Início"
        >
          <LinearGradient colors={gradiente} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={estilos.marcaIcone}>
            <Ionicons name="wallet" size={18} color="#FFFFFF" />
          </LinearGradient>
          <Text style={estilos.marcaNome}>MyFinances</Text>
        </Pressable>

        {/* Abas */}
        <View style={estilos.abas} accessibilityRole="tablist">
          {destaquePronto && (
            <Animated.View
              pointerEvents="none"
              style={[estilos.destaque, { left: destaqueX, width: destaqueLargura }]}
            />
          )}
          {state.routes.map((rota, indice) => {
            const { options } = descriptors[rota.key];
            const selecionada = state.index === indice;
            const rotulo = typeof options.title === 'string' ? options.title : rota.name;
            const [iconeAtivo, iconeNormal] = ICONES[rota.name] ?? ['ellipse', 'ellipse-outline'];
            const cor = selecionada ? Colors.primary : emFoco === rota.key ? Colors.text : Colors.textSecondary;

            return (
              <Pressable
                key={rota.key}
                onLayout={(e) => {
                  const { x, width } = e.nativeEvent.layout;
                  if (selecionada && !destaquePronto) {
                    destaqueX.setValue(x);
                    destaqueLargura.setValue(width);
                    setDestaquePronto(true);
                  }
                  setPosicoes((atual) =>
                    atual[rota.key]?.x === x && atual[rota.key]?.largura === width
                      ? atual
                      : { ...atual, [rota.key]: { x, largura: width } },
                  );
                }}
                onPress={() => aoPressionarAba(rota, selecionada)}
                onLongPress={() => aoLongPressionarAba(rota)}
                onHoverIn={() => setEmFoco(rota.key)}
                onHoverOut={() => setEmFoco(null)}
                style={estilos.aba}
                accessibilityRole="tab"
                accessibilityState={{ selected: selecionada }}
                accessibilityLabel={rotulo}
              >
                <Ionicons name={selecionada ? iconeAtivo : iconeNormal} size={18} color={cor} />
                <Text style={[estilos.abaTexto, { color: cor }, selecionada && estilos.abaTextoAtivo]}>{rotulo}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Assistente (consultor financeiro) */}
        <View style={estilos.areaAssistente}>
          <BotaoAssistente P={P} pagina={pagina} onPress={() => abrirAssistente(pagina)} maxWidth={420} compacto />
        </View>

        {/* Tema */}
        <Pressable
          onPress={() => setTema(proximoTema).catch(() => {})}
          onHoverIn={() => setEmFoco('tema')}
          onHoverOut={() => setEmFoco(null)}
          style={[estilos.botaoIcone, emFoco === 'tema' && estilos.botaoIconeFoco]}
          accessibilityRole="button"
          accessibilityLabel={`Tema ${INFO_TEMA[tema].nome}. Trocar para o tema ${INFO_TEMA[proximoTema].nome}`}
        >
          <Ionicons name={INFO_TEMA[tema].icone} size={19} color={Colors.text} />
        </Pressable>

        {/* Novo lançamento */}
        <Pressable
          onPress={() => setOpcoesAbertas(true)}
          onHoverIn={() => setEmFoco('novo')}
          onHoverOut={() => setEmFoco(null)}
          style={({ pressed }) => [
            estilos.botaoNovo,
            emFoco === 'novo' && { opacity: 0.92 },
            pressed && { transform: [{ scale: 0.98 }] },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Novo lançamento"
          accessibilityState={{ expanded: opcoesAbertas }}
        >
          <LinearGradient colors={gradiente} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={estilos.botaoNovoTexto}>Novo lançamento</Text>
        </Pressable>
      </View>

      {/* Opções do novo lançamento */}
      <Modal visible={opcoesAbertas} transparent animationType="fade" onRequestClose={() => setOpcoesAbertas(false)}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpcoesAbertas(false)} accessibilityLabel="Fechar opções" />
        <View pointerEvents="box-none" style={estilos.opcoesAncora}>
          <View style={estilos.opcoes}>
            {opcoes.map((opcao) => (
              <Pressable
                key={opcao.tipo}
                onPress={() => {
                  setOpcoesAbertas(false);
                  novoLancamento(opcao.tipo);
                }}
                onHoverIn={() => setEmFoco(opcao.tipo)}
                onHoverOut={() => setEmFoco(null)}
                style={[estilos.opcao, emFoco === opcao.tipo && estilos.opcaoFoco]}
                accessibilityRole="button"
                accessibilityLabel={opcao.rotulo}
              >
                <View style={[estilos.opcaoIcone, { backgroundColor: comAlfa(opcao.cor, 0.15) }]}>
                  <Ionicons name={opcao.icone} size={17} color={opcao.cor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={estilos.opcaoTexto}>{opcao.rotulo}</Text>
                  <Text style={estilos.opcaoDescricao}>{opcao.descricao}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function criarEstilosSuperior(Colors: ReturnType<typeof useTheme>['Colors'], escuro: boolean) {
  return StyleSheet.create({
    container: {
      height: ALTURA_BARRA_SUPERIOR,
      backgroundColor: escuro ? comAlfa(Colors.surface, 0.92) : Colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: Colors.border,
      zIndex: 10,
    },
    conteudo: {
      flex: 1,
      width: '100%',
      maxWidth: LARGURA_CONTEUDO.desktop + 48,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingHorizontal: 24,
    },

    /* Marca */
    marca: { flexDirection: 'row', alignItems: 'center', gap: 10, marginRight: 6 },
    marcaIcone: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    marcaNome: { fontFamily: 'PlusJakartaBold', fontSize: 17, color: Colors.text, letterSpacing: -0.3 },

    /* Abas */
    abas: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 4,
      borderRadius: 14,
      backgroundColor: comAlfa(Colors.text, escuro ? 0.05 : 0.04),
    },
    destaque: {
      position: 'absolute',
      top: 4,
      bottom: 4,
      borderRadius: 10,
      backgroundColor: escuro ? comAlfa(Colors.primary, 0.2) : Colors.surface,
      borderWidth: 1,
      borderColor: escuro ? comAlfa(Colors.primary, 0.35) : Colors.border,
    },
    aba: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 38, paddingHorizontal: 13, borderRadius: 10 },
    abaTexto: { fontFamily: 'PlusJakartaSemiBold', fontSize: 13.5 },
    abaTextoAtivo: { fontFamily: 'PlusJakartaBold' },

    /* Assistente */
    areaAssistente: { flex: 1, minWidth: 180, alignItems: 'flex-end' },

    /* Botões */
    botaoIcone: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: Colors.border,
    },
    botaoIconeFoco: { backgroundColor: comAlfa(Colors.text, escuro ? 0.06 : 0.04) },
    botaoNovo: {
      height: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingLeft: 14,
      paddingRight: 18,
      borderRadius: 22,
      overflow: 'hidden',
      shadowColor: Colors.primary,
      shadowOpacity: escuro ? 0.45 : 0.25,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
    },
    botaoNovoTexto: { fontFamily: 'PlusJakartaBold', fontSize: 13.5, color: '#FFFFFF' },

    /* Opções */
    opcoesAncora: {
      position: 'absolute',
      top: ALTURA_BARRA_SUPERIOR - 6,
      left: 0,
      right: 0,
      alignItems: 'flex-end',
      width: '100%',
      maxWidth: LARGURA_CONTEUDO.desktop + 48,
      alignSelf: 'center',
      paddingHorizontal: 24,
    },
    opcoes: {
      width: 260,
      padding: 6,
      gap: 2,
      borderRadius: 18,
      backgroundColor: Colors.surface,
      borderWidth: 1,
      borderColor: Colors.border,
      shadowColor: '#000000',
      shadowOpacity: escuro ? 0.5 : 0.14,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
    },
    opcao: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 10, borderRadius: 12 },
    opcaoFoco: { backgroundColor: comAlfa(Colors.text, escuro ? 0.06 : 0.04) },
    opcaoIcone: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
    opcaoTexto: { fontFamily: 'PlusJakartaBold', fontSize: 13.5, color: Colors.text },
    opcaoDescricao: { fontFamily: 'PlusJakartaMedium', fontSize: 11.5, color: Colors.textSecondary, marginTop: 1 },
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