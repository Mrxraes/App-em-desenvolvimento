/* =====================================================================
   Teste visual — PREPARO
   Cria UM usuário de teste (visual.teste@exemplo.com), ativo, com:
     - uma sessão válida de 7 dias cujo token é "visual-token-1"
       (o banco guarda só o hash, igual ao Token.hash() do Java);
     - 6 meses de entradas, gastos e aportes variados, para as telas
       (Início, Transações, Relatórios) terem conteúdo de verdade nos prints.
   Os dados são FICTÍCIOS e servem só para os prints do redesign.
   Rode SÓ no banco LOCAL (o da IDE). NUNCA no Neon.
   Pode rodar de novo: apaga o usuário de teste antes de criar.
   Para remover tudo depois: limpar.sql
   ===================================================================== */

BEGIN;

-- limpeza (mesmo conteúdo do limpar.sql, para o script ser independente)
DELETE FROM token_login           WHERE usuario_id IN (SELECT id FROM usuario WHERE email = 'visual.teste@exemplo.com');
DELETE FROM token_confirmar_email WHERE usuario_id IN (SELECT id FROM usuario WHERE email = 'visual.teste@exemplo.com');
DELETE FROM token_redefinir_senha WHERE usuario_id IN (SELECT id FROM usuario WHERE email = 'visual.teste@exemplo.com');
DELETE FROM codigo_temporario     WHERE fk_user    IN (SELECT id FROM usuario WHERE email = 'visual.teste@exemplo.com');
DELETE FROM entrada               WHERE fk_user    IN (SELECT id FROM usuario WHERE email = 'visual.teste@exemplo.com');
DELETE FROM saida                 WHERE fk_user    IN (SELECT id FROM usuario WHERE email = 'visual.teste@exemplo.com');
DELETE FROM investimento          WHERE fk_user    IN (SELECT id FROM usuario WHERE email = 'visual.teste@exemplo.com');
DELETE FROM usuario               WHERE email = 'visual.teste@exemplo.com';

INSERT INTO usuario (email, senha, nome_primeiro, sobrenome, salario, data_nascimento, data_user_criado, ativo, provedor_login)
VALUES ('visual.teste@exemplo.com', NULL, 'Ana', 'Teste', 6200, DATE '1994-05-12', LOCALTIMESTAMP - INTERVAL '7 months', TRUE, 'LOCAL');

-- sessão de 7 dias: token "visual-token-1"
INSERT INTO token_login (token, criado_em, expira_em, ultimo_acesso, revogado, usuario_id)
SELECT encode(sha256(convert_to('visual-token-1', 'UTF8')), 'hex'),
       LOCALTIMESTAMP, LOCALTIMESTAMP + INTERVAL '7 days', LOCALTIMESTAMP, FALSE, u.id
FROM usuario u WHERE u.email = 'visual.teste@exemplo.com';

-- ENTRADAS: (nome, categoria, dia do mês, valor base)
INSERT INTO entrada (nome, data_registro, tipo, valor, obs, fk_user, categoria_id)
SELECT x.nome,
       date_trunc('month', LOCALTIMESTAMP) - (m || ' months')::interval + ((x.dia - 1) || ' days')::interval + INTERVAL '9 hours',
       CASE c.natureza WHEN 'FIXA' THEN 'SALARIO' ELSE 'EXTRA' END,
       round((x.valor * (1 + ((m * 7 + x.dia) % 5) * 0.03))::numeric, 2),
       x.obs, u.id, c.id
FROM usuario u
CROSS JOIN generate_series(0, 5) AS m
CROSS JOIN (VALUES
    ('Salário',               'SALARIO_TRABALHO',          5,  6200.00, NULL),
    ('Projeto freelance',     'TRABALHO_AUTONOMO',        14,  1350.00, 'Site institucional'),
    ('Aluguel do apartamento','ALUGUEIS',                 10,   900.00, NULL),
    ('Rendimento CDB',        'RENDIMENTOS_INVESTIMENTOS', 28,  145.00, NULL)
) AS x(nome, codigo, dia, valor, obs)
JOIN categoria c ON c.codigo = x.codigo
WHERE u.email = 'visual.teste@exemplo.com'
  AND date_trunc('month', LOCALTIMESTAMP) - (m || ' months')::interval + ((x.dia - 1) || ' days')::interval <= LOCALTIMESTAMP;

