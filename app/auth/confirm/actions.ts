"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export async function confermaAccesso(formData: FormData) {
  const tokenHash = formData.get("token_hash");

  if (typeof tokenHash === "string" && tokenHash) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "email",
    });
    if (!error) redirect("/dashboard");
  }

  redirect("/auth/confirm?errore=1");
}
