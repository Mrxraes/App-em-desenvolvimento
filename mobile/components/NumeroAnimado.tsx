import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Text, type StyleProp, type TextStyle } from 'react-native';

// ============================================================
// RELÓGIO COMPARTILHADO
// Um único loop (requestAnimationFrame) serve todos os números da tela
// e só existe enquanto algum número estiver animando.
// ============================================================
const DURACAO_MS = 750; // mesma duração do tema de referência
const INTERVALO_MS = 33; // ~30 quadros/s: suficiente para números e bem mais leve que 60

type Assinante = (agora: number) => boolean; // devolve true enquanto ainda estiver animando

const assinantes = new Set<Assinante>();
let rodando = false;
let ultimoQuadro = 0;

function quadro(agora: number) {
  if (agora - ultimoQuadro >= INTERVALO_MS) {
    ultimoQuadro = agora;
    assinantes.forEach((passo) => {
      if (!passo(agora)) assinantes.delete(passo);
    });
  }
  if (assinantes.size > 0) {
    requestAnimationFrame(quadro);
  } else {
    rodando = false;
  }
}

function assinar(passo: Assinante) {
  assinantes.add(passo);
  if (!rodando) {
    rodando = true;
    requestAnimationFrame(quadro);
  }
  return () => {
    assinantes.delete(passo);
  };
}

// Preferência "reduzir movimento" do celular, lida uma única vez
let reduzirMovimento = false;
AccessibilityInfo.isReduceMotionEnabled()
  .then((v) => {
    reduzirMovimento = !!v;
  })
  .catch(() => {});

// ============================================================
// COMPONENTE
// ============================================================
type Props = {
  /** Valor numérico (ou texto numérico) a exibir */
  valor: string | number | null | undefined;
  /** A MESMA função de formatação que a tela já usa (ex.: formatarDinheiro) */
  formatar: (valor: number) => string;
  /** Quando true, mostra `textoOculto` (modo "ocultar valores") sem animar */
  oculto?: boolean;
  textoOculto?: string;
  style?: StyleProp<TextStyle>;
};

// easeOutCubic: começa rápido e desacelera no final
const suavizar = (t: number) => 1 - Math.pow(1 - t, 3);

export default function NumeroAnimado({ valor, formatar, oculto = false, textoOculto = '', style }: Props) {
  const numero = Number(valor ?? 0);
  const alvo = Number.isFinite(numero) ? numero : 0;

  const [exibido, setExibido] = useState(0);
  const atual = useRef(0); // valor exibido no momento (ponto de partida da próxima animação)

  useEffect(() => {
    if (oculto || reduzirMovimento || alvo === atual.current) {
      atual.current = alvo;
      setExibido(alvo);
      return;
    }
    const inicio = atual.current;
    let t0: number | null = null;
    const cancelar = assinar((agora) => {
      if (t0 === null) t0 = agora;
      const p = Math.min(1, (agora - t0) / DURACAO_MS);
      const v = p >= 1 ? alvo : inicio + (alvo - inicio) * suavizar(p);
      atual.current = v;
      setExibido(v);
      return p < 1;
    });
    return cancelar;
  }, [alvo, oculto]);

  // Ao terminar, mostra exatamente o valor final (sem erro de arredondamento)
  const emAnimacao = !oculto && exibido !== alvo;
  const texto = oculto ? textoOculto : formatar(emAnimacao ? exibido : alvo);

  return <Text style={style}>{texto}</Text>;
}
