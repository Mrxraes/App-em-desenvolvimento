/* =====================================================================
   MyFinances — 002_categorias_investimentos.sql
   Etapa 1 do novo modelo de movimentações.

   O QUE FAZ (somente ACRESCENTA — nada existente é apagado):
     1. Tabela  categoria        → a árvore Entrada / Gasto / Investimento,
                                    com natureza (FIXA / VARIAVEL) e ícone.
     2. entrada.categoria_id     → categoria da entrada.
        entrada.categoria_investimento_id → para RENDIMENTOS: qual
                                    investimento rendeu.
     3. saida.categoria_id       → categoria do gasto.
     4. Tabela  investimento     → aportes (dinheiro aplicado), separados
                                    dos gastos, com taxa/prazo opcionais.
     5. Classifica as entradas e saídas que já existem.

   O QUE NÃO FAZ AINDA:
     - Não move os investimentos antigos (saida.tipo = 'INVESTIMENTOS')
       para a tabela investimento. Isso é feito pelo script 003, junto com
       a nova versão do back-end, para os totais não ficarem errados no meio
       do caminho.
     - Não remove a coluna "tipo". O sistema atual continua funcionando.

   Pode ser executado mais de uma vez. Rode ANTES de subir o back-end novo.
   Abra no SSMS com codificação UTF-8 (acentos dos nomes das categorias).
   ===================================================================== */

USE MyFinances;
GO

SET XACT_ABORT ON;
GO

/* ---------------------------------------------------------------------
   1) TABELA categoria
   --------------------------------------------------------------------- */
