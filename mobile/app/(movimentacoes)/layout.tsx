import { Stack } from 'expo-router';

import { ThemeProvider } from '@/context/ThemeContext';

// =====================================================
// LAYOUT DE MOVIMENTAÇÕES
// =====================================================

export default function MovimentacoesLayout() {

    return (

        <ThemeProvider>

            <Stack
                screenOptions={{
                    headerShown: false,
                    animation: 'fade',
                }}
            >

                <Stack.Screen
                    name="Add"
                    options={{
                        headerShown: false,
                    }}
                />

            </Stack>

        </ThemeProvider>

    );

}