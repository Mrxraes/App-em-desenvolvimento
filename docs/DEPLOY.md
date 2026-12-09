# Deploy do Saldin (gratuito)

| Parte | Onde | Por quê |
|---|---|---|
| Site (Expo web) | **Vercel** | Grátis, HTTPS automático, deploy a cada `git push` |
| Back-end | **Render** (plano grátis, Docker) | Grátis, sem cartão, HTTPS e endereço `onrender.com` prontos |
| Redis | **Render Key Value** (grátis) | Na rede interna da Render, ao lado do back-end |
| Banco PostgreSQL | **Neon** | PostgreSQL gerenciado, só exige SSL na URL |
| E-mails | **Brevo** (API HTTPS) | A Render bloqueia SMTP no plano grátis; a API usa a porta 443 |

```
Navegador / app ──HTTPS──▶ https://<servico>.onrender.com  (Render, Virginia/EUA)
                               back-end ──▶ Neon (AWS US East, mesma região)
                                   └──────▶ Key Value (Redis, rede interna)
Navegador ──HTTPS──▶ https://<seu-projeto>.vercel.app  (site)
```

A configuração da Render fica em [`render.yaml`](../render.yaml), na raiz do repositório (*Blueprint*). Não há Nginx nem Caddy em produção: o proxy da própria Render faz o HTTPS.

> Faça na ordem: **Neon → Brevo → Render → Vercel → ajustes finais.** Cada etapa precisa de um dado da anterior.

### Limites do plano grátis da Render e como o projeto lida com eles

| Limite | Solução no projeto |
|---|---|
| **512 MB de RAM e 0,1 CPU** | Memória do Java limitada no `render.yaml` (heap 256 MB, 30 threads). Testado localmente com esses limites: ver abaixo. |
| **Dorme após 15 min sem acesso**, e acordar leva minutos | **Keep-alive**: o próprio back-end chama `GET /api/ping` pela URL pública a cada 10 min (`KeepAliveService`). |
| **750 horas por mês** por conta | Um serviço ligado 24 h gasta ~744 h: cabe, mas é **um serviço só** por conta. |
| **SMTP bloqueado** (portas 25, 465, 587) | E-mail pela API do Brevo (`EMAIL_PROVEDOR=brevo`). |
| **Key Value grátis**: 25 MB, sem disco | Só guarda cache e contadores de limite; se zerar, nada se perde. |

**Testado localmente com os limites da Render** (512 MB e 0,1 CPU): o back-end subiu em ~2 min, usou ~260 MB dos 512 MB e, já aquecido, respondeu ao `/api/ping` em ~50 ms. A primeira consulta ao banco depois da subida levou ~7 s; as seguintes, menos de 1 s.

---

## 1. Banco no Neon

1. Crie a conta em neon.tech e um projeto. A região precisa ficar **perto do back-end**: escolha **AWS US East (N. Virginia)**, que fica ao lado da região `virginia` da Render.

   > **Região importa.** Cada tela faz várias consultas ao banco, uma depois da outra. Com o back-end nos EUA e o banco em São Paulo, cada consulta atravessa o continente (~120 ms ida e volta), e uma tela pode levar meio segundo ou mais. Se você já criou o projeto em outra região, crie um novo nos EUA e rode os scripts de novo: o banco ainda está vazio, então não se perde nada.
2. No painel, em **SQL Editor**, rode **em ordem** o conteúdo de:
   - `back-end/database/postgres/001_estrutura_inicial.sql`
   - `002_tentativas_login.sql`
   - `003_tentativas_codigo.sql`
   - `004_token_login_hash.sql`

   **Não** rode o `000_permissoes.sql`: ele é para o usuário `myfinances_app` do PostgreSQL local.
3. Em **Connect**, copie os dados da conexão e anote:
   - `DB_URL` = `jdbc:postgresql://<host>/<banco>?sslmode=require`
   - `DB_USER` e `DB_PASSWORD`

