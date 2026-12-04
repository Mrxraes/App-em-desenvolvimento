/* =====================================================================
   Teste de carga (k6) — LIMPEZA
   Apaga tudo dos usuários de teste k6.usuario*@exemplo.com (e só deles).
   ===================================================================== */

DELETE FROM token_login           WHERE usuario_id IN (SELECT id FROM usuario WHERE email LIKE 'k6.usuario%@exemplo.com');
DELETE FROM token_confirmar_email WHERE usuario_id IN (SELECT id FROM usuario WHERE email LIKE 'k6.usuario%@exemplo.com');
DELETE FROM token_redefinir_senha WHERE usuario_id IN (SELECT id FROM usuario WHERE email LIKE 'k6.usuario%@exemplo.com');
DELETE FROM codigo_temporario     WHERE fk_user    IN (SELECT id FROM usuario WHERE email LIKE 'k6.usuario%@exemplo.com');
DELETE FROM entrada               WHERE fk_user    IN (SELECT id FROM usuario WHERE email LIKE 'k6.usuario%@exemplo.com');
DELETE FROM saida                 WHERE fk_user    IN (SELECT id FROM usuario WHERE email LIKE 'k6.usuario%@exemplo.com');
DELETE FROM investimento          WHERE fk_user    IN (SELECT id FROM usuario WHERE email LIKE 'k6.usuario%@exemplo.com');
DELETE FROM usuario               WHERE email LIKE 'k6.usuario%@exemplo.com';
