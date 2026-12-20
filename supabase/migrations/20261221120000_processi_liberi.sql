-- Fase C: processi liberi, creati e modificati dalla mappa.
-- Il processo di supporto (modello = 'supporto') resta della configurazione
-- guidata: queste funzioni non lo modificano.
-- security invoker: valgono le policy RLS dell'utente.

-- Crea un processo libero per il primo cliente dello studio, con una sola
-- attività iniziale. Restituisce l'id del processo.
create function public.crea_processo(nome text, volume_mensile integer default 100)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  cliente uuid;
  nuovo uuid;
begin
  select c.id into cliente
  from public.clienti c
  where c.organization_id = private.current_organization_id()
  order by c.created_at, c.id
  limit 1;
  if cliente is null then
    raise exception 'Cliente mancante' using errcode = 'P0002';
  end if;

  insert into public.processi (cliente_id, nome, volume_mensile)
  values (cliente, btrim(crea_processo.nome), crea_processo.volume_mensile)
  returning id into nuovo;

  insert into public.attivita (processo_id, nome, tempo_minuti, iniziale)
  values (nuovo, 'Prima attività', 10, true);

  return nuovo;
end;
$$;
grant execute on function public.crea_processo(text, integer) to authenticated;

-- Sostituisce in un'unica transazione impostazioni, attività, collegamenti,
-- risorse e strumenti di un processo libero. dati ha la forma di
-- ModelloProcesso (lib/processi/schema.ts), già validata dal server.
-- Le probabilità che non sommano a 1 sono ammesse: la mappa può salvare
-- una bozza e segnalare l'errore.
create function public.salva_processo(processo_id uuid, dati jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  trovato uuid;
  modello_processo text;
begin
  select p.id, p.modello into trovato, modello_processo
  from public.processi p
  where p.id = salva_processo.processo_id
  for update;
  if trovato is null then
    raise exception 'Processo non trovato' using errcode = 'P0002';
  end if;
  if modello_processo is not null then
    raise exception 'Il processo si modifica dalla configurazione guidata'
      using errcode = '42501';
  end if;

  update public.processi p set
    nome = btrim(dati ->> 'nome'),
    volume_mensile = (dati ->> 'volumeMensile')::integer,
    giorni_lavorativi = array(
      select distinct g::smallint
      from jsonb_array_elements_text(dati -> 'calendario' -> 'giorni') g
      order by 1
    ),
    ora_inizio = (dati -> 'calendario' ->> 'oraInizio')::time,
    ora_fine = (dati -> 'calendario' ->> 'oraFine')::time,
    obiettivo_ore = (dati -> 'obiettivo' ->> 'ore')::numeric,
    obiettivo_pct = (dati -> 'obiettivo' ->> 'percentuale')::numeric,
    fattore_produttivita = (dati ->> 'fattoreProduttivita')::numeric
  where p.id = trovato;

  -- I collegamenti si riscrivono da zero; l'attività iniziale può cambiare,
  -- quindi prima nessuna è iniziale (l'indice ne ammette una sola).
  delete from public.collegamenti k where k.processo_id = trovato;
  update public.attivita a set iniziale = false where a.processo_id = trovato and a.iniziale;
  delete from public.attivita a
  where a.processo_id = trovato
    and a.id not in (select (x ->> 'id')::uuid from jsonb_array_elements(dati -> 'attivita') x);

  insert into public.attivita (id, processo_id, nome, tempo_minuti, attesa_esterna_minuti, iniziale)
  select x.id, trovato, btrim(x.nome), x."tempoMinuti", x."attesaEsternaMinuti", x.iniziale
  from jsonb_to_recordset(dati -> 'attivita') as x(
    id uuid, nome text, "tempoMinuti" numeric, "attesaEsternaMinuti" numeric, iniziale boolean
  )
  on conflict (id) do update set
    nome = excluded.nome,
    tempo_minuti = excluded.tempo_minuti,
    attesa_esterna_minuti = excluded.attesa_esterna_minuti,
    iniziale = excluded.iniziale
  where attivita.processo_id = excluded.processo_id;

  insert into public.collegamenti (processo_id, da_attivita_id, a_attivita_id, probabilita)
  select trovato, x.da, x.a, x.probabilita
  from jsonb_to_recordset(dati -> 'collegamenti') as x(da uuid, a uuid, probabilita numeric);

  delete from public.risorse r
  where r.processo_id = trovato
    and r.id not in (select (x ->> 'id')::uuid from jsonb_array_elements(dati -> 'risorse') x);
  insert into public.risorse (id, processo_id, nome, quantita, costo_mensile, ore_settimanali, attivita_ids)
  select x.id, trovato, btrim(x.nome), x.quantita, x."costoMensile", x."oreSettimanali",
    array(select jsonb_array_elements_text(x."attivitaIds")::uuid)
  from jsonb_to_recordset(dati -> 'risorse') as x(
    id uuid, nome text, quantita integer, "costoMensile" numeric, "oreSettimanali" numeric,
    "attivitaIds" jsonb
  )
  on conflict (id) do update set
    nome = excluded.nome,
    quantita = excluded.quantita,
    costo_mensile = excluded.costo_mensile,
    ore_settimanali = excluded.ore_settimanali,
    attivita_ids = excluded.attivita_ids
  where risorse.processo_id = excluded.processo_id;

  -- effetti già nel formato salvato (categoriaId, deflessionePct, riduzioneTempoPct).
  delete from public.strumenti s
  where s.processo_id = trovato
    and s.id not in (select (x ->> 'id')::uuid from jsonb_array_elements(dati -> 'strumenti') x);
  insert into public.strumenti (id, processo_id, nome, costo_mensile, effetti)
  select x.id, trovato, btrim(x.nome), x."costoMensile", x.effetti
  from jsonb_to_recordset(dati -> 'strumenti') as x(
    id uuid, nome text, "costoMensile" numeric, effetti jsonb
  )
  on conflict (id) do update set
    nome = excluded.nome,
    costo_mensile = excluded.costo_mensile,
    effetti = excluded.effetti
  where strumenti.processo_id = excluded.processo_id;

  -- Un id di un altro processo non viene aggiornato (where sopra): senza
  -- questo controllo sparirebbe in silenzio dal processo salvato.
  if (select count(*) from public.attivita a where a.processo_id = trovato)
       <> jsonb_array_length(dati -> 'attivita')
    or (select count(*) from public.risorse r where r.processo_id = trovato)
       <> jsonb_array_length(dati -> 'risorse')
    or (select count(*) from public.strumenti s where s.processo_id = trovato)
       <> jsonb_array_length(dati -> 'strumenti')
  then
    raise exception 'Id non validi per questo processo' using errcode = '23514';
  end if;
end;
$$;
grant execute on function public.salva_processo(uuid, jsonb) to authenticated;
