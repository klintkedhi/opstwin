"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";

import { traccia } from "@/lib/analytics";
import { sincronizzaUtente } from "@/lib/crm/sincronizza";
import { requireTeam } from "@/lib/onboarding/dati";
import {
  eliminaScenario,
  rinominaScenario,
  scriviScenario,
} from "@/lib/scenari/dati";
import {
  modificheSchema,
  nomeScenarioSchema,
  type ModificaInput,
} from "@/lib/scenari/schema";
import { valutaScenario } from "@/lib/scenari/valuta";

export type Esito<T = undefined> =
  | { ok: true; dati: T }
  | { ok: false; messaggio: string };

const NON_VALIDI = {
  ok: false,
  messaggio: "Alcuni dati non sono validi. Controllali.",
} as const;

async function esegui<T>(operazione: () => Promise<T>): Promise<Esito<T>> {
  try {
    return { ok: true, dati: await operazione() };
  } catch (error) {
    // Solo il codice: i dettagli di Postgres possono contenere dati dell'utente.
    const codice = (error as { code?: string }).code ?? "sconosciuto";
    console.error("Operazione sullo scenario non riuscita:", codice);
    return {
      ok: false,
      messaggio:
        codice === "P0002"
          ? "Questo scenario non esiste più: forse è stato eliminato."
          : "Non siamo riusciti a salvare. Riprova tra poco.",
    };
  }
}

const salvaSchema = z.object({
  id: z.uuid().optional(),
  nome: nomeScenarioSchema,
  modifiche: modificheSchema,
});

/** Gli indicatori si ricalcolano qui: quelli del browser non sono affidabili. */
export async function salvaScenario(input: {
  id?: string;
  nome: string;
  modifiche: ModificaInput[];
}): Promise<Esito<string>> {
  const { id: userId, team } = await requireTeam();
  const parsed = salvaSchema.safeParse(input);
  if (!parsed.success) return NON_VALIDI;

  const { valido, risultati } = valutaScenario(team, parsed.data.modifiche);
  if (!valido) return NON_VALIDI;
  return esegui(async () => {
    const id = await scriviScenario(parsed.data, risultati);
    if (!parsed.data.id) {
      traccia("scenario_created");
      after(() => sincronizzaUtente(userId));
    }
    revalidatePath("/scenari", "layout");
    return id;
  });
}

export async function rinomina(id: string, nome: string): Promise<Esito> {
  const parsed = z
    .object({ id: z.uuid(), nome: nomeScenarioSchema })
    .safeParse({ id, nome });
  if (!parsed.success) {
    return { ok: false, messaggio: "Inserisci un nome fino a 120 caratteri." };
  }
  return esegui(async () => {
    if (!(await rinominaScenario(parsed.data.id, parsed.data.nome))) {
      throw { code: "P0002" };
    }
    revalidatePath("/scenari", "layout");
    return undefined;
  });
}

/**
 * Non aggiorna la pagina da sola: nell'editor lo scenario appena eliminato
 * darebbe "non trovato" prima di tornare all'elenco.
 */
export async function elimina(id: string): Promise<Esito> {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return NON_VALIDI;
  return esegui(async () => {
    await eliminaScenario(parsed.data);
    return undefined;
  });
}
