import "server-only";

import { createClient } from "@/lib/supabase/server";

import { contenutoSchema, type ContenutoReport } from "./schema";

export type Report = {
  titolo: string;
  contenuto: ContenutoReport;
  creatoIl: string;
};

// Il filtro per organizzazione lo applica RLS.
export async function caricaElencoReport() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .select("id, titolo, created_at, share_token")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data.map((r) => ({
    id: r.id,
    titolo: r.titolo,
    creatoIl: r.created_at,
    condiviso: r.share_token !== null,
  }));
}

export async function caricaReport(
  id: string,
): Promise<(Report & { shareToken: string | null }) | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .select("titolo, contenuto, created_at, share_token")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (
    data && {
      titolo: data.titolo,
      contenuto: contenutoSchema.parse(data.contenuto),
      creatoIl: data.created_at,
      shareToken: data.share_token,
    }
  );
}

/** Unico accesso senza login: un solo report, con il token esatto. */
export async function caricaReportCondiviso(token: string): Promise<Report | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("leggi_report", { token })
    .maybeSingle();
  if (error) throw error;
  return (
    data && {
      titolo: data.titolo,
      contenuto: contenutoSchema.parse(data.contenuto),
      creatoIl: data.created_at,
    }
  );
}

export async function scriviReport(
  titolo: string,
  contenuto: ContenutoReport,
  clienteId: string,
): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .insert({ titolo, contenuto, cliente_id: clienteId })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

/** Imposta o azzera il token; false se il report non esiste (più). */
export async function impostaCondivisione(
  id: string,
  shareToken: string | null,
): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reports")
    .update({ share_token: shareToken })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  return data.length > 0;
}

export async function eliminaReport(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("reports").delete().eq("id", id);
  if (error) throw error;
}
