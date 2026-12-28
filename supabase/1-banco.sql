-- Old Academy: tabela dos dados na nuvem.
-- Rodar uma vez em Supabase > SQL Editor. Pode ser rodado de novo sem perder dados.
-- O app embaralha tudo no aparelho antes de enviar (cripto.js): aqui só chegam dados ilegíveis.
-- Cada pessoa tem UMA linha, e só ela consegue ler ou alterar essa linha.

begin;

create table if not exists public.estados (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  dados jsonb not null,
  revisao bigint not null default 1,
  atualizado_em timestamptz not null default now(),
  constraint dados_e_objeto check (jsonb_typeof(dados) = 'object'),
  constraint dados_tamanho check (octet_length(dados::text) <= 2000000)
);

-- Chave-mestra trancada pela senha e pelo código de recuperação da pessoa.
alter table public.estados add column if not exists chaves jsonb not null;

-- O próprio banco recusa dados que não estejam no formato embaralhado.
alter table public.estados drop constraint if exists so_embaralhado;
alter table public.estados add constraint so_embaralhado check (
  dados ?& array['v', 'iv', 'c'] and dados - array['v', 'iv', 'c'] = '{}'::jsonb
  and chaves ?& array['senhas', 'recuperacao'] and chaves - array['senhas', 'recuperacao'] = '{}'::jsonb
  and octet_length(chaves::text) <= 10000
);

-- Tranca: sem regra que libere, ninguém acessa nada.
alter table public.estados enable row level security;
alter table public.estados force row level security;

-- Quem não fez login não tem permissão nenhuma. Quem fez só mexe no necessário:
-- não escolhe o dono da linha nem o número da revisão, e não apaga.
revoke all on public.estados from public, anon, authenticated;
grant select on public.estados to authenticated;
grant insert (dados, chaves), update (dados, chaves) on public.estados to authenticated;

drop policy if exists "ler o proprio" on public.estados;
create policy "ler o proprio" on public.estados
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "criar o proprio" on public.estados;
create policy "criar o proprio" on public.estados
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "alterar o proprio" on public.estados;
create policy "alterar o proprio" on public.estados
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- O banco conta as revisões. O app usa o número para não gravar por cima
-- de uma alteração feita em outro aparelho.
create or replace function public.estados_nova_revisao() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- trocar a senha mexe só nas chaves e não conta como mudança nos dados
  new.revisao := old.revisao + (new.dados is distinct from old.dados)::int;
  new.atualizado_em := now();
  return new;
end $$;
revoke all on function public.estados_nova_revisao() from public, anon, authenticated;

drop trigger if exists estados_nova_revisao on public.estados;
create trigger estados_nova_revisao before update on public.estados
  for each row execute function public.estados_nova_revisao();

commit;
