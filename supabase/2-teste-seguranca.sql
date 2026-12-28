-- Testa se uma pessoa consegue ver ou mexer nos dados de outra.
-- Rodar em Supabase > SQL Editor, depois do 1-banco.sql.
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

reset role;
rollback;

select 'TUDO CERTO: cada pessoa só acessa os próprios dados, e só entram dados embaralhados' as resultado;
