-- Fase A (PRD v2): dal reparto di supporto al processo.
-- Lo studio (organizations) ha clienti; ogni cliente ha processi fatti di
-- attività, collegamenti, risorse e strumenti. I dati esistenti si convertono
-- tenendo gli stessi id: competenze, effetti degli strumenti e modifiche degli
-- scenari continuano a puntare alle righe giuste.
--
-- Un reparto di supporto diventa un processo con un'attività iniziale
-- "Smistamento" (0 minuti) che si dirama verso un'attività per ogni categoria
-- di ticket, con probabilità = volume della categoria ÷ volume totale.

-- ---------------------------------------------------------------- Tabelle

create table public.clienti (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default private.current_organization_id()
    references public.organizations (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  settore text check (char_length(settore) <= 120),
  numero_dipendenti integer check (numero_dipendenti between 1 and 10000000),
  created_at timestamptz not null default now(),
  -- Per le chiavi esterne che controllano anche lo studio (reports).
  unique (id, organization_id)
);
create index on public.clienti (organization_id);

create table public.processi (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clienti (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  -- Processo nato da un modello pronto; null = processo libero.
  modello text check (modello in ('supporto')),
  -- Unità che entrano nel processo ogni mese.
  volume_mensile integer not null default 0
    check (volume_mensile between 0 and 10000000),
  -- Calendario: giorni ISO (1 = lunedì, 7 = domenica) e fascia oraria.
  giorni_lavorativi smallint[] not null default '{1,2,3,4,5}'
    check (cardinality(giorni_lavorativi) between 1 and 7
      and giorni_lavorativi <@ '{1,2,3,4,5,6,7}'::smallint[]),
  ora_inizio time not null default '09:00',
  ora_fine time not null default '18:00',
  -- Obiettivo di servizio facoltativo: obiettivo_pct % entro obiettivo_ore.
  obiettivo_ore numeric(6, 2) check (obiettivo_ore > 0 and obiettivo_ore <= 1000),
  obiettivo_pct numeric(5, 2) check (obiettivo_pct > 0 and obiettivo_pct <= 100),
  -- null = default del motore (0,75).
  fattore_produttivita numeric(3, 2)
    check (fattore_produttivita > 0 and fattore_produttivita <= 1),
  -- null = configurazione guidata da completare.
  onboarding_completato_il timestamptz,
  created_at timestamptz not null default now(),
  check (ora_fine > ora_inizio),
  check ((obiettivo_ore is null) = (obiettivo_pct is null))
);
create index on public.processi (cliente_id);
-- Finché la configurazione guidata è quella del supporto: uno per cliente.
create unique index processi_un_supporto_per_cliente
  on public.processi (cliente_id) where modello = 'supporto';

create table public.attivita (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processi (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  -- Tempo di lavoro per unità.
  tempo_minuti numeric(8, 2) not null default 0
    check (tempo_minuti >= 0 and tempo_minuti <= 10000),
  -- Attesa che non dipende dalle risorse (cliente, fornitore, corriere…).
  attesa_esterna_minuti numeric(10, 2) not null default 0
    check (attesa_esterna_minuti >= 0 and attesa_esterna_minuti <= 1000000),
  -- Le unità entrano nel processo da qui.
  iniziale boolean not null default false,
  -- Per i collegamenti, che devono restare nello stesso processo.
  unique (id, processo_id)
);
create index on public.attivita (processo_id);
create unique index attivita_una_iniziale_per_processo
  on public.attivita (processo_id) where iniziale;

create table public.collegamenti (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processi (id) on delete cascade,
  da_attivita_id uuid not null,
  -- null = fine del processo.
  a_attivita_id uuid,
  -- Quota (0–1) delle unità che da da_attivita_id passano ad a_attivita_id.
  -- Senza scala fissa: le quote ricavate dai volumi restano esatte.
  probabilita numeric not null check (probabilita >= 0 and probabilita <= 1),
  foreign key (da_attivita_id, processo_id)
    references public.attivita (id, processo_id) on delete cascade,
  foreign key (a_attivita_id, processo_id)
    references public.attivita (id, processo_id) on delete cascade,
  unique nulls not distinct (da_attivita_id, a_attivita_id)
);
create index on public.collegamenti (processo_id);
create index on public.collegamenti (a_attivita_id, processo_id);

create table public.risorse (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processi (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  -- Persone uguali con lo stesso ruolo.
  quantita integer not null default 1 check (quantita between 1 and 1000),
  -- Per ogni persona.
  costo_mensile numeric(10, 2) not null
    check (costo_mensile >= 0 and costo_mensile <= 1000000),
  ore_settimanali numeric(5, 2) not null
    check (ore_settimanali > 0 and ore_settimanali <= 168),
  -- Id delle attività che sa svolgere. Postgres non ha chiavi esterne sugli array.
  attivita_ids uuid[] not null default '{}' check (cardinality(attivita_ids) <= 200)
);
create index on public.risorse (processo_id);

create table public.strumenti (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processi (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  costo_mensile numeric(10, 2) not null default 0
    check (costo_mensile >= 0 and costo_mensile <= 1000000),
  -- Stesso formato di tools.effetti fino alla fase B (categoriaId = id attività).
  effetti jsonb not null default '[]'
    check (jsonb_typeof(effetti) = 'array' and octet_length(effetti::text) <= 20000)
);
create index on public.strumenti (processo_id);

-- ---------------------------------------------------------------- Conversione

insert into public.clienti (organization_id, nome, settore, numero_dipendenti, created_at)
select o.id, o.nome, o.settore, o.numero_dipendenti, o.created_at
from public.organizations o;

insert into public.processi (
  id, cliente_id, nome, modello, volume_mensile, giorni_lavorativi, ora_inizio,
  ora_fine, obiettivo_ore, obiettivo_pct, onboarding_completato_il, created_at
)
select
  d.id, c.id, 'Supporto clienti', 'supporto',
  coalesce((select sum(t.volume_mensile) from public.ticket_categories t
            where t.department_id = d.id), 0),
  d.giorni_copertura, d.ora_inizio, d.ora_fine, d.sla_target_hours,
  d.sla_target_pct, d.onboarding_completato_il, d.created_at
from public.departments d
join public.clienti c on c.organization_id = d.organization_id;

insert into public.attivita (processo_id, nome, iniziale)
select p.id, 'Smistamento', true from public.processi p;

insert into public.attivita (id, processo_id, nome, tempo_minuti)
select t.id, t.department_id, t.nome, t.aht_minuti from public.ticket_categories t;

insert into public.collegamenti (processo_id, da_attivita_id, a_attivita_id, probabilita)
select
  p.id, s.id, t.id,
  case when p.volume_mensile > 0
    then t.volume_mensile::numeric / p.volume_mensile
    else 1::numeric / count(*) over (partition by p.id)
  end
from public.processi p
join public.attivita s on s.processo_id = p.id and s.iniziale
join public.ticket_categories t on t.department_id = p.id
union all
select t.department_id, t.id, null, 1 from public.ticket_categories t;

insert into public.risorse (id, processo_id, nome, costo_mensile, ore_settimanali, attivita_ids)
select m.id, m.department_id, m.nome, m.costo_mensile, m.ore_settimanali, m.competenze
from public.members m;

insert into public.strumenti (id, processo_id, nome, costo_mensile, effetti)
select t.id, t.department_id, t.nome, t.costo_mensile, t.effetti from public.tools t;

-- Scenari: stessi id dei reparti, quindi basta cambiare la chiave esterna.
drop policy "Gestisce gli scenari dei propri reparti" on public.scenarios;
alter table public.scenarios rename column department_id to processo_id;
alter table public.scenarios
  drop constraint scenarios_department_id_fkey,
  add constraint scenarios_processo_id_fkey
    foreign key (processo_id) references public.processi (id) on delete cascade;
alter index public.scenarios_department_id_idx rename to scenarios_processo_id_idx;

-- Report: appartengono a un cliente dello stesso studio.
alter table public.reports add column cliente_id uuid;
update public.reports r
set cliente_id = (select c.id from public.clienti c where c.organization_id = r.organization_id);
alter table public.reports
  alter column cliente_id set not null,
  add constraint reports_cliente_fkey
    foreign key (cliente_id, organization_id)
    references public.clienti (id, organization_id) on delete cascade;
create index on public.reports (cliente_id);

drop function public.salva_onboarding(jsonb, jsonb, jsonb, jsonb, boolean);
drop function public.salva_scenario(text, jsonb, jsonb, uuid);
drop table public.process_steps, public.tools, public.members,
  public.ticket_categories, public.departments;

-- ---------------------------------------------------------------- Permessi

grant all on public.clienti, public.processi, public.attivita,
  public.collegamenti, public.risorse, public.strumenti to service_role;
grant select, insert, update, delete on public.clienti, public.processi,
  public.attivita, public.collegamenti, public.risorse, public.strumenti
to authenticated;

grant insert (processo_id, nome, modifiche) on public.scenarios to authenticated;
grant insert (cliente_id) on public.reports to authenticated;

-- ---------------------------------------------------------------- RLS

alter table public.clienti enable row level security;
alter table public.processi enable row level security;
alter table public.attivita enable row level security;
alter table public.collegamenti enable row level security;
alter table public.risorse enable row level security;
alter table public.strumenti enable row level security;

create policy "Gestisce i clienti del proprio studio" on public.clienti
  for all to authenticated
  using (organization_id = (select private.current_organization_id()))
  with check (organization_id = (select private.current_organization_id()));

-- Le sottoquery su clienti e processi sono a loro volta filtrate da RLS.
create policy "Gestisce i processi dei propri clienti" on public.processi
  for all to authenticated
  using (cliente_id in (select id from public.clienti))
  with check (cliente_id in (select id from public.clienti));
create policy "Gestisce le attività dei propri processi" on public.attivita
  for all to authenticated
  using (processo_id in (select id from public.processi))
  with check (processo_id in (select id from public.processi));
create policy "Gestisce i collegamenti dei propri processi" on public.collegamenti
  for all to authenticated
  using (processo_id in (select id from public.processi))
  with check (processo_id in (select id from public.processi));
create policy "Gestisce le risorse dei propri processi" on public.risorse
  for all to authenticated
  using (processo_id in (select id from public.processi))
  with check (processo_id in (select id from public.processi));
create policy "Gestisce gli strumenti dei propri processi" on public.strumenti
  for all to authenticated
  using (processo_id in (select id from public.processi))
  with check (processo_id in (select id from public.processi));
create policy "Gestisce gli scenari dei propri processi" on public.scenarios
  for all to authenticated
  using (processo_id in (select id from public.processi))
  with check (processo_id in (select id from public.processi));

-- ---------------------------------------------------------------- Funzioni

-- Con lo studio nasce anche il primo cliente, con gli stessi dati: finché
-- l'elenco clienti non esiste (fase E) lo studio lavora su sé stesso.
create or replace function public.create_organization(
  nome_utente text,
  nome_organizzazione text,
  settore text default null,
  numero_dipendenti integer default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuova_org uuid;
begin
  if auth.uid() is null then
    raise exception 'Autenticazione richiesta' using errcode = '42501';
  end if;

  insert into public.organizations (nome, settore, numero_dipendenti)
  values (
    btrim(nome_organizzazione),
    nullif(btrim(create_organization.settore), ''),
    create_organization.numero_dipendenti
  )
  returning id into nuova_org;

  insert into public.profiles (id, organization_id, nome, ruolo)
  values (auth.uid(), nuova_org, btrim(nome_utente), 'titolare');

  insert into public.clienti (organization_id, nome, settore, numero_dipendenti)
  select o.id, o.nome, o.settore, o.numero_dipendenti
  from public.organizations o where o.id = nuova_org;

  return nuova_org;
end;
$$;

-- Processo di supporto del primo cliente dello studio, bloccato per la
-- transazione in corso; lo crea se manca. Restituisce null se lo studio non
-- ha clienti. security invoker: valgono le policy RLS dell'utente.
create function private.processo_supporto()
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  cliente uuid;
  processo uuid;
begin
  select c.id into cliente
  from public.clienti c
  where c.organization_id = private.current_organization_id()
  order by c.created_at, c.id
  limit 1;
  if cliente is null then
    return null;
  end if;

  -- Obiettivo predefinito del supporto, come nei reparti della v1.
  insert into public.processi (cliente_id, nome, modello, obiettivo_ore, obiettivo_pct)
  values (cliente, 'Supporto clienti', 'supporto', 4, 80)
  on conflict (cliente_id) where modello = 'supporto' do nothing;

  select p.id into strict processo
  from public.processi p
  where p.cliente_id = cliente and p.modello = 'supporto'
  for update;
  return processo;
end;
$$;
revoke all on function private.processo_supporto() from public;
grant execute on function private.processo_supporto() to authenticated;

-- Stessi parametri della versione precedente: il wizard non cambia.
-- Le categorie diventano attività diramate dallo "Smistamento".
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
  processo uuid;
  completato timestamptz;
  smistamento uuid;
  totale integer;
  numero integer;
begin
  if private.current_organization_id() is null then
    raise exception 'Organizzazione mancante' using errcode = '42501';
  end if;

  processo := private.processo_supporto();
  if processo is null then
    raise exception 'Cliente mancante' using errcode = 'P0002';
  end if;

  select p.onboarding_completato_il into completato
  from public.processi p where p.id = processo;

  -- Dopo la conclusione il wizard non può più sovrascrivere i dati.
  if completato is not null then
    return true;
  end if;

  if persone is not null then
    insert into public.risorse (id, processo_id, nome, costo_mensile, ore_settimanali)
    select p.id, processo, p.nome, p."costoMensile", p."oreSettimanali"
    from jsonb_to_recordset(persone)
      as p(id uuid, nome text, "costoMensile" numeric, "oreSettimanali" numeric)
    on conflict (id) do update set
      nome = excluded.nome,
      costo_mensile = excluded.costo_mensile,
      ore_settimanali = excluded.ore_settimanali
    where risorse.processo_id = excluded.processo_id;

    delete from public.risorse r
    where r.processo_id = processo
      and r.id not in (select (p ->> 'id')::uuid from jsonb_array_elements(persone) p);
  end if;

  if categorie is not null then
    insert into public.attivita (processo_id, nome, iniziale)
    values (processo, 'Smistamento', true)
    on conflict (processo_id) where iniziale do nothing;

    select a.id into strict smistamento
    from public.attivita a where a.processo_id = processo and a.iniziale;

    insert into public.attivita (id, processo_id, nome, tempo_minuti)
    select c.id, processo, c.nome, c."ahtMinuti"
    from jsonb_to_recordset(categorie) as c(id uuid, nome text, "ahtMinuti" numeric)
    on conflict (id) do update set
      nome = excluded.nome,
      tempo_minuti = excluded.tempo_minuti
    where attivita.processo_id = excluded.processo_id and not attivita.iniziale;

    -- I collegamenti delle attività tolte spariscono a cascata.
    delete from public.attivita a
    where a.processo_id = processo
      and not a.iniziale
      and a.id not in (select (c ->> 'id')::uuid from jsonb_array_elements(categorie) c);

    select coalesce(sum(c."volumeMensile"), 0), count(*) into totale, numero
    from jsonb_to_recordset(categorie) as c("volumeMensile" integer);

    update public.processi p set volume_mensile = totale where p.id = processo;

    delete from public.collegamenti k where k.processo_id = processo;
    insert into public.collegamenti (processo_id, da_attivita_id, a_attivita_id, probabilita)
    select processo, smistamento, c.id,
      case when totale > 0 then c."volumeMensile"::numeric / totale
        else 1::numeric / numero end
    from jsonb_to_recordset(categorie) as c(id uuid, "volumeMensile" integer)
    union all
    select processo, c.id, null, 1
    from jsonb_to_recordset(categorie) as c(id uuid);

    -- "Chi la gestisce" diventa l'elenco di attività di ogni risorsa.
    update public.risorse r
    set attivita_ids = array(
      select (c ->> 'id')::uuid
      from jsonb_array_elements(categorie) c
      where c -> 'personeIds' ? r.id::text
    )
    where r.processo_id = processo;
  end if;

  if copertura is not null then
    update public.processi p set
      giorni_lavorativi = array(
        select distinct g::smallint
        from jsonb_array_elements_text(copertura -> 'giorni') g
        order by 1
      ),
      ora_inizio = (copertura ->> 'oraInizio')::time,
      ora_fine = (copertura ->> 'oraFine')::time,
      obiettivo_ore = (copertura ->> 'slaOre')::numeric,
      obiettivo_pct = (copertura ->> 'slaPercentuale')::numeric
    where p.id = processo;
  end if;

  if strumenti is not null then
    insert into public.strumenti (id, processo_id, nome, costo_mensile, effetti)
    select s.id, processo, s.nome, s."costoMensile", s.effetti
    from jsonb_to_recordset(strumenti)
      as s(id uuid, nome text, "costoMensile" numeric, effetti jsonb)
    on conflict (id) do update set
      nome = excluded.nome,
      costo_mensile = excluded.costo_mensile,
      effetti = excluded.effetti
    where strumenti.processo_id = excluded.processo_id;

    delete from public.strumenti t
    where t.processo_id = processo
      and t.id not in (select (s ->> 'id')::uuid from jsonb_array_elements(strumenti) s);
  end if;

  if not completa then
    return false;
  end if;

  if not exists (
      select from public.attivita a where a.processo_id = processo and not a.iniziale
    )
    or exists (
      select from public.attivita a
      where a.processo_id = processo
        and not a.iniziale
        and not exists (
          select from public.risorse r
          where r.processo_id = processo and a.id = any (r.attivita_ids)
        )
    )
  then
    raise exception 'Ogni categoria deve avere almeno una persona'
      using errcode = '23514';
  end if;

  update public.processi p set onboarding_completato_il = now() where p.id = processo;
  return true;
end;
$$;
grant execute on function public.salva_onboarding(jsonb, jsonb, jsonb, jsonb, boolean)
  to authenticated;

-- Salva uno scenario e i suoi indicatori in un'unica transazione.
-- Con scenario_id aggiorna quello esistente, altrimenti lo crea nel processo
-- di supporto. security invoker: valgono le policy RLS dell'utente.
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
    insert into public.scenarios (processo_id, nome, modifiche)
    select p.id, btrim(salva_scenario.nome), salva_scenario.modifiche
    from public.processi p
    join public.clienti c on c.id = p.cliente_id
    where c.organization_id = private.current_organization_id()
      and p.modello = 'supporto'
    order by c.created_at, c.id
    limit 1
    returning id into salvato;
  else
    -- L'update blocca la riga: due salvataggi insieme si mettono in fila.
    update public.scenarios s
    set nome = btrim(salva_scenario.nome), modifiche = salva_scenario.modifiche
    where s.id = salva_scenario.scenario_id
    returning s.id into salvato;
  end if;

  if salvato is null then
    raise exception 'Scenario o processo non trovato' using errcode = 'P0002';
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
