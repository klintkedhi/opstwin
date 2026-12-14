import "server-only";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

/** Utente autenticato e, se esiste, profilo con la sua organizzazione. */
export async function getSession() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("nome, organization:organizations(nome, settore, numero_dipendenti)")
    .eq("id", data.claims.sub)
    .maybeSingle();
  if (error) throw error;

  return { id: data.claims.sub, email: data.claims.email, profile };
}

/** Da usare nelle pagine riservate a chi ha già un'organizzazione. */
export async function requireProfile() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.profile) redirect("/organizzazione/nuova");
  return { ...session, profile: session.profile };
}
