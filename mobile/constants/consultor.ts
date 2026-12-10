// ============================================================
// PERSONALIZAÇÃO DO CONSULTOR FINANCEIRO
// ============================================================
//
// Personalidade (jeito de falar) e quantidade de emojis do consultor do chat.
// A escolha fica salva na conta (back-end: /api/consultor/preferencias), então
// vale no celular e no computador. Quem nunca escolheu: Parceiro, sem emojis.

export type Personalidade = 'SERIO' | 'MENINAS' | 'PARCEIRO' | 'ESTRATEGISTA';
export type NivelEmojis = 'NENHUM' | 'POUCO' | 'MEDIO' | 'MUITO';

export type PreferenciasConsultor = {
  personalidade: Personalidade;
  emojis: NivelEmojis;
  /** Primeiro nome do cadastro (null se não houver). */
  primeiroNome: string | null;
};

export const PREFERENCIAS_PADRAO: PreferenciasConsultor = {
  personalidade: 'PARCEIRO',
  emojis: 'NENHUM',
  primeiroNome: null,
};

export const PERSONALIDADES: { valor: Personalidade; emoji: string; nome: string; descricao: string }[] = [
  { valor: 'SERIO', emoji: '🎩', nome: 'Consultor Sério', descricao: 'Profissional, direto e objetivo.' },
  { valor: 'MENINAS', emoji: '💅', nome: 'Consultora das Meninas', descricao: 'Descontraída, acolhedora e divertida.' },
  { valor: 'PARCEIRO', emoji: '🤝', nome: 'Consultor Parceiro', descricao: 'Amigável, próximo e motivador.' },
  {
    valor: 'ESTRATEGISTA',
    emoji: '🧠',
    nome: 'Consultor Estrategista',
    descricao: 'Analítico, inteligente e focado em planejamento.',
  },
];

export const NIVEIS_EMOJIS: { valor: NivelEmojis; nome: string; descricao: string }[] = [
  { valor: 'NENHUM', nome: 'Nenhum', descricao: 'Só texto' },
  { valor: 'POUCO', nome: 'Pouco', descricao: '1 ou 2 por resposta' },
  { valor: 'MEDIO', nome: 'Médio', descricao: 'Alguns por resposta' },
  { valor: 'MUITO', nome: 'Muito', descricao: 'À vontade' },
];

const EMOJIS_DA_PERSONALIDADE: Record<Personalidade, [string, string, string]> = {
  SERIO: ['📌', '✅', '📋'],
  MENINAS: ['💅', '💖', '✨'],
  PARCEIRO: ['🤝', '💪', '🚀'],
  ESTRATEGISTA: ['🧠', '📈', '🎯'],
};

/** Quantos emojis de exemplo mostrar em cada nível. */
const QUANTOS: Record<NivelEmojis, number> = { NENHUM: 0, POUCO: 1, MEDIO: 2, MUITO: 3 };

function comEmojis(texto: string, p: PreferenciasConsultor): string {
  const n = QUANTOS[p.emojis];
  return n === 0 ? texto : `${texto} ${EMOJIS_DA_PERSONALIDADE[p.personalidade].slice(0, n).join(' ')}`;
}

/** Mensagem de boas-vindas do chat, no tom escolhido e com o primeiro nome. */
export function saudacaoChat(p: PreferenciasConsultor): string {
  const nome = p.primeiroNome;
  const exemplos = 'como "quanto gastei com mercado?" ou "como monto minha reserva?"';
  switch (p.personalidade) {
    case 'SERIO':
      return comEmojis(
        `${nome ? `Olá, ${nome}.` : 'Olá.'} Sou o seu consultor financeiro. Faça perguntas sobre o seu dinheiro, ${exemplos}, ou escolha um assunto abaixo.`,
        p,
      );
    case 'MENINAS':
      return comEmojis(
        `${nome ? `Oiê, ${nome}!` : 'Oiê!'} Que bom te ver por aqui! Me pergunta o que quiser sobre o seu dinheiro, ${exemplos}, ou escolhe um assunto aqui embaixo.`,
        p,
      );
    case 'ESTRATEGISTA':
      return comEmojis(
        `${nome ? `Olá, ${nome}!` : 'Olá!'} Vamos pensar o seu dinheiro com estratégia: diagnóstico, números e plano. Pergunte, ${exemplos}, ou escolha um assunto abaixo.`,
        p,
      );
    default:
      return comEmojis(
        `${nome ? `E aí, ${nome}!` : 'E aí!'} Bora organizar o seu dinheiro juntos? Pergunte o que quiser, ${exemplos}, ou escolha um assunto abaixo.`,
        p,
      );
  }
}

