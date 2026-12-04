# Teste de carga e de estresse (k6)

Mede quanto a pilha Docker (Nginx + 3 backends + PostgreSQL + Redis) aguenta antes do deploy.

| Arquivo | Para quê |
|---|---|
| `carga-estresse.js` | O teste. `TIPO=carga` (padrão) ou `TIPO=estresse` |
| `preparar.sql` | Cria 50 usuários de teste (`k6.usuario1..50@exemplo.com`) com sessão e 6 meses de dados |
| `limpar.sql` | Apaga tudo desses usuários de teste |
| `resultados/` | Resumo completo em JSON de cada rodada (fora do git) |

## O que cada usuário virtual faz

Imita uma pessoa usando o app: abre o **Início** (4 chamadas em paralelo), vai para **Transações** e depois para **Relatórios**, com 1 a 3 segundos de pausa entre as telas. Em cerca de 10% das visitas, **lança um gasto**, o que grava no banco e limpa o cache daquela pessoa.

Os endpoints que enviam e-mail (login, cadastro, códigos) ficam de fora de propósito: o teste dispararia centenas de e-mails pelo Gmail.

| Teste | Usuários simultâneos | Duração | Pergunta que responde |
|---|---|---|---|
| Carga | sobe até 30 e mantém por 3 min | ~4,5 min | Com uso normal, as respostas são rápidas? |
| Estresse | 50 → 100 → 200 → 400, em degraus | ~12 min | Onde o sistema começa a falhar, e ele se recupera? |

**Metas:** 95% das respostas abaixo de 500 ms, 99% abaixo de 1,5 s, menos de 1% de erros e nenhum 429.

## Como rodar

Os comandos abaixo são para o Git Bash, a partir da raiz do projeto. O k6 roda pela imagem oficial do Docker, sem instalar nada.

```bash
# 1. Sobe a pilha com o limite de requisições DESLIGADO só nesta execução
#    (no Docker Desktop todo acesso chega com o mesmo IP e o limite barraria o teste)
LIMITE_REQUISICOES_ATIVO=false docker compose up -d --build

# 2. Cria os usuários de teste no banco do Docker
export MSYS_NO_PATHCONV=1
docker cp testes/k6/. myfinances-postgres:/testes/
docker exec myfinances-postgres psql -U <DB_USER> -d myfinances -q -f /testes/preparar.sql

# 3. Roda o teste (troque TIPO=carga por TIPO=estresse)
docker run --rm --network myfinances_default \
  -v "$(pwd -W)/testes/k6:/scripts:ro" -v "$(pwd -W)/testes/k6/resultados:/resultados" \
  -e TIPO=carga grafana/k6 run --quiet /scripts/carga-estresse.js

# 4. Limpa os dados de teste
docker exec myfinances-postgres psql -U <DB_USER> -d myfinances -q -f /testes/limpar.sql

# 5. RELIGA o limite de requisições
docker compose up -d
```

Para acompanhar CPU e memória durante o teste, rode em outro terminal: `docker stats`.

## Cuidados

- Rode **só** no banco do Docker (`myfinances`), nunca no PostgreSQL usado pela IDE.
- Depois do teste, **sempre** suba a pilha de novo sem `LIMITE_REQUISICOES_ATIVO=false`.
- O resultado vale para esta máquina. Num servidor com outra CPU ou memória, os números mudam: repita o teste de carga depois do deploy.
