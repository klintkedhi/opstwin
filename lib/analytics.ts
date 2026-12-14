import "server-only";

import { after } from "next/server";
import { PostHog } from "posthog-node";

import { createClient } from "@/lib/supabase/server";

/** Eventi del PRD, sezione 7 (senza import CSV, checkout e abbonamento). */
type Eventi = {
  signup: undefined;
  onboarding_step_completed: { passo: number };
  onboarding_completed: { dati_demo: boolean };
  demo_data_loaded: undefined;
  scenario_created: undefined;
  scenario_compared: { numero_scenari: number };
  report_exported: undefined;
  report_shared: undefined;
};

let client: PostHog | undefined;

function posthog(): PostHog | null {
  const chiave = process.env.POSTHOG_KEY;
  if (!chiave) return null;
  client ??= new PostHog(chiave, {
    // Server europei, salvo diversa indicazione.
    host: process.env.POSTHOG_HOST || "https://eu.i.posthog.com",
    requestTimeout: 5000,
    fetchRetryCount: 1,
  });
  return client;
}

/**
 * Registra un evento dell'utente collegato, dopo la risposta. Parte dal server:
 * nel browser non ci sono né script né cookie di PostHog.
 * Da usare solo nelle Server Action: after() lì può ancora leggere i cookie.
 */
export function traccia<E extends keyof Eventi>(
  evento: E,
  ...[proprieta]: Eventi[E] extends undefined ? [] : [Eventi[E]]
) {
  const ph = posthog();
  if (!ph) return;
  const timestamp = new Date();
  after(async () => {
    try {
      const supabase = await createClient();
      const { data } = await supabase.auth.getClaims();
      if (!data) return;
      await ph.captureImmediate({
        distinctId: data.claims.sub,
        event: evento,
        timestamp,
        // L'email è l'unico dato personale inviato.
        properties: { ...proprieta, $set: { email: data.claims.email } },
      });
    } catch {
      console.error("PostHog: evento non registrato:", evento);
    }
  });
}
