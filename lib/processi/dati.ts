import "server-only";

import { createClient } from "@/lib/supabase/server";

import { COLONNE_RIGA_PROCESSO, modelloToDati, rigaToModello } from "./conversione";
import type { ModelloProcesso } from "./schema";

export type VoceProcesso = {
  id: string;
  nome: string;
  /** "supporto" per il processo della configurazione guidata, null se libero. */
  modello: string | null;
  volumeMensile: number;
  numeroAttivita: number;
};

export type ProcessoCaricato = {
  id: string;
  modello: string | null;
  dati: ModelloProcesso;
};

// Il filtro per studio lo applica RLS.
export async function caricaElencoProcessi(): Promise<VoceProcesso[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("processi")
    .select("id, nome, modello, volume_mensile, attivita(count)")
    .order("modello", { nullsFirst: false })
    .order("created_at");
  if (error) throw error;
  return data.map((p) => ({
    id: p.id,
    nome: p.nome,
    modello: p.modello,
    volumeMensile: p.volume_mensile,
    numeroAttivita: p.attivita[0]?.count ?? 0,
  }));
}

export async function caricaProcesso(id: string): Promise<ProcessoCaricato | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("processi")
    .select(COLONNE_RIGA_PROCESSO)
    .eq("id", id)
    .order("nome", { referencedTable: "risorse" })
    .order("nome", { referencedTable: "strumenti" })
    .maybeSingle();
  if (error) throw error;
  // Il processo di supporto non ancora configurato non ha attività da mostrare.
  if (!data || data.attivita.length === 0) return null;
  return { id: data.id, modello: data.modello, dati: rigaToModello(data) };
}

export async function creaProcesso(nome: string, volumeMensile?: number): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("crea_processo", {
    nome,
    volume_mensile: volumeMensile,
  });
  if (error) throw error;
  return data;
}

/** Salva tutto il processo in un'unica transazione (vedi la funzione SQL). */
export async function scriviProcesso(id: string, dati: ModelloProcesso): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("salva_processo", {
    processo_id: id,
    dati: modelloToDati(dati),
  });
  if (error) throw error;
}

/** false se il processo non esiste o non è libero. */
export async function eliminaProcesso(id: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("processi")
    .delete()
    .eq("id", id)
    .is("modello", null)
    .select("id");
  if (error) throw error;
  return data.length > 0;
}
