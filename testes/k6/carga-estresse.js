// =====================================================================
// MyFinances — teste de CARGA e de ESTRESSE com k6
//
// Cada usuário virtual (VU) imita uma pessoa usando o app:
//   Início → Transações → Relatórios, com pausas entre as telas,
//   e em ~10% das visitas lança um gasto (o que também limpa o cache dela).
//
// Escolha o teste pela variável TIPO:
//   TIPO=carga     → uso normal: sobe até 30 usuários, mantém 3 min (padrão)
//   TIPO=estresse  → sobe em degraus até 400 usuários, para achar o limite
//
// Pré-requisitos: rodar o preparar.sql (cria k6.usuario1..50 com sessões e dados)
// e subir os backends com LIMITE_REQUISICOES_ATIVO=false. Ver README.md desta pasta.
// =====================================================================

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Counter, Rate } from 'k6/metrics';

const BASE = __ENV.BASE_URL || 'http://nginx/api';
const TIPO = (__ENV.TIPO || 'carga').toLowerCase();
const USUARIOS_DE_TESTE = 50;

// Métricas próprias
const erros = new Rate('erros');                 // resposta diferente de 200 ou corpo inválido
const bloqueios429 = new Counter('bloqueios_429'); // se aparecer, o limite de requisições estava ligado

const CENARIOS = {
    carga: {
        executor: 'ramping-vus',
        startVUs: 0,
        stages: [
            { duration: '1m', target: 30 },  // sobe aos poucos
            { duration: '3m', target: 30 },  // uso normal sustentado
            { duration: '30s', target: 0 },  // desce
        ],
        gracefulRampDown: '10s',
    },
    estresse: {
        executor: 'ramping-vus',
        startVUs: 0,
        stages: [
            { duration: '1m', target: 50 },
            { duration: '1m30s', target: 50 },
            { duration: '1m', target: 100 },
            { duration: '1m30s', target: 100 },
            { duration: '1m', target: 200 },
            { duration: '1m30s', target: 200 },
            { duration: '1m', target: 400 },
            { duration: '1m30s', target: 400 },
            { duration: '1m', target: 0 },   // recuperação: o sistema volta ao normal?
        ],
        gracefulRampDown: '10s',
    },
};

