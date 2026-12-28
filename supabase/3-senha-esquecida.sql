-- Alguém esqueceu a senha? Isto cria uma senha provisória, SEM apagar os dados.
-- Nunca apague o usuário no painel: isso apaga também os dados dele.
-- 1. Troque o e-mail e a senha provisória abaixo e rode no SQL Editor (não salve no repositório).
-- 2. A pessoa abre o app > Conta > Entrar > "Primeiro acesso ou esqueci a senha",
--    usa a senha provisória, cria uma nova e digita o código de recuperação.
-- Sem o código de recuperação, os dados não podem ser abertos por ninguém.
update auth.users
   set encrypted_password = extensions.crypt('TROQUE-ESTA-SENHA-PROVISORIA', extensions.gen_salt('bf'))
 where email = 'pessoa@exemplo.com'
returning email;
