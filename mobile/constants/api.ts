// ============================================================
// ENDEREÇO DA API (único lugar do app)
// ============================================================
//
// COMO MUDAR O ENDEREÇO DO SERVIDOR — escolha UMA das opções (não precisa das duas):
//
// 1) Recomendado: crie o arquivo mobile/.env.local (copie o mobile/.env.example)
//    com a linha abaixo e reinicie o `npx expo start`:
//
//      EXPO_PUBLIC_API_URL=http://192.168.15.6:8080
//
//    O .env.local não vai para o GitHub, então cada máquina pode ter o seu.
//
// 2) Ou altere o PADRAO abaixo. Ele só é usado quando EXPO_PUBLIC_API_URL não existe;
//    se o .env.local estiver definido, ele tem prioridade e o PADRAO é ignorado.

const PADRAO = 'http://192.168.15.6:8080';

/** Endereço do servidor, sem "/api" e sem barra no fim. Ex.: http://192.168.15.6:8080 */
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || PADRAO).replace(/\/+$/, '');

/** Prefixo dos endpoints. Ex.: `${API_URL}/login` → http://192.168.15.6:8080/api/login */
export const API_URL = `${API_BASE_URL}/api`;
