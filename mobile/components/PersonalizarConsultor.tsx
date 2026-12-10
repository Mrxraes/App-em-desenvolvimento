// ============================================================
// PERSONALIZAR SEU CONSULTOR
// ============================================================
//
// Escolha da personalidade e da quantidade de emojis do consultor financeiro.
// O mesmo conteúdo aparece em dois lugares:
//   • Configurações → "Personalizar seu consultor" (tela própria);
//   • Chat → engrenagem no topo (painel dentro do próprio chat).

import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { comAlfa, luminanciaRelativa } from '@/components/design/paleta';
import { FONTE } from '@/components/design/tokens';
import type { PaletaChat } from '@/components/ChatFinanceiro';
import {
  buscarPreferencias,
  exemploResposta,
  NIVEIS_EMOJIS,
  PERSONALIDADES,
  PREFERENCIAS_PADRAO,
  salvarPreferencias,
  type NivelEmojis,
  type Personalidade,
  type PreferenciasConsultor,
} from '@/constants/consultor';

type Props = {
  P: PaletaChat;
  /** Endereço do back-end SEM o /api. */
  apiUrl: string;
  token: string | null | undefined;
  /** Chamado depois de salvar (o chat atualiza a saudação e volta para a conversa). */
  aoSalvar?: (preferencias: PreferenciasConsultor) => void;
};

