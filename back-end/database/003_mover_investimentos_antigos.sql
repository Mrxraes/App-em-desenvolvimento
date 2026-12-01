/* =====================================================================
   MyFinances — 003_mover_investimentos_antigos.sql
   Etapa 2: investimento deixa de ser gasto.

   Move as linhas de saida com tipo INVESTIMENTO(S) para a tabela
   investimento (categoria "Outros investimentos") e as remove de saida.
   Tudo numa única transação: ou move tudo, ou nada.

   Requer o script 002. Pode ser executado mais de uma vez (na segunda vez
   não encontra nada para mover).
   Rode junto com a subida do back-end da Etapa 2.
   ===================================================================== */

USE MyFinances;
GO

SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @outros INT = (SELECT id FROM dbo.categoria WHERE codigo = 'OUTROS_INVESTIMENTOS');

IF @outros IS NULL
    THROW 50001, 'Categoria OUTROS_INVESTIMENTOS não encontrada. Rode o script 002 antes.', 1;

-- Guarda quais linhas serão movidas (para apagar exatamente essas)
DECLARE @movidas TABLE (saida_id BIGINT PRIMARY KEY);

INSERT INTO @movidas (saida_id)
SELECT s.id
FROM dbo.saida s
WHERE s.categoria_id IS NULL
  AND UPPER(LTRIM(RTRIM(s.tipo))) IN ('INVESTIMENTO', 'INVESTIMENTOS')
  AND s.valor > 0;          -- valor <= 0 não é aceito em investimento: fica em saida (ver conferência)

-- 1) Copia para investimento
INSERT INTO dbo.investimento (fk_user, categoria_id, nome, valor, data_registro, obs)
SELECT s.fk_user, @outros, s.nome, s.valor, s.data_registro, s.obs
FROM dbo.saida s
JOIN @movidas m ON m.saida_id = s.id;

-- 2) Remove de saida
DELETE s
FROM dbo.saida s
JOIN @movidas m ON m.saida_id = s.id;

SELECT COUNT(*) AS investimentos_movidos FROM @movidas;

COMMIT TRANSACTION;
GO

/* Conferência: não deve sobrar investimento em saida */
SELECT COUNT(*) AS investimentos_restantes_em_saida
FROM dbo.saida
WHERE UPPER(LTRIM(RTRIM(tipo))) IN ('INVESTIMENTO', 'INVESTIMENTOS');

SELECT c.nome AS categoria, COUNT(*) AS aportes, SUM(i.valor) AS total
FROM dbo.investimento i
JOIN dbo.categoria c ON c.id = i.categoria_id
GROUP BY c.nome;
