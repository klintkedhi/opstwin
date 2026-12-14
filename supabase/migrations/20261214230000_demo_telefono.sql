-- Campi facoltativi del form "Prenota una demo".
alter table public.richieste_demo
  add column telefono text check (char_length(telefono) between 6 and 30),
  add column esigenza text check (char_length(btrim(esigenza)) between 1 and 1000);