export default function PersonalizarConsultor({ P, apiUrl, token, aoSalvar }: Props) {
  const estilos = useMemo(() => criarEstilos(P), [P]);
  const corDestaque = P.colorido ? P.cores.violet : P.primaria;
  const textoNoDestaque = luminanciaRelativa(corDestaque) > 0.5 ? '#111111' : '#FFFFFF';

  const [salvas, setSalvas] = useState<PreferenciasConsultor | null>(null);
  const [personalidade, setPersonalidade] = useState<Personalidade>(PREFERENCIAS_PADRAO.personalidade);
  const [emojis, setEmojis] = useState<NivelEmojis>(PREFERENCIAS_PADRAO.emojis);
  // Sem sessão não há o que carregar
  const [carregando, setCarregando] = useState(!!token);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  const ativo = useRef(true);

  useEffect(() => {
    ativo.current = true;
    if (!token) return;
    buscarPreferencias(apiUrl, token)
      .then((p) => {
        if (!ativo.current) return;
        setSalvas(p);
        setPersonalidade(p.personalidade);
        setEmojis(p.emojis);
      })
      .catch((erro) => {
        console.error('Erro ao carregar a personalização do consultor:', erro);
        if (ativo.current) setAviso({ tipo: 'erro', texto: 'Não foi possível carregar a sua escolha. Verifique sua conexão.' });
      })
      .finally(() => {
        if (ativo.current) setCarregando(false);
      });
    return () => {
      ativo.current = false;
    };
  }, [apiUrl, token]);

  const alterou = !salvas || salvas.personalidade !== personalidade || salvas.emojis !== emojis;
  const previa: PreferenciasConsultor = { personalidade, emojis, primeiroNome: salvas?.primeiroNome ?? null };

  const salvar = async () => {
    if (!token || salvando) return;
    setSalvando(true);
    setAviso(null);
    try {
      const novas = await salvarPreferencias(apiUrl, token, personalidade, emojis);
      if (!ativo.current) return;
      setSalvas(novas);
      setAviso({ tipo: 'ok', texto: 'Pronto! O consultor já fala do seu jeito.' });
      aoSalvar?.(novas);
    } catch (erro) {
      console.error('Erro ao salvar a personalização do consultor:', erro);
      if (ativo.current) setAviso({ tipo: 'erro', texto: 'Não foi possível salvar. Tente novamente.' });
    } finally {
      if (ativo.current) setSalvando(false);
    }
  };

  if (carregando) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator color={corDestaque} />
      </View>
    );
  }

  return (
    <ScrollView style={estilos.rolagem} contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
      {/* ───── PERSONALIDADE ───── */}
      <Text style={estilos.tituloSecao}>Personalidade</Text>
      <Text style={estilos.ajuda}>Escolha o jeito que o consultor conversa com você.</Text>
      <View style={estilos.grade}>
        {PERSONALIDADES.map((item) => {
          const escolhido = item.valor === personalidade;
          return (
            <Pressable
              key={item.valor}
              onPress={() => setPersonalidade(item.valor)}
              style={({ pressed }) => [
                estilos.cartao,
                escolhido && { borderColor: corDestaque, backgroundColor: comAlfa(corDestaque, P.escuro ? 0.16 : 0.08) },
                pressed && estilos.pressionado,
              ]}
              accessibilityRole="radio"
              accessibilityState={{ selected: escolhido }}
              accessibilityLabel={`${item.nome}: ${item.descricao}`}
            >
              <Text style={estilos.emojiCartao}>{item.emoji}</Text>
              <View style={estilos.textosCartao}>
                <Text style={estilos.nomeCartao}>{item.nome}</Text>
                <Text style={estilos.descricaoCartao}>{item.descricao}</Text>
              </View>
              <View style={[estilos.marcador, escolhido && { borderColor: corDestaque }]}>
                {escolhido && <View style={[estilos.marcadorPonto, { backgroundColor: corDestaque }]} />}
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* ───── EMOJIS ───── */}
      <Text style={[estilos.tituloSecao, estilos.espacoSecao]}>Usar emojis</Text>
      <Text style={estilos.ajuda}>Quantos emojis o consultor pode usar nas respostas.</Text>
      <View style={estilos.pilulas}>
        {NIVEIS_EMOJIS.map((item) => {
          const escolhido = item.valor === emojis;
          return (
            <Pressable
              key={item.valor}
              onPress={() => setEmojis(item.valor)}
              style={({ pressed }) => [
                estilos.pilula,
                escolhido && { borderColor: corDestaque, backgroundColor: corDestaque },
                pressed && estilos.pressionado,
              ]}
              accessibilityRole="radio"
              accessibilityState={{ selected: escolhido }}
              accessibilityLabel={`Emojis: ${item.nome}, ${item.descricao}`}
            >
              <Text style={[estilos.nomePilula, escolhido && { color: textoNoDestaque }]}>{item.nome}</Text>
              <Text style={[estilos.descricaoPilula, escolhido && { color: comAlfa(textoNoDestaque, 0.85) }]}>
                {item.descricao}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* ───── PRÉVIA ───── */}
      <Text style={[estilos.tituloSecao, estilos.espacoSecao]}>Como ele vai falar</Text>
      <View style={estilos.previa}>
        <Text style={estilos.textoPrevia}>{exemploResposta(previa)}</Text>
      </View>

      {aviso && (
        <Text style={[estilos.aviso, { color: aviso.tipo === 'ok' ? corDestaque : P.vermelho }]} accessibilityLiveRegion="polite">
          {aviso.texto}
        </Text>
      )}

      <Pressable
        onPress={salvar}
        disabled={!alterou || salvando || !token}
        style={({ pressed }) => [
          estilos.botaoSalvar,
          { backgroundColor: corDestaque },
          (!alterou || salvando || !token) && estilos.desativado,
          pressed && estilos.pressionado,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Salvar personalização do consultor"
      >
        {salvando ? (
          <ActivityIndicator color={textoNoDestaque} />
        ) : (
          <Text style={[estilos.textoBotao, { color: textoNoDestaque }]}>{alterou ? 'Salvar' : 'Salvo'}</Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

function criarEstilos(P: PaletaChat) {
  return StyleSheet.create({
    rolagem: { flex: 1 },
    conteudo: { padding: 20, paddingBottom: 40, gap: 10 },
    centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
    tituloSecao: { fontFamily: FONTE.negrito, fontSize: 16, color: P.texto },
    espacoSecao: { marginTop: 14 },
    ajuda: { fontFamily: FONTE.regular, fontSize: 13, color: P.textoSuave, marginBottom: 4 },
    // Cartões: 2 por linha quando há espaço, 1 por linha em telas estreitas
    grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    cartao: {
      flexGrow: 1,
      flexBasis: 260,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 14,
      borderRadius: 18,
      borderWidth: 1.5,
      borderColor: P.cartaoBorda,
      backgroundColor: P.cartaoFundo,
    },
    emojiCartao: { fontSize: 28 },
    textosCartao: { flex: 1, gap: 2 },
    nomeCartao: { fontFamily: FONTE.semi, fontSize: 15, color: P.texto },
    descricaoCartao: { fontFamily: FONTE.regular, fontSize: 13, color: P.textoSuave },
    marcador: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: P.cartaoBorda,
      alignItems: 'center',
      justifyContent: 'center',
    },
    marcadorPonto: { width: 10, height: 10, borderRadius: 5 },
    pilulas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    pilula: {
      flexGrow: 1,
      flexBasis: 120,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: P.cartaoBorda,
      backgroundColor: P.cartaoFundo,
      alignItems: 'center',
    },
    nomePilula: { fontFamily: FONTE.semi, fontSize: 14, color: P.texto },
    descricaoPilula: { fontFamily: FONTE.regular, fontSize: 11, color: P.textoSuave, textAlign: 'center' },
    previa: {
      padding: 16,
      borderRadius: 20,
      borderTopLeftRadius: 6,
      backgroundColor: P.cartaoFundo,
      borderWidth: 1,
      borderColor: P.cartaoBorda,
    },
    textoPrevia: { fontFamily: FONTE.regular, fontSize: 14, lineHeight: 21, color: P.texto },
    aviso: { fontFamily: FONTE.semi, fontSize: 13, textAlign: 'center', marginTop: 6 },
    botaoSalvar: {
      marginTop: 10,
      height: 52,
      borderRadius: 26,
      alignItems: 'center',
      justifyContent: 'center',
    },
    textoBotao: { fontFamily: FONTE.negrito, fontSize: 15 },
    desativado: { opacity: 0.5 },
    pressionado: { opacity: 0.8 },
  });
}
