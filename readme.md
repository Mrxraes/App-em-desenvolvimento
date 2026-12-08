<p align="center"><img src="mobile/assets/brand/saldin-logo-fundo-claro.png" alt="Saldin Personal" width="320"></p>

# Saldin Personal

> Antes chamado **MyFinances**. A identidade visual (cifrão, logos com e sem PERSONAL e as artes originais) está em [mobile/assets/brand/](mobile/assets/brand/).

Aplicativo de **gestão financeira pessoal** com back-end em **Java + Spring Boot** e app mobile em **React Native (Expo)**.
O usuário registra entradas e saídas, acompanha o saldo do mês, analisa relatórios com gráficos e insights e conversa com um **consultor de educação financeira** dentro do próprio app.

O projeto foi criado para praticar o desenvolvimento de uma aplicação completa: do cadastro e autenticação de usuários com confirmação por e-mail, passando pela integração com banco de dados, até uma interface mobile com temas e animações.

> 🗺️ **Mapa completo do sistema** (mapa mental, fluxos, validações e limitações): [docs/ARQUITETURA.md](docs/ARQUITETURA.md)
>
> 🚀 **Deploy gratuito** (Vercel + Render + Neon + Brevo): [docs/DEPLOY.md](docs/DEPLOY.md)
>
> 📈 **Teste de carga e estresse** (k6): [testes/k6/README.md](testes/k6/README.md)

---

## Sumário

