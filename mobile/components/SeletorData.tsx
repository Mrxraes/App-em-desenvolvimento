// ============================================================
// SELETOR DE DATA / HORA — celular e web
// ============================================================
//
// O @react-native-community/datetimepicker não existe no navegador
// (lá ele não desenha nada). Por isso, primeiro identificamos a plataforma:
//
// - Celular (Android / iOS) → o DateTimePicker de sempre, sem nenhuma mudança.
// - Web                     → uma janela com o calendário nativo do navegador
//                             (<input type="date"> / <input type="time">).
//
// A interface é a mesma do DateTimePicker: a tela mostra o seletor quando quer
// abrir e recebe `onChange(evento, data)`, com evento.type = 'set' (confirmou)
// ou 'dismissed' (cancelou). Assim as telas não precisam mudar sua lógica.

import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { createElement, useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/context/ThemeContext';

type Props = {
  value: Date;
  mode?: 'date' | 'time';
  onChange: (evento: DateTimePickerEvent, data?: Date) => void;
  maximumDate?: Date;
  minimumDate?: Date;
  // Opções que só fazem sentido no celular (repassadas ao DateTimePicker).
  display?: 'default' | 'spinner' | 'compact' | 'inline' | 'calendar' | 'clock';
  themeVariant?: 'dark' | 'light';
  is24Hour?: boolean;
};

export default function SeletorData(props: Props) {
  if (Platform.OS === 'web') return <SeletorDataWeb {...props} />;

  const { value, mode = 'date', onChange, maximumDate, minimumDate, display, themeVariant, is24Hour } = props;
  return (
    <DateTimePicker
      value={value}
      mode={mode}
      onChange={onChange}
      maximumDate={maximumDate}
      minimumDate={minimumDate}
      display={display}
      themeVariant={themeVariant}
      is24Hour={is24Hour}
    />
  );
}

// ============================================================
// VERSÃO WEB
// ============================================================

const doisDigitos = (n: number) => String(n).padStart(2, '0');

/** Data local no formato do <input type="date">: AAAA-MM-DD. */
function paraTextoData(d: Date): string {
  return `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
}

/** Hora local no formato do <input type="time">: HH:MM. */
function paraTextoHora(d: Date): string {
  return `${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`;
}

/** Junta o texto do input com a data original (mantém a hora ao trocar o dia e vice-versa). */
function deTexto(texto: string, mode: 'date' | 'time', base: Date): Date | null {
  if (mode === 'date') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), base.getHours(), base.getMinutes(), base.getSeconds());
  }
  const m = /^(\d{2}):(\d{2})$/.exec(texto);
  if (!m) return null;
  const d = new Date(base);
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return d;
}

function eventoWeb(type: 'set' | 'dismissed', data?: Date): DateTimePickerEvent {
  return {
    type,
    nativeEvent: { timestamp: (data ?? new Date()).getTime(), utcOffset: -new Date().getTimezoneOffset() },
  } as DateTimePickerEvent;
}

function SeletorDataWeb({ value, mode = 'date', onChange, maximumDate, minimumDate }: Props) {
  const { Colors, tema } = useTheme();
  const escuro = tema === 'escuro';
  const formatar = mode === 'date' ? paraTextoData : paraTextoHora;

  const [texto, setTexto] = useState(formatar(value));
  const entrada = useRef<HTMLInputElement | null>(null);

  // Tenta abrir o calendário do navegador assim que a janela aparece
  // (se o navegador não permitir, o usuário clica no campo).
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        entrada.current?.focus();
        entrada.current?.showPicker?.();
      } catch {
        // Alguns navegadores só abrem com clique direto: tudo bem.
      }
    }, 50);
    return () => clearTimeout(id);
  }, []);

  const dataEscolhida = deTexto(texto, mode, value);
  const foraDoLimite =
    !!dataEscolhida &&
    mode === 'date' &&
    ((maximumDate && paraTextoData(dataEscolhida) > paraTextoData(maximumDate)) ||
      (minimumDate && paraTextoData(dataEscolhida) < paraTextoData(minimumDate)));
  const podeConfirmar = !!dataEscolhida && !foraDoLimite;

  const cancelar = () => onChange(eventoWeb('dismissed'));
  const confirmar = () => {
    if (dataEscolhida && podeConfirmar) onChange(eventoWeb('set', dataEscolhida), dataEscolhida);
  };

  // Campo HTML nativo (só existe na web).
  const campo = createElement('input', {
    ref: entrada,
    type: mode,
    value: texto,
    max: mode === 'date' && maximumDate ? paraTextoData(maximumDate) : undefined,
    min: mode === 'date' && minimumDate ? paraTextoData(minimumDate) : undefined,
    onChange: (e: { target: { value: string } }) => setTexto(e.target.value),
    onKeyDown: (e: { key: string }) => {
      if (e.key === 'Enter') confirmar();
    },
    'aria-label': mode === 'date' ? 'Data' : 'Horário',
    style: {
      width: '100%',
      boxSizing: 'border-box',
      height: 50,
      padding: '0 14px',
      borderRadius: 14,
      border: `1px solid ${Colors.border}`,
      backgroundColor: Colors.background,
      color: Colors.text,
      fontFamily: 'PlusJakartaMedium, system-ui, sans-serif',
      fontSize: 16,
      colorScheme: escuro ? 'dark' : 'light', // calendário do navegador no tema certo
      accentColor: Colors.primary,
      cursor: 'pointer',
    },
  });

  return (
    <Modal visible transparent animationType="fade" onRequestClose={cancelar}>
      <Pressable style={estilos.fundo} onPress={cancelar} accessibilityLabel="Fechar seletor">
        {/* Pressable interno impede que o clique no cartão feche a janela. */}
        <Pressable
          style={[estilos.cartao, { backgroundColor: Colors.surface, borderColor: Colors.border }]}
          onPress={() => {}}
        >
          <Text style={[estilos.titulo, { color: Colors.text }]}>
            {mode === 'date' ? 'Escolha a data' : 'Escolha o horário'}
          </Text>

          {campo}

          {foraDoLimite && (
            <Text style={[estilos.aviso, { color: Colors.error }]}>Escolha uma data até hoje.</Text>
          )}

          <View style={estilos.botoes}>
            <Pressable
              onPress={cancelar}
              style={[estilos.botao, { borderColor: Colors.border }]}
              accessibilityRole="button"
            >
              <Text style={[estilos.botaoTexto, { color: Colors.text }]}>Cancelar</Text>
            </Pressable>
            <Pressable
              onPress={confirmar}
              disabled={!podeConfirmar}
              style={[
                estilos.botao,
                { backgroundColor: Colors.primary, borderColor: Colors.primary },
                !podeConfirmar && { opacity: 0.5 },
              ]}
              accessibilityRole="button"
            >
              <Text style={[estilos.botaoTexto, { color: '#FFFFFF' }]}>Confirmar</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  fundo: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  cartao: {
    width: '100%',
    maxWidth: 360,
    padding: 22,
    gap: 16,
    borderRadius: 24,
    borderWidth: 1,
  },
  titulo: { fontFamily: 'PlusJakartaBold', fontSize: 17 },
  aviso: { fontFamily: 'PlusJakartaMedium', fontSize: 12, marginTop: -6 },
  botoes: { flexDirection: 'row', gap: 10 },
  botao: {
    flex: 1,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1,
  },
  botaoTexto: { fontFamily: 'PlusJakartaSemiBold', fontSize: 14 },
});
