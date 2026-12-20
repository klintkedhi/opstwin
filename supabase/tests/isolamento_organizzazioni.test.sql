-- Due studi non devono poter vedere o modificare i dati altrui.
-- Per ogni tabella: lettura, inserimento, modifica, cancellazione.
begin;
create extension if not exists pgtap with schema extensions;
-- Le funzioni nascono chiuse (vedi migrazioni): qui servono anche ad anon.
grant execute on all functions in schema extensions to anon, authenticated;
select no_plan();

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'bruno@example.com');

-- ------------------------------------------------- Schema
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0, 'RLS attiva su tutte le tabelle');
select is(
  (select count(*)::int from pg_tables where schemaname = 'public'),
  14, 'Tabella nuova? Aggiungila a questo test');

create table public.tabella_futura (id int);
create function public.funzione_futura() returns int language sql as 'select 1';
select ok(not has_table_privilege(r, 'public.tabella_futura', 'select'),
  'Le tabelle future nascono chiuse per ' || r) from unnest(array['anon', 'authenticated']) r;
select ok(not has_function_privilege(r, 'public.funzione_futura()', 'execute'),
  'Le funzioni future nascono chiuse per ' || r) from unnest(array['anon', 'authenticated']) r;
drop table public.tabella_futura;
drop function public.funzione_futura();

-- ------------------------------------------------- CRM: solo il server
select ok(not has_table_privilege(r, 'public.' || t, p), r || ' non ha ' || p || ' su ' || t)
from unnest(array['anon', 'authenticated']) r,
  unnest(array['richieste_demo', 'crm_contatti']) t,
  unnest(array['select', 'insert', 'update', 'delete']) p;

-- ------------------------------------------------- Anna: una riga per tabella
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select throws_ok('select salva_onboarding()', '42501', null, 'Senza studio non si salva');
select lives_ok($$ select create_organization('Anna', 'Alfa Srl', 'Servizi', 40) $$, 'Anna crea il suo studio');
select throws_ok($$ select create_organization('Anna', 'Alfa Due') $$, '23505', null, 'Un solo studio per utente');
select is((select count(*)::int from organizations), 1, 'Il secondo tentativo non lascia studi');
select is((select ruolo from profiles), 'titolare', 'Chi crea lo studio è titolare');
select results_eq('select nome, settore, numero_dipendenti from clienti',
  $$ values ('Alfa Srl', 'Servizi', 40) $$, 'Con lo studio nasce il primo cliente, con gli stessi dati');

select lives_ok($$ insert into processi (id, cliente_id, nome)
  select '10000000-0000-0000-0000-00000000000a', id, 'Ordini' from clienti $$, 'Anna crea un processo');
