"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireProfile } from "@/lib/auth";
import {
  caricaProcesso,
  creaProcesso,
  eliminaProcesso,
  scriviProcesso,
} from "@/lib/processi/dati";
import { duplica as copiaModello } from "@/lib/processi/modifica";
import { modelloSchema, nomeProcessoSchema, type ModelloProcesso } from "@/lib/processi/schema";

import type { Esito } from "../scenari/actions";

async function esegui<T>(operazione: () => Promise<T>): Promise<Esito<T>> {
  try {
    return { ok: true, dati: await operazione() };
  } catch (error) {
    // Solo il codice: i dettagli di Postgres possono contenere dati dell'utente.
    const codice = (error as { code?: string }).code ?? "sconosciuto";
    console.error("Operazione sul processo non riuscita:", codice);
    const messaggi: Record<string, string> = {
      P0002: "Questo processo non esiste più: forse è stato eliminato.",
      "42501": "Questo processo non si può modificare dalla mappa.",
    };
    return {
      ok: false,
      messaggio: messaggi[codice] ?? "Non siamo riusciti a salvare. Riprova tra poco.",
    };
  }
}

const idSchema = z.uuid();

/** Crea un processo libero e apre la sua mappa. */
export async function crea(formData: FormData): Promise<Esito> {
  await requireProfile();
  const nome = nomeProcessoSchema.safeParse(formData.get("nome"));
  if (!nome.success) return { ok: false, messaggio: "Inserisci un nome fino a 120 caratteri." };
  const esito = await esegui(() => creaProcesso(nome.data));
  if (!esito.ok) return esito;
  revalidatePath("/processi");
  redirect(`/processi/${esito.dati}`);
}

export async function salva(id: string, dati: ModelloProcesso): Promise<Esito> {
  await requireProfile();
  const parsed = z.object({ id: idSchema, dati: modelloSchema }).safeParse({ id, dati });
  if (!parsed.success) {
    return { ok: false, messaggio: "Alcuni dati non sono validi. Controlla i campi segnati." };
  }
  return esegui(async () => {
    await scriviProcesso(parsed.data.id, parsed.data.dati);
    revalidatePath("/processi");
    return undefined;
  });
}

/** Copia libera di un processo (anche di quello di supporto); restituisce il nuovo id. */
export async function duplica(id: string): Promise<Esito<string>> {
  await requireProfile();
  if (!idSchema.safeParse(id).success) return { ok: false, messaggio: "Processo non trovato." };
  return esegui(async () => {
    const originale = await caricaProcesso(id);
    if (!originale) throw { code: "P0002" };
    const nome = `Copia di ${originale.dati.nome}`.slice(0, 120);
    const nuovoId = await creaProcesso(nome);
    await scriviProcesso(nuovoId, copiaModello(originale.dati, nome));
    revalidatePath("/processi");
    return nuovoId;
  });
}

export async function elimina(id: string): Promise<Esito> {
  await requireProfile();
  if (!idSchema.safeParse(id).success) return { ok: false, messaggio: "Processo non trovato." };
  return esegui(async () => {
    if (!(await eliminaProcesso(id))) throw { code: "P0002" };
    revalidatePath("/processi");
    return undefined;
  });
}
