import type { Avviso, ErroreStruttura } from "@/lib/engine";
import { formatoDecimale, formatoOre } from "@/lib/formato";

import type { ModelloProcesso } from "./schema";

export type Messaggio = {
  gravita: "errore" | "avviso";
  testo: string;
  /** Attività da evidenziare sulla mappa, se ce n'è una. */
  attivitaId?: string;
};

/** Errori e avvisi del motore in frasi per l'utente, con i nomi delle attività. */
export function messaggi(
  m: ModelloProcesso,
  errori: readonly ErroreStruttura[],
  avvisi: readonly Avviso[],
): Messaggio[] {
  const nome = (id: string | null) =>
    id === null ? "la fine" : `"${m.attivita.find((a) => a.id === id)?.nome ?? "?"}"`;
  const risorsa = (id: string) => `"${m.risorse.find((r) => r.id === id)?.nome ?? "?"}"`;
  const strumento = (id: string) => `"${m.strumenti.find((s) => s.id === id)?.nome ?? "?"}"`;

  const daErrori = errori.map((e): Messaggio => {
    switch (e.tipo) {
      case "nessuna_attivita_iniziale":
        return { gravita: "errore", testo: "Scegli l'attività da cui parte il processo." };
      case "piu_attivita_iniziali":
        return { gravita: "errore", testo: "Il processo deve partire da una sola attività." };
      case "id_duplicato":
        return { gravita: "errore", testo: "Due attività hanno lo stesso identificativo." };
      case "collegamento_sconosciuto":
        return { gravita: "errore", testo: "Un collegamento porta a un'attività che non esiste più." };
      case "collegamento_duplicato":
        return {
          gravita: "errore",
          testo: `Da ${nome(e.da)} a ${nome(e.a)} c'è più di un collegamento.`,
          attivitaId: e.da,
        };
      case "probabilita_non_valida":
        return {
          gravita: "errore",
          testo: `Da ${nome(e.da)} a ${nome(e.a)}: la percentuale deve essere tra 0 e 100.`,
          attivitaId: e.da,
        };
      case "probabilita_non_sommano":
        return {
          gravita: "errore",
          testo: `Dopo ${nome(e.attivitaId)} le percentuali sommano a ${formatoDecimale(e.somma * 100)}% invece che a 100%.`,
          attivitaId: e.attivitaId,
        };
      case "ciclo_senza_uscita":
        return {
          gravita: "errore",
          testo: `Da ${e.attivitaIds.map(nome).join(", ")} non si arriva mai alla fine del processo.`,
          attivitaId: e.attivitaIds[0],
        };
    }
  });

  const daAvvisi = avvisi.map((a): Messaggio => {
    switch (a.tipo) {
      case "attivita_irraggiungibile":
        return {
          gravita: "avviso",
          testo: `Nessun collegamento porta a ${nome(a.attivitaId)}: non viene mai svolta.`,
          attivitaId: a.attivitaId,
        };
      case "attivita_scoperta":
        return {
          gravita: "avviso",
          testo: `Nessuno sa svolgere ${nome(a.attivitaId)} (${formatoOre(a.ore)} al mese).`,
          attivitaId: a.attivitaId,
        };
      case "competenza_sconosciuta":
        return { gravita: "avviso", testo: `${risorsa(a.risorsaId)} ha un'attività che non esiste più.` };
      case "effetto_sconosciuto":
        return { gravita: "avviso", testo: `${strumento(a.strumentoId)} agisce su un'attività che non esiste più.` };
    }
  });

  return [...daErrori, ...daAvvisi];
}
