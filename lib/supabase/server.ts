import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import type { Database } from "./database.types";
import { cookieOptions, supabaseKey, supabaseUrl } from "./env";

/** Client Supabase con la sessione dell'utente. Crearne uno per richiesta. */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(supabaseUrl, supabaseKey, {
    cookieOptions,
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // I Server Component non possono scrivere cookie: ci pensa proxy.ts.
        }
      },
    },
  });
}
