import "server-only";

import type { Reparto } from "@/lib/reparto";
import { createClient } from "@/lib/supabase/server";

import type {
  CategorieDati,
  CoperturaDati,
  StrumentiDati,
  TeamDati,
} from "./schema";

/** Reparto di supporto dell'organizzazione dell'utente; null se non esiste. */
export async function caricaReparto(): Promise<Reparto | null> {
  const supabase = await createClient();
  // Il filtro per organizzazione lo applica RLS.
  const { data, error } = await supabase
    .from("departments")
    .select(
      `id, giorni_copertura, ora_inizio, ora_fine, sla_target_hours,
       sla_target_pct, onboarding_completato_il,
       members(id, nome, costo_mensile, ore_settimanali, competenze),
       ticket_categories(id, nome, volume_mensile, aht_minuti),
       tools(id, nome, costo_mensile, effetti)`,
    )
    .eq("tipo", "support")
    .order("nome", { referencedTable: "members" })
    .order("nome", { referencedTable: "ticket_categories" })
    .order("nome", { referencedTable: "tools" })
    .maybeSingle();
  if (error) throw error;
  return data;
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