select lives_ok($$ insert into attivita (id, processo_id, nome, tempo_minuti, iniziale)
  values ('20000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'Verifica', 12, true) $$, 'Anna crea un''attività');
select lives_ok($$ insert into collegamenti (processo_id, da_attivita_id, a_attivita_id, probabilita)
  values ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a', null, 1) $$, 'Anna crea un collegamento');
select lives_ok($$ insert into risorse (id, processo_id, nome, costo_mensile, ore_settimanali)
  values ('30000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'Marta', 2500, 40) $$, 'Anna crea una risorsa');
select lives_ok($$ insert into strumenti (id, processo_id, nome)
  values ('40000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a', 'Chatbot') $$, 'Anna crea uno strumento');
select lives_ok($$ insert into scenarios (processo_id, nome)
  values ('10000000-0000-0000-0000-00000000000a', 'Chatbot') $$, 'Anna crea uno scenario');
select is((select created_by from scenarios), '00000000-0000-0000-0000-00000000000a'::uuid, 'created_by è l''utente corrente');
select lives_ok($$ insert into scenario_results (scenario_id, indicatori) select id, '{}' from scenarios $$, 'Anna salva un risultato');

-- Regole del modello
select lives_ok($$ insert into processi (id, cliente_id, nome)
  select '10000000-0000-0000-0000-00000000000c', id, 'Fatture' from clienti $$, 'Anna crea un secondo processo');
select lives_ok($$ insert into attivita (id, processo_id, nome)
  values ('20000000-0000-0000-0000-00000000000c', '10000000-0000-0000-0000-00000000000c', 'Registrazione') $$, 'Anna crea un''attività nel secondo processo');
select throws_ok($$ insert into collegamenti (processo_id, da_attivita_id, a_attivita_id, probabilita)
  values ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000c', 0.5) $$,
  '23503', null, 'Un collegamento non esce dal suo processo');
select throws_ok($$ insert into collegamenti (processo_id, da_attivita_id, a_attivita_id, probabilita)
  values ('10000000-0000-0000-0000-00000000000c', '20000000-0000-0000-0000-00000000000c', null, 1.5) $$,
  '23514', null, 'Una probabilità non supera 1');
select throws_ok($$ insert into collegamenti (processo_id, da_attivita_id, a_attivita_id, probabilita)
  values ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a', null, 0) $$,
  '23505', null, 'Due collegamenti uguali verso la fine non sono ammessi');
select throws_ok($$ insert into attivita (processo_id, nome, iniziale)
  values ('10000000-0000-0000-0000-00000000000a', 'Seconda iniziale', true) $$,
  '23505', null, 'Una sola attività iniziale per processo');
select throws_ok($$ update processi set obiettivo_ore = 4 $$, '23514', null, 'L''obiettivo vuole ore e percentuale insieme');

select lives_ok($$ insert into reports (titolo, contenuto, cliente_id) select 'Report di Anna', '{"a":1}', id from clienti $$, 'Anna salva un report');
select is((select organization_id from reports), (select id from organizations), 'Il report è del suo studio');
select is((select share_token from reports), null, 'Un report nasce non condiviso');
select lives_ok($$ update reports set share_token = '50000000-0000-4000-8000-00000000000a' $$, 'Anna condivide il report');
select throws_ok($$ update reports set contenuto = '{}' $$, '42501', null, 'La fotografia del report non si modifica');
select throws_ok($$ insert into reports (titolo, contenuto, cliente_id, organization_id) select 'X', '{}', id, organization_id from clienti $$, '42501', null, 'Lo studio del report non si sceglie');

select throws_ok($$ update profiles set organization_id = gen_random_uuid() $$, '42501', null, 'Il profilo non può cambiare studio');
select throws_ok($$ update profiles set ruolo = 'membro' $$, '42501', null, 'Il ruolo non è modificabile dall''utente');
select throws_ok($$ insert into subscriptions (organization_id) select id from organizations $$, '42501', null, 'Gli abbonamenti sono in sola lettura');
select throws_ok($$ update risorse set costo_mensile = 'NaN' $$, '23514', null, 'NaN non è un costo valido');

reset role;
insert into subscriptions (organization_id, piano) select id, 'pro' from organizations where nome = 'Alfa Srl';
-- Fotografia dei dati di Anna, da confrontare alla fine.
create temp table ids as
  select (select id from organizations where nome = 'Alfa Srl') as org_anna,
         (select c.id from clienti c join organizations o on o.id = c.organization_id
          where o.nome = 'Alfa Srl') as cliente_anna,
         (select s.id from scenarios s where s.processo_id = '10000000-0000-0000-0000-00000000000a') as scenario_anna;
grant select on ids to authenticated;
create function pg_temp.dati_anna() returns text language sql as $$
  select concat_ws('|',
    (select o::text from public.organizations o where o.id = i.org_anna),
    (select p::text from public.profiles p where p.organization_id = i.org_anna),
    (select string_agg(c::text, ',') from public.clienti c where c.organization_id = i.org_anna),
    (select string_agg(x::text, ',' order by x.id) from public.processi x where x.cliente_id = i.cliente_anna),
    (select string_agg(x::text, ',' order by x.id) from public.attivita x
     where x.processo_id in (select id from public.processi where cliente_id = i.cliente_anna)),
    (select string_agg(x::text, ',' order by x.id) from public.collegamenti x
     where x.processo_id in (select id from public.processi where cliente_id = i.cliente_anna)),
    (select string_agg(x::text, ',' order by x.id) from public.risorse x
     where x.processo_id in (select id from public.processi where cliente_id = i.cliente_anna)),
    (select string_agg(x::text, ',' order by x.id) from public.strumenti x
     where x.processo_id in (select id from public.processi where cliente_id = i.cliente_anna)),
    (select string_agg(x::text, ',') from public.scenarios x where x.processo_id = '10000000-0000-0000-0000-00000000000a'),
    (select string_agg(x::text, ',') from public.scenario_results x where x.scenario_id = i.scenario_anna),
    (select string_agg(x::text, ',') from public.reports x where x.organization_id = i.org_anna),
    (select x::text from public.subscriptions x where x.organization_id = i.org_anna))
  from pg_temp.ids i;
$$;
create temp table prima as select pg_temp.dati_anna() as dati;

-- ------------------------------------------------- Bruno senza studio
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is_empty(format('select * from %I', t), 'Senza studio non si legge ' || t)
from unnest(array['organizations', 'profiles', 'clienti', 'processi', 'attivita', 'collegamenti',
  'risorse', 'strumenti', 'scenarios', 'scenario_results', 'reports', 'subscriptions']) t;

-- ------------------------------------------------- Bruno con studio
select lives_ok($$ select create_organization('Bruno', 'Beta Srl') $$, 'Bruno crea il suo studio');

-- Lettura
select results_eq('select nome from organizations', array['Beta Srl'], 'Bruno vede solo il suo studio');
select results_eq('select nome from profiles', array['Bruno'], 'Bruno vede solo il suo profilo');
select results_eq('select nome from clienti', array['Beta Srl'], 'Bruno vede solo il suo cliente');
select is_empty(format('select * from %I', t), 'Bruno non legge ' || t)
from unnest(array['processi', 'attivita', 'collegamenti', 'risorse', 'strumenti',
  'scenarios', 'scenario_results', 'reports', 'subscriptions']) t;

-- Un processo di supporto e una risorsa di Bruno, per provare a spostarli.
select lives_ok($$ insert into processi (id, cliente_id, nome, modello, obiettivo_ore, obiettivo_pct)
  select '10000000-0000-0000-0000-00000000000b', id, 'Supporto clienti', 'supporto', 4, 80 from clienti $$, 'Bruno crea un processo di supporto');
select lives_ok($$ insert into risorse (id, processo_id, nome, costo_mensile, ore_settimanali)
  values ('30000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b', 'Ugo', 1, 1) $$, 'Bruno crea una risorsa');

-- Inserimento, upsert su id di Anna e spostamento di righe
select throws_ok(q, '42501', null, 'Bruno non può: ' || q) from unnest(array[
  $$insert into organizations (nome) values ('X')$$,
  $$insert into profiles (id, organization_id, nome) select '00000000-0000-0000-0000-00000000000b', org_anna, 'X' from ids$$,
  $$insert into clienti (organization_id, nome) select org_anna, 'X' from ids$$,
  $$insert into processi (cliente_id, nome) select cliente_anna, 'X' from ids$$,
  $$insert into attivita (processo_id, nome) values ('10000000-0000-0000-0000-00000000000a', 'X')$$,
  $$insert into collegamenti (processo_id, da_attivita_id, probabilita) values ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a', 1)$$,
  $$insert into risorse (processo_id, nome, costo_mensile, ore_settimanali) values ('10000000-0000-0000-0000-00000000000a', 'X', 1, 1)$$,
  $$insert into strumenti (processo_id, nome) values ('10000000-0000-0000-0000-00000000000a', 'X')$$,
  $$insert into scenarios (processo_id, nome) values ('10000000-0000-0000-0000-00000000000a', 'X')$$,
  $$insert into scenario_results (scenario_id, indicatori) select scenario_anna, '{}' from ids$$,
  $$insert into subscriptions (organization_id) select org_anna from ids$$,
  $$insert into risorse (id, processo_id, nome, costo_mensile, ore_settimanali) values ('30000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000b', 'X', 1, 1) on conflict (id) do update set nome = 'X'$$,
  $$select salva_onboarding(persone => '[{"id":"30000000-0000-0000-0000-00000000000a","nome":"X","costoMensile":1,"oreSettimanali":1}]')$$,
  $$select salva_onboarding(categorie => '[{"id":"20000000-0000-0000-0000-00000000000a","nome":"X","volumeMensile":1,"ahtMinuti":1,"personeIds":[]}]')$$,
  $$select salva_onboarding(strumenti => '[{"id":"40000000-0000-0000-0000-00000000000a","nome":"X","costoMensile":1,"effetti":[]}]')$$,
  $$update clienti set organization_id = (select org_anna from ids)$$,
  $$update processi set cliente_id = (select cliente_anna from ids)$$,
  $$update risorse set processo_id = '10000000-0000-0000-0000-00000000000a'$$,
  $$update profiles set organization_id = (select org_anna from ids)$$,
  $$update scenario_results set indicatori = '{}'$$,
  $$update reports set titolo = 'X'$$,
  $$insert into reports (organization_id, titolo, contenuto, cliente_id) select org_anna, 'X', '{}', cliente_anna from ids$$,
  $$update subscriptions set piano = 'pro'$$,
  $$delete from organizations$$,
  $$delete from profiles$$,
  $$delete from subscriptions$$
]) q;
select throws_ok($$ insert into reports (titolo, contenuto, cliente_id) select 'X', '{}', cliente_anna from ids $$,
  '23503', null, 'Bruno non salva report sui clienti di Anna');

-- Modifica e cancellazione: le righe di Anna non devono essere raggiunte.
select is_empty(q, 'Nessuna riga di Anna per: ' || q) from unnest(array[
  $$update organizations set nome = 'X' where nome <> 'Beta Srl' returning id$$,
  $$update profiles set nome = 'X' where nome <> 'Bruno' returning id$$,
  $$update clienti set nome = 'X' where id = (select cliente_anna from ids) returning id$$,
  $$update processi set nome = 'X' where id <> '10000000-0000-0000-0000-00000000000b' returning id$$,
  $$update attivita set nome = 'X' returning id$$,
  $$update collegamenti set probabilita = 1 returning id$$,
  $$update risorse set nome = 'X' where nome <> 'Ugo' returning id$$,
  $$update strumenti set nome = 'X' returning id$$,
  $$update scenarios set nome = 'X' returning id$$,
  $$update reports set share_token = null returning id$$,
  $$delete from reports returning id$$,
  $$delete from scenario_results returning id$$,
  $$delete from scenarios returning id$$,
  $$delete from collegamenti returning id$$,
  $$delete from attivita returning id$$,
  $$delete from strumenti returning id$$,
  $$delete from risorse where nome <> 'Ugo' returning id$$,
  $$delete from processi where id <> '10000000-0000-0000-0000-00000000000b' returning id$$,
  $$delete from clienti where id = (select cliente_anna from ids) returning id$$
]) q;

-- ------------------------------------------------- salva_onboarding
select is(salva_onboarding(
  persone => '[{"id":"30000000-0000-0000-0000-0000000000c1","nome":"Ada","costoMensile":2000,"oreSettimanali":40}]'
), false, 'Un passo salvato non conclude l''onboarding');
select results_eq('select nome from risorse', array['Ada'], 'Le persone tolte dall''elenco vengono eliminate');
select results_eq('select id from processi', array['10000000-0000-0000-0000-00000000000b'::uuid], 'Il wizard usa il processo di supporto esistente');
select throws_ok($$ select salva_onboarding(completa => true) $$, '23514', null, 'Non si conclude senza categorie');
select throws_ok($$ select salva_onboarding(completa => true, categorie =>
  '[{"id":"20000000-0000-0000-0000-0000000000c1","nome":"Resi","volumeMensile":10,"ahtMinuti":5,"personeIds":[]}]') $$,
  '23514', null, 'Non si conclude con una categoria senza persone');
select is_empty('select * from attivita', 'Un salvataggio fallito non lascia dati a metà');
select is(salva_onboarding(categorie =>
  '[{"id":"20000000-0000-0000-0000-0000000000c1","nome":"Resi","volumeMensile":300,"ahtMinuti":5,"personeIds":["30000000-0000-0000-0000-0000000000c1"]},
    {"id":"20000000-0000-0000-0000-0000000000c2","nome":"Fatture","volumeMensile":600,"ahtMinuti":9,"personeIds":[]}]'),
  false, 'Le categorie si salvano');
select results_eq('select nome, tempo_minuti, iniziale from attivita order by iniziale desc, nome',
  $$ values ('Smistamento', 0::numeric, true), ('Fatture', 9, false), ('Resi', 5, false) $$,
  'Le categorie diventano attività dopo lo smistamento');
select results_eq($$ select a.nome, round(p.volume_mensile * k.probabilita)
  from collegamenti k join attivita a on a.id = k.a_attivita_id join processi p on p.id = k.processo_id
  order by a.nome $$,
  $$ values ('Fatture', 600::numeric), ('Resi', 300) $$, 'Le probabilità ridanno i volumi delle categorie');
select results_eq($$ select count(*)::int from collegamenti where a_attivita_id is null and probabilita = 1 $$,
  array[2], 'Ogni categoria chiude il processo');
select is((select attivita_ids from risorse),
  array['20000000-0000-0000-0000-0000000000c1'::uuid], 'Chi gestisce una categoria la sa svolgere');
select is(salva_onboarding(completa => true, categorie =>
  '[{"id":"20000000-0000-0000-0000-0000000000c1","nome":"Resi","volumeMensile":10,"ahtMinuti":5,"personeIds":["30000000-0000-0000-0000-0000000000c1"]}]'),
  true, 'Con i dati completi l''onboarding si conclude');
select results_eq('select nome from attivita where not iniziale', array['Resi'], 'Le categorie tolte vengono eliminate');
select is((select volume_mensile from processi), 10, 'Il volume del processo è la somma delle categorie');
select is(salva_onboarding(persone => '[]'), true, 'Dopo la conclusione risponde che è già concluso');
select results_eq('select nome from risorse', array['Ada'], 'Dopo la conclusione i dati non cambiano');

-- ------------------------------------------------- salva_scenario
select lives_ok($$ select salva_scenario(' Prova ', '[]', '{"v":1}') $$, 'Bruno salva uno scenario');
select results_eq('select nome, processo_id from scenarios',
  $$ values ('Prova', '10000000-0000-0000-0000-00000000000b'::uuid) $$, 'Lo scenario è nel suo processo');
select lives_ok($$ select salva_scenario('Prova 2', '[{"a":1}]', '{"v":2}', (select id from scenarios)) $$, 'Bruno aggiorna lo scenario');
select results_eq('select nome from scenarios', array['Prova 2'], 'L''aggiornamento non crea un secondo scenario');
select results_eq($$ select indicatori ->> 'v' from scenario_results $$, array['2'], 'Resta solo l''ultimo risultato');
select throws_ok($$ select salva_scenario('X', '[]', '[]', (select id from scenarios)) $$, '23514', null, 'Indicatori non validi');
select results_eq('select nome from scenarios', array['Prova 2'], 'Un salvataggio fallito non cambia lo scenario');
select throws_ok($$ select salva_scenario('X', '[]', '{}', (select scenario_anna from ids)) $$, 'P0002', null, 'Bruno non aggiorna lo scenario di Anna');

-- ------------------------------------------------- Visitatore non autenticato
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok(format('select * from %I', t), '42501', null, 'anon non legge ' || t)
from unnest(array['organizations', 'profiles', 'clienti', 'processi', 'attivita', 'collegamenti',
  'risorse', 'strumenti', 'scenarios', 'scenario_results', 'reports', 'subscriptions']) t;
select throws_ok($$ select create_organization('X', 'Y') $$, '42501', null, 'anon non crea studi');
select throws_ok('select salva_onboarding()', '42501', null, 'anon non salva l''onboarding');
select throws_ok($$ select salva_scenario('X', '[]', '{}') $$, '42501', null, 'anon non salva scenari');

select results_eq($$ select titolo, contenuto from leggi_report('50000000-0000-4000-8000-00000000000a') $$,
  $$ values ('Report di Anna', '{"a":1}'::jsonb) $$, 'Con il token giusto anon legge il report');
select is_empty($$ select * from leggi_report('50000000-0000-4000-8000-00000000000b') $$, 'Con un token sbagliato non si legge nulla');
select is_empty($$ select * from leggi_report(null) $$, 'Senza token non si leggono i report non condivisi');

reset role;
savepoint revoca;
update reports set share_token = null;
set local role anon;
select is_empty($$ select * from leggi_report('50000000-0000-4000-8000-00000000000a') $$, 'Dopo la revoca il link non funziona più');
select is_empty($$ select * from leggi_report(null) $$, 'Un report revocato non si legge con un token nullo');
rollback to savepoint revoca;

-- ------------------------------------------------- I dati di Anna sono intatti
reset role;
select is(pg_temp.dati_anna(), (select dati from prima), 'I dati di Anna sono rimasti identici');

select * from finish();
rollback;
