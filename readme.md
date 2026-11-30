# MyFinances

Aplicativo de **gestão financeira pessoal** com back-end em **Java + Spring Boot** e app mobile em **React Native (Expo)**.
O usuário registra entradas e saídas, acompanha o saldo do mês, analisa relatórios com gráficos e insights e conversa com um **consultor de educação financeira** dentro do próprio app.

O projeto foi criado para praticar o desenvolvimento de uma aplicação completa: do cadastro e autenticação de usuários com confirmação por e-mail, passando pela integração com banco de dados, até uma interface mobile com temas e animações.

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
| Login com código de verificação | Além da senha, um código de 6 dígitos enviado por e-mail confirma o acesso. |
| Sessão persistente | Após o login, um token de sessão (válido por 30 dias) fica salvo com segurança no aparelho. |
| Recuperação de senha | Link de redefinição enviado por e-mail, com validade de 30 minutos. |
| Entradas e saídas | Registro de receitas (salário, extra, rendimento) e despesas (fixa, variável, investimento). |
| Painel inicial | Saldo do mês, anel de uso das entradas, comparação com o mês anterior e movimentações recentes. |
| Transações | Lista por mês com filtros, edição e exclusão de movimentações. |
| Relatórios | Distribuição de entradas e saídas, evolução mensal em tabela/linhas/barras/saldo e insights automáticos. |
| Consultor financeiro | Chat que monta orçamento, analisa gastos, calcula metas e ensina conceitos de finanças com os dados do próprio usuário. |
| Dados pessoais | Alteração de dados e de senha protegida por código de verificação. |
| Temas | Claro, escuro e colorido, escolhidos nas configurações e salvos no aparelho. |

---

## Tecnologias

### Back-end
- **Java 21**
- **Spring Boot 3.5** — Web, Data JPA, Validation, Mail, DevTools
- **Hibernate / JPA**
- **Spring Security Crypto (BCrypt)** — criptografia de senhas
- **SQL Server** (driver `mssql-jdbc`)
- **Lombok**
- **Maven**

### Mobile
- **React Native** + **Expo** (Expo Router com rotas por arquivos)
- **TypeScript**
- **React Navigation** (abas inferiores)
- **expo-secure-store** — armazenamento seguro do token e do tema
- **react-native-svg** e **expo-linear-gradient** — gráficos, degradês e brilhos
- **expo-haptics** — vibração leve nas interações
- **@react-native-community/datetimepicker** — seleção de datas e meses
- Fonte **Plus Jakarta Sans**

---

## Estrutura do repositório

```
MyFinances/
├── back-end/                     # API REST em Spring Boot
│   └── src/main/java/com/bruno/MyFinances/
│       ├── Controller/           # Endpoints (porta de entrada da API)
│       ├── service/              # Regras de negócio
│       ├── repository/           # Acesso ao banco (Spring Data JPA)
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
    ├── constants/Colors.ts       # Paletas dos temas
    ├── context/                  # ThemeContext e DataContext
    └── assets/                   # Fontes e imagens
```

---

## Back-end

### Arquitetura

O back-end segue a separação em camadas:

```
App mobile ──HTTP/JSON──▶ Controller ──▶ Service ──▶ Repository ──▶ SQL Server
                              │             │
                              └── DTOs ◀────┘
```

- **Controller** — recebe a requisição, valida a entrada e devolve um DTO de resposta.
- **Service** — concentra as regras de negócio (validação de senha, geração de tokens e códigos, envio de e-mail, cálculos do chat e dos relatórios).
- **Repository** — interfaces do Spring Data JPA, com consultas nativas para filtros por mês e por intervalo de datas.
- **Models** — entidades mapeadas para as tabelas do banco.
- **DTOs** — mantêm o formato da API separado das entidades.

### Modelos (banco de dados)

| Entidade | Campos principais | Função |
|---|---|---|
| `Usuario` | email, senha (hash BCrypt), nome, sobrenome, salário, data de nascimento, ativo | Conta do usuário. `ativo` só vira verdadeiro após confirmar o e-mail. |
| `Entrada` | nome, tipo (`SALARIO`, `EXTRA`, `RENDIMENTO`), valor, data, observação | Receitas do usuário. |
| `Saida` | nome, tipo (`FIXO`, `VARIAVEL`, `INVESTIMENTO`), valor, data, observação | Despesas do usuário. |
| `TokenLogin` | token, criado em, expira em, último acesso, revogado | Sessão do app (30 dias). |
| `TokenConfirmarEmail` | token, expiração, usado | Link de confirmação de cadastro (30 minutos, uso único). |
| `TokenRedefinirSenha` | token, expiração, usado | Link de redefinição de senha (30 minutos, uso único). |

Os valores monetários usam `BigDecimal` para evitar erros de arredondamento.

### Endpoints da API

Todos os endpoints ficam sob o prefixo `/api`.

