// ============================================================
// ASSISTENTE (consultor financeiro) COMPARTILHADO PELAS ABAS
// ============================================================
// Mantém UMA instância do ChatFinanceiro (o chat que já existe, com as
// mesmas chamadas ao back-end) para ser aberta de qualquer lugar: da barra
// superior no computador ou do botão do consultor no Início.
// A conversa continua a mesma ao fechar e abrir de novo.

import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';

import ChatFinanceiro from '@/components/ChatFinanceiro';
import { usePaleta } from '@/components/design/paleta';
import { API_BASE_URL } from '@/constants/api';
import { useData } from '@/context/DataContext';
import { useSessao } from '@/context/SessaoContext';

type ContextoAssistente = {
  /**
   * Abre o chat. `pagina` identifica a tela para a opção "Sobre esta tela".
   * `dataReferencia` (opcional): mês que a tela está mostrando (ex.: Transações);
   * sem ela, vale a data escolhida no Início.
   */
  abrirAssistente: (pagina: string, dataReferencia?: Date) => void;
};

const AssistenteContext = createContext<ContextoAssistente | null>(null);

export function AssistenteProvider({ children }: { children: ReactNode }) {
  const P = usePaleta();
  const sessao = useSessao();
  const { data } = useData();

  const [visivel, setVisivel] = useState(false);
  const [pagina, setPagina] = useState('inicio');
  const [dataDaTela, setDataDaTela] = useState<Date | null>(null);

  const abrirAssistente = useCallback((novaPagina: string, dataReferencia?: Date) => {
    setPagina(novaPagina);
    setDataDaTela(dataReferencia ?? null);
    setVisivel(true);
  }, []);

  const valor = useMemo(() => ({ abrirAssistente }), [abrirAssistente]);

  const dataGlobal = data instanceof Date && !Number.isNaN(data.getTime()) ? data : new Date();
  const dataReferencia = dataDaTela ?? dataGlobal;

  return (
    <AssistenteContext.Provider value={valor}>
      {children}
      <ChatFinanceiro
        visivel={visivel}
        aoFechar={() => setVisivel(false)}
        P={P}
        apiUrl={API_BASE_URL}
        token={sessao.token ?? undefined}
        dataReferencia={dataReferencia}
        pagina={pagina}
      />
    </AssistenteContext.Provider>
  );
}

export function useAssistente(): ContextoAssistente {
  const contexto = useContext(AssistenteContext);
  if (!contexto) throw new Error('useAssistente precisa estar dentro do AssistenteProvider.');
  return contexto;
}
