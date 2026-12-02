/* =====================================================================
   MyFinances — PostgreSQL — 003_tentativas_codigo.sql

   O limite de tentativas passa a valer também para o código de 6 dígitos.
   A coluna "tipo" separa as contagens:
     SENHA  -> senha errada no login
     CODIGO -> código de 6 dígitos errado
   Acertar a senha zera só as falhas de SENHA (as de CODIGO continuam contando).
   Linhas que já existiam ficam como SENHA.

   Rode no banco "myFinances" depois do 002. Pode ser executado mais de uma vez.
   ===================================================================== */

ALTER TABLE tentativa_login ADD COLUMN IF NOT EXISTS tipo VARCHAR(10) NOT NULL DEFAULT 'SENHA';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_tentativa_login_tipo') THEN
        ALTER TABLE tentativa_login
            ADD CONSTRAINT ck_tentativa_login_tipo CHECK (tipo IN ('SENHA', 'CODIGO'));
    END IF;
END $$;

-- A consulta agora filtra também pelo tipo
DROP INDEX IF EXISTS ix_tentativa_login_email_data;
CREATE INDEX IF NOT EXISTS ix_tentativa_login_email_tipo_data ON tentativa_login (email, tipo, data_tentativa);

/* Conferência */
SELECT column_name, data_type, column_default FROM information_schema.columns
WHERE table_name = 'tentativa_login' ORDER BY ordinal_position;
