"use server";

import { after } from "next/server";
import type { z } from "zod";

import { traccia } from "@/lib/analytics";
import { requireProfile } from "@/lib/auth";
import { sincronizzaUtente } from "@/lib/crm/sincronizza";
import { salvaOnboarding, type PassiOnboarding } from "@/lib/onboarding/dati";
import { creaDatiDemo } from "@/lib/onboarding/demo";
import {
  categorieSchema,
  coperturaSchema,
  strumentiSchema,
  teamSchema,
  type CategorieDati,
  type CoperturaDati,
  type StrumentiDati,
  type TeamDati,
} from "@/lib/onboarding/schema";

export type Esito =
  /** completato: l'onboarding è concluso, anche da un'altra scheda. */
  { ok: true; completato: boolean } | { ok: false; messaggio: string };

async function salva(passi: PassiOnboarding): Promise<Esito> {
  try {
    return { ok: true, completato: await salvaOnboarding(passi) };
  } catch (error) {
    // Solo il codice: i dettagli di Postgres possono contenere dati dell'utente.
    const codice = (error as { code?: string }).code ?? "sconosciuto";
    console.error("Salvataggio onboarding non riuscito:", codice);
    return {
      ok: false,
      messaggio:
        codice === "23514"
          ? "Alcuni dati non sono completi. Ricarica la pagina e controlla i passi precedenti."
          : "Non siamo riusciti a salvare i dati. Riprova tra poco.",
    };
  }
}

/** Le action sono richiamabili da chiunque: i dati si validano anche qui. */
async function validaESalva<S extends z.ZodType>(
  schema: S,
  input: unknown,
  passi: (dati: z.output<S>) => PassiOnboarding,
): Promise<Esito> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, messaggio: "Alcuni dati non sono validi. Controllali." };
  }
  return salva(passi(parsed.data));
}

/**
 * Segnala il passo salvato (da 1). Se i passi 1-3 tornano "completato",
 * l'onboarding era già concluso altrove e non si è salvato niente.
 */
function registraPasso(passo: 1 | 2 | 3, esito: Esito): Esito {
  if (esito.ok && !esito.completato) {
    traccia("onboarding_step_completed", { passo });
  }
  return esito;
}

async function registraCompletato(datiDemo: boolean) {
  traccia("onboarding_completed", { dati_demo: datiDemo });
  const { id } = await requireProfile();
  after(() => sincronizzaUtente(id));
}

export async function salvaTeam(input: TeamDati): Promise<Esito> {
  return registraPasso(1, await validaESalva(teamSchema, input, (dati) => dati));
}

export async function salvaCategorie(input: CategorieDati): Promise<Esito> {
  return registraPasso(
    2,
    await validaESalva(categorieSchema, input, (dati) => dati),
  );
}

export async function salvaCopertura(input: CoperturaDati): Promise<Esito> {
  return registraPasso(
    3,
    await validaESalva(coperturaSchema, input, (copertura) => ({ copertura })),
  );
}

/** Ultimo passo: salva gli strumenti e chiude l'onboarding. */
export async function salvaStrumenti(input: StrumentiDati): Promise<Esito> {
  const esito = await validaESalva(strumentiSchema, input, (dati) => ({
    ...dati,
    completa: true,
  }));
  if (esito.ok) {
    traccia("onboarding_step_completed", { passo: 4 });
    await registraCompletato(false);
  }
  return esito;
}

export async function caricaDatiDemo(): Promise<Esito> {
  const { team, categorie, copertura, strumenti } = creaDatiDemo();
  const esito = await salva({
    ...team,
    ...categorie,
    ...strumenti,
    copertura,
    completa: true,
  });
  if (esito.ok) {
    traccia("demo_data_loaded");
    await registraCompletato(true);
  }
  return esito;
}