- [Visão geral](#visão-geral)
- [Tecnologias](#tecnologias)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Back-end](#back-end)
  - [Arquitetura](#arquitetura)
  - [Modelos (banco de dados)](#modelos-banco-de-dados)
  - [Endpoints da API](#endpoints-da-api)
  - [Segurança e autenticação](#segurança-e-autenticação)
  - [Consultor financeiro (chat)](#consultor-financeiro-chat)
- [App mobile](#app-mobile)
  - [Telas](#telas)
  - [Navegação](#navegação)
  - [Temas](#temas)
  - [Componentes](#componentes)
- [Como executar](#como-executar)
- [Organização do trabalho](#organização-do-trabalho)

---

## Visão geral

| Funcionalidade | Descrição |
|---|---|
| Cadastro com confirmação por e-mail | A conta só é ativada depois que o usuário confirma o e-mail pelo link enviado. |
| Login com código de verificação | Além da senha, um código de 6 dígitos enviado por e-mail confirma o acesso. Após 5 erros, o e-mail fica bloqueado por 30 minutos. |
| Login com Google | Entrada pela conta Google; a conta pode ter uma senha opcional como segundo fator. |
| Sessão persistente | Após o login, um token de sessão (válido por 30 dias) fica salvo com segurança no aparelho. Sair da conta ou trocar a senha encerra a sessão também no servidor. |
| Aviso de login | E-mail avisando de cada novo acesso, com a descrição do aparelho. |
| Recuperação de senha | Link de redefinição enviado por e-mail, com validade de 30 minutos e uso único. |
| Entradas, gastos e investimentos | Categorias fixas e variáveis com ícones; aportes com taxa e prazo opcionais. |
| Projeções de investimento | Quanto cada aporte deve render, pela taxa informada ou pelas taxas do Banco Central (CDI, Selic, IPCA). |
| Painel inicial | Saldo do mês, anel de uso das entradas, comparação com o mês anterior e movimentações recentes. |
| Transações | Lista por mês com filtros, edição e exclusão de movimentações. |
| Relatórios | Distribuição por categoria, evolução mensal em tabela/linhas/barras/saldo, investimentos por tipo e insights automáticos. |
| Consultor financeiro | Chat que monta orçamento, analisa gastos, calcula metas e ensina conceitos de finanças com os dados do próprio usuário. |
| Dados pessoais | Alteração de dados e de senha protegida por código de verificação. |
| Excluir conta | Exclusão definitiva de todos os dados, confirmada por código enviado por e-mail. |
| Temas | Claro, escuro e colorido, escolhidos nas configurações e salvos no aparelho. |

---

## Tecnologias

### Back-end
- **Java 21**
- **Spring Boot 3.5**: Web, Data JPA, Validation, Mail, Data Redis, Cache, Actuator
- **Hibernate / JPA** (`ddl-auto=validate`: a estrutura vem dos scripts SQL)
- **PostgreSQL**, com conexões gerenciadas pelo **HikariCP**
- **Redis 7**: cache por usuário, limite de requisições e códigos de uso único
- **Spring Security Crypto (BCrypt)**: criptografia de senhas
- **Maven**

### Infraestrutura
- **Docker Compose**: PostgreSQL, Redis, 3 cópias do back-end e Nginx
- **Nginx**: porta de entrada única e balanceamento de carga entre os 3 back-ends
- **Spring Boot Actuator**: health checks (`liveness` e `readiness`) usados pelo Docker
- **API SGS do Banco Central**: taxas de referência (CDI, Selic, IPCA, poupança)

### Mobile
- **React Native** + **Expo** (Expo Router com rotas por arquivos)
- **TypeScript**
- **React Navigation** (abas inferiores)
- **expo-secure-store**: armazenamento seguro do token e do tema no celular (no navegador, `localStorage`)
- **@react-native-google-signin/google-signin**: login com Google no celular
- **react-native-svg** e **expo-linear-gradient** — gráficos, degradês e brilhos
- **expo-haptics** — vibração leve nas interações
- **@react-native-community/datetimepicker** — seleção de datas e meses
- Fonte **Plus Jakarta Sans**

---

## Estrutura do repositório

```
MyFinances/
├── docker-compose.yml            # Nginx + 3 back-ends + PostgreSQL + Redis
├── .env.example                  # Modelo do .env (senhas; o .env não vai para o git)
├── docs/ARQUITETURA.md           # Mapa mental e fluxos do sistema
├── nginx/                        # Dockerfile + nginx.conf (balanceador)
│
├── back-end/                     # API REST em Spring Boot
│   ├── Dockerfile
│   ├── database/postgres/        # Scripts SQL (000 a 004), rodados em ordem
│   └── src/main/java/com/bruno/saldin/
│       ├── config/               # CORS, cache, limite de requisições, tarefas agendadas
│       ├── controller/           # Endpoints, por assunto (autenticacao, senha, usuario...)
│       ├── service/              # Regras de negócio, mesmas pastas + seguranca, cache, email
│       ├── repository/           # Acesso ao PostgreSQL (JPA/SQL) e ao Redis
│       ├── models/               # Entidades JPA (tabelas)
│       └── dto/                  # Objetos de requisição e resposta
│
└── mobile/                       # App em React Native (Expo)
    ├── app/
    │   ├── (auth)/               # Login, cadastro, verificação e senha
    │   ├── (tabs)/               # Início, Transações, Relatórios, Configurações
    │   ├── (movimentacoes)/      # Tela de nova receita / despesa
    │   ├── (dadosSecurity)/      # Dados pessoais e segurança
    │   └── _layout.tsx           # Layout raiz (pilha de navegação)
    ├── components/               # Componentes reutilizáveis
    ├── constants/                # Paletas dos temas e endereço da API
    ├── context/                  # SessaoContext, ThemeContext e DataContext
    ├── services/                 # Armazenamento, categorias, conta, Google
    └── assets/                   # Fontes e imagens
```

---

## Back-end

### Arquitetura

```
App ──HTTP/JSON──▶ Nginx :80 ──▶ backend1 | backend2 | backend3 (Spring Boot :8080)
                                          │
                     Controller ──▶ Service ──▶ Repository ──▶ PostgreSQL
                         │             │            └────────▶ Redis
                         └── DTOs ◀────┘
```

- **Nginx**: recebe tudo na porta 80, divide entre os 3 back-ends e tenta outro se um falhar.
- **Controller**: recebe a requisição e devolve um DTO de resposta. Não tem regra de negócio.
- **Service**: concentra as regras de negócio (validações, tokens e códigos, e-mails, cache, cálculos do chat, dos relatórios e das projeções).
- **Repository**: único lugar que acessa dados: Spring Data JPA e SQL nativo no PostgreSQL, `StringRedisTemplate` no Redis.
- **Models**: entidades mapeadas para as tabelas do banco.
- **DTOs**: mantêm o formato da API separado das entidades.

Os services e controllers são instâncias únicas, compartilhadas por todas as requisições. Por isso, nenhum dado de usuário fica guardado em campos da classe: tudo é variável local.

Detalhes, diagramas e limitações: [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

### Modelos (banco de dados)

| Entidade | Campos principais | Função |
|---|---|---|
| `Usuario` | email, senha (hash BCrypt), nome, sobrenome, salário, data de nascimento, ativo, google_id, provedor_login | Conta do usuário. `ativo` só vira verdadeiro após confirmar o e-mail. |
| `Categoria` | movimento, natureza (fixa/variável), código, nome, ícone, taxa de referência | Árvore de categorias de entradas, gastos e investimentos. |
| `Entrada` | nome, categoria, valor, data, observação | Receitas do usuário (rendimentos apontam o investimento de origem). |
| `Saida` | nome, categoria, valor, data, observação | Gastos do usuário. |
| `Investimento` | categoria, valor, data, taxa, período da taxa, prazo | Aportes, com taxa e prazo opcionais. |
| `TaxaReferencia` | código, série SGS, taxa anual, data | Taxas do Banco Central, atualizadas todo dia às 7h. |
| `TokenLogin` | token (só o hash SHA-256), criado em, expira em, último acesso, revogado | Sessão do app (30 dias, revogável). |
| `TokenConfirmarEmail` | token, expiração, usado | Link de confirmação de cadastro (30 minutos, uso único). |
| `TokenRedefinirSenha` | token, expiração, usado | Link de redefinição de senha (30 minutos, uso único). |
| `codigo_temporario` | código, data, finalidade, usado | Códigos de 6 dígitos (login, alteração de dados, senha, exclusão). |
| `TentativaLogin` | e-mail, IP, data, tipo (senha/código) | Base do bloqueio após 5 erros. |

A estrutura do banco vem dos scripts em `back-end/database/postgres/` (o Hibernate só confere, não altera).

Os valores monetários usam `BigDecimal` para evitar erros de arredondamento.

### Endpoints da API

Todos os endpoints ficam sob o prefixo `/api`.

#### Cadastro e login
| Método | Rota | Descrição |
|---|---|---|
| POST | `/cadastro` | Cria a conta (inativa). |
| POST | `/confirmarCadastro` | Envia o e-mail com o link de confirmação. |
| GET | `/redirecionamentoConfirmMail` | Link aberto pelo e-mail: ativa a conta e volta ao app. |
| POST | `/trocarCodigoLogin` | Troca o código de uso único do link por uma sessão (o token nunca vai na URL). |
| POST | `/login` | Valida e-mail e senha e envia o código de 6 dígitos. |
| POST | `/enviarEmailAutenticacao` | Reenvia o código de 6 dígitos. |
| POST | `/validarEmail` | Confere o código digitado (válido por 10 minutos) e cria a sessão. |
| POST | `/loginGoogle` / `/loginGoogleSenha` | Login com Google (e senha opcional como segundo fator). |
| POST | `/validarTokenLogin` | Verifica se o token de sessão salvo no aparelho ainda é válido. |
| POST | `/notificarLogin` | Envia o e-mail de aviso de novo acesso. |
| POST | `/logout` | Encerra a sessão no servidor. |

#### Recuperação de senha
| Método | Rota | Descrição |
|---|---|---|
| POST | `/socilitarRedefinicao` | Envia o link de redefinição por e-mail. |
| GET | `/redirecionamentoRedefinition` | Link aberto pelo e-mail de redefinição. |
| POST | `/redefinirSenha` | Grava a nova senha e encerra todas as sessões. |

#### Usuário e dados pessoais
| Método | Rota | Descrição |
|---|---|---|
| POST | `/getNameUser` | Nome do usuário para a saudação da tela inicial. |
| POST | `/dadosPessoais` | Dados do perfil. |
| POST | `/enviarCodigoAlteracao` | Envia o código para autorizar a alteração de dados. |
| POST | `/validarCodigoAlteracao` | Confere esse código. |
| POST | `/atualizarDados` | Atualiza os dados pessoais. |
| POST | `/solicitarAlteracaoSenha` | Inicia a troca de senha. |
| POST | `/confirmarAlteracaoSenha` | Conclui a troca de senha e encerra todas as sessões. |
| POST | `/statusSenha` / `/definirSenha` | Senha opcional das contas Google. |
| POST | `/solicitarExclusaoConta` / `/confirmarExclusaoConta` | Exclusão definitiva da conta, com código. |

#### Movimentações
| Método | Rota | Descrição |
|---|---|---|
| POST | `/salvarEntrada` | Registra uma receita. |
| POST | `/salvarSaida` | Registra uma despesa. |
| POST | `/dadosEntrada` | Totais de entradas do mês, por tipo. |
| POST | `/dadosSaida` | Totais de saídas do mês, por tipo. |
| POST | `/dadosInvestimentoBefore` | Investimento do mês anterior (usado nos insights). |
| POST | `/quatroMovimentacoes` | Últimas movimentações para a tela inicial. |
| POST | `/allMovimentacoes` | Todas as movimentações do mês. |
| POST | `/alterarMovimentacao` | Edita uma movimentação. |
| POST | `/removerMovimentacao` | Exclui uma movimentação. |
| GET | `/categorias` | Árvore de categorias com ícones. |

#### Investimentos
| Método | Rota | Descrição |
|---|---|---|
| POST | `/salvarInvestimento` | Registra um aporte (taxa e prazo opcionais). |
| POST | `/simularInvestimento` | Prévia da projeção antes de salvar. |
| POST | `/aportesPorTipo` | Aportes de uma categoria com projeções individuais e conjuntas. |
| GET | `/taxasReferencia` | Taxas atuais do Banco Central. |

#### Relatórios e chat
| Método | Rota | Descrição |
|---|---|---|
| POST | `/resumoCategorias` | Distribuição de entradas, gastos e investimentos por categoria. |
| POST | `/evolucaoMensal` | Entradas e saídas mês a mês em um intervalo de datas. |
| POST | `/conversar` | Mensagem para o consultor financeiro; devolve a resposta e as próximas sugestões. |

### Segurança e autenticação

- **Senhas** são guardadas apenas como hash **BCrypt**.
- **Regras de senha**: de 8 a 64 caracteres, com letra maiúscula, letra minúscula, número e caractere especial, e sem espaços.
- **Confirmação de e-mail**: a conta fica inativa até o usuário abrir o link (token de uso único, 30 minutos).
- **Verificação em duas etapas no login**: depois da senha, um código de 6 dígitos (gerado com `SecureRandom`) é enviado por e-mail e vale por 10 minutos.
- **Bloqueio por tentativas**: 5 erros de senha (ou de código) do mesmo e-mail em 30 minutos bloqueiam o login por 30 minutos.
- **Limite de requisições por IP** (Redis, compartilhado pelos 3 back-ends): rotas que enviam e-mail e rotas que conferem senha/código têm limites próprios, e há um limite geral para toda a API. Acima do limite, a resposta é `429` com `Retry-After`.
- **Sessão**: token de 32 bytes aleatórios, válido por 30 dias. O banco guarda **só o hash SHA-256**, então um vazamento do banco não permite entrar no app. Sair da conta revoga o token no servidor, e trocar a senha revoga todas as sessões.
- **Links do e-mail**: uso único e 30 minutos. O link de confirmação leva só um código de troca (5 minutos, uso único). O token de sessão nunca aparece em URL.
- **Alterações sensíveis** (dados pessoais, senha e exclusão de conta) exigem um novo código de verificação.
- **Logs** sem e-mail, senha, token ou código.
- **Credenciais** só no arquivo `.env` (fora do git). O `application.properties` é versionado e só referencia variáveis (`${DB_USER}`, `${MAIL_PASSWORD}`...).
- **Health checks**: o Actuator fica numa porta administrativa (9090), visível só dentro do container. O Nginx bloqueia `/actuator`.

### Consultor financeiro (chat)

O `ConversarService` identifica a **intenção** da mensagem (pelo botão tocado ou pelo texto digitado) e responde usando os dados do mês do usuário: salário, entradas, gastos fixos, variáveis e investimentos.

| Intenção | O que faz |
|---|---|
| Criar orçamento | Sugere uma divisão do dinheiro com base na renda do mês. |
| Analisar meus gastos | Mostra o peso de gastos fixos, variáveis e investimentos e aponta excessos. |
| Quanto preciso ganhar? | Calcula a renda necessária para cobrir os gastos. |
| Reserva de emergência | Calcula o valor ideal da reserva e quanto falta. |
| Definir uma meta | Pergunta o valor e o prazo (ex.: "5000 em 10 meses") e calcula o valor mensal. |
| Me ensine a investir | Conteúdos sobre reserva, juros compostos, gastos fixos x variáveis, renda e dívidas. |
| Sobre esta tela | Explica a tela em que o usuário está (Início, Transações ou Relatórios). |

Cada resposta traz **sugestões** de próximos assuntos, que aparecem como botões no chat.

---

## App mobile

### Telas

#### Autenticação — `app/(auth)`
| Tela | Função |
|---|---|
| `login` | E-mail e senha. Se já houver uma sessão válida, entra direto. |
| `cadastro` | Criação da conta, com validação dos campos em tempo real. |
| `emailExiste` | Aviso exibido após o cadastro ou quando o e-mail precisa ser confirmado. |
| `verificacaoUser` / `VerificacaoEmail_refatorada` | Digitação do código de 6 dígitos, com contagem regressiva e opção de reenviar. |
| `solicitarRedefinicao` / `redefinir-senha` | Recuperação de senha por e-mail. |

#### Abas principais — `app/(tabs)`
| Tela | Função |
|---|---|
| **Início** (`index`) | Saudação, saldo do mês (com opção de ocultar os valores), anel de uso das entradas (fica amarelo a partir de 70% e vermelho a partir de 90%), entradas e gastos com a variação em relação ao mês anterior, atalhos e movimentações recentes. |
| **Transações** | Lista do mês com filtros *Todas / Entradas / Saídas*, detalhes de cada movimentação e o modo **Gerenciar** para editar ou excluir. |
| **Relatórios** | Seleção do período, distribuição de entradas e saídas por categoria, evolução mensal em **tabela, linhas, barras ou saldo** e **insights** automáticos (mês no azul ou no vermelho, gastos acima da média, melhor mês do ano, sequência de meses positivos etc.). |
| **Configurações** | Escolha do tema com prévia, acesso aos dados pessoais, informações sobre o app, senha opcional (contas Google), saída e exclusão da conta. |

Início, Transações e Relatórios têm um botão **"Converse com seu consultor financeiro"**, que abre o chat.

#### Outras telas
| Tela | Função |
|---|---|
| `(movimentacoes)/Add` | Formulário de nova **receita** ou **despesa**: nome, valor, data, categoria e observação. |
| `(dadosSecurity)/DadosPessoais` | Visualização e edição dos dados e troca de senha, protegidas por código. |

### Navegação

- Rotas por arquivos com o **Expo Router**. Os grupos `(auth)`, `(tabs)`, `(movimentacoes)` e `(dadosSecurity)` organizam as telas.
- **Barra de abas personalizada** (`components/BarraNavegacao.tsx`): uma pílula flutuante com quatro abas e um **botão central em destaque**. Ao tocar nele, aparece um menu animado com **Nova receita** e **Nova despesa**, que abre a tela `Add` com o tipo já escolhido.

### Temas

Três temas, definidos em `constants/Colors.ts` e distribuídos pelo `ThemeContext`:

| Tema | Características |
|---|---|
| **Claro** | Fundo lavanda suave, cartões brancos com borda fina. |
| **Escuro** | Fundo quase preto com toque roxo, cartões translúcidos e brilhos suaves. |
| **Colorido** | Espectro de cores (violeta, ciano, esmeralda, âmbar, coral, rosa): cada categoria, atalho e sugestão do chat ganha sua própria cor, com degradês e faixas coloridas. |

A escolha fica salva no aparelho. Sem preferência salva, o app segue o tema do sistema. Cada tela gera sua paleta a partir do tema e ajusta automaticamente as cores de texto para manter o contraste legível.

### Componentes

| Componente | Função |
|---|---|
| `ChatFinanceiro` | Chat do consultor em tela cheia: mensagens, sugestões em botões, indicador de "calculando", campo que sobe junto com o teclado e visual próprio no tema colorido. |
| `BarraNavegacao` | Barra de abas inferior com o botão central de lançamentos. |
| `NumeroAnimado` | Números que "contam" até o valor final (saldo, entradas, gastos), com um único relógio compartilhado por todos os números da tela e respeito à opção de reduzir animações. |

---

## Como executar

### Pré-requisitos
- Docker Desktop (PostgreSQL, Redis e, se quiser, a pilha completa)
- Java 21 (o Maven vem junto no `./mvnw`), para rodar o back-end pela IDE
- Node.js e npm
- Celular com o Expo Go, ou um emulador Android/iOS

### 1. Senhas (`.env`)

Copie o modelo e preencha. O `.env` não vai para o git:

```bash
cp .env.example .env
```

| Variável | Para quê |
|---|---|
| `DB_USER` / `DB_PASSWORD` | Usuário e senha do PostgreSQL |
| `DB_PASSWORD_LOCAL` | (Opcional) senha de um PostgreSQL instalado na máquina, usado pela IDE |
| `DB_URL` | (Opcional) endereço do banco para a IDE |
| `MAIL_USERNAME` / `MAIL_PASSWORD` | Conta Gmail que envia os e-mails (use uma *senha de app*) |

O `back-end/src/main/resources/application.properties` já vem pronto e lê essas variáveis.

### 2a. Tudo no Docker (como em produção)

```bash
docker compose up -d --build
```

Isso sobe o Nginx (porta **80**), 3 back-ends, o PostgreSQL e o Redis. Na primeira vez, rode os scripts de `back-end/database/postgres/` em ordem (000 a 004) no banco `myfinances`.

Para conferir: `docker compose ps` deve mostrar os back-ends como `healthy`.

### 2b. Back-end pela IDE (desenvolvimento)

1. Suba só o Redis (e o PostgreSQL, se não tiver um instalado): `docker compose up -d redis postgres`
2. Rode os scripts SQL de `back-end/database/postgres/` no banco usado.
3. Inicie a API (porta `8080`):

   ```bash
   cd back-end
   ./mvnw spring-boot:run
   ```

### 3. App

1. Instale as dependências:

   ```bash
   cd mobile
   npm install
   ```

2. Crie `mobile/.env.local` (copie o `mobile/.env.example`) com o endereço do servidor. O celular precisa estar na mesma rede:

   ```bash
   # back-end pela IDE
   EXPO_PUBLIC_API_URL=http://<ip-da-máquina>:8080
   # ou pilha Docker (Nginx)
   EXPO_PUBLIC_API_URL=http://<ip-da-máquina>
   ```

3. Inicie o app:

   ```bash
   npx expo start
   ```

---

## Organização do trabalho

O desenvolvimento é organizado com a metodologia **Kanban**, em entregas incrementais: autenticação, movimentações, painel inicial, relatórios, temas e consultor financeiro.
