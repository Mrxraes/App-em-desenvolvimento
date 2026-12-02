/* =====================================================================
   MyFinances — PostgreSQL — 000_permissoes.sql

   Rode conectado como superusuário (postgres), no banco "myFinances":
   pgAdmin → servidor PostgreSQL 18 → botão direito em myFinances → Query Tool
   (Auto commit ligado) → colar este arquivo → F5.

   ATENÇÃO: o banco se chama "myFinances" (F maiúsculo). No PostgreSQL,
   nomes sem aspas viram minúsculos, por isso ele aparece sempre entre aspas.

   - Libera o login do usuário da aplicação.
   - Dá acesso de leitura/gravação a TODAS as tabelas e aos contadores de id
     (as tabelas foram criadas pelo postgres, que é o dono delas).
   - Tabelas criadas no futuro pelo postgres já nascem liberadas.
   A senha NÃO está aqui: ela já foi definida quando o usuário foi criado.
   Pode ser executado mais de uma vez.
   ===================================================================== */

ALTER ROLE myfinances_app LOGIN;

GRANT CONNECT, TEMPORARY ON DATABASE "myFinances" TO myfinances_app;
GRANT USAGE, CREATE ON SCHEMA public TO myfinances_app;

-- Tabelas e contadores de id (IDENTITY) que já existem
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO myfinances_app;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO myfinances_app;

-- Tabelas e contadores que o postgres criar daqui para frente
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO myfinances_app;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO myfinances_app;

/* Conferência: login = true e as tabelas com select/insert = true */
SELECT rolname, rolcanlogin FROM pg_roles WHERE rolname = 'myfinances_app';

SELECT table_name,
       has_table_privilege('myfinances_app', 'public.' || table_name, 'SELECT') AS pode_ler,
       has_table_privilege('myfinances_app', 'public.' || table_name, 'INSERT') AS pode_gravar
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;
