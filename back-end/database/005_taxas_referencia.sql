/* =====================================================================
   MyFinances — 005_taxas_referencia.sql
   Etapa 6: taxas de referência para projetar investimentos.

   1. Tabela taxa_referencia: Selic, CDI, Poupança e IPCA. Os VALORES são
      preenchidos pelo back-end a partir da API pública e gratuita do
      Banco Central (SGS) — ao iniciar e todo dia às 7h. Este script só
      cria as linhas, sem inventar taxas.
   2. categoria ganha referencia_codigo + referencia_percentual: qual taxa
      serve de referência para cada tipo de investimento (ex.: Renda Fixa =
      100% do CDI). Renda variável e cripto não têm referência (não há taxa
      previsível): nelas a projeção usa só a taxa informada pela pessoa.

   Pode ser executado mais de uma vez. Rode ANTES de reiniciar o back-end.
   ===================================================================== */

USE MyFinances;
GO

SET XACT_ABORT ON;
GO

/* ---------------------------------------------------------------------
   0) Correção: tabela criada automaticamente pelo Hibernate antes deste
      script, com "id" SEM identity (o MERGE abaixo falharia com
      "Não é possível inserir o valor NULL na coluna 'id'").
      Só é recriada se estiver VAZIA — nenhum dado é perdido.
   --------------------------------------------------------------------- */
IF OBJECT_ID('dbo.taxa_referencia', 'U') IS NOT NULL
   AND COLUMNPROPERTY(OBJECT_ID('dbo.taxa_referencia'), 'id', 'IsIdentity') = 0
BEGIN
    IF EXISTS (SELECT 1 FROM dbo.taxa_referencia)
        THROW 50002, 'taxa_referencia tem dados e o id não é IDENTITY. Verifique manualmente antes de continuar.', 1;

    DROP TABLE dbo.taxa_referencia;
END
GO

/* ---------------------------------------------------------------------
   1) TABELA taxa_referencia
   --------------------------------------------------------------------- */
IF OBJECT_ID('dbo.taxa_referencia', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.taxa_referencia (
        id               INT IDENTITY(1,1) NOT NULL,
        codigo           VARCHAR(20)    NOT NULL,   -- SELIC | CDI | POUPANCA | IPCA
        nome             NVARCHAR(60)   NOT NULL,
        serie_sgs        INT            NOT NULL,   -- código da série no SGS do Banco Central
        taxa_anual       DECIMAL(9,4)   NULL,       -- % ao ano (nulo até a 1ª atualização)
        data_referencia  DATE           NULL,       -- data do valor no Banco Central
        atualizado_em    DATETIME2(6)   NULL,       -- quando o MyFinances buscou
        fonte            NVARCHAR(120)  NOT NULL,
        CONSTRAINT PK_taxa_referencia PRIMARY KEY (id),
        CONSTRAINT UQ_taxa_referencia_codigo UNIQUE (codigo),
        CONSTRAINT CK_taxa_referencia_taxa CHECK (taxa_anual IS NULL OR taxa_anual >= -100)
    );
END
GO

BEGIN TRANSACTION;

MERGE dbo.taxa_referencia AS destino
USING (VALUES
    ('SELIC',    N'Selic (meta)',              432,   N'Banco Central do Brasil — SGS 432'),
    ('CDI',      N'CDI',                       4389,  N'Banco Central do Brasil — SGS 4389'),
    ('POUPANCA', N'Poupança',                  195,   N'Banco Central do Brasil — SGS 195'),
    ('IPCA',     N'IPCA (inflação 12 meses)',  13522, N'Banco Central do Brasil — SGS 13522')
) AS origem (codigo, nome, serie_sgs, fonte)
ON destino.codigo = origem.codigo
WHEN MATCHED THEN
    UPDATE SET nome = origem.nome, serie_sgs = origem.serie_sgs, fonte = origem.fonte
WHEN NOT MATCHED BY TARGET THEN
    INSERT (codigo, nome, serie_sgs, fonte)
    VALUES (origem.codigo, origem.nome, origem.serie_sgs, origem.fonte);

COMMIT TRANSACTION;
GO

/* ---------------------------------------------------------------------
   2) Referência de cada tipo de investimento
   --------------------------------------------------------------------- */
IF COL_LENGTH('dbo.categoria', 'referencia_codigo') IS NULL
    ALTER TABLE dbo.categoria ADD referencia_codigo VARCHAR(20) NULL;

IF COL_LENGTH('dbo.categoria', 'referencia_percentual') IS NULL
    ALTER TABLE dbo.categoria ADD referencia_percentual DECIMAL(7,2) NULL;
GO

BEGIN TRANSACTION;

-- Valores típicos de mercado: liquidez diária e renda fixa costumam render perto de 100% do CDI.
UPDATE dbo.categoria SET referencia_codigo = 'CDI', referencia_percentual = 100
WHERE codigo IN ('RESERVA_EMERGENCIA', 'RENDA_FIXA', 'FUNDOS_INVESTIMENTO');

-- Sem taxa previsível: a projeção depende da taxa informada pela pessoa.
UPDATE dbo.categoria SET referencia_codigo = NULL, referencia_percentual = NULL
WHERE codigo IN ('RENDA_VARIAVEL', 'CRIPTOMOEDAS', 'OUTROS_INVESTIMENTOS');

COMMIT TRANSACTION;
GO

/* Conferência */
SELECT codigo, nome, serie_sgs, taxa_anual, data_referencia, atualizado_em FROM dbo.taxa_referencia;

SELECT codigo, nome, referencia_codigo, referencia_percentual
FROM dbo.categoria
WHERE movimento = 'INVESTIMENTO'
ORDER BY ordem;
