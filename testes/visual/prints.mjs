/* =====================================================================
   Teste visual — PRINTS
   Abre o app web LOCAL no Chrome sem janela, entra com a sessão de teste
   ("visual-token-1", criada pelo preparar.sql) e tira prints de cada tela
   em vários tamanhos e nos 3 temas.

   Uso (com o back-end local e o `npx expo start --web` rodando):
     node testes/visual/prints.mjs [url-do-app] [pasta-de-saida]
   Padrões: http://localhost:8081  e  testes/visual/prints

   Filtros opcionais por variável de ambiente (separe por vírgula):
     TELAS=inicio,transacoes   TEMAS=escuro   TAMANHOS=celular,desktop

   Sem dependências: usa o Chrome instalado e o protocolo DevTools
   (WebSocket nativo do Node 22+).
   ===================================================================== */

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const URL_APP = (process.argv[2] || 'http://localhost:8081').replace(/\/+$/, '');
const SAIDA = process.argv[3] || join('testes', 'visual', 'prints');
const TOKEN = 'visual-token-1';
const PORTA = 9333;

const CHROMES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];

const TELAS = {
  inicio: '/',
  transacoes: '/Transacoes',
  relatorios: '/Relatorios',
  configuracoes: '/Configuracoes',
  login: '/login',
};
const TEMAS = ['claro', 'escuro', 'colorido'];
const TAMANHOS = {
  celular: [360, 740, 2, true],
  celularGrande: [430, 932, 2, true],
  tablet: [768, 1024, 2, true],
  notebook: [1366, 768, 1, false],
  desktop: [1920, 1080, 1, false],
};

const filtro = (nome, todos) => {
  const v = process.env[nome];
  return v ? v.split(',').map((s) => s.trim()).filter((s) => todos.includes(s)) : todos;
};
const telas = filtro('TELAS', Object.keys(TELAS));
const temas = filtro('TEMAS', TEMAS);
const tamanhos = filtro('TAMANHOS', Object.keys(TAMANHOS));

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function abrirChrome() {
  const exe = CHROMES.find(existsSync);
  if (!exe) throw new Error('Chrome/Edge não encontrado.');
  const perfil = mkdtempSync(join(tmpdir(), 'mf-prints-'));
  const proc = spawn(exe, [
    '--headless=new', `--remote-debugging-port=${PORTA}`, `--user-data-dir=${perfil}`,
    '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', 'about:blank',
  ], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try {
      const lista = await (await fetch(`http://127.0.0.1:${PORTA}/json`)).json();
      const pagina = lista.find((p) => p.type === 'page');
      if (pagina) return { proc, perfil, ws: pagina.webSocketDebuggerUrl };
    } catch { /* ainda subindo */ }
    await esperar(200);
  }
  proc.kill();
  throw new Error('Chrome não respondeu.');
}

function conectar(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pendentes = new Map();
    const ouvintes = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pendentes.has(msg.id)) {
        const { ok, erro } = pendentes.get(msg.id);
        pendentes.delete(msg.id);
        msg.error ? erro(new Error(msg.error.message)) : ok(msg.result);
      } else if (msg.method && ouvintes.has(msg.method)) {
        ouvintes.get(msg.method).forEach((f) => f(msg.params));
      }
    };
    ws.onerror = reject;
    ws.onopen = () => resolve({
      enviar: (method, params = {}) => new Promise((ok, erro) => {
        const n = ++id;
        pendentes.set(n, { ok, erro });
        ws.send(JSON.stringify({ id: n, method, params }));
      }),
      sempre: (method, f) => ouvintes.set(method, [...(ouvintes.get(method) || []), f]),
      uma: (method) => new Promise((ok) => {
        const lista = ouvintes.get(method) || [];
        const f = (p) => { ouvintes.set(method, lista.filter((x) => x !== f)); ok(p); };
        ouvintes.set(method, [...lista, f]);
      }),
      fechar: () => ws.close(),
    });
  });
}

async function navegar(cdp, url) {
  const carregou = cdp.uma('Page.loadEventFired');
  await cdp.enviar('Page.navigate', { url });
  await Promise.race([carregou, esperar(15000)]);
  // o app busca dados depois do load: espera a rede acalmar
  await esperar(2500);
}

const { proc, perfil, ws } = await abrirChrome();
const cdp = await conectar(ws);
mkdirSync(SAIDA, { recursive: true });
let total = 0;

try {
  await cdp.enviar('Page.enable');
  // LOG=1: mostra avisos e erros do console do app (sem repetir mensagens iguais)
  if (process.env.LOG) {
    const vistos = new Set();
    await cdp.enviar('Runtime.enable');
    cdp.sempre('Runtime.consoleAPICalled', (p) => {
      if (p.type !== 'warning' && p.type !== 'error') return;
      const texto = p.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 600);
      if (vistos.has(texto)) return;
      vistos.add(texto);
      console.log(`[console.${p.type}] ${texto}`);
    });
  }
  await navegar(cdp, URL_APP + '/');

  for (const tema of temas) {
    for (const tela of telas) {
      const logado = tela !== 'login';
      await cdp.enviar('Runtime.evaluate', {
        expression: `(() => {
          localStorage.setItem('temaAplicativo', ${JSON.stringify(tema)});
          ${logado ? `localStorage.setItem('tokenLogin', ${JSON.stringify(TOKEN)});` : `localStorage.removeItem('tokenLogin');`}
        })()`,
      });
      for (const tam of tamanhos) {
        const [w, h, escala, movel] = TAMANHOS[tam];
        await cdp.enviar('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: escala, mobile: movel });
        await cdp.enviar('Emulation.setTouchEmulationEnabled', { enabled: movel });
        await navegar(cdp, URL_APP + TELAS[tela]);
        const { data } = await cdp.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
        const arquivo = join(SAIDA, `${tela}_${tam}_${tema}.png`);
        writeFileSync(arquivo, Buffer.from(data, 'base64'));
        total++;
        console.log('ok', arquivo);
      }
    }
  }
} finally {
  cdp.fechar();
  proc.kill();
  await esperar(500);
  try { rmSync(perfil, { recursive: true, force: true }); } catch { /* arquivo preso; ignora */ }
}
console.log(`${total} prints em ${SAIDA}`);
