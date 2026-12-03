-- ┌───────────────────────────────────────────────────────────────────┐
-- │ RPC get_passaporte_ano(matricula, ano)                            │
-- │                                                                   │
-- │ Calcula o ranking anual e o ranking por turma histórica usando    │
-- │ `sala_na_data` dos empréstimos do ano solicitado, preservando     │
-- │ os resultados da Retrospectiva após a virada de turmas.           │
-- └───────────────────────────────────────────────────────────────────┘

create or replace function public.get_passaporte_ano(p_matricula bigint, p_ano integer)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_result json;
  v_turma_id int;
  v_turma_ano text;
  v_inicio date;
  v_fim date;
begin
  if p_ano is null or p_ano < 2024 or p_ano > 2100 then
    return null;
  end if;

  select a.turma_id into v_turma_id
  from public.alunos a
  where a.matricula = p_matricula;

  if not found then
    return null;
  end if;

  v_inicio := make_date(p_ano, 1, 1);
  v_fim := make_date(p_ano, 12, 31);

  -- Turma do aluno no ano de referência (pela sala_na_data mais frequente nos empréstimos do ano;
  -- se não houver empréstimos no ano, usa a turma atual cadastrada).
  select nullif(trim(e.sala_na_data), '')
  into v_turma_ano
  from public.emprestimos e
  where e.aluno_matricula = p_matricula
    and e.data_saida between v_inicio and v_fim
    and nullif(trim(e.sala_na_data), '') is not null
  group by nullif(trim(e.sala_na_data), '')
  order by count(*) desc, max(e.data_saida) desc
  limit 1;

  if v_turma_ano is null and v_turma_id is not null then
    select t.nome into v_turma_ano
    from public.turmas t
    where t.id = v_turma_id;
  end if;

  with empr as (
    select
      e.id,
      e.status,
      e.data_saida,
      e.data_devolucao_real,
      coalesce(e.data_devolucao_renovada, e.data_devolucao_prevista) as prazo_final,
      ac.titulo,
      ac.autor,
      ac.tipo,
      ac.genero,
      ac.imagem_url
    from public.emprestimos e
    join public.livros_exemplares le on le.id = e.exemplar_id
    join public.acervo ac on ac.id = le.acervo_id
    where e.aluno_matricula = p_matricula
  ),
  totais_geral as (
    select
      e.aluno_matricula as matricula,
      count(*) as total
    from public.emprestimos e
    where e.status = 'DEVOLVIDO'
      and e.data_devolucao_real between v_inicio and v_fim
    group by e.aluno_matricula
  ),
  totais_turma as (
    select
      e.aluno_matricula as matricula,
      count(*) as total
    from public.emprestimos e
    where v_turma_ano is not null
      and e.status = 'DEVOLVIDO'
      and e.data_devolucao_real between v_inicio and v_fim
      and nullif(trim(e.sala_na_data), '') = v_turma_ano
    group by e.aluno_matricula
  ),
  rk_geral as (
    select matricula, total, row_number() over (order by total desc, matricula) as pos
    from totais_geral
  ),
  rk_turma as (
    select matricula, total, row_number() over (order by total desc, matricula) as pos
    from totais_turma
  )
  select json_build_object(
    'ano', p_ano,
    'turma_ano', v_turma_ano,
    'aluno', (
      select json_build_object(
        'matricula', a.matricula,
        'nome', a.nome,
        'turma', t.nome,
        'turma_id', a.turma_id,
        'foto_url', a.foto_url,
        'ativo', a.ativo
      )
      from public.alunos a
      left join public.turmas t on t.id = a.turma_id
      where a.matricula = p_matricula
    ),
    'carimbos', coalesce(
      (select json_agg(
        json_build_object(
          'emprestimo_id', empr.id,
          'titulo', empr.titulo,
          'autor', empr.autor,
          'tipo', empr.tipo,
          'genero', empr.genero,
          'imagem_url', empr.imagem_url,
          'data_saida', empr.data_saida,
          'data_devolucao_real', empr.data_devolucao_real,
          'prazo_final', empr.prazo_final,
          'status', empr.status
        ) order by empr.data_saida desc
      ) from empr),
      '[]'::json
    ),
    'ranking', json_build_object(
      'geral', (select pos from rk_geral where matricula = p_matricula),
      'geralTotal', (select count(*) from rk_geral),
      'turma', (select pos from rk_turma where matricula = p_matricula),
      'turmaTotal', (select count(*) from rk_turma),
      'totalAluno', coalesce((select total from totais_geral where matricula = p_matricula), 0)
    )
  )
  into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_passaporte_ano(bigint, integer) from public;
grant execute on function public.get_passaporte_ano(bigint, integer) to anon, authenticated;
