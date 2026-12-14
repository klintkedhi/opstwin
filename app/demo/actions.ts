"use server";

import { after } from "next/server";
import { z } from "zod";

import { inviaRichiesteDemo } from "@/lib/crm/sincronizza";
import { richiestaDemoSchema, type CampoDemo } from "@/lib/crm/schema";
import { createAdminClient } from "@/lib/supabase/admin";

export type DemoState = {
  inviata?: boolean;
  valori?: Partial<Record<CampoDemo, string>>;
  errori?: Partial<Record<CampoDemo, string[]>>;
  messaggio?: string;
};

const MAX_AL_GIORNO = 3;
const GIORNO_MS = 24 * 60 * 60 * 1000;

/**
 * Salva la richiesta nel database e poi, a risposta inviata, la porta in
 * HubSpot: se HubSpot non risponde il contatto non va perso.
 */
export async function prenotaDemo(
  _prev: DemoState,
  formData: FormData,
): Promise<DemoState> {
  const valori = Object.fromEntries(
    Object.keys(richiestaDemoSchema.shape).map((campo) => [
      campo,
      String(formData.get(campo) ?? ""),
    ]),
  ) as Record<CampoDemo, string>;

  const parsed = richiestaDemoSchema.safeParse(valori);
  if (!parsed.success) {
    return { valori, errori: z.flattenError(parsed.error).fieldErrors };
  }
  // Campo invisibile: lo compilano solo i programmi automatici.
  if (formData.get("sito_web")) return { inviata: true };

  const nonRiuscito = {
    valori,
    messaggio: "Non siamo riusciti a inviare la richiesta. Riprova tra poco.",
  };
  const db = createAdminClient();
  if (!db) {
    console.error("Richiesta demo: manca SUPABASE_SECRET_KEY.");
    return nonRiuscito;
  }

  const { nome, email, azienda, ruolo, numero_dipendenti, team_supporto } =
    parsed.data;
  const dati = {
    nome,
    email,
    azienda,
    ruolo,
    numero_dipendenti,
    team_supporto,
    telefono: parsed.data.telefono || null,
    esigenza: parsed.data.esigenza || null,
  };
  const { count, error: erroreConteggio } = await db
    .from("richieste_demo")
    .select("id", { count: "exact", head: true })
    .eq("email", dati.email)
    .gte("created_at", new Date(Date.now() - GIORNO_MS).toISOString());
  if (erroreConteggio) {
    console.error("Richiesta demo non salvata:", erroreConteggio.code);
    return nonRiuscito;
  }
  // Stessa risposta di sempre: le richieste precedenti sono già registrate.
  if ((count ?? 0) >= MAX_AL_GIORNO) return { inviata: true };

  const { error } = await db
    .from("richieste_demo")
    .insert({ ...dati, privacy_accettata_il: new Date().toISOString() });
  if (error) {
    console.error("Richiesta demo non salvata:", error.code);
    return nonRiuscito;
  }

  after(inviaRichiesteDemo);
  return { inviata: true };
}
