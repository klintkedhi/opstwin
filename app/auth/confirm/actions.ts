"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";

import { sincronizzaUtente } from "@/lib/crm/sincronizza";
import { createClient } from "@/lib/supabase/server";

export async function confermaAccesso(formData: FormData) {
  const tokenHash = formData.get("token_hash");

  if (typeof tokenHash === "string" && tokenHash) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "email",
    });
    if (!error) {
      const utente = data.user;
      if (utente) after(() => sincronizzaUtente(utente.id));
      redirect("/dashboard");
    }
  }

  redirect("/auth/confirm?errore=1");
}
