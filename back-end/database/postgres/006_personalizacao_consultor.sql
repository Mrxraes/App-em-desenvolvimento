/* =====================================================================
   Saldin — PostgreSQL — 006_personalizacao_consultor.sql

   Personalização do consultor financeiro (assistente do chat), por usuário:
   - personalidade: SERIO, MENINAS, PARCEIRO ou ESTRATEGISTA
   - emojis: quantos emojis o consultor usa — NENHUM, POUCO, MEDIO ou MUITO

   Uma linha por usuário. Quem nunca escolheu NÃO tem linha: o back-end usa
   o padrão (PARCEIRO, sem emojis). Excluir o usuário apaga a linha (CASCADE).

   RODE ESTE SCRIPT NO BANCO ANTES DE SUBIR O BACK-END NOVO: o back-end confere
   as tabelas ao ligar (ddl-auto=validate) e não sobe sem elas.
   Rode como superusuário (postgres), no banco do Saldin: pgAdmin → Query Tool
   → colar este arquivo → F5. No Neon: SQL Editor → colar → Run.
   Pode ser executado mais de uma vez.
   ===================================================================== */

BEGIN;

CREATE TABLE IF NOT EXISTS preferencias_consultor (
    fk_usuario        BIGINT       PRIMARY KEY REFERENCES usuario (id) ON DELETE CASCADE,
    personalidade     VARCHAR(20)  NOT NULL DEFAULT 'PARCEIRO',
    emojis            VARCHAR(10)  NOT NULL DEFAULT 'NENHUM',
    data_atualizacao  TIMESTAMPTZ  NOT NULL,
    CONSTRAINT ck_preferencias_consultor_personalidade
        CHECK (personalidade IN ('SERIO', 'MENINAS', 'PARCEIRO', 'ESTRATEGISTA')),
    CONSTRAINT ck_preferencias_consultor_emojis
        CHECK (emojis IN ('NENHUM', 'POUCO', 'MEDIO', 'MUITO'))
);

COMMIT;

-- Conferência: deve listar as 4 colunas
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'preferencias_consultor'
ORDER BY ordinal_position;