export const options = {
    scenarios: { [TIPO]: CENARIOS[TIPO] || CENARIOS.carga },
    // Metas. Na carga, são o critério de aprovação; no estresse, mostram ONDE começa a falhar.
    thresholds: {
        http_req_duration: ['p(95)<500', 'p(99)<1500'],
        erros: ['rate<0.01'],
        bloqueios_429: ['count==0'],
    },
    summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

// Uma meta por endpoint: além de avaliar, faz o k6 mostrar o tempo de cada rota
['getNameUser', 'dadosEntrada', 'dadosSaida', 'quatroMovimentacoes', 'allMovimentacoes',
    'resumoCategorias', 'evolucaoMensal', 'dadosInvestimentoBefore', 'salvarSaida']
    .forEach((rota) => { options.thresholds[`http_req_duration{name:${rota}}`] = ['p(95)<800']; });

const CABECALHOS = { headers: { 'Content-Type': 'application/json' } };

function post(rota, corpo) {
    const resposta = http.post(`${BASE}/${rota}`, JSON.stringify(corpo), {
        ...CABECALHOS,
        tags: { name: rota }, // agrupa as métricas por endpoint no resultado
    });
    registrar(resposta, rota);
    return resposta;
}

function registrar(resposta, rota) {
    if (resposta.status === 429) bloqueios429.add(1);
    const ok = check(resposta, {
        [`${rota}: status 200`]: (r) => r.status === 200,
        [`${rota}: corpo JSON`]: (r) => {
            try { r.json(); return true; } catch (e) { return false; }
        },
    });
    erros.add(!ok);
}

function pausa(min, max) {
    sleep(min + Math.random() * (max - min)); // "tempo de leitura" da pessoa
}

export default function () {
    // Cada VU usa um dos 50 usuários de teste (vários VUs podem dividir o mesmo usuário)
    const n = ((__VU - 1) % USUARIOS_DE_TESTE) + 1;
    const token = `k6-token-${n}`;
    const agora = new Date();
    const dataIso = agora.toISOString();
    const dataLocal = dataIso.slice(0, 19); // formato que a tela de Transações envia

    group('Início', () => {
        // O app dispara estas em paralelo ao abrir a tela
        const respostas = http.batch([
            ['POST', `${BASE}/getNameUser`, JSON.stringify({ token }), { ...CABECALHOS, tags: { name: 'getNameUser' } }],
            ['POST', `${BASE}/dadosEntrada`, JSON.stringify({ token, data: dataIso }), { ...CABECALHOS, tags: { name: 'dadosEntrada' } }],
            ['POST', `${BASE}/dadosSaida`, JSON.stringify({ token, data: dataIso }), { ...CABECALHOS, tags: { name: 'dadosSaida' } }],
            ['POST', `${BASE}/quatroMovimentacoes`, JSON.stringify({ token, data: dataIso }), { ...CABECALHOS, tags: { name: 'quatroMovimentacoes' } }],
        ]);
        ['getNameUser', 'dadosEntrada', 'dadosSaida', 'quatroMovimentacoes']
            .forEach((rota, i) => registrar(respostas[i], rota));
    });
    pausa(1, 3);

    group('Transações', () => {
        post('allMovimentacoes', { token, data: dataLocal });
        post('resumoCategorias', { token, data: dataIso });
    });
    pausa(1, 3);

    group('Relatórios', () => {
        post('evolucaoMensal', { token, data: dataIso });
        post('dadosInvestimentoBefore', { token, data: dataIso });
    });
    pausa(1, 3);

    // ~10% das visitas lançam um gasto (escrita no banco + limpeza do cache do usuário)
    if (Math.random() < 0.1) {
        group('Novo gasto', () => {
            post('salvarSaida', {
                token,
                nome: 'Gasto k6',
                data: dataIso,
                valor: Math.round(Math.random() * 10000) / 100 + 1,
                observacao: '',
                categoria: 'LAZER',
            });
        });
        pausa(1, 2);
    }
}

// Salva o resumo completo em JSON (além do resumo no terminal)
export function handleSummary(dados) {
    const arquivo = `/resultados/resultado-${TIPO}.json`;
    return {
        [arquivo]: JSON.stringify(dados, null, 2),
        stdout: textoResumo(dados),
    };
}

function textoResumo(dados) {
    const m = dados.metrics;
    const d = m.http_req_duration ? m.http_req_duration.values : {};
    const linha = (rotulo, valor) => `  ${rotulo.padEnd(28)} ${valor}\n`;
    const ms = (v) => (v === undefined ? '-' : `${v.toFixed(1)} ms`);
    let s = `\n===== MyFinances — teste de ${TIPO.toUpperCase()} =====\n`;
    s += linha('Requisições', m.http_reqs ? `${m.http_reqs.values.count} (${m.http_reqs.values.rate.toFixed(1)}/s)` : '-');
    s += linha('Usuários virtuais (máx.)', m.vus_max ? m.vus_max.values.max : '-');
    s += linha('Tempo médio', ms(d.avg));
    s += linha('Mediana', ms(d.med));
    s += linha('p95 (95% abaixo de)', ms(d['p(95)']));
    s += linha('p99', ms(d['p(99)']));
    s += linha('Máximo', ms(d.max));
    s += linha('Taxa de erros', m.erros ? `${(m.erros.values.rate * 100).toFixed(2)} %` : '-');
    s += linha('Bloqueios 429', m.bloqueios_429 ? m.bloqueios_429.values.count : 0);
    s += '\nPor endpoint (p95):\n';
    Object.keys(m)
        .filter((k) => k.startsWith('http_req_duration{name:'))
        .sort()
        .forEach((k) => { s += linha(k.slice(23, -1), ms(m[k].values['p(95)'])); });
    s += '\nMetas:\n';
    Object.keys(m).forEach((k) => {
        const t = m[k].thresholds;
        if (t) Object.keys(t).forEach((regra) => { s += linha(`${k} ${regra}`, t[regra].ok ? 'OK' : 'FALHOU'); });
    });
    return s;
}
