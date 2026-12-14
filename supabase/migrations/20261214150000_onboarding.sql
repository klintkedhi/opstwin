-- Fase 3: stato dell'onboarding e un solo reparto per tipo in ogni organizzazione.

alter table public.departments
  -- null = onboarding da completare.
  add column onboarding_completato_il timestamptz,
  -- Rende sicuro il doppio invio del primo passo del wizard.
  add constraint departments_organization_id_tipo_key unique (organization_id, tipo);

-- L'indice del vincolo copre già le ricerche per organization_id.
drop index public.departments_organization_id_idx;
