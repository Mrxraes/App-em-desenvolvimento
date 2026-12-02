// ============================================================
// DISPOSITIVO ATUAL (usado no aviso de "login realizado")
// ============================================================
//
// Só usa o que já vem no app (Platform do React Native e expo-constants),
// sem biblioteca nativa nova — não exige gerar um novo build.
//
//   Android -> marca/modelo e versão do Android (Platform.constants)
//   iOS     -> versão do iOS e se é iPhone ou iPad
//   Web     -> navegador e sistema (navigator.userAgent)
//   Todos   -> nome do aparelho dado pelo dono, quando o sistema informa

import { Platform } from 'react-native';
import Constants from 'expo-constants';

export type InfoDispositivo = {
    plataforma: 'android' | 'ios' | 'web' | string;
    sistema: string;
    modelo: string;
    nomeDispositivo: string;
    navegador: string;
};

function texto(valor: unknown): string {
    return typeof valor === 'string' || typeof valor === 'number' ? String(valor).trim() : '';
}

function primeiraMaiuscula(valor: string): string {
    return valor ? valor.charAt(0).toUpperCase() + valor.slice(1) : valor;
}

function navegadorWeb(ua: string): string {
    if (ua.includes('Edg/')) return 'Edge';
    if (ua.includes('OPR/') || ua.includes('Opera')) return 'Opera';
    if (ua.includes('Firefox/')) return 'Firefox';
    if (ua.includes('Chrome/')) return 'Chrome';
    if (ua.includes('Safari/')) return 'Safari';
    return '';
}

function sistemaWeb(ua: string): string {
    if (ua.includes('Windows')) return 'Windows';
    if (ua.includes('Android')) return 'Android';
    if (ua.includes('iPhone') || ua.includes('iPad')) return 'iOS';
    if (ua.includes('Mac OS X')) return 'macOS';
    if (ua.includes('Linux')) return 'Linux';
    return '';
}

export function infoDispositivo(): InfoDispositivo {
    const nomeDispositivo = texto(Constants.deviceName);

    if (Platform.OS === 'web') {
        const ua = typeof navigator !== 'undefined' ? navigator.userAgent ?? '' : '';
        return {
            plataforma: 'web',
            sistema: sistemaWeb(ua),
            modelo: '',
            nomeDispositivo: '',
            navegador: navegadorWeb(ua),
        };
    }

    // Platform.constants muda conforme o sistema; lido de forma defensiva
    const c = (Platform.constants ?? {}) as Record<string, unknown>;

    if (Platform.OS === 'android') {
        const marca = primeiraMaiuscula(texto(c.Brand) || texto(c.Manufacturer));
        const modelo = texto(c.Model);
        const versao = texto(c.Release) || texto(Platform.Version);
        return {
            plataforma: 'android',
            sistema: versao ? `Android ${versao}` : 'Android',
            // Evita "Samsung Samsung SM-..." quando o modelo já traz a marca
            modelo: modelo && marca && !modelo.toLowerCase().startsWith(marca.toLowerCase())
                ? `${marca} ${modelo}`
                : modelo || marca,
            nomeDispositivo,
            navegador: '',
        };
    }

    if (Platform.OS === 'ios') {
        const versao = texto(c.osVersion) || texto(Platform.Version);
        const tipo = texto(c.interfaceIdiom) === 'pad' ? 'iPad' : 'iPhone';
        return {
            plataforma: 'ios',
            sistema: versao ? `iOS ${versao}` : 'iOS',
            modelo: tipo,
            nomeDispositivo,
            navegador: '',
        };
    }

    return { plataforma: Platform.OS, sistema: '', modelo: '', nomeDispositivo, navegador: '' };
}
