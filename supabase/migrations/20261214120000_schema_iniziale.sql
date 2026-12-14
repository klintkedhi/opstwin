-- Schema iniziale di OpsTwin (PRD, sezione 4).
-- Ogni utente appartiene a una sola organizzazione e vede solo i dati di quella.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------- Tabelle

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  settore text check (char_length(settore) <= 120),
  numero_dipendenti integer check (numero_dipendenti > 0),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  ruolo text not null default 'membro' check (ruolo in ('titolare', 'membro')),
  created_at timestamptz not null default now()
);
create index on public.profiles (organization_id);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  tipo text not null default 'support' check (tipo in ('support')),
  -- Orari di copertura: giorni ISO (1 = lunedì, 7 = domenica) e fascia oraria.
  giorni_copertura smallint[] not null default '{1,2,3,4,5}'
    check (cardinality(giorni_copertura) between 1 and 7
      and giorni_copertura <@ '{1,2,3,4,5,6,7}'::smallint[]),
  ora_inizio time not null default '09:00',
  ora_fine time not null default '18:00',
  sla_target_hours numeric(6, 2) not null default 4 check (sla_target_hours > 0),
  sla_target_pct numeric(5, 2) not null default 80 check (sla_target_pct > 0 and sla_target_pct <= 100),
  created_at timestamptz not null default now(),
  check (ora_fine > ora_inizio)
);
create index on public.departments (organization_id);

create table public.ticket_categories (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  volume_mensile integer not null check (volume_mensile >= 0),
  aht_minuti numeric(8, 2) not null check (aht_minuti > 0)
);
create index on public.ticket_categories (department_id);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  costo_mensile numeric(10, 2) not null check (costo_mensile >= 0),
  ore_settimanali numeric(5, 2) not null check (ore_settimanali > 0 and ore_settimanali <= 168),
  -- Id di ticket_categories. Postgres non supporta chiavi esterne sugli array.
  competenze uuid[] not null default '{}'
);
create index on public.members (department_id);

create table public.tools (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  costo_mensile numeric(10, 2) not null default 0 check (costo_mensile >= 0),
  -- Elenco di effetti: categoria, % deflessione, % riduzione tempo.
  effetti jsonb not null default '[]' check (jsonb_typeof(effetti) = 'array')
);
create index on public.tools (department_id);

create table public.process_steps (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments (id) on delete cascade,
  ordine integer not null check (ordine >= 0),
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  responsabile text,
  tempo_minuti numeric(8, 2) not null default 0 check (tempo_minuti >= 0)
);
create index on public.process_steps (department_id, ordine);

create table public.scenarios (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  modifiche jsonb not null default '[]' check (jsonb_typeof(modifiche) = 'array'),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.scenarios (department_id);
create index on public.scenarios (created_by);

create table public.scenario_results (
  id uuid primary key default gen_random_uuid(),
  scenario_id uuid not null references public.scenarios (id) on delete cascade,
  indicatori jsonb not null check (jsonb_typeof(indicatori) = 'object'),
  calcolato_il timestamptz not null default now()
);
create index on public.scenario_results (scenario_id, calcolato_il desc);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations (id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  piano text,
  stato text,
  fine_prova timestamptz
);

-- ---------------------------------------------------------------- Funzioni

-- security definer: legge profiles senza riattivarne le policy (eviterebbe
-- altrimenti una ricorsione infinita).
create function private.current_organization_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select organization_id from public.profiles where id = (select auth.uid());
$$;
revoke all on function private.current_organization_id() from public;
grant execute on function private.current_organization_id() to authenticated;

-- Unico modo per creare un'organizzazione: crea insieme azienda e profilo.
-- Se l'utente ha già un profilo, la chiave primaria fa fallire tutto.
create function public.create_organization(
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

  return nuova_org;
end;
$$;
revoke all on function public.create_organization(text, text, text, integer) from public, anon;
grant execute on function public.create_organization(text, text, text, integer) to authenticated;

-- ---------------------------------------------------------------- Permessi
-- Espliciti, per non dipendere dai default del progetto Supabase.

revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

grant select on all tables in schema public to authenticated;

-- organization_id e ruolo del profilo non sono modificabili dall'utente:
-- altrimenti potrebbe spostarsi in un'altra organizzazione.
grant update (nome) on public.profiles to authenticated;
grant update (nome, settore, numero_dipendenti) on public.organizations to authenticated;

grant insert, update, delete on
  public.departments, public.ticket_categories, public.members,
  public.tools, public.process_steps
to authenticated;

-- created_by è sempre l'utente corrente (default della colonna).
grant insert (department_id, nome, modifiche) on public.scenarios to authenticated;
grant update (nome, modifiche) on public.scenarios to authenticated;
grant delete on public.scenarios to authenticated;
grant insert, delete on public.scenario_results to authenticated;

-- subscriptions: sola lettura, la scrittura avverrà dal webhook Stripe.

-- ---------------------------------------------------------------- RLS

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.ticket_categories enable row level security;
alter table public.members enable row level security;
alter table public.tools enable row level security;
alter table public.process_steps enable row level security;
alter table public.scenarios enable row level security;
alter table public.scenario_results enable row level security;
alter table public.subscriptions enable row level security;

create policy "Legge la propria organizzazione" on public.organizations
  for select to authenticated
  using (id = (select private.current_organization_id()));
create policy "Modifica la propria organizzazione" on public.organizations
  for update to authenticated
  using (id = (select private.current_organization_id()))
  with check (id = (select private.current_organization_id()));

create policy "Legge i profili della propria organizzazione" on public.profiles
  for select to authenticated
  using (organization_id = (select private.current_organization_id()));
create policy "Modifica il proprio profilo" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Gestisce i reparti della propria organizzazione" on public.departments
  for all to authenticated
  using (organization_id = (select private.current_organization_id()))
  with check (organization_id = (select private.current_organization_id()));

-- Le sottoquery su departments e scenarios sono a loro volta filtrate da RLS.
create policy "Gestisce le categorie dei propri reparti" on public.ticket_categories
  for all to authenticated
  using (department_id in (select id from public.departments))
  with check (department_id in (select id from public.departments));
create policy "Gestisce le persone dei propri reparti" on public.members
  for all to authenticated
  using (department_id in (select id from public.departments))
  with check (department_id in (select id from public.departments));
create policy "Gestisce gli strumenti dei propri reparti" on public.tools
  for all to authenticated
  using (department_id in (select id from public.departments))
  with check (department_id in (select id from public.departments));
create policy "Gestisce i passaggi dei propri reparti" on public.process_steps
  for all to authenticated
  using (department_id in (select id from public.departments))
  with check (department_id in (select id from public.departments));
create policy "Gestisce gli scenari dei propri reparti" on public.scenarios
  for all to authenticated
  using (department_id in (select id from public.departments))
  with check (department_id in (select id from public.departments));
create policy "Gestisce i risultati dei propri scenari" on public.scenario_results
  for all to authenticated
  using (scenario_id in (select id from public.scenarios))
  with check (scenario_id in (select id from public.scenarios));

create policy "Legge l'abbonamento della propria organizzazione" on public.subscriptions
  for select to authenticated
  using (organization_id = (select private.current_organization_id()));
