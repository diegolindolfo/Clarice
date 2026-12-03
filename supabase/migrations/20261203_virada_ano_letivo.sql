-- ┌───────────────────────────────────────────────────────────────────┐
-- │ Histórico anual de turmas e RPC de virada do ano letivo           │
-- │                                                                   │
-- │ 1. Cria `alunos_turmas_historico` com RLS para autenticados.      │
-- │ 2. Cria `virar_ano_letivo(p_ano_origem, p_retidos)` para gravar o │
-- │    snapshot, inativar concluintes do 3º ano e promover 1º e 2º.   │
-- └───────────────────────────────────────────────────────────────────┘

create table if not exists public.alunos_turmas_historico (
  id bigint generated always as identity primary key,
  aluno_matricula bigint not null references public.alunos(matricula) on delete cascade,
  ano integer not null check (ano between 2024 and 2100),
  turma_nome text not null,
  situacao text not null check (situacao in ('promovido', 'retido', 'concluinte', 'equipe', 'mantido')),
  registrado_em timestamptz not null default now(),
  constraint alunos_turmas_historico_aluno_ano_key unique (aluno_matricula, ano)
);

create index if not exists idx_alunos_turmas_historico_ano
  on public.alunos_turmas_historico (ano);

revoke all on table public.alunos_turmas_historico from anon;

alter table public.alunos_turmas_historico enable row level security;

create policy "authenticated_all_alunos_turmas_historico"
  on public.alunos_turmas_historico
  for all
  to authenticated
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

create or replace function public.virar_ano_letivo(
  p_ano_origem integer,
  p_retidos bigint[] default '{}'
)
returns json
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_retidos bigint[] := coalesce(p_retidos, '{}');
  v_promovidos int := 0;
  v_concluintes int := 0;
  v_retidos_count int := 0;
  v_equipe int := 0;
  v_mantidos int := 0;
begin
  if auth.uid() is null then
    raise exception 'Não autenticado';
  end if;

  if p_ano_origem is null or p_ano_origem < 2024 or p_ano_origem > 2100 then
    raise exception 'Ano de origem inválido';
  end if;

  if exists (
    select 1 from public.alunos_turmas_historico where ano = p_ano_origem
  ) then
    raise exception 'A virada de % já foi realizada', p_ano_origem;
  end if;

  -- Garante a existência das turmas de destino (ex.: 1º A -> 2º A, 2º A -> 3º A)
  insert into public.turmas (nome)
  select distinct ((m[1]::int + 1)::text || 'º ' || trim(m[2]))
  from public.turmas t
  cross join lateral regexp_match(t.nome, '^([12])º\s*(.+)$') as m
  where not exists (
    select 1
    from public.turmas td
    where td.nome = ((m[1]::int + 1)::text || 'º ' || trim(m[2]))
  );

  -- 1) Snapshot do ano de origem para todos os alunos ativos com turma
  insert into public.alunos_turmas_historico (
    aluno_matricula,
    ano,
    turma_nome,
    situacao
  )
  select
    a.matricula,
    p_ano_origem,
    t.nome,
    case
      when a.matricula = any(v_retidos) then 'retido'
      when upper(trim(t.nome)) = 'EEEP' then 'equipe'
      when t.nome ~ '^3º\s*.+$' then 'concluinte'
      when t.nome ~ '^[12]º\s*.+$' then 'promovido'
      else 'mantido'
    end
  from public.alunos a
  join public.turmas t on t.id = a.turma_id
  where a.ativo = true;

  -- 2) Inativar concluintes (3º ano, exceto retidos), preservando turma_id para o passaporte
  update public.alunos a
  set ativo = false
  from public.turmas t
  where a.turma_id = t.id
    and a.ativo = true
    and t.nome ~ '^3º\s*.+$'
    and not (a.matricula = any(v_retidos));

  -- 3) Promover 1º -> 2º e 2º -> 3º em um único UPDATE para evitar cascata
  with mapa as (
    select
      t_orig.id as orig_id,
      t_dest.id as dest_id
    from public.turmas t_orig
    cross join lateral regexp_match(t_orig.nome, '^([12])º\s*(.+)$') as m
    join public.turmas t_dest
      on t_dest.nome = ((m[1]::int + 1)::text || 'º ' || trim(m[2]))
  )
  update public.alunos a
  set turma_id = mapa.dest_id
  from mapa
  where a.turma_id = mapa.orig_id
    and a.ativo = true
    and not (a.matricula = any(v_retidos));

  select
    count(*) filter (where situacao = 'promovido'),
    count(*) filter (where situacao = 'concluinte'),
    count(*) filter (where situacao = 'retido'),
    count(*) filter (where situacao = 'equipe'),
    count(*) filter (where situacao = 'mantido')
  into v_promovidos, v_concluintes, v_retidos_count, v_equipe, v_mantidos
  from public.alunos_turmas_historico
  where ano = p_ano_origem;

  return json_build_object(
    'promovidos', coalesce(v_promovidos, 0),
    'concluintes', coalesce(v_concluintes, 0),
    'retidos', coalesce(v_retidos_count, 0),
    'equipe', coalesce(v_equipe, 0),
    'mantidos', coalesce(v_mantidos, 0)
  );
end;
$$;

revoke all on function public.virar_ano_letivo(integer, bigint[]) from public, anon;
grant execute on function public.virar_ano_letivo(integer, bigint[]) to authenticated;
