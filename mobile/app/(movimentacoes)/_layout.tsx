import { Stack } from 'expo-router';

// =====================================================
// LAYOUT DE MOVIMENTAÇÕES
// =====================================================
//
// O tema vem do ThemeProvider do layout raiz (app/_layout.tsx): não crie
// outro aqui, senão esta área teria um tema próprio, fora de sincronia.

export default function MovimentacoesLayout() {

    return (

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

    );

}