O Neon gratuito "adormece" o banco depois de alguns minutos sem uso. A primeira consulta depois disso demora um pouco mais (normalmente menos de 1 segundo). O keep-alive **não** acorda o banco: o `/api/ping` não faz consulta nenhuma, para não gastar as horas grátis do Neon.

---

## 2. E-mail no Brevo

1. Crie a conta em brevo.com.
2. **Senders, Domains & Dedicated IPs → Senders → Add a sender**: cadastre o e-mail remetente e confirme pelo link que chega nele. Esse será o `EMAIL_REMETENTE`.
3. **SMTP & API → API Keys → Generate**: copie a chave. Esse será o `BREVO_API_KEY`. Ela só aparece uma vez.
4. **Security → Authorised IPs:** a Render grátis **não tem IP de saída fixo**, então o Brevo recusaria os envios vindos de um IP novo. Desative o bloqueio por IP nessa tela. A chave da API continua sendo a proteção: ela fica só na Render.

O plano gratuito permite cerca de 300 e-mails por dia. Com remetente `@gmail.com`, alguns e-mails podem cair no spam. Um domínio próprio, verificado no Brevo, resolve isso mais tarde.

---

## 3. Back-end na Render

### 3.1 Criar pelo Blueprint

1. Crie a conta em render.com (pode entrar com o GitHub; não pede cartão).
2. **New → Blueprint** e escolha o repositório do projeto (autorize o acesso da Render a ele, se for pedido).
3. A Render lê o `render.yaml` e mostra os dois recursos: `myfinances-api` (web service) e `myfinances-redis` (Key Value). Em seguida pede os valores marcados como secretos:

   | Variável | Valor |
   |---|---|
   | `DB_URL`, `DB_USER`, `DB_PASSWORD` | dados do Neon (passo 1.3) |
   | `BREVO_API_KEY` | chave do Brevo (passo 2.3) |
   | `EMAIL_REMETENTE` | remetente verificado no Brevo (passo 2.2) |
   | `FRONTEND_URL_WEB`, `CORS_ORIGENS` | ainda não existem: coloque `https://exemplo.invalid` por enquanto e troque no passo 5 |

   Esses valores ficam só na Render. Não vão para o git, nem para o `.env` da raiz (que é da IDE e do Docker local).
4. **Apply.** O primeiro build (Maven dentro do Docker) leva alguns minutos. Depois, o back-end ainda leva **~2 minutos para subir**: com 0,1 CPU, o Spring é lento para iniciar. É normal, e só acontece em deploy ou reinício.
5. Anote o endereço do serviço, mostrado no topo da página dele: ex. `https://saldin-api.onrender.com`.

O que já vem configurado pelo `render.yaml`, sem você preencher:
- **Redis:** a URL do Key Value entra sozinha em `SPRING_DATA_REDIS_URL`.
- **URL pública** do back-end (links dos e-mails e keep-alive): vem de `RENDER_EXTERNAL_URL`, que a Render preenche.
- **IP do cliente:** `IP_CLIENTE_CABECALHO=X-Forwarded-For`, para o limite de requisições e as tentativas de login enxergarem o IP real.
- **Memória** do Java e fuso horário de Brasília (`JAVA_TOOL_OPTIONS`).
- **Health check** em `/api/ping`.
- Novo deploy **automático** a cada `git push` que mude algo em `back-end/`.

### 3.2 Conferir

```bash
curl https://<servico>.onrender.com/api/ping          # {"status":"ok"}
curl https://<servico>.onrender.com/api/categorias    # lista de categorias (usa o Neon)
```

Nos **Logs** do serviço deve aparecer `Keep-alive ligado: ping em https://<servico>.onrender.com/api/ping`.

---

## 4. Keep-alive (não deixar o back-end dormir)

Na Render grátis, depois de **15 minutos sem nenhuma requisição vinda de fora**, o serviço é desligado. A próxima pessoa que abrir o app esperaria ele religar, o que aqui leva minutos.

