-- Correzioni emerse dalla revisione delle fasi 1-3.

-- ------------------------------------------------- Permessi predefiniti
-- Tabelle e funzioni future nascono chiuse: ogni migrazione deve concedere
-- in modo esplicito ciò che serve.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
alter default privileges for role postgres
  revoke execute on functions from public;

-- ------------------------------------------------- Limiti sui valori
-- I limiti superiori escludono anche NaN, che in Postgres è maggiore di tutto.
alter table public.departments
  add check (sla_target_hours <= 1000);
alter table public.ticket_categories
  add check (volume_mensile <= 1000000),
  add check (aht_minuti <= 10000);
alter table public.members
  add check (costo_mensile <= 1000000),
  add check (cardinality(competenze) <= 50);
alter table public.tools
  add check (costo_mensile <= 1000000),
  add check (octet_length(effetti::text) <= 20000);
alter table public.process_steps
  add check (tempo_minuti <= 100000),
  add check (char_length(responsabile) <= 120);
alter table public.scenarios
  add check (octet_length(modifiche::text) <= 50000);
alter table public.scenario_results
  add check (octet_length(indicatori::text) <= 50000);

-- ------------------------------------------------- Salvataggio onboarding
-- Salva uno o più passi in un'unica transazione. Il blocco sulla riga del
-- reparto mette in fila i salvataggi contemporanei (doppio clic, due schede).
-- security invoker: valgono le policy RLS dell'utente.
create function public.salva_onboarding(
  persone jsonb default null,
  categorie jsonb default null,
  copertura jsonb default null,
  strumenti jsonb default null,
  completa boolean default false
)
-- true se l'onboarding risulta concluso (ora o già in precedenza).
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  org uuid := private.current_organization_id();
  reparto uuid;
  completato timestamptz;
begin
  if org is null then
    raise exception 'Organizzazione mancante' using errcode = '42501';
  end if;

  insert into public.departments (organization_id, tipo)
  values (org, 'support')
  on conflict (organization_id, tipo) do nothing;

  select d.id, d.onboarding_completato_il into strict reparto, completato
  from public.departments d
  where d.organization_id = org and d.tipo = 'support'
  for update;

  -- Dopo la conclusione il wizard non può più sovrascrivere i dati.
  if completato is not null then
    return true;
  end if;

  if persone is not null then
    insert into public.members (id, department_id, nome, costo_mensile, ore_settimanali)
    select p.id, reparto, p.nome, p."costoMensile", p."oreSettimanali"
    from jsonb_to_recordset(persone)
      as p(id uuid, nome text, "costoMensile" numeric, "oreSettimanali" numeric)
    on conflict (id) do update set
      nome = excluded.nome,
      costo_mensile = excluded.costo_mensile,
      ore_settimanali = excluded.ore_settimanali;

    delete from public.members m
    where m.department_id = reparto
      and m.id not in (select (p ->> 'id')::uuid from jsonb_array_elements(persone) p);
  end if;

  if categorie is not null then
    insert into public.ticket_categories (id, department_id, nome, volume_mensile, aht_minuti)
    select c.id, reparto, c.nome, c."volumeMensile", c."ahtMinuti"
    from jsonb_to_recordset(categorie)
      as c(id uuid, nome text, "volumeMensile" integer, "ahtMinuti" numeric)
    on conflict (id) do update set
      nome = excluded.nome,
      volume_mensile = excluded.volume_mensile,
      aht_minuti = excluded.aht_minuti;

    delete from public.ticket_categories t
    where t.department_id = reparto
      and t.id not in (select (c ->> 'id')::uuid from jsonb_array_elements(categorie) c);

    -- "Chi la gestisce" diventa l'elenco di competenze di ogni persona.
    update public.members m
    set competenze = array(
      select (c ->> 'id')::uuid
      from jsonb_array_elements(categorie) c
      where c -> 'personeIds' ? m.id::text
    )
    where m.department_id = reparto;
  end if;

  if copertura is not null then
    update public.departments d set
      giorni_copertura = array(
        select distinct g::smallint
        from jsonb_array_elements_text(copertura -> 'giorni') g
        order by 1
      ),
      ora_inizio = (copertura ->> 'oraInizio')::time,
      ora_fine = (copertura ->> 'oraFine')::time,
      sla_target_hours = (copertura ->> 'slaOre')::numeric,
      sla_target_pct = (copertura ->> 'slaPercentuale')::numeric
    where d.id = reparto;
  end if;

  if strumenti is not null then
    insert into public.tools (id, department_id, nome, costo_mensile, effetti)
    select s.id, reparto, s.nome, s."costoMensile", s.effetti
    from jsonb_to_recordset(strumenti)
      as s(id uuid, nome text, "costoMensile" numeric, effetti jsonb)
    on conflict (id) do update set
      nome = excluded.nome,
      costo_mensile = excluded.costo_mensile,
      effetti = excluded.effetti;

    delete from public.tools t
    where t.department_id = reparto
      and t.id not in (select (s ->> 'id')::uuid from jsonb_array_elements(strumenti) s);
  end if;

  if not completa then
    return false;
  end if;

  if not exists (select from public.ticket_categories t where t.department_id = reparto)
    or exists (
      select from public.ticket_categories t
      where t.department_id = reparto
        and not exists (
          select from public.members m
          where m.department_id = reparto and t.id = any (m.competenze)
        )
    )
  then
    raise exception 'Ogni categoria deve avere almeno una persona'
      using errcode = '23514';
  end if;

  update public.departments d set onboarding_completato_il = now() where d.id = reparto;
  return true;
end;
$$;
grant execute on function public.salva_onboarding(jsonb, jsonb, jsonb, jsonb, boolean)
  to authenticated;
