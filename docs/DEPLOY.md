# Deploy do MyFinances (gratuito)

| Parte | Onde | Por quê |
|---|---|---|
| Site (Expo web) | **Vercel** | Grátis, HTTPS automático, deploy a cada `git push` |
| Back-end (3 cópias) + Redis | **Oracle Cloud**, VM *Always Free* (ARM) | Até 4 CPUs e 24 GB de RAM sem custo e sem hibernar |
| Banco PostgreSQL | **Neon** | PostgreSQL gerenciado, só exige SSL na URL |
| E-mails | **Brevo** (API HTTPS) | A nuvem pode bloquear SMTP; a API usa a porta 443 |
| Endereço com HTTPS | **DuckDNS** + **Caddy** (Let's Encrypt) | Subdomínio grátis; o Caddy emite e renova o certificado sozinho |

```
Navegador / app ──HTTPS──▶ https://<seu-subdominio>.duckdns.org  (VM Oracle)
                               Caddy :443 ──▶ backend1 | backend2 | backend3 ──▶ Neon
                                                       └─────────▶ Redis (na VM)
Navegador ──HTTPS──▶ https://<seu-projeto>.vercel.app  (site)
```

Os arquivos de produção ficam em [`deploy/oracle/`](../deploy/oracle): `docker-compose.yml`, `Caddyfile` e `.env.example`.

> Faça na ordem: **Neon → Brevo → DuckDNS → Oracle → Vercel → ajustes finais.** Cada etapa precisa de um dado da anterior.

---

## 1. Banco no Neon

1. Crie a conta em neon.tech e um projeto. Escolha a região **mais próxima da VM da Oracle** (São Paulo, se existir).
2. No painel, em **SQL Editor**, rode **em ordem** o conteúdo de:
   - `back-end/database/postgres/001_estrutura_inicial.sql`
   - `002_tentativas_login.sql`
   - `003_tentativas_codigo.sql`
   - `004_token_login_hash.sql`

   **Não** rode o `000_permissoes.sql`: ele é para o usuário `myfinances_app` do PostgreSQL local.
3. Em **Connect**, copie os dados da conexão e anote:
   - `DB_URL` = `jdbc:postgresql://<host>/<banco>?sslmode=require`
   - `DB_USER` e `DB_PASSWORD`

O Neon gratuito "adormece" o banco depois de alguns minutos sem uso. A primeira consulta depois disso demora um pouco mais (normalmente menos de 1 segundo).

---

## 2. E-mail no Brevo

1. Crie a conta em brevo.com.
2. **Senders, Domains & Dedicated IPs → Senders → Add a sender**: cadastre o e-mail remetente e confirme pelo link que chega nele. Esse será o `EMAIL_REMETENTE`.
3. **SMTP & API → API Keys → Generate**: copie a chave. Esse será o `BREVO_API_KEY`. Ela só aparece uma vez.

O plano gratuito permite cerca de 300 e-mails por dia. Com remetente `@gmail.com`, alguns e-mails podem cair no spam. Um domínio próprio, verificado no Brevo, resolve isso mais tarde.

---

## 3. Subdomínio gratuito (DuckDNS)

1. Entre em duckdns.org (login com Google ou GitHub).
2. Crie um subdomínio, ex.: `myfinances-app`, que vira `myfinances-app.duckdns.org`. Esse será o `DOMINIO`.
3. O campo **current ip** fica para depois: você preenche com o IP público da VM no passo 4.

---

## 4. Back-end na Oracle Cloud

### 4.1 Conta e VM

1. Crie a conta em cloud.oracle.com (Free Trial). Ela pede cartão só para verificação.
   - A **Home Region** não pode ser mudada depois. Escolha **Brazil East (São Paulo)** ou **Brazil Southeast (Vinhedo)**.
2. **Compute → Instances → Create instance**:
   - **Image:** Ubuntu 24.04 (ou 22.04)
   - **Shape:** `VM.Standard.A1.Flex` (Ampere, ARM), com **4 OCPUs e 24 GB**. Esse é o limite do *Always Free*: fica dentro dele e não é cobrado.
   - **SSH keys:** baixe a chave privada gerada e guarde bem.
   - Se aparecer *"Out of capacity"*, tente outro *Availability Domain* ou tente de novo mais tarde. É comum no formato ARM.
3. Anote o **IP público** da VM e coloque-o no DuckDNS (passo 3.3).

> O Free Trial dá créditos por 30 dias. Recursos *Always Free*, como essa VM, continuam depois disso. A Oracle pode recuperar VMs gratuitas que fiquem muito ociosas por semanas. Converter a conta para *Pay As You Go* evita isso, e o uso continua grátis dentro dos limites *Always Free*.

### 4.2 Liberar as portas 80 e 443

São **dois** lugares:

1. **Na Oracle:** *Networking → Virtual Cloud Networks → (sua VCN) → Security Lists → Default → Add Ingress Rules*:
   - Source `0.0.0.0/0`, TCP, porta de destino **80**
   - Source `0.0.0.0/0`, TCP, porta de destino **443**
2. **Dentro da VM:** a imagem Ubuntu da Oracle já vem com firewall (iptables). Conecte por SSH e rode:

   ```bash
   ssh -i chave-privada.key ubuntu@<IP-DA-VM>

   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
   sudo netfilter-persistent save
   ```

### 4.3 Docker e o projeto

```bash
# Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
exit            # saia e entre de novo por SSH para o grupo valer

# Código (repositório privado: use um token do GitHub como senha no clone)
git clone https://github.com/Mrxraes/App-em-desenvolvimento.git myfinances
cd myfinances/deploy/oracle

# Segredos
cp .env.example .env
nano .env       # preencha DOMINIO, DB_*, BREVO_API_KEY, EMAIL_REMETENTE
                # FRONTEND_URL_WEB e CORS_ORIGENS: preencha depois do Vercel (passo 5)

# Sobe tudo (o primeiro build leva alguns minutos)
docker compose up -d --build
docker compose ps        # backends "healthy", caddy "running"
```

### 4.4 Conferir

```bash
curl https://<DOMINIO>/api/categorias        # deve devolver a lista de categorias
curl -I https://<DOMINIO>/actuator/health     # deve dar 404 (bloqueado de propósito)
docker compose logs caddy | grep -i certificate   # certificado emitido
```

Se o certificado não for emitido, confira se o DuckDNS aponta para o IP da VM e se as portas 80 e 443 estão liberadas nos dois lugares.

---

## 5. Site no Vercel

1. Em vercel.com, **Add New → Project** e importe o repositório do GitHub.
2. **Root Directory:** a pasta `mobile`. O `mobile/vercel.json` já define o build (`npx expo export --platform web`) e a pasta de saída (`dist`).
3. **Environment Variables:**
   - `EXPO_PUBLIC_API_URL` = `https://<DOMINIO>` (sem `/api`)
   - `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` = o Client ID web, se for diferente do padrão
4. **Deploy.** Anote o endereço gerado, ex.: `https://myfinances.vercel.app`.

As variáveis `EXPO_PUBLIC_*` entram **no build**. Se mudar alguma, faça um *Redeploy*.

> O plano gratuito (Hobby) do Vercel é para uso não comercial.

---

## 6. Ajustes finais

1. **Na VM**, complete o `.env` com o endereço do Vercel e reinicie os backends:

   ```bash
   FRONTEND_URL_WEB=https://myfinances.vercel.app
   CORS_ORIGENS=https://myfinances.vercel.app
   ```

   ```bash
   docker compose up -d
   ```
2. **No Google Cloud** (credenciais OAuth, Client ID web): em *Origens JavaScript autorizadas*, adicione `https://myfinances.vercel.app`.
3. **Teste completo no site:**
   - Criar uma conta e receber o e-mail de confirmação (Brevo).
   - Confirmar pelo link: deve voltar ao site já logado.
   - Fazer login com o código de 6 dígitos.
   - Lançar uma entrada e um gasto e ver os relatórios.
   - Sair da conta.

---

## Manutenção

| Tarefa | Comando (na VM, em `deploy/oracle`) |
|---|---|
| Atualizar o back-end | `git pull && docker compose up -d --build` |
| Ver logs | `docker compose logs -f backend1` |
| Estado | `docker compose ps` |
| Backup do banco | `docker run --rm postgres:17 pg_dump "<URL do Neon no formato postgresql://...>" > backup.sql` |

O site atualiza sozinho a cada `git push` na `main`.

## Variáveis de produção (resumo)

| Variável | Onde | Exemplo |
|---|---|---|
| `DOMINIO` | VM | `myfinances-app.duckdns.org` |
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | VM | dados do Neon (com `sslmode=require`) |
| `BREVO_API_KEY`, `EMAIL_REMETENTE` | VM | chave e remetente verificado no Brevo |
| `FRONTEND_URL_WEB`, `CORS_ORIGENS` | VM | `https://myfinances.vercel.app` |
| `EXPO_PUBLIC_API_URL` | Vercel | `https://myfinances-app.duckdns.org` |

Na IDE nada muda: sem essas variáveis, o back-end usa o Gmail (SMTP), o banco local e os endereços da rede de casa.
