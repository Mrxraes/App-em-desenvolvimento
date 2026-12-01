/* =====================================================================
   MyFinances — 001_login_google.sql
   Etapa 1: suporte ao login com Google na tabela usuario.

   Pode ser executado mais de uma vez (cada passo verifica antes de alterar).
   Execute no banco MyFinances (SQL Server) ANTES de subir o back-end novo,
   ou logo depois — o Hibernate (ddl-auto=update) também cria as colunas,
   mas NÃO cria o índice filtrado, NÃO tira o NOT NULL da senha e NÃO
   preenche o provedor das contas antigas. Por isso este script é necessário.
   ===================================================================== */

USE MyFinances;
GO

SET XACT_ABORT ON;
BEGIN TRANSACTION;

/* 1) Coluna google_id (nula para contas locais) */
IF COL_LENGTH('dbo.usuario', 'google_id') IS NULL
    ALTER TABLE dbo.usuario ADD google_id VARCHAR(255) NULL;

/* 2) Coluna provedor_login ('LOCAL' ou 'GOOGLE') */
IF COL_LENGTH('dbo.usuario', 'provedor_login') IS NULL
    ALTER TABLE dbo.usuario ADD provedor_login VARCHAR(20) NULL;

COMMIT TRANSACTION;
GO

BEGIN TRANSACTION;

/* 3) Contas já existentes foram todas criadas com e-mail e senha */
UPDATE dbo.usuario
SET provedor_login = 'LOCAL'
WHERE provedor_login IS NULL;

/* 4) Só aceita os valores válidos */
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_usuario_provedor_login')
    ALTER TABLE dbo.usuario
        ADD CONSTRAINT CK_usuario_provedor_login
        CHECK (provedor_login IN ('LOCAL', 'GOOGLE'));

/* 5) google_id único, mas permitindo vários NULL
      (UNIQUE comum no SQL Server só aceita um único NULL) */
IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'UX_usuario_google_id'
                 AND object_id = OBJECT_ID('dbo.usuario'))
    CREATE UNIQUE NONCLUSTERED INDEX UX_usuario_google_id
        ON dbo.usuario (google_id)
        WHERE google_id IS NOT NULL;

/* 6) senha passa a aceitar NULL (conta Google sem senha opcional).
      Mantém o tipo/tamanho atual da coluna. */
DECLARE @tipo NVARCHAR(128), @tamanho INT, @sql NVARCHAR(400);

SELECT @tipo = DATA_TYPE, @tamanho = CHARACTER_MAXIMUM_LENGTH
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME = 'usuario'
  AND COLUMN_NAME = 'senha' AND IS_NULLABLE = 'NO';

IF @tipo IS NOT NULL
BEGIN
    SET @sql = N'ALTER TABLE dbo.usuario ALTER COLUMN senha '
             + @tipo
             + N'(' + CASE WHEN @tamanho = -1 THEN N'MAX' ELSE CAST(@tamanho AS NVARCHAR(10)) END + N')'
             + N' NULL;';
    EXEC sp_executesql @sql;
END

COMMIT TRANSACTION;
GO

/* Conferência */
SELECT COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, IS_NULLABLE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'usuario'
  AND COLUMN_NAME IN ('senha', 'google_id', 'provedor_login');

SELECT provedor_login, COUNT(*) AS total
FROM dbo.usuario
GROUP BY provedor_login;
