import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Results } from "@/lib/engine";

import { modificheSchema, type Modifica } from "./schema";

export type ScenarioSalvato = {
  id: string;
  nome: string;
  modifiche: Modifica[];
};

const COLONNE = "id, nome, modifiche";

// Il filtro per organizzazione lo applica RLS.
export async function caricaScenari(): Promise<ScenarioSalvato[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scenarios")
    .select(COLONNE)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data.map((s) => ({ ...s, modifiche: modificheSchema.parse(s.modifiche) }));
}

export async function caricaScenario(id: string): Promise<ScenarioSalvato | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scenarios")
    .select(COLONNE)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data && { ...data, modifiche: modificheSchema.parse(data.modifiche) };
}

/** Crea o aggiorna lo scenario insieme ai suoi indicatori; restituisce l'id. */
export async function scriviScenario(
  { id, nome, modifiche }: Omit<ScenarioSalvato, "id"> & { id?: string },
  indicatori: Results,
): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("salva_scenario", {
    nome,
    modifiche,
    indicatori,
    scenario_id: id,
  });
  if (error) throw error;
  return data;
}

/** false se lo scenario non esiste (più). */
export async function rinominaScenario(id: string, nome: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scenarios")
    .update({ nome })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  return data.length > 0;
}

export async function eliminaScenario(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("scenarios").delete().eq("id", id);
  if (error) throw error;
}
