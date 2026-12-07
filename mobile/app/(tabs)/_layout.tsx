import React from 'react';
import {
  StyleSheet,
} from 'react-native';

import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import BarraNavegacao from '@/components/BarraNavegacao';
import { useDesktop } from '@/hooks/use-desktop';
import { DataProvider } from '../../context/DataContext';
import { AssistenteProvider } from '@/context/AssistenteContext';
import {
  ThemeProvider,
  useTheme,
} from '@/context/ThemeContext';

// ============================================================
// CONTEÚDO DA NAVEGAÇÃO
// ============================================================

function TabsContent() {
  const { Colors } = useTheme();
  const desktop = useDesktop();

  return (
    <DataProvider>
      <AssistenteProvider>
      <Tabs
        // Barra personalizada: no celular, pílula flutuante embaixo com botão central;
        // no computador, barra superior com o menu e o assistente.
        tabBar={(props) => <BarraNavegacao {...props} />}
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          tabBarPosition: desktop ? 'top' : 'bottom',

          // Cores dos ícones e textos
          tabBarActiveTintColor: Colors.primary,
          tabBarInactiveTintColor: Colors.textSecondary,

          // Aparência da barra inferior
          tabBarStyle: {
            backgroundColor: Colors.surface,
            borderTopColor: Colors.border,
            borderTopWidth: StyleSheet.hairlineWidth,
            elevation: 0,
            shadowOpacity: 0,
          },

          // Aparência dos nomes das abas
          tabBarLabelStyle: {
            fontFamily: 'PlusJakartaMedium',
            fontSize: 10,
          },

          // Fundo das telas
          sceneStyle: {
            backgroundColor: Colors.background,
          },
        }}
      >
        {/* ================================================== */}
        {/* INÍCIO */}
        {/* ================================================== */}

        <Tabs.Screen
          name="index"
          options={{
            title: 'Início',

            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name="home"
                size={size}
                color={String(color ?? Colors.textSecondary)}
              />
            ),
          }}
        />

        {/* ================================================== */}
        {/* TRANSAÇÕES */}
        {/* ================================================== */}

        <Tabs.Screen
          name="Transacoes"
          options={{
            title: 'Transações',

            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name="swap-horizontal-outline"
                size={size}
                color={String(color ?? Colors.textSecondary)}
              />
            ),
          }}
        />

        {/* ================================================== */}
        {/* RELATÓRIOS */}
        {/* ================================================== */}

        <Tabs.Screen
          name="Relatorios"
          options={{
            title: 'Relatórios',

            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name="pie-chart-outline"
                size={size}
                color={String(color ?? Colors.textSecondary)}
              />
            ),
          }}
        />

        {/* ================================================== */}
        {/* CONFIGURAÇÕES */}
        {/* ================================================== */}

        <Tabs.Screen
          name="Configuracoes"
          options={{
            title: 'Configurações',

            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name="settings-outline"
                size={size}
                color={String(color ?? Colors.textSecondary)}
              />
            ),
          }}
        />

      </Tabs>
      </AssistenteProvider>
    </DataProvider>
  );
}

// ============================================================
// LAYOUT PRINCIPAL
// ============================================================

export default function TabLayout() {
  return (
    <ThemeProvider>
      <TabsContent />
    </ThemeProvider>
  );
}