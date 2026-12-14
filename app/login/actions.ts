"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

export type LoginState = {
  stato: "iniziale" | "inviato" | "errore";
  email?: string;
  messaggio?: string;
};

const emailSchema = z.email().max(254);

export async function inviaLink(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const inserita = String(formData.get("email") ?? "").trim();
  const parsed = emailSchema.safeParse(inserita);
  if (!parsed.success) {
    return {
      stato: "errore",
      email: inserita,
      messaggio: "Inserisci un indirizzo email valido.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ email: parsed.data });
  if (error) {
    console.error("Invio del link di accesso non riuscito:", error.code);
    return {
      stato: "errore",
      email: inserita,
      messaggio:
        error.status === 429
          ? "Hai chiesto troppi link. Aspetta qualche minuto e riprova."
          : "Non siamo riusciti a inviare l'email. Riprova tra poco.",
    };
  }

  return { stato: "inviato", email: parsed.data };
}

export async function esci() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
