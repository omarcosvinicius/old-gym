-- Deixa cada pessoa excluir a PRÓPRIA conta pelo app: apaga o login e os dados, sem volta.
-- Rodar uma vez em Supabase > SQL Editor, depois do 1-banco.sql. Pode ser rodado de novo.
-- Instalar não apaga nada: só cria a função. Para conferir, rode depois o 2-teste-seguranca.sql.

begin;

create or replace function public.excluir_minha_conta() returns void
language plpgsql security definer set search_path = '' as $$
declare
  pessoa uuid := auth.uid(); -- vem do login; o app não escolhe quem é apagado
begin
  if pessoa is null then
    raise exception 'Entre na sua conta.' using errcode = '42501';
  end if;

  -- Só vale logo depois de digitar a senha: um celular esquecido aberto não basta.
  if not exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) as a
    where a ->> 'method' = 'password'
      and to_timestamp((a ->> 'timestamp')::double precision) > now() - interval '5 minutes'
  ) then
    raise exception 'Digite a senha de novo.' using errcode = '42501';
  end if;

  -- Os dados em public.estados saem junto (on delete cascade).
  delete from auth.users where id = pessoa;
  if not found then
    raise exception 'Conta não encontrada.' using errcode = '42501';
  end if;

  -- Registros de acesso com o e-mail, quando o projeto os guarda no banco.
  begin
    delete from auth.audit_log_entries where payload ->> 'actor_id' = pessoa::text;
  exception when others then null; -- não impede a exclusão da conta
  end;
end $$;

revoke all on function public.excluir_minha_conta() from public, anon, authenticated;
grant execute on function public.excluir_minha_conta() to authenticated;

commit;

notify pgrst, 'reload schema';
select 'PRONTO: a exclusão de conta está instalada. Agora rode o 2-teste-seguranca.sql' as resultado;
