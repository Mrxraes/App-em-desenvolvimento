# Saldin — Mapa do sistema

Visão completa do Saldin (Saldin Personal, antes MyFinances), da tela do app até o banco de dados: tecnologias, caminhos de cada requisição, processos principais, validações e limitações conhecidas.

> Os diagramas usam **Mermaid** e aparecem desenhados no GitHub e no VS Code (com a extensão *Markdown Preview Mermaid Support*).

---

## Sumário

1. [Mapa mental](#1-mapa-mental)
2. [Caminho de uma requisição](#2-caminho-de-uma-requisição)
3. [Camadas e tecnologias](#3-camadas-e-tecnologias)
4. [Processos principais](#4-processos-principais)
5. [Validações e proteções](#5-validações-e-proteções)
6. [Dados: PostgreSQL e Redis](#6-dados-postgresql-e-redis)
7. [Ambientes: IDE x Docker](#7-ambientes-ide-x-docker)
8. [Limitações e pontos de atenção](#8-limitações-e-pontos-de-atenção)

---

## 1. Mapa mental

```mermaid
mindmap
  root((Saldin))
    Front-end
      Expo + React Native + TypeScript
      Expo Router: rotas por arquivo
        auth: login, cadastro, código, senha
        tabs: Início, Transações, Relatórios, Configurações
        movimentacoes: nova receita, despesa, aporte
        dadosSecurity: dados pessoais e senha
      Contextos
        SessaoContext: token, entrar, sair
        ThemeContext: claro, escuro, colorido
        DataContext
      Armazenamento
        celular: expo-secure-store
        web: localStorage
      GuardaRotas: sem sessão vai ao login
      Login Google: google-signin no celular, GIS na web
    Borda
      Nginx porta 80
        balanceia 3 backends
        tenta outro backend se um cair
        bloqueia /actuator
        repassa IP real em X-Real-IP
    Back-end Spring Boot 3.5 / Java 21
      Controller: recebe e devolve DTO
      Service: regras de negócio
      Repository: SQL e Redis
      Config
        CORS
        limite de requisições
        cache
        tarefas agendadas e assíncronas
      Actuator porta 9090
        liveness
        readiness: inclui o banco
    Redis 7
      cache por usuário
      contadores do limite de requisições
      código de troca de login
    PostgreSQL
      usuario
      entrada, saida, investimento
      categoria, taxa_referencia
      token_login: só hash
      token_confirmar_email, token_redefinir_senha
      codigo_temporario, tentativa_login
    Serviços externos
      Gmail SMTP: e-mails
      Banco Central SGS: CDI, Selic, IPCA
      Google: login
    Segurança
      BCrypt nas senhas
      código de 6 dígitos no login
      bloqueio após 5 erros
      limite por IP
      sessões revogáveis
      segredos só no .env
```

---

## 2. Caminho de uma requisição

### Visão geral

```mermaid
flowchart LR
    subgraph Aparelho
        APP[App Expo<br/>celular ou navegador]
        SS[(SecureStore /<br/>localStorage)]
        APP <--> SS
    end

    APP -- HTTP JSON<br/>/api/... --> NG[Nginx :80]

    subgraph Docker
        NG --> B1[backend1 :8080]
        NG --> B2[backend2 :8080]
        NG --> B3[backend3 :8080]
        B1 & B2 & B3 --> R[(Redis 7)]
        B1 & B2 & B3 --> PG[(PostgreSQL 17)]
    end

    B1 & B2 & B3 -. SMTP .-> GM[Gmail]
    B1 & B2 & B3 -. HTTPS .-> BCB[Banco Central<br/>API SGS]
    APP -. login .-> GG[Google]
```

### Dentro de um backend

```mermaid
flowchart TB
    REQ[Requisição /api/...] --> CORS[CORS<br/>origens permitidas]
    CORS --> LIM{Limite de<br/>requisições<br/>Redis}
    LIM -- passou do limite --> R429[429 + Retry-After]
    LIM -- ok --> CTRL[Controller<br/>DTO de entrada]
    CTRL --> SRV[Service<br/>regras e validações]
    SRV --> CACHE{Cache do<br/>usuário no Redis?}
    CACHE -- tem --> SRV
    CACHE -- não tem / Redis fora --> REPO[Repository<br/>SQL nativo / JPA]
    REPO --> HK[HikariCP<br/>até 5 conexões]
    HK --> DB[(PostgreSQL)]
    SRV --> RESP[DTO de resposta<br/>JSON]
```

**Regra das camadas:** o Controller só recebe e devolve. Toda regra fica no Service, e todo acesso a dados (SQL ou Redis) fica no Repository.

---

## 3. Camadas e tecnologias

| Camada | Tecnologia | Papel |
|---|---|---|
| App | Expo 58, React Native 0.88, React 19, TypeScript | Telas, navegação, gráficos (react-native-svg) |
| Rotas do app | Expo Router | Grupos `(auth)`, `(tabs)`, `(movimentacoes)`, `(dadosSecurity)` |
| Sessão no aparelho | expo-secure-store (celular) / localStorage (web) | Guarda o token de sessão e o tema |
| Borda | Nginx 1.31 (alpine) | Porta 80, balanceamento, nova tentativa em outro backend |
| API | Spring Boot 3.5, Java 21 | 3 cópias iguais atrás do Nginx |
| Persistência | Spring Data JPA / Hibernate (`ddl-auto=validate`) | Entidades e consultas nativas |
| Pool de conexões | HikariCP | Até 5 conexões por backend (15 no total) |
| Cache e contadores | Redis 7 (cliente Lettuce) | Cache por usuário, limite de requisições, código de troca |
| Banco | PostgreSQL 17 (Docker) / 18 (Windows, IDE) | Dados permanentes |
| Saúde | Spring Boot Actuator (porta 9090) | `liveness` e `readiness` para o Docker |
| E-mail | Spring Mail + Gmail (senha de app) | Confirmação, código, redefinição, aviso de login |
| Taxas | API SGS do Banco Central | CDI, Selic, IPCA e poupança, todo dia às 7h |
| Senhas | BCrypt (Spring Security Crypto) | Hash com salt |

### Organização do back-end

```
com.bruno.saldin
├── config/          CORS, cache, limite de requisições, @Async, agendamentos, destino do link
├── controller/      autenticacao · cadastro · senha · usuario · movimentacoes · entrada · saida
│                    investimento · relatorio · chat
├── service/         mesmas áreas + seguranca · cache · email · comum
├── repository/      mesmas áreas + seguranca (Redis) · cache (Redis)
├── models/          entidades JPA
└── dto/             formatos de requisição e resposta
```

---

## 4. Processos principais

### 4.1 Cadastro e confirmação de e-mail

```mermaid
sequenceDiagram
    actor U as Usuário
    participant A as App
    participant API as Back-end
    participant DB as PostgreSQL
    participant R as Redis
    participant M as Gmail

    U->>A: preenche o cadastro
    A->>API: POST /cadastro
    API->>API: valida nome, e-mail, senha, salário, data
    API->>DB: cria usuário (ativo = false, senha BCrypt)
    API-->>A: resultado de cada campo
    A->>API: POST /confirmarCadastro (tela de espera)
    API->>DB: token de confirmação (30 min, uso único)
    API->>M: e-mail com o link
    U->>API: abre o link (GET /redirecionamentoConfirmMail)
    API->>DB: confere token (existe, não usado, no prazo)
    API->>DB: marca token usado + ativa a conta
    alt veio do login
        API->>R: código de troca (5 min, uso único)
        API-->>A: redireciona /login?codigoLogin=...
        A->>API: POST /trocarCodigoLogin
        API->>R: lê e apaga o código (GETDEL)
        API->>DB: cria sessão (guarda só o hash)
        API-->>A: token no corpo da resposta
    else veio do cadastro
        API-->>A: redireciona /login?sucessoCadastro=true
    end
```

### 4.2 Login com senha + código

```mermaid
sequenceDiagram
    actor U as Usuário
    participant A as App
    participant API as Back-end
    participant DB as PostgreSQL
    participant M as Gmail

    U->>A: e-mail e senha
    A->>API: POST /login
    API->>DB: bloqueado? (5 erros em 30 min)
    API->>DB: confere senha (BCrypt) e conta ativa
    API->>DB: grava código de 6 dígitos (10 min)
    API-)M: envia o código (assíncrono)
    API-->>A: pede o código
    U->>A: digita o código
    A->>API: POST /validarEmail {email, codigo}
    API->>DB: consome o código (UPDATE atômico)
    API->>DB: cria sessão de 30 dias (hash SHA-256)
    API-->>A: token
    A->>A: salva no SecureStore → abas
    A-)API: POST /notificarLogin (aviso por e-mail)
```

### 4.3 Sessão, saída e troca de senha

| Evento | O que acontece |
|---|---|
| App abre | Lê o token salvo, chama `/validarTokenLogin` e entra direto se ele for válido |
| Cada rota com dados | `token_login.getId` só aceita token **não revogado e no prazo** |
| Sair da conta | `POST /logout` revoga o token no servidor e o app apaga a cópia local |
| Trocar a senha (app ou link) | **Todas** as sessões do usuário são revogadas e o app volta ao login |
| Excluir a conta | Código por e-mail, depois apaga tudo do usuário numa transação |

### 4.4 Movimentações, relatórios e investimentos

```mermaid
flowchart LR
    ADD[Add.tsx<br/>receita · despesa · aporte] -->|salvarEntrada / salvarSaida<br/>salvarInvestimento| SRV[Services]
    SRV --> DB[(PostgreSQL)]
    SRV -->|depois do commit| LIMPA[Limpa o cache<br/>do usuário]
    HOME[Início / Transações<br/>Relatórios] -->|dadosEntrada, allMovimentacoes,<br/>resumoCategorias, evolucaoMensal...| LER[Services de leitura]
    LER --> C{Cache Redis<br/>5 min}
    C -- não tem --> DB
    BCB[Banco Central] -->|7h, todo dia| TX[TaxaReferenciaService] --> DB
    TX --> SIM[simularInvestimento<br/>aportesPorTipo: projeções]
```

- **Categorias:** Entrada (fixa / variável), Gasto (fixo / variável) e Investimento, cada uma com ícone próprio.
- **Investimentos:** aportes com taxa e prazo opcionais. Sem taxa informada, a projeção usa a referência da categoria (ex.: 100% do CDI para Renda Fixa).
- **Consultor financeiro:** `POST /conversar` identifica a intenção e responde com os dados do mês do usuário.

---

## 5. Validações e proteções

### No app

| Onde | Validação |
|---|---|
| Cadastro | Campos validados na hora; o botão trava enquanto envia |
| Código de 6 dígitos | Só números; reenvio liberado após 30 s |
| Rotas | `GuardaRotas` manda para o login quem não tem sessão e tira do login quem já tem |
| Sessão | Token só no SecureStore / localStorage, nunca em `console.log` |

### No back-end

| Assunto | Regra |
|---|---|
| E-mail | Um `@`; domínio com ponto; termina em `.com`; sem espaços; até 254 caracteres (64 antes do `@`) |
| Senha | 8 a 64 caracteres, maiúscula, minúscula, número e especial, sem espaços; diferente da atual na redefinição |
| Salário / data | Só dígitos; data `dd/MM/yyyy` |
| Tentativas de login | 5 erros do mesmo e-mail em 30 min bloqueiam por 30 min (senha e código contam separado) |
| Código de 6 dígitos | `SecureRandom`, 10 min, uso único, sempre ligado ao dono |
| Links do e-mail | UUID aleatório, 30 min, uso único; conferidos ao abrir **e** ao gravar a senha nova |
| Sessão | 32 bytes aleatórios; o banco guarda só o SHA-256; 30 dias; revogável |
| Código de troca | 32 bytes, 5 min, uso único (GETDEL no Redis), guardado como hash |
| Limite por IP | Rotas que enviam e-mail: 5 a cada 15 min; login e código: 20 a cada 15 min; geral: 300 por minuto |
| IP do cliente | Lido só de `X-Real-IP`, que o Nginx sobrescreve (`X-Forwarded-For` é ignorado) |
| CORS | Só as origens configuradas acessam `/api/**` |
| Logs | Sem e-mail, senha, token ou código |
| Segredos | Só no `.env` (fora do git); `application.properties` usa `${...}` |
| Estado por requisição | Services e controllers são instâncias únicas: nada de dados do usuário em campos (só variáveis locais ou `ThreadLocal`) |

### Quando algo cai

| Falha | Comportamento |
|---|---|
| Um backend | O Nginx tenta outro (até 3 tentativas); o usuário não percebe |
| Redis | O cache passa a ler direto do banco; o limite de requisições libera tudo (*fail-open*); sem código de troca, o link manda para o login normal |
| PostgreSQL | `readiness` fica DOWN, o container fica *unhealthy* e volta sozinho quando o banco volta |
| Gmail | O envio falha com aviso na tela; o cadastro e o login continuam no banco |

---

## 6. Dados: PostgreSQL e Redis

```mermaid
erDiagram
    usuario ||--o{ entrada : tem
    usuario ||--o{ saida : tem
    usuario ||--o{ investimento : tem
    usuario ||--o{ token_login : sessoes
    usuario ||--o{ token_confirmar_email : links
    usuario ||--o{ token_redefinir_senha : links
    usuario ||--o{ codigo_temporario : codigos
    categoria ||--o{ entrada : classifica
    categoria ||--o{ saida : classifica
    categoria ||--o{ investimento : classifica
    categoria ||--o{ entrada : "rendimento de"
    taxa_referencia ||..o{ categoria : "referencia_codigo"

    usuario {
        bigint id
        varchar email
        varchar senha "hash BCrypt"
        boolean ativo
        varchar google_id
        varchar provedor_login "LOCAL ou GOOGLE"
    }
    token_login {
        varchar token "SHA-256"
        timestamp expira_em
        boolean revogado
    }
```

A linha pontilhada não é chave estrangeira: a categoria guarda o código da taxa (ex.: `CDI`) e o percentual dela.
`tentativa_login` registra os erros de senha e de código por e-mail e não se liga a `usuario`, porque conta tentativas até de e-mails que não existem.

**Scripts** em `back-end/database/postgres/`, rodados em ordem: `000_permissoes`, `001_estrutura_inicial`, `002_tentativas_login`, `003_tentativas_codigo`, `004_token_login_hash`.

**Redis (chaves):**

| Chave | Conteúdo | Validade |
|---|---|---|
| `<cache>::<idUsuario>:...` | Respostas de leitura do usuário | 5 min, limpa ao gravar |
| `limite:<regra>:<ip>` | Contador de requisições | Janela da regra |
| `troca-login:<sha256>` | id do usuário | 5 min, apagada ao usar |

---

## 7. Ambientes: IDE x Docker

| | IDE (dia a dia) | Docker Compose |
|---|---|---|
| Back-end | 1 processo, porta 8080 | 3 containers atrás do Nginx (porta 80) |
| Banco | PostgreSQL 18 do Windows, banco `myFinances` | Container `postgres:17`, banco `myfinances` |
| Redis | Container `myfinances-redis` (porta 6379) | O mesmo container |
| Segredos | `.env` lido pelo `spring.config.import` | `.env` lido pelo `docker-compose.yml` |
| App | `EXPO_PUBLIC_API_URL` apontando para o IP da máquina | Idem, porta 80 |

Os dois bancos são **independentes**: os dados foram copiados uma vez e depois cada um seguiu seu caminho.

---

## 8. Limitações e pontos de atenção

| Ponto | Situação |
|---|---|
| Banco fora do ar | O HikariCP espera até 30 s antes de dar erro em cada requisição |
| Nginx OSS | Não lê o `readiness`: só percebe um backend com problema quando ele falha |
| Containers *unhealthy* | O Docker não reinicia sozinho por health check (só se o Java morrer) |
| IP no Docker Desktop (Windows) | Todos os clientes aparecem com o IP do gateway, então o limite por IP vale para todos juntos. Em servidor Linux, o IP real aparece. |
| Token inválido no app | Algumas telas mostram dados vazios em vez de voltar direto ao login |
| Aviso de login | O "1 aviso por sessão" fica na memória de cada backend: com 3 backends, raramente pode chegar mais de 1 e-mail |
| Troca de senha no app | O servidor não reaplica as regras de força de senha nessa rota (o app valida) |
| Links do e-mail | Os tokens de confirmação e redefinição vão na URL, então aparecem no log de acesso do Nginx |
| `printStackTrace` | Em erros raros, a pilha pode incluir dados da requisição |
| Remetente dos e-mails | O endereço está fixo no `EnviarEmail` (público, não é segredo) |
| HTTPS | Ainda não configurado: necessário antes de publicar |
| Login Google | Android cadastrado e web pronta; build e iOS ainda não testados |
