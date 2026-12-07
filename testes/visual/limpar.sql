/* =====================================================================
   Teste visual — LIMPEZA
   Apaga o usuário de teste visual (visual.teste@exemplo.com) e tudo dele.
   Rode SÓ no banco LOCAL. Nunca no Neon.
   ===================================================================== */

DELETE FROM token_login           WHERE usuario_id IN (SELECT id FROM usuario WHERE email = 'visual.teste@exemplo.com');
DELETE FROM token_confirmar_email WHERE usuario_id IN (SELECT id FROM usuario WHERE email = 'visual.teste@exemplo.com');
DELETE FROM token_redefinir_senha WHERE usuario_id IN (SELECT id FROM usuario WHERE email = 'visual.teste@exemplo.com');
DELETE FROM codigo_temporario     WHERE fk_user    IN (SELECT id FROM usuario WHERE email = 'visual.teste@exemplo.com');
DELETE FROM entrada               WHERE fk_user    IN (SELECT id FROM usuario WHERE email = 'visual.teste@exemplo.com');
DELETE FROM saida                 WHERE fk_user    IN (SELECT id FROM usuario WHERE email = 'visual.teste@exemplo.com');
DELETE FROM investimento          WHERE fk_user    IN (SELECT id FROM usuario WHERE email = 'visual.teste@exemplo.com');
DELETE FROM usuario               WHERE email = 'visual.teste@exemplo.com';
