"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";

import { traccia } from "@/lib/analytics";
import { sincronizzaUtente } from "@/lib/crm/sincronizza";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  nome_utente: z
    .string()
    .trim()
    .min(1, "Inserisci il tuo nome.")
    .max(120, "Massimo 120 caratteri."),
  nome_organizzazione: z
    .string()
    .trim()
    .min(1, "Inserisci il nome dell'azienda.")
    .max(120, "Massimo 120 caratteri."),
  settore: z.string().trim().max(120, "Massimo 120 caratteri."),
  numero_dipendenti: z
    .string()
    .trim()
    .regex(/^([1-9]\d{0,5})?$/, "Inserisci un numero intero maggiore di zero."),
});

type Campi = z.infer<typeof schema>;

export type OrganizzazioneState = {
  valori?: Campi;
  errori?: Partial<Record<keyof Campi, string[]>>;
  messaggio?: string;
};

export async function creaOrganizzazione(
  _prev: OrganizzazioneState,
  formData: FormData,
): Promise<OrganizzazioneState> {
  const testo = (campo: keyof Campi) => String(formData.get(campo) ?? "");
  const valori: Campi = {
    nome_utente: testo("nome_utente"),
    nome_organizzazione: testo("nome_organizzazione"),
    settore: testo("settore"),
    numero_dipendenti: testo("numero_dipendenti"),
  };

  const parsed = schema.safeParse(valori);
  if (!parsed.success) {
    return { valori, errori: z.flattenError(parsed.error).fieldErrors };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) redirect("/login");

  const { numero_dipendenti, settore, ...nomi } = parsed.data;
  const { error } = await supabase.rpc("create_organization", {
    ...nomi,
    settore: settore || undefined,
    numero_dipendenti: numero_dipendenti ? Number(numero_dipendenti) : undefined,
  });

  // 23505: il profilo esiste già (doppio invio), quindi l'azienda c'è.
  if (error && error.code !== "23505") {
    console.error("Creazione organizzazione non riuscita:", error.code);
    return {
      valori,
      messaggio: "Non siamo riusciti a creare l'azienda. Riprova tra poco.",
    };
  }

  // Qui la registrazione è completa, e succede una volta sola per utente.
  if (!error) {
    traccia("signup");
    after(() => sincronizzaUtente(auth.claims.sub));
  }
  redirect("/dashboard");
}