**Como o projeto evita isso:** o `KeepAliveService` chama `GET /api/ping` a cada **10 minutos**, pela **URL pública** (`https://<servico>.onrender.com`). A chamada sai pela internet e entra de novo pelo proxy da Render, então conta como acesso externo, e o contador de 15 minutos nunca chega ao fim. Ele liga sozinho na Render (por causa do `RENDER_EXTERNAL_URL`) e fica desligado na IDE e no Docker local.

Detalhes:
- O `/api/ping` não consulta o banco nem o Redis, não precisa de login e fica fora do limite de requisições.
- Ele também é o *health check* da Render.
- Depois de um deploy ou reinício, o keep-alive volta a funcionar sozinho assim que o back-end sobe.

**Reforço externo (recomendado):** o keep-alive interno só funciona enquanto o back-end está ligado. Se a Render o reiniciar e algo falhar na subida, ninguém fica sabendo. Um monitor externo cobre isso e ainda avisa por e-mail se o back-end cair:

1. Crie a conta grátis em uptimerobot.com.
2. **New monitor**: tipo **HTTP(s)**, URL `https://<servico>.onrender.com/api/ping`, intervalo **10 minutos** (ou 5, o mínimo do plano grátis).
3. Em *alert contacts*, deixe o seu e-mail.

> Por que não GitHub Actions: o repositório é privado, e cada execução conta pelo menos 1 minuto. A cada 10 min, seriam ~4.300 minutos por mês, acima dos 2.000 grátis. E o agendamento do GitHub costuma atrasar.

---

## 5. Site no Vercel

1. Em vercel.com, **Add New → Project** e importe o repositório do GitHub.
2. **Root Directory:** a pasta `mobile`. O `mobile/vercel.json` já define o build (`npx expo export --platform web`) e a pasta de saída (`dist`).
3. **Environment Variables:**
   - `EXPO_PUBLIC_API_URL` = `https://<servico>.onrender.com` (sem `/api`)
   - `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` = o Client ID web, se for diferente do padrão
4. **Deploy.** Anote o endereço gerado, ex.: `https://saldin-personal.vercel.app`.

As variáveis `EXPO_PUBLIC_*` entram **no build**. Se mudar alguma, faça um *Redeploy*.

> O plano gratuito (Hobby) do Vercel é para uso não comercial.

---

## 6. Ajustes finais

1. **Na Render** (serviço `myfinances-api` → **Environment**), troque os valores provisórios pelo endereço do Vercel e salve. A Render faz um novo deploy sozinha:

   ```
   FRONTEND_URL_WEB = https://saldin-personal.vercel.app
   CORS_ORIGENS     = https://saldin-personal.vercel.app
   ```
2. **No Google Cloud, no projeto onde está o login com Google** (APIs e serviços → Credenciais → Client ID web): em *Origens JavaScript autorizadas*, adicione `https://saldin-personal.vercel.app`. (Isso não exige conta de faturamento.)
3. **Teste completo no site:**
   - Criar uma conta e receber o e-mail de confirmação (Brevo).
   - Confirmar pelo link: deve voltar ao site já logado.
   - Fazer login com o código de 6 dígitos.
   - Lançar uma entrada e um gasto e ver os relatórios.
   - Sair da conta.

---

## Manutenção

| Tarefa | Onde |
|---|---|
| Atualizar o back-end | `git push` na `main` (mudanças em `back-end/` disparam o deploy) |
| Ver logs | Render → `myfinances-api` → **Logs** |
| Memória e CPU | Render → `myfinances-api` → **Metrics** |
| Reiniciar | Render → **Manual Deploy → Restart service** |
| Horas usadas no mês | Render → **Billing** (limite: 750 h) |
| Backup do banco | `docker run --rm postgres:17 pg_dump "<URL do Neon no formato postgresql://...>" > backup.sql` |

O site atualiza sozinho a cada `git push` na `main`.

## Variáveis de produção (resumo)

