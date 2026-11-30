import { Stack } from 'expo-router';
import { ThemeProvider } from '@/context/ThemeContext';

export default function RootLayout() {
    return (
        <ThemeProvider>
            <Stack
                screenOptions={{
                    headerShown: false,
                    animation: 'default',
                }}
            >
                <Stack.Screen
                    name="(tabs)"
                    options={{
                        headerShown: false,
                    }}
                />

                <Stack.Screen
                    name="(auth)"
                    options={{
                        headerShown: false,
                    }}
                />

                <Stack.Screen
                    name="(dadosSecurity)"
                    options={{
                        headerShown: false,
                    }}
                />

                <Stack.Screen
                    name="(movimentacoes)"
                    options={{
                        headerShown: false,
                    }}
                />
            </Stack>
        </ThemeProvider>
    );
}