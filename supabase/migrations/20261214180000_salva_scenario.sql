-- Fase 4: salva uno scenario e i suoi indicatori in un'unica transazione.
-- Con scenario_id aggiorna quello esistente, altrimenti ne crea uno nuovo.
-- security invoker: valgono le policy RLS dell'utente.
create function public.salva_scenario(
  nome text,
  modifiche jsonb,
  indicatori jsonb,
  scenario_id uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  salvato uuid;
begin
  if scenario_id is null then
    insert into public.scenarios (department_id, nome, modifiche)
    select d.id, btrim(salva_scenario.nome), salva_scenario.modifiche
    from public.departments d
    where d.organization_id = private.current_organization_id()
      and d.tipo = 'support'
    returning id into salvato;
  else
    -- L'update blocca la riga: due salvataggi insieme si mettono in fila.
    update public.scenarios s
    set nome = btrim(salva_scenario.nome), modifiche = salva_scenario.modifiche
    where s.id = salva_scenario.scenario_id
    returning s.id into salvato;
  end if;

  if salvato is null then
    raise exception 'Scenario o reparto non trovato' using errcode = 'P0002';
  end if;

  -- Si conserva solo il risultato delle modifiche attuali.
  delete from public.scenario_results r where r.scenario_id = salvato;
  insert into public.scenario_results (scenario_id, indicatori)
  values (salvato, salva_scenario.indicatori);

  return salvato;
end;
$$;
grant execute on function public.salva_scenario(text, jsonb, jsonb, uuid)
  to authenticated;
