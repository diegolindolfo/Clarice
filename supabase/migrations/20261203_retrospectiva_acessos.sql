-- ┌───────────────────────────────────────────────────────────────────┐
-- │ Rastreamento de acessos à Retrospectiva                           │
-- │                                                                   │
-- │ 1. Cria tabela `retrospectiva_acessos` com unicidade por          │
-- │    (aluno_matricula, ano) e contadores agregados.                 │
-- │ 2. Configura RLS restrito para usuários autenticados.             │
-- │ 3. Cria RPC pública `registrar_evento_retrospectiva` com          │
-- │    SECURITY DEFINER para registrar abertura, download e envio.    │
-- └───────────────────────────────────────────────────────────────────┘

create table if not exists public.retrospectiva_acessos (
  id bigint generated always as identity primary key,
  aluno_matricula bigint not null references public.alunos(matricula) on delete cascade,
  ano integer not null check (ano between 2024 and 2100),
  acessos integer not null default 0 check (acessos >= 0),
  downloads integer not null default 0 check (downloads >= 0),
  compartilhamentos integer not null default 0 check (compartilhamentos >= 0),
  primeiro_acesso timestamptz not null default now(),
  ultimo_acesso timestamptz not null default now(),
  constraint retrospectiva_acessos_aluno_ano_key unique (aluno_matricula, ano)
);

create index if not exists idx_retrospectiva_acessos_ano_ultimo
  on public.retrospectiva_acessos (ano, ultimo_acesso desc);

revoke all on table public.retrospectiva_acessos from anon;

alter table public.retrospectiva_acessos enable row level security;

drop policy if exists "authenticated_all_retrospectiva_acessos" on public.retrospectiva_acessos;
create policy "authenticated_all_retrospectiva_acessos"
  on public.retrospectiva_acessos
  for all
  to authenticated
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

create or replace function public.registrar_evento_retrospectiva(
  p_matricula bigint,
  p_ano integer,
  p_evento text default 'abertura'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_evento not in ('abertura', 'download', 'compartilhamento') then
    return;
  end if;

  if p_ano is null or p_ano < 2024 or p_ano > 2100 then
    return;
  end if;

  if p_matricula is null or not exists (
    select 1 from public.alunos where matricula = p_matricula
  ) then
    return;
  end if;

  insert into public.retrospectiva_acessos (
    aluno_matricula,
    ano,
    acessos,
    downloads,
    compartilhamentos,
    primeiro_acesso,
    ultimo_acesso
  )
  values (
    p_matricula,
    p_ano,
    case when p_evento = 'abertura' then 1 else 0 end,
    case when p_evento = 'download' then 1 else 0 end,
    case when p_evento = 'compartilhamento' then 1 else 0 end,
    now(),
    now()
  )
  on conflict (aluno_matricula, ano) do update set
    acessos = public.retrospectiva_acessos.acessos
      + case when p_evento = 'abertura' then 1 else 0 end,
    downloads = public.retrospectiva_acessos.downloads
      + case when p_evento = 'download' then 1 else 0 end,
    compartilhamentos = public.retrospectiva_acessos.compartilhamentos
      + case when p_evento = 'compartilhamento' then 1 else 0 end,
    ultimo_acesso = now();
end;
$$;

revoke all on function public.registrar_evento_retrospectiva(bigint, integer, text) from public;
grant execute on function public.registrar_evento_retrospectiva(bigint, integer, text) to anon, authenticated;
