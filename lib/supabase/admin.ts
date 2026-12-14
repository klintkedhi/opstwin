import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";
import { supabaseUrl } from "./env";

/**
 * Client che ignora RLS: solo per le tabelle del CRM, mai per mostrare dati
 * all'utente. null se la chiave segreta non è configurata.
 */
export function createAdminClient() {
  const chiave = process.env.SUPABASE_SECRET_KEY;
  if (!chiave) return null;
  return createClient<Database>(supabaseUrl, chiave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;
