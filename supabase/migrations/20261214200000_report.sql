-- Fase 5: report salvati e link di condivisione in sola lettura.

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null default private.current_organization_id()
    references public.organizations (id) on delete cascade,
  titolo text not null check (char_length(btrim(titolo)) between 1 and 120),
  -- Fotografia del confronto al momento del salvataggio.
  contenuto jsonb not null
    check (jsonb_typeof(contenuto) = 'object' and octet_length(contenuto::text) <= 50000),
  -- null = non condiviso.
  share_token uuid unique,
  created_at timestamptz not null default now()
);
create index on public.reports (organization_id, created_at desc);

alter table public.reports enable row level security;

-- Nessun permesso ad anon: il link pubblico passa solo da leggi_report.
revoke all on public.reports from anon, authenticated;
grant all on public.reports to service_role;
grant select, delete on public.reports to authenticated;
grant insert (titolo, contenuto) on public.reports to authenticated;
-- Dopo il salvataggio cambia solo la condivisione.
grant update (share_token) on public.reports to authenticated;

create policy "Gestisce i report della propria organizzazione" on public.reports
  for all to authenticated
  using (organization_id = (select private.current_organization_id()))
  with check (organization_id = (select private.current_organization_id()));

-- security definer: chi apre il link non ha accesso alla tabella. Restituisce
-- al massimo un report, solo con il token esatto e senza id né organizzazione.
create function public.leggi_report(token uuid)
returns table (titolo text, contenuto jsonb, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.titolo, r.contenuto, r.created_at
  from public.reports r
  where r.share_token = leggi_report.token;
$$;
revoke all on function public.leggi_report(uuid) from public;
grant execute on function public.leggi_report(uuid) to anon, authenticated;
