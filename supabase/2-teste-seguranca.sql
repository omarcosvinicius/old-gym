-- Testa se uma pessoa consegue ver ou mexer nos dados de outra.
-- Rodar em Supabase > SQL Editor, depois do 1-banco.sql e do 4-excluir-conta.sql.
-- Cria duas pessoas de mentira e DESFAZ tudo no final: não deixa nada no banco.
-- Resultado esperado: uma linha dizendo "TUDO CERTO". Qualquer falha aparece como erro.

begin;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'pessoa-a@teste.invalid'),
  ('00000000-0000-4000-8000-00000000000b', 'pessoa-b@teste.invalid');

set local role authenticated;

-- Pessoa A grava os dados dela
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
insert into public.estados (dados, chaves) values ('{"v":1,"iv":"x","c":"A"}', '{"senhas":[],"recuperacao":{}}');

-- Pessoa B tenta de tudo
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
do $$
declare n int;
begin
  select count(*) into n from public.estados;
  if n <> 0 then raise exception 'FALHA: B enxerga dados de outra pessoa'; end if;

  update public.estados set dados = '{"v":1,"iv":"x","c":"invasor"}' where true;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: B alterou dados de outra pessoa'; end if;

  begin
    insert into public.estados (user_id, dados, chaves)
      values ('00000000-0000-4000-8000-00000000000a', '{"v":1,"iv":"x","c":"x"}', '{"senhas":[],"recuperacao":{}}');
    raise exception 'FALHA: B escolheu o dono da linha';
  exception when insufficient_privilege then null;
  end;

  begin
    delete from public.estados where true;
    raise exception 'FALHA: B tem permissão de apagar';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Pessoa A continua com tudo certo, e a revisão é contada pelo banco
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
do $$
declare r public.estados;
begin
  update public.estados set dados = '{"v":1,"iv":"x","c":"A2"}' where true;
  select * into strict r from public.estados;
  if r.dados->>'c' <> 'A2' or r.revisao <> 2 then raise exception 'FALHA: gravação da pessoa A'; end if;

  begin
    update public.estados set dados = '{"treinos":[]}' where true;
    raise exception 'FALHA: o banco aceitou dados sem criptografia';
  exception when check_violation then null;
  end;

  begin
    update public.estados set revisao = 99 where true;
    raise exception 'FALHA: a pessoa alterou o número da revisão';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Quem não fez login não acessa nada
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $$
begin
  begin
    perform 1 from public.estados;
    raise exception 'FALHA: visitante sem login consegue ler a tabela';
  exception when insufficient_privilege then null;
  end;
end $$;

do $$
begin
  begin
    perform public.excluir_minha_conta();
    raise exception 'FALHA: visitante sem login consegue chamar a exclusão de conta';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Excluir a conta: só a própria, e só logo depois de digitar a senha
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
insert into public.estados (dados, chaves) values ('{"v":1,"iv":"x","c":"B"}', '{"senhas":[],"recuperacao":{}}');
do $$
declare
  login text := '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated","amr":[{"method":"password","timestamp":%s}]}';
begin
  begin
    perform public.excluir_minha_conta();
    raise exception 'FALHA: excluiu a conta sem a senha';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claims', format(login, extract(epoch from now())::bigint - 3600), true);
  begin
    perform public.excluir_minha_conta();
    raise exception 'FALHA: excluiu a conta com um login antigo';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claims', format(login, extract(epoch from now())::bigint), true);
  perform public.excluir_minha_conta();
end $$;

reset role;
do $$
declare
  a uuid := '00000000-0000-4000-8000-00000000000a';
  b uuid := '00000000-0000-4000-8000-00000000000b';
begin
  if exists (select 1 from auth.users where id = b) then raise exception 'FALHA: o login de B continua'; end if;
  if exists (select 1 from public.estados where user_id = b) then raise exception 'FALHA: os dados de B continuam'; end if;
  if not exists (select 1 from auth.users where id = a) or not exists (select 1 from public.estados where user_id = a) then
    raise exception 'FALHA: a exclusão de B mexeu na conta de A';
  end if;
end $$;

rollback;

select 'TUDO CERTO: cada pessoa só acessa e só exclui a própria conta, e só entram dados embaralhados' as resultado;