-- GASTOS
INSERT INTO saida (nome, data_registro, tipo, valor, obs, fk_user, categoria_id)
SELECT x.nome,
       date_trunc('month', LOCALTIMESTAMP) - (m || ' months')::interval + ((x.dia - 1) || ' days')::interval + INTERVAL '19 hours',
       c.natureza,
       round((x.valor * (0.85 + ((m * 11 + x.dia) % 7) * 0.05))::numeric, 2),
       x.obs, u.id, c.id
FROM usuario u
CROSS JOIN generate_series(0, 5) AS m
CROSS JOIN (VALUES
    ('Aluguel',                'MORADIA',               5, 1800.00, NULL),
    ('Condomínio',             'MORADIA',               8,  420.00, NULL),
    ('Plano de saúde',         'SAUDE',                10,  380.00, NULL),
    ('Farmácia',               'SAUDE',                19,   95.00, NULL),
    ('Curso de inglês',        'EDUCACAO',             12,  290.00, NULL),
    ('Streaming e música',     'SERVICOS_ASSINATURAS',  3,   65.00, NULL),
    ('Internet',               'SERVICOS_ASSINATURAS', 15,  120.00, NULL),
    ('Supermercado',           'ALIMENTACAO',           6,  640.00, NULL),
    ('Feira',                  'ALIMENTACAO',          20,  140.00, NULL),
    ('Restaurante',            'ALIMENTACAO',          23,  180.00, 'Jantar de aniversário'),
    ('Combustível',            'TRANSPORTE',            9,  310.00, NULL),
    ('Aplicativo de transporte','TRANSPORTE',          17,   85.00, NULL),
    ('Cinema',                 'LAZER',                13,   70.00, NULL),
    ('Viagem de fim de semana','LAZER',                25,  650.00, NULL),
    ('Roupas',                 'VESTUARIO',            21,  260.00, NULL)
) AS x(nome, codigo, dia, valor, obs)
JOIN categoria c ON c.codigo = x.codigo
WHERE u.email = 'visual.teste@exemplo.com'
  AND date_trunc('month', LOCALTIMESTAMP) - (m || ' months')::interval + ((x.dia - 1) || ' days')::interval <= LOCALTIMESTAMP;

-- APORTES
INSERT INTO investimento (fk_user, categoria_id, nome, valor, data_registro, obs)
SELECT u.id, c.id, x.nome,
       round((x.valor * (1 + (m % 3) * 0.1))::numeric, 2),
       date_trunc('month', LOCALTIMESTAMP) - (m || ' months')::interval + ((x.dia - 1) || ' days')::interval + INTERVAL '10 hours',
       NULL
FROM usuario u
CROSS JOIN generate_series(0, 5) AS m
CROSS JOIN (VALUES
    ('Reserva de emergência', 'RESERVA_EMERGENCIA', 6,  500.00),
    ('Tesouro Selic',         'RENDA_FIXA',         7,  400.00),
    ('Ações',                 'RENDA_VARIAVEL',    16,  250.00),
    ('Bitcoin',               'CRIPTOMOEDAS',      22,  100.00)
) AS x(nome, codigo, dia, valor)
JOIN categoria c ON c.codigo = x.codigo
WHERE u.email = 'visual.teste@exemplo.com'
  AND date_trunc('month', LOCALTIMESTAMP) - (m || ' months')::interval + ((x.dia - 1) || ' days')::interval <= LOCALTIMESTAMP;

COMMIT;

SELECT (SELECT count(*) FROM entrada e      JOIN usuario u ON u.id = e.fk_user WHERE u.email = 'visual.teste@exemplo.com') AS entradas,
       (SELECT count(*) FROM saida s        JOIN usuario u ON u.id = s.fk_user WHERE u.email = 'visual.teste@exemplo.com') AS gastos,
       (SELECT count(*) FROM investimento i JOIN usuario u ON u.id = i.fk_user WHERE u.email = 'visual.teste@exemplo.com') AS aportes;
