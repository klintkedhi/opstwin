"use server";

import { z } from "zod";

import type { Esito } from "@/app/scenari/actions";
import { traccia } from "@/lib/analytics";
import { compareScenarios } from "@/lib/engine";
import { requireTeam } from "@/lib/onboarding/dati";
import { eliminaReport, impostaCondivisione, scriviReport } from "@/lib/report/dati";
import { idScenariSchema, titoloSchema } from "@/lib/report/schema";
import { caricaScenari } from "@/lib/scenari/dati";

async function esegui<T>(
  operazione: () => Promise<Esito<T>>,
): Promise<Esito<T>> {
  try {
    return await operazione();
  } catch (error) {
    // Solo il codice: i dettagli di Postgres possono contenere dati dell'utente.
    const codice = (error as { code?: string }).code ?? "sconosciuto";
    console.error("Operazione sul report non riuscita:", codice);
    return {
      ok: false,
      messaggio: "Non siamo riusciti a completare l'operazione. Riprova tra poco.",
    };
  }
}

const NON_TROVATO = {
  ok: false,
  messaggio: "Questo report non esiste più: forse è stato eliminato.",
} as const;

/** Salva la fotografia del confronto, ricalcolata qui; restituisce l'id. */
export async function creaReport(
  titolo: string,
  idScenari: string[],
): Promise<Esito<string>> {
  const { team, profile, clienteId } = await requireTeam();
  const parsed = z
    .object({ titolo: titoloSchema, ids: idScenariSchema })
    .safeParse({ titolo, ids: idScenari });
  if (!parsed.success) {
    return { ok: false, messaggio: "Inserisci un titolo fino a 120 caratteri." };
  }
  const { ids } = parsed.data;

  return esegui(async () => {
    const salvati = await caricaScenari();
    const scelti = ids.flatMap((id) => salvati.find((s) => s.id === id) ?? []);
    if (scelti.length !== ids.length) {
      return {
        ok: false,
        messaggio: "Uno degli scenari non esiste più. Ricarica la pagina.",
      };
    }
    const id = await scriviReport(parsed.data.titolo, {
      versione: 1,
      azienda: profile.organization.nome,
      sla: team.sla,
      confronto: compareScenarios(team, scelti),
    }, clienteId);
    return { ok: true, dati: id };
  });
}

const idSchema = z.uuid();

/** Genera un nuovo link pubblico; un eventuale link precedente smette di valere. */
export async function condividi(id: string): Promise<Esito<string>> {
  if (!idSchema.safeParse(id).success) return NON_TROVATO;
  return esegui(async () => {
    const token = crypto.randomUUID();
    if (!(await impostaCondivisione(id, token))) return NON_TROVATO;
    traccia("report_shared");
    return { ok: true, dati: token };
  });
}

export async function revoca(id: string): Promise<Esito> {
  if (!idSchema.safeParse(id).success) return NON_TROVATO;
  return esegui(async () =>
    (await impostaCondivisione(id, null))
      ? { ok: true, dati: undefined }
      : NON_TROVATO,
  );
}

export async function elimina(id: string): Promise<Esito> {
  if (!idSchema.safeParse(id).success) return NON_TROVATO;
  return esegui(async () => {
    await eliminaReport(id);
    return { ok: true, dati: undefined };
  });
}
