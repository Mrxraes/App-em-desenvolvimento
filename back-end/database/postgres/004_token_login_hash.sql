/* =====================================================================
   MyFinances — PostgreSQL — 004_token_login_hash.sql

   A tabela token_login passa a guardar só o HASH SHA-256 do token de login
   (o app continua recebendo o token; o banco nunca mais o guarda em texto puro).
   Este script converte as sessões que já existem, para ninguém precisar entrar de novo.

   A estrutura da tabela NÃO muda (a coluna token já tem 255 caracteres; o hash tem 64).

   Rode no banco "myFinances" depois do 003, junto com a versão do back-end que usa hash.
   Pode ser executado mais de uma vez: linhas que já são hash (64 caracteres hexadecimais)
   não são alteradas.
   ===================================================================== */

UPDATE token_login
SET token = encode(sha256(convert_to(token, 'UTF8')), 'hex')
WHERE token !~ '^[0-9a-f]{64}$';