| Variável | Onde | Exemplo |
|---|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | Render | dados do Neon (com `sslmode=require`) |
| `BREVO_API_KEY`, `EMAIL_REMETENTE` | Render | chave e remetente verificado no Brevo |
| `FRONTEND_URL_WEB`, `CORS_ORIGENS` | Render | `https://saldin-personal.vercel.app` |
| `EXPO_PUBLIC_API_URL` | Vercel | `https://saldin-api.onrender.com` |
| As demais (`EMAIL_PROVEDOR`, `IP_CLIENTE_CABECALHO`, `JAVA_TOOL_OPTIONS`...) | `render.yaml` | já preenchidas |

Na IDE nada muda: sem essas variáveis, o back-end usa o Gmail (SMTP), o banco local, os endereços da rede de casa e o keep-alive fica desligado.

---

## Apêndice A: Google Cloud (VM e2-micro)

Alternativa sem hibernação, se a conta de faturamento do Google Cloud for liberada. Usa `deploy/gcp/` (Caddy + 1 back-end + Redis na VM) e um subdomínio grátis do DuckDNS. Os passos 1, 2, 5 e 6 são os mesmos (no 6, as variáveis vão no `.env` da VM, seguido de `docker compose up -d`); o passo 3 vira os passos abaixo, e o keep-alive não é necessário (o `KeepAliveService` fica desligado sem `RENDER_EXTERNAL_URL`). No Brevo, em vez de desativar o bloqueio por IP, autorize o IP da VM.

Testado localmente com os limites da e2-micro (700 MB e meia CPU): subiu em ~40 s e aguentou 30 usuários simultâneos (95% das respostas abaixo de 15 ms), com pico de 353 MB.

### A.1 Subdomínio gratuito (DuckDNS)

1. Entre em duckdns.org (login com Google ou GitHub).
2. Crie um subdomínio, ex.: `myfinances-app`, que vira `myfinances-app.duckdns.org`. Esse será o `DOMINIO`.
3. O campo **current ip** fica para depois: você preenche com o IP externo da VM no passo A.2. Ele precisa estar certo **antes** de subir o back-end: o Caddy pede o certificado HTTPS na primeira subida.

### A.2 Conta e VM

1. Crie a conta em https://console.cloud.google.com (tipo de conta **Individual**). Ela pede cartão para verificação. Os créditos de teste são à parte; a e2-micro continua grátis depois deles.
2. Crie um projeto (ex.: `myfinances`) e abra **Compute Engine → VM instances** (ative a API se for pedido).
3. **Create instance**, com estas opções. Fora delas, há cobrança:

   | Campo | Valor |
   |---|---|
   | Name | `myfinances` |
   | Region | **us-east1 (South Carolina)**. Só `us-east1`, `us-central1` e `us-west1` são grátis. |
   | Machine type | Série **E2** → **e2-micro** |
   | Boot disk → *Change* | **Ubuntu 24.04 LTS (x86/64)**; tipo **Standard persistent disk** (não *Balanced*); **30 GB** |
   | Firewall | Marque **Allow HTTP traffic** e **Allow HTTPS traffic** |
   | Networking → External IPv4 | **Ephemeral** (o padrão) |

   A estimativa de custo mostrada na tela **não** desconta o free tier. A cobrança só aparece se algo estiver fora da tabela acima.
4. Depois de criada, anote o **External IP** e coloque-o:
   - no DuckDNS (passo A.1);
   - no Brevo, em **Security → Authorised IPs**.
5. **Recomendado:** em **Billing → Budgets & alerts**, crie um orçamento de R$ 1 com alerta por e-mail. Se algo começar a cobrar, você fica sabendo na hora.

> **IP efêmero:** ele continua o mesmo em reinícios (*reboot*). Se você **parar** a VM (*stop*) e ligar de novo, o IP muda e é preciso atualizar o DuckDNS e o Brevo. Evite parar a VM.
>
> **Tráfego:** o free tier inclui 1 GB de saída por mês. As respostas da API são pequenas (poucos KB), o que é suficiente para uso pessoal e testes.

