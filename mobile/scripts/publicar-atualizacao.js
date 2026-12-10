/**
 * Publica uma atualização do app (EAS Update) para quem já tem o APK instalado,
 * sem gerar um APK novo. O app baixa sozinho na próxima vez que for aberto.
 *
 * Uso (na pasta mobile):
 *   npm run atualizar -- "o que mudou"
 *
 * Só leva código JavaScript, textos e imagens. Mudança NATIVA (pacote nativo
 * novo, permissão, scheme, ícone, nome do app) precisa de APK novo; nesse caso
 * suba também o "version" do app.json (ex.: 1.0.0 -> 1.1.0), para que APKs
 * antigos não recebam um código que dependa do nativo que eles não têm.
 *
 * O endereço da API vem do perfil "preview" do eas.json, o mesmo usado no
 * build do APK. Ele é passado direto ao comando, então o .env.local (que
 * aponta para o back-end local do computador) não entra na atualização.
 */
const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

// npm run sempre roda na pasta do package.json (mobile)
const pasta = process.cwd();
const eas = JSON.parse(fs.readFileSync(path.join(pasta, 'eas.json'), 'utf8'));
const perfil = eas.build.preview;
const urlApi = perfil.env && perfil.env.EXPO_PUBLIC_API_URL;

if (!urlApi) {
  console.error('EXPO_PUBLIC_API_URL não está no perfil "preview" do eas.json.');
  process.exit(1);
}

const mensagem = process.argv.slice(2).join(' ').trim() || 'Atualização do Saldin';
console.log(`Publicando no canal "${perfil.channel}" com a API ${urlApi}`);

const resultado = spawnSync(
  'npx',
  ['eas-cli', 'update', '--channel', perfil.channel, '--platform', 'android', '--message', JSON.stringify(mensagem), '--non-interactive'],
  { cwd: pasta, stdio: 'inherit', shell: true, env: { ...process.env, EXPO_PUBLIC_API_URL: urlApi } },
);
process.exit(resultado.status ?? 1);
