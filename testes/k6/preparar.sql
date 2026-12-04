/* =====================================================================
   Teste de carga (k6) — PREPARO
   Cria 50 usuários de teste (k6.usuario1@exemplo.com ... 50), ativos, cada um com:
     - uma sessão válida, cujo token é "k6-token-<n>" (o banco guarda só o hash, como no app);
     - movimentações dos últimos 6 meses (entradas, gastos e aportes), para as
       telas de leitura terem dados de verdade.
   Rode SÓ no banco do Docker (myfinances). Depois do teste, rode o limpar.sql.
   Pode rodar de novo: apaga os dados de teste anteriores antes de criar.
   ===================================================================== */

\i /testes/limpar.sql

INSERT INTO usuario (email, senha, nome_primeiro, sobrenome, salario, data_nascimento, data_user_criado, ativo, provedor_login)
SELECT 'k6.usuario' || n || '@exemplo.com', NULL, 'K6', 'Usuario ' || n, 5000, DATE '1990-01-01', LOCALTIMESTAMP, TRUE, 'LOCAL'
FROM generate_series(1, 50) AS n;

-- Sessão de 1 dia por usuário (mesmo hash que o Token.hash() do Java)
INSERT INTO token_login (token, criado_em, expira_em, ultimo_acesso, revogado, usuario_id)
SELECT encode(sha256(convert_to('k6-token-' || substring(u.email from 'k6\.usuario(\d+)@'), 'UTF8')), 'hex'),
       LOCALTIMESTAMP, LOCALTIMESTAMP + INTERVAL '1 day', LOCALTIMESTAMP, FALSE, u.id
FROM usuario u WHERE u.email LIKE 'k6.usuario%@exemplo.com';

-- 6 meses de dados: por mês, 3 entradas e 8 gastos por usuário
INSERT INTO entrada (nome, data_registro, tipo, valor, obs, fk_user, categoria_id)
SELECT 'Entrada teste ' || i, date_trunc('month', LOCALTIMESTAMP) - (m || ' months')::interval + (i || ' days')::interval,
       CASE c.natureza WHEN 'FIXA' THEN 'SALARIO' ELSE 'EXTRA' END, (500 + i * 100)::numeric, NULL, u.id, c.id
FROM usuario u
CROSS JOIN generate_series(0, 5) AS m
CROSS JOIN generate_series(1, 3) AS i
JOIN categoria c ON c.codigo = (ARRAY['SALARIO_TRABALHO','TRABALHO_AUTONOMO','ALUGUEIS'])[i]
WHERE u.email LIKE 'k6.usuario%@exemplo.com';

INSERT INTO saida (nome, data_registro, tipo, valor, obs, fk_user, categoria_id)
SELECT 'Gasto teste ' || i, date_trunc('month', LOCALTIMESTAMP) - (m || ' months')::interval + (i || ' days')::interval,
       c.natureza, (50 + i * 30)::numeric, NULL, u.id, c.id
FROM usuario u
CROSS JOIN generate_series(0, 5) AS m
CROSS JOIN generate_series(1, 8) AS i
JOIN categoria c ON c.codigo = (ARRAY['MORADIA','SAUDE','EDUCACAO','SERVICOS_ASSINATURAS','ALIMENTACAO','TRANSPORTE','LAZER','VESTUARIO'])[i]
WHERE u.email LIKE 'k6.usuario%@exemplo.com';

INSERT INTO investimento (fk_user, categoria_id, nome, valor, data_registro, obs)
SELECT u.id, c.id, 'Aporte teste', 300, date_trunc('month', LOCALTIMESTAMP) - (m || ' months')::interval + INTERVAL '5 days', NULL
FROM usuario u
CROSS JOIN generate_series(0, 5) AS m
JOIN categoria c ON c.codigo = 'RENDA_FIXA'
WHERE u.email LIKE 'k6.usuario%@exemplo.com';

SELECT (SELECT count(*) FROM usuario WHERE email LIKE 'k6.usuario%@exemplo.com') AS usuarios,
       (SELECT count(*) FROM entrada e JOIN usuario u ON u.id = e.fk_user WHERE u.email LIKE 'k6.usuario%@exemplo.com') AS entradas,
       (SELECT count(*) FROM saida s JOIN usuario u ON u.id = s.fk_user WHERE u.email LIKE 'k6.usuario%@exemplo.com') AS saidas;