#### Cadastro e login
| Método | Rota | Descrição |
|---|---|---|
| POST | `/cadastro` | Cria a conta e envia o e-mail de confirmação. |
| POST | `/confirmarCadastro` | Confirma o cadastro a partir do token. |
| GET | `/redirecionamentoConfirmMail` | Link aberto pelo e-mail de confirmação. |
| POST | `/login` | Valida e-mail e senha. |
| POST | `/enviarEmailAutenticacao` | Envia o código de 6 dígitos por e-mail. |
| POST | `/validarEmail` | Confere o código digitado (válido por 10 minutos). |
| POST | `/validarTokenLogin` | Verifica se o token de sessão salvo no aparelho ainda é válido. |

#### Recuperação de senha
| Método | Rota | Descrição |
|---|---|---|
| POST | `/socilitarRedefinicao` | Envia o link de redefinição por e-mail. |
| GET | `/redirecionamentoRedefinition` | Link aberto pelo e-mail de redefinição. |
| POST | `/redefinirSenha` | Grava a nova senha. |

#### Usuário e dados pessoais
| Método | Rota | Descrição |
|---|---|---|
| POST | `/getNameUser` | Nome do usuário para a saudação da tela inicial. |
| POST | `/dadosPessoais` | Dados do perfil. |
| POST | `/enviarCodigoAlteracao` | Envia o código para autorizar a alteração de dados. |
| POST | `/validarCodigoAlteracao` | Confere esse código. |
| POST | `/atualizarDados` | Atualiza os dados pessoais. |
| POST | `/solicitarAlteracaoSenha` | Inicia a troca de senha. |
| POST | `/confirmarAlteracaoSenha` | Conclui a troca de senha. |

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

#### Relatórios e chat
| Método | Rota | Descrição |
|---|---|---|
| POST | `/evolucaoMensal` | Entradas e saídas mês a mês em um intervalo de datas. |
| POST | `/conversar` | Mensagem para o consultor financeiro; devolve a resposta e as próximas sugestões. |

### Segurança e autenticação

- **Senhas** são guardadas apenas como hash **BCrypt**.
- **Regras de senha**: de 8 a 64 caracteres, com letra maiúscula, letra minúscula, número e caractere especial, e sem espaços.
- **Confirmação de e-mail**: a conta fica inativa até o usuário abrir o link (token de uso único, 30 minutos).
- **Verificação em duas etapas no login**: depois da senha, um código de 6 dígitos é enviado por e-mail e vale por 10 minutos.
- **Sessão**: o token de login vale 30 dias, pode ser revogado e é validado a cada abertura do app. No aparelho ele fica no `expo-secure-store`.
- **Alterações sensíveis** (dados pessoais e senha) exigem um novo código de verificação.
- **Credenciais** do banco e do e-mail ficam no `application.properties`, que não é versionado.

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
| **Configurações** | Escolha do tema com prévia, acesso aos dados pessoais, informações sobre o app e saída da conta. |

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
- Java 21 e Maven
- SQL Server
- Node.js e npm
- Celular com o app de desenvolvimento do Expo, ou um emulador Android/iOS

### Back-end

1. Crie o banco `MyFinances` no SQL Server.
2. Crie o arquivo `back-end/src/main/resources/application.properties` (ele não é versionado):

   ```properties
   spring.application.name=MyFinances

   # Banco de dados
   spring.datasource.url=jdbc:sqlserver://localhost:<porta>;databaseName=MyFinances;encrypt=true;trustServerCertificate=true
   spring.datasource.username=<usuario>
   spring.datasource.password=<senha>
   spring.datasource.driver-class-name=com.microsoft.sqlserver.jdbc.SQLServerDriver

   # JPA
   spring.jpa.hibernate.ddl-auto=update
   spring.jpa.database-platform=org.hibernate.dialect.SQLServerDialect

   # E-mail (ex.: Gmail com senha de app)
   spring.mail.host=smtp.gmail.com
   spring.mail.port=587
   spring.mail.username=<seu-email>
   spring.mail.password=<senha-de-app>
   spring.mail.properties.mail.smtp.auth=true
   spring.mail.properties.mail.smtp.starttls.enable=true
   ```

3. Suba a API (porta padrão `8080`):

   ```bash
   cd back-end
   ./mvnw spring-boot:run
   ```

### Mobile

1. Instale as dependências:

   ```bash
   cd mobile
   npm install
   ```

2. Nas telas, ajuste a constante `API_URL` para o IP da máquina onde a API está rodando (ex.: `http://192.168.0.10:8080`). O celular precisa estar na mesma rede.
3. Inicie o app:

   ```bash
   npx expo start
   ```

---

## Organização do trabalho

O desenvolvimento é organizado com a metodologia **Kanban**, em entregas incrementais: autenticação, movimentações, painel inicial, relatórios, temas e consultor financeiro.
