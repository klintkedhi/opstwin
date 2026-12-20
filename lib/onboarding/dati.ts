import "server-only";

import { redirect } from "next/navigation";

import { requireProfile } from "@/lib/auth";
import {
  COLONNE_PROCESSO,
  processoToTeam,
  type ProcessoSupporto,
} from "@/lib/processo-supporto";
import { createClient } from "@/lib/supabase/server";

import type {
  CategorieDati,
  CoperturaDati,
  StrumentiDati,
  TeamDati,
} from "./schema";

/**
 * Processo di supporto dello studio dell'utente; null se non esiste.
 * Fino alla fase E lo studio ha un solo cliente e un solo processo.
 */
export async function caricaProcessoSupporto(): Promise<ProcessoSupporto | null> {
  const supabase = await createClient();
  // Il filtro per studio lo applica RLS.
  const { data, error } = await supabase
    .from("processi")
    .select(COLONNE_PROCESSO)
    .eq("modello", "supporto")
    .order("nome", { referencedTable: "attivita" })
    .order("nome", { referencedTable: "risorse" })
    .order("nome", { referencedTable: "strumenti" })
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Per le pagine che richiedono l'onboarding concluso: utente e baseline. */
export async function requireTeam() {
  const sessione = await requireProfile();
  const processo = await caricaProcessoSupporto();
  if (!processo?.onboarding_completato_il) redirect("/onboarding");
  return {
    ...sessione,
    clienteId: processo.cliente_id,
    team: processoToTeam(processo),
  };
}

/** Passi da salvare insieme. Quelli assenti restano come sono. */
export type PassiOnboarding = Partial<
  TeamDati & CategorieDati & StrumentiDati
> & {
  copertura?: CoperturaDati;
  /** Chiude l'onboarding dopo il salvataggio. */
  completa?: boolean;
};

/**
 * Salva i passi in un'unica transazione (vedi la funzione SQL).
 * Restituisce true se l'onboarding è concluso, ora o già in precedenza.
 */
export async function salvaOnboarding({
  strumenti,
  ...passi
}: PassiOnboarding): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("salva_onboarding", {
    ...passi,
    strumenti: strumenti?.map(({ id, nome, costoMensile, ...effetto }) => ({
      id,
      nome,
      costoMensile,
      effetti: [...new Set(effetto.categorieIds)].map((categoriaId) => ({
        categoriaId,
        deflessionePct: effetto.deflessionePct,
        riduzioneTempoPct: effetto.riduzioneTempoPct,
      })),
    })),
  });
  if (error) throw error;
  return data;
}
