import React from 'react';
import {
  StyleSheet,
  View,
} from 'react-native';

import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { DataProvider } from '../../context/DataContext';
import {
  ThemeProvider,
  useTheme,
} from '@/context/ThemeContext';

// ============================================================
// CONTEÚDO DA NAVEGAÇÃO
// ============================================================

function TabsContent() {
  const { Colors, carregando } = useTheme();

  // Aguarda o carregamento do tema
  if (carregando) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: Colors.background,
        }}
      />
    );
  }

  return (
    <DataProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          animation: 'fade',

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