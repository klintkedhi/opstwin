-- Fase 6: richieste di demo e stato della sincronizzazione con HubSpot.
-- Le legge e le scrive solo il server, con la chiave segreta: nessun permesso
-- e nessuna policy per anon e authenticated.

create table public.richieste_demo (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254 and email = lower(email)),
  azienda text not null check (char_length(btrim(azienda)) between 1 and 120),
  ruolo text not null check (char_length(ruolo) between 1 and 60),
  numero_dipendenti integer not null check (numero_dipendenti between 1 and 1000000),
  team_supporto integer not null check (team_supporto between 1 and 100000),
  privacy_accettata_il timestamptz not null,
  created_at timestamptz not null default now(),
  -- null = ancora da inviare a HubSpot.
  inviata_il timestamptz,
  -- Chi sta inviando la riga; scade da solo se il server si ferma a metà.
  in_corso_dal timestamptz,
  tentativi integer not null default 0,
  ultimo_errore text,
  hubspot_deal_id text
);
create index on public.richieste_demo (email, created_at desc);
create index on public.richieste_demo (tentativi, created_at) where inviata_il is null;

create table public.crm_contatti (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ultimo_accesso date not null,
  -- Da sincronizzare quando richiesto_il è successivo a sincronizzato_il.
  richiesto_il timestamptz not null,
  sincronizzato_il timestamptz,
  in_corso_dal timestamptz,
  ultimo_errore text,
  hubspot_deal_id text
);

alter table public.richieste_demo enable row level security;
alter table public.crm_contatti enable row level security;
revoke all on public.richieste_demo, public.crm_contatti from anon, authenticated;
grant all on public.richieste_demo, public.crm_contatti to service_role;
