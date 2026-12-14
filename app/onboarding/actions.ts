"use server";

import type { z } from "zod";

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

export async function salvaTeam(input: TeamDati): Promise<Esito> {
  return validaESalva(teamSchema, input, (dati) => dati);
}

export async function salvaCategorie(input: CategorieDati): Promise<Esito> {
  return validaESalva(categorieSchema, input, (dati) => dati);
}

export async function salvaCopertura(input: CoperturaDati): Promise<Esito> {
  return validaESalva(coperturaSchema, input, (copertura) => ({ copertura }));
}

/** Ultimo passo: salva gli strumenti e chiude l'onboarding. */
export async function salvaStrumenti(input: StrumentiDati): Promise<Esito> {
  return validaESalva(strumentiSchema, input, (dati) => ({
    ...dati,
    completa: true,
  }));
}

export async function caricaDatiDemo(): Promise<Esito> {
  const { team, categorie, copertura, strumenti } = creaDatiDemo();
  return salva({
    ...team,
    ...categorie,
    ...strumenti,
    copertura,
    completa: true,
  });
}
