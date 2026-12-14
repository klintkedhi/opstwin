import type { Esito } from "./actions";

/** Trasforma anche gli errori di rete in un esito. */
export async function esegui<T>(
  action: () => Promise<Esito<T>>,
): Promise<Esito<T>> {
  try {
    return await action();
  } catch {
    return {
      ok: false,
      messaggio: "Connessione non riuscita. Controlla la rete e riprova.",
    };
  }
}