IF OBJECT_ID('dbo.categoria', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.categoria (
        id         INT IDENTITY(1,1) NOT NULL,
        movimento  VARCHAR(20)   NOT NULL,          -- ENTRADA | GASTO | INVESTIMENTO
        natureza   VARCHAR(20)   NULL,              -- FIXA | VARIAVEL (NULL em INVESTIMENTO)
        codigo     VARCHAR(40)   NOT NULL,          -- identificador estável usado pelo back-end
        nome       NVARCHAR(60)  NOT NULL,          -- texto exibido no app
        icone      VARCHAR(60)   NOT NULL,          -- nome do ícone (Ionicons) no app
        ordem      INT           NOT NULL,
        ativo      BIT           NOT NULL CONSTRAINT DF_categoria_ativo DEFAULT (1),
        CONSTRAINT PK_categoria PRIMARY KEY (id),
        CONSTRAINT UQ_categoria_codigo UNIQUE (codigo),
        CONSTRAINT CK_categoria_movimento CHECK (movimento IN ('ENTRADA', 'GASTO', 'INVESTIMENTO')),
        CONSTRAINT CK_categoria_natureza CHECK (
            (movimento = 'INVESTIMENTO' AND natureza IS NULL)
            OR (movimento IN ('ENTRADA', 'GASTO') AND natureza IN ('FIXA', 'VARIAVEL'))
        )
    );
END
GO

/* Árvore de categorias (insere as que faltam e atualiza nome/ícone/ordem) */
BEGIN TRANSACTION;

MERGE dbo.categoria AS destino
USING (VALUES
    -- ENTRADA · FIXA
    ('ENTRADA', 'FIXA',     'SALARIO_TRABALHO',          N'Salário e Trabalho',          'briefcase-outline',                  10),
    ('ENTRADA', 'FIXA',     'APOSENTADORIA_PENSOES',     N'Aposentadoria e Pensões',     'umbrella-outline',                   20),
    ('ENTRADA', 'FIXA',     'ALUGUEIS',                  N'Aluguéis',                    'key-outline',                        30),
    ('ENTRADA', 'FIXA',     'BENEFICIOS_AUXILIOS',       N'Benefícios e Auxílios',       'ribbon-outline',                     40),
    ('ENTRADA', 'FIXA',     'OUTRAS_ENTRADAS_FIXAS',     N'Outras entradas fixas',       'ellipsis-horizontal-circle-outline', 90),
    -- ENTRADA · VARIÁVEL
    ('ENTRADA', 'VARIAVEL', 'TRABALHO_AUTONOMO',         N'Trabalho Autônomo',           'construct-outline',                  110),
    ('ENTRADA', 'VARIAVEL', 'VENDAS_DESAPEGOS',          N'Vendas e Desapegos',          'pricetag-outline',                   120),
    ('ENTRADA', 'VARIAVEL', 'PRESENTES_DOACOES',         N'Presentes e Doações',         'gift-outline',                       130),
    ('ENTRADA', 'VARIAVEL', 'PREMIOS_INDENIZACOES',      N'Prêmios e Indenizações',      'trophy-outline',                     140),
    ('ENTRADA', 'VARIAVEL', 'RENDIMENTOS_INVESTIMENTOS', N'Rendimentos de Investimentos','trending-up-outline',                150),
    ('ENTRADA', 'VARIAVEL', 'OUTRAS_ENTRADAS_VARIAVEIS', N'Outras entradas variáveis',   'ellipsis-horizontal-circle-outline', 190),
    -- GASTO · FIXO
    ('GASTO',   'FIXA',     'MORADIA',                   N'Moradia',                     'home-outline',                       210),
    ('GASTO',   'FIXA',     'SAUDE',                     N'Saúde',                       'medkit-outline',                     220),
    ('GASTO',   'FIXA',     'EDUCACAO',                  N'Educação',                    'school-outline',                     230),
    ('GASTO',   'FIXA',     'SERVICOS_ASSINATURAS',      N'Serviços e Assinaturas',      'receipt-outline',                    240),
    ('GASTO',   'FIXA',     'OUTROS_GASTOS_FIXOS',       N'Outros gastos fixos',         'ellipsis-horizontal-circle-outline', 290),
    -- GASTO · VARIÁVEL
    ('GASTO',   'VARIAVEL', 'ALIMENTACAO',               N'Alimentação',                 'restaurant-outline',                 310),
    ('GASTO',   'VARIAVEL', 'TRANSPORTE',                N'Transporte',                  'car-outline',                        320),
    ('GASTO',   'VARIAVEL', 'LAZER',                     N'Lazer',                       'game-controller-outline',            330),
    ('GASTO',   'VARIAVEL', 'VESTUARIO',                 N'Vestuário',                   'shirt-outline',                      340),
    ('GASTO',   'VARIAVEL', 'OUTROS_GASTOS_VARIAVEIS',   N'Outros gastos variáveis',     'ellipsis-horizontal-circle-outline', 390),
    -- INVESTIMENTO
    ('INVESTIMENTO', NULL,  'RESERVA_EMERGENCIA',        N'Reserva de Emergência',       'shield-checkmark-outline',           410),
    ('INVESTIMENTO', NULL,  'RENDA_FIXA',                N'Renda Fixa',                  'bar-chart-outline',                  420),
    ('INVESTIMENTO', NULL,  'RENDA_VARIAVEL',            N'Renda Variável',              'pulse-outline',                      430),
    ('INVESTIMENTO', NULL,  'FUNDOS_INVESTIMENTO',       N'Fundos de Investimento',      'pie-chart-outline',                  440),
    ('INVESTIMENTO', NULL,  'CRIPTOMOEDAS',              N'Criptomoedas',                'logo-bitcoin',                       450),
    ('INVESTIMENTO', NULL,  'OUTROS_INVESTIMENTOS',      N'Outros investimentos',        'ellipsis-horizontal-circle-outline', 490)
) AS origem (movimento, natureza, codigo, nome, icone, ordem)
ON destino.codigo = origem.codigo
WHEN MATCHED THEN
    UPDATE SET movimento = origem.movimento,
               natureza  = origem.natureza,
               nome      = origem.nome,
               icone     = origem.icone,
               ordem     = origem.ordem
WHEN NOT MATCHED BY TARGET THEN
    INSERT (movimento, natureza, codigo, nome, icone, ordem)
    VALUES (origem.movimento, origem.natureza, origem.codigo, origem.nome, origem.icone, origem.ordem);

COMMIT TRANSACTION;
GO

/* ---------------------------------------------------------------------
   2) entrada: categoria + (para rendimentos) qual investimento rendeu
   --------------------------------------------------------------------- */
IF COL_LENGTH('dbo.entrada', 'categoria_id') IS NULL
    ALTER TABLE dbo.entrada ADD categoria_id INT NULL;

IF COL_LENGTH('dbo.entrada', 'categoria_investimento_id') IS NULL
    ALTER TABLE dbo.entrada ADD categoria_investimento_id INT NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_entrada_categoria')
    ALTER TABLE dbo.entrada
        ADD CONSTRAINT FK_entrada_categoria
        FOREIGN KEY (categoria_id) REFERENCES dbo.categoria (id);

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_entrada_categoria_investimento')
    ALTER TABLE dbo.entrada
        ADD CONSTRAINT FK_entrada_categoria_investimento
        FOREIGN KEY (categoria_investimento_id) REFERENCES dbo.categoria (id);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_entrada_usuario_data' AND object_id = OBJECT_ID('dbo.entrada'))
    CREATE NONCLUSTERED INDEX IX_entrada_usuario_data
        ON dbo.entrada (fk_user, data_registro) INCLUDE (valor, categoria_id);
GO

/* ---------------------------------------------------------------------
   3) saida: categoria do gasto
   --------------------------------------------------------------------- */
IF COL_LENGTH('dbo.saida', 'categoria_id') IS NULL
    ALTER TABLE dbo.saida ADD categoria_id INT NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_saida_categoria')
    ALTER TABLE dbo.saida
        ADD CONSTRAINT FK_saida_categoria
        FOREIGN KEY (categoria_id) REFERENCES dbo.categoria (id);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_saida_usuario_data' AND object_id = OBJECT_ID('dbo.saida'))
    CREATE NONCLUSTERED INDEX IX_saida_usuario_data
        ON dbo.saida (fk_user, data_registro) INCLUDE (valor, categoria_id);
GO

/* ---------------------------------------------------------------------
   4) TABELA investimento (aportes — dinheiro aplicado)
      Os RENDIMENTOS ficam em entrada (categoria RENDIMENTOS_INVESTIMENTOS),
      porque são dinheiro que entrou na conta.
   --------------------------------------------------------------------- */
IF OBJECT_ID('dbo.investimento', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.investimento (
        id               BIGINT IDENTITY(1,1) NOT NULL,
        fk_user          BIGINT         NOT NULL,
        categoria_id     INT            NOT NULL,   -- Renda Fixa, Cripto...
        nome             NVARCHAR(255)  NOT NULL,   -- qual investimento (ex.: CDB Banco X)
        valor            DECIMAL(38,2)  NOT NULL,
        data_registro    DATETIME2(6)   NOT NULL,
        obs              NVARCHAR(255)  NULL,
        -- Projeção (opcional): taxa informada pelo usuário ou de referência
        taxa_percentual  DECIMAL(9,4)   NULL,       -- ex.: 1.0000 = 1%
        periodo_taxa     VARCHAR(5)     NULL,       -- MES | ANO
        prazo_meses      INT            NULL,
        origem_taxa      VARCHAR(12)    NULL,       -- USUARIO | REFERENCIA
        CONSTRAINT PK_investimento PRIMARY KEY (id),
        CONSTRAINT FK_investimento_usuario   FOREIGN KEY (fk_user)      REFERENCES dbo.usuario (id),
        CONSTRAINT FK_investimento_categoria FOREIGN KEY (categoria_id) REFERENCES dbo.categoria (id),
        CONSTRAINT CK_investimento_valor     CHECK (valor > 0),
        CONSTRAINT CK_investimento_taxa      CHECK (taxa_percentual IS NULL OR taxa_percentual >= 0),
        CONSTRAINT CK_investimento_periodo   CHECK (periodo_taxa IS NULL OR periodo_taxa IN ('MES', 'ANO')),
        CONSTRAINT CK_investimento_prazo     CHECK (prazo_meses IS NULL OR prazo_meses > 0),
        CONSTRAINT CK_investimento_origem    CHECK (origem_taxa IS NULL OR origem_taxa IN ('USUARIO', 'REFERENCIA')),
        -- taxa e período andam juntos
        CONSTRAINT CK_investimento_taxa_periodo CHECK (
            (taxa_percentual IS NULL AND periodo_taxa IS NULL)
            OR (taxa_percentual IS NOT NULL AND periodo_taxa IS NOT NULL)
        )
    );

    CREATE NONCLUSTERED INDEX IX_investimento_usuario_data
        ON dbo.investimento (fk_user, data_registro) INCLUDE (valor, categoria_id);
END
GO

/* ---------------------------------------------------------------------
   5) Classifica o que já existe (só linhas ainda sem categoria)
   --------------------------------------------------------------------- */
BEGIN TRANSACTION;

-- Entradas
UPDATE e
SET e.categoria_id = c.id
FROM dbo.entrada e
JOIN dbo.categoria c
  ON c.codigo = CASE UPPER(LTRIM(RTRIM(e.tipo)))
                    WHEN 'SALARIO'     THEN 'SALARIO_TRABALHO'
                    WHEN 'EXTRA'       THEN 'TRABALHO_AUTONOMO'
                    WHEN 'RENDIMENTO'  THEN 'RENDIMENTOS_INVESTIMENTOS'
                    WHEN 'RENDIMENTOS' THEN 'RENDIMENTOS_INVESTIMENTOS'
                END
WHERE e.categoria_id IS NULL;

-- Rendimentos antigos: não se sabe qual investimento rendeu → "Outros investimentos"
UPDATE e
SET e.categoria_investimento_id = (SELECT id FROM dbo.categoria WHERE codigo = 'OUTROS_INVESTIMENTOS')
FROM dbo.entrada e
JOIN dbo.categoria c ON c.id = e.categoria_id
WHERE c.codigo = 'RENDIMENTOS_INVESTIMENTOS'
  AND e.categoria_investimento_id IS NULL;

-- Gastos (investimentos antigos ficam para o script 003)
UPDATE s
SET s.categoria_id = c.id
FROM dbo.saida s
JOIN dbo.categoria c
  ON c.codigo = CASE UPPER(LTRIM(RTRIM(s.tipo)))
                    WHEN 'FIXA'     THEN 'OUTROS_GASTOS_FIXOS'
                    WHEN 'FIXO'     THEN 'OUTROS_GASTOS_FIXOS'
                    WHEN 'VARIAVEL' THEN 'OUTROS_GASTOS_VARIAVEIS'
                END
WHERE s.categoria_id IS NULL;

COMMIT TRANSACTION;
GO

/* ---------------------------------------------------------------------
   Conferência
   --------------------------------------------------------------------- */
SELECT movimento, natureza, codigo, nome, icone
FROM dbo.categoria
ORDER BY ordem;

SELECT 'entrada' AS tabela, tipo, COUNT(*) AS linhas, SUM(CASE WHEN categoria_id IS NULL THEN 1 ELSE 0 END) AS sem_categoria
FROM dbo.entrada GROUP BY tipo
UNION ALL
SELECT 'saida', tipo, COUNT(*), SUM(CASE WHEN categoria_id IS NULL THEN 1 ELSE 0 END)
FROM dbo.saida GROUP BY tipo;
-- Esperado: sem_categoria = 0 em tudo, EXCETO saida/INVESTIMENTOS (vai no script 003).
