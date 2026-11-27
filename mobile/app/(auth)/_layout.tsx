import { Stack } from 'expo-router';
import { ThemeProvider } from '@/context/ThemeContext'

export default function AuthLayout() {

    return (
        
        <ThemeProvider>
            <Stack
                screenOptions={{
                    headerShown: false,
                }}
            >
                <Stack.Screen name="login" />
                <Stack.Screen name="redefinir-senha" />
                <Stack.Screen name="solicitarRedefinicao" />
                <Stack.Screen name="verificacaoUser" />
                <Stack.Screen name="cadastro" />
            </Stack>
        </ThemeProvider>

    );

}