### A.3 Entrar na VM e criar memória extra (swap)

Na lista de VMs, clique em **SSH**: abre um terminal no navegador, sem configurar chaves.

A e2-micro tem 1 GB de RAM, e o build do back-end (Maven) precisa de mais. Crie 2 GB de *swap*, uma memória extra no disco, uma vez só:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h      # a linha "Swap" deve mostrar 2.0Gi
```

As portas 80 e 443 já foram liberadas pelas caixas de *Firewall* do passo A.2. A imagem Ubuntu do Google não tem outro bloqueio.

### A.4 Docker e o projeto

```bash
# Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
exit            # feche e abra o SSH de novo para o grupo valer

# Código (repositório privado: use um token do GitHub como senha no clone)
git clone https://github.com/Mrxraes/App-em-desenvolvimento.git myfinances
cd myfinances/deploy/gcp

# Segredos
cp .env.example .env
nano .env       # preencha DOMINIO, DB_*, BREVO_API_KEY, EMAIL_REMETENTE
                # FRONTEND_URL_WEB e CORS_ORIGENS: preencha depois do Vercel (passo 5)

# Sobe tudo. O PRIMEIRO build é lento na e2-micro (10 a 20 min): é normal.
docker compose up -d --build
docker compose ps        # backend "healthy" (pode levar ~3 min), caddy "running"
```

### A.5 Conferir

```bash
curl https://<DOMINIO>/api/categorias        # deve devolver a lista de categorias
curl -I https://<DOMINIO>/actuator/health     # deve dar 404 (bloqueado de propósito)
docker compose logs caddy | grep -i certificate   # certificado emitido
docker stats --no-stream                      # memória de cada container
```

Se o certificado não for emitido, confira se o DuckDNS aponta para o External IP da VM e se as caixas de HTTP e HTTPS foram marcadas.

---

## Apêndice B: Oracle Cloud (VM grande)

Se conseguir uma VM maior (ex.: Oracle *Always Free* ARM, 4 CPUs e 24 GB), use `deploy/oracle`, que roda 3 backends. Como no apêndice A, os passos 1, 2, 5 e 6 são os mesmos, com o subdomínio do DuckDNS (passo A.1); o passo 3 vira os passos abaixo:

### B.1 Conta e VM

1. Crie a conta em cloud.oracle.com (Free Trial). Ela pede cartão só para verificação.
   - A **Home Region** não pode ser mudada depois. Escolha **Brazil East (São Paulo)** ou **Brazil Southeast (Vinhedo)**.
2. **Compute → Instances → Create instance**:
   - **Image:** Ubuntu 24.04 (ou 22.04)
   - **Shape:** `VM.Standard.A1.Flex` (Ampere, ARM), com **4 OCPUs e 24 GB**. Esse é o limite do *Always Free*: fica dentro dele e não é cobrado.
   - **SSH keys:** baixe a chave privada gerada e guarde bem.
   - Se aparecer *"Out of capacity"*, tente outro *Availability Domain* ou tente de novo mais tarde. É comum no formato ARM.
3. Anote o **IP público** da VM e coloque-o no DuckDNS e no Brevo (Authorised IPs).

> O Free Trial dá créditos por 30 dias. Recursos *Always Free*, como essa VM, continuam depois disso. A Oracle pode recuperar VMs gratuitas que fiquem muito ociosas por semanas. Converter a conta para *Pay As You Go* evita isso, e o uso continua grátis dentro dos limites *Always Free*.

### B.2 Liberar as portas 80 e 443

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

### B.3 Docker e o projeto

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

### B.4 Conferir

```bash
curl https://<DOMINIO>/api/categorias        # deve devolver a lista de categorias
curl -I https://<DOMINIO>/actuator/health     # deve dar 404 (bloqueado de propósito)
docker compose logs caddy | grep -i certificate   # certificado emitido
```

Se o certificado não for emitido, confira se o DuckDNS aponta para o IP da VM e se as portas 80 e 443 estão liberadas nos dois lugares.