/** Exemplo curto de resposta, para a pessoa ver o tom antes de salvar. */
export function exemploResposta(p: PreferenciasConsultor): string {
  const nome = p.primeiroNome ?? 'você';
  const vocativo = p.primeiroNome ? `, ${p.primeiroNome}` : '';
  switch (p.personalidade) {
    case 'SERIO':
      return comEmojis(
        `${p.primeiroNome ? `${p.primeiroNome}, os` : 'Os'} seus gastos com lazer estão em 18% da renda, acima da referência de 10%. Recomendo reduzir R$ 300 por mês.`,
        p,
      );
    case 'MENINAS':
      return comEmojis(
        `Amei que ${nome} veio perguntar! O lazer tá pesando um pouquinho (18% da renda), mas nada que um ajuste de R$ 300 por mês não resolva, viu?`,
        p,
      );
    case 'ESTRATEGISTA':
      return comEmojis(
        `Diagnóstico${vocativo}: lazer em 18% da renda (referência: 10%). Plano: cortar R$ 300 por mês e direcionar o valor para a reserva por 6 meses.`,
        p,
      );
    default:
      return comEmojis(
        `Boa${vocativo}! Você já está no caminho. O lazer está em 18% da renda: se baixar R$ 300 por mês, sobra mais para os seus objetivos. Bora?`,
        p,
      );
  }
}

/** Lê a resposta do servidor, caindo no padrão para valores desconhecidos. */
export function lerPreferencias(dados: {
  personalidade?: string | null;
  emojis?: string | null;
  primeiroNome?: string | null;
}): PreferenciasConsultor {
  const personalidade = PERSONALIDADES.some((x) => x.valor === dados.personalidade)
    ? (dados.personalidade as Personalidade)
    : PREFERENCIAS_PADRAO.personalidade;
  const emojis = NIVEIS_EMOJIS.some((x) => x.valor === dados.emojis)
    ? (dados.emojis as NivelEmojis)
    : PREFERENCIAS_PADRAO.emojis;
  return { personalidade, emojis, primeiroNome: dados.primeiroNome || null };
}

type RespostaPreferencias = {
  sucesso?: boolean;
  mensagem?: string | null;
  personalidade?: string | null;
  emojis?: string | null;
  primeiroNome?: string | null;
};

async function postarPreferencias(apiBase: string, caminho: string, corpo: object): Promise<PreferenciasConsultor> {
  const resposta = await fetch(`${apiBase}/api/consultor/preferencias${caminho}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  const dados = (await resposta.json()) as RespostaPreferencias;
  if (dados.sucesso === false) throw new Error(dados.mensagem || 'Não foi possível carregar a personalização.');
  return lerPreferencias(dados);
}

/** apiBase: endereço do back-end SEM o /api (ex.: API_BASE_URL). */
export function buscarPreferencias(apiBase: string, token: string): Promise<PreferenciasConsultor> {
  return postarPreferencias(apiBase, '', { token });
}

export function salvarPreferencias(
  apiBase: string,
  token: string,
  personalidade: Personalidade,
  emojis: NivelEmojis,
): Promise<PreferenciasConsultor> {
  return postarPreferencias(apiBase, '/salvar', { token, personalidade, emojis });
}
