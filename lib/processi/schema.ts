import { z } from "zod";

/** Limiti in linea con i vincoli del database (migrazione 20261220120000_processi). */
export const LIMITI = {
  attivita: 200,
  collegamenti: 1000,
  risorse: 200,
  strumenti: 50,
  effetti: 50,
} as const;

const nome = z
  .string()
  .trim()
  .min(1, "Inserisci un nome.")
  .max(120, "Al massimo 120 caratteri.");
const orario = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Orario non valido.");
const id = z.uuid();

/**
 * Processo come lo modifica la mappa: numeri già convertiti, effetti degli
 * strumenti nel formato del motore. Le probabilità che non sommano a 1 sono
 * ammesse (bozza): le segnala il motore. I vincoli che il database impone
 * (riferimenti, duplicati, una sola attività iniziale) sono controllati qui.
 */
export const modelloSchema = z
  .object({
    nome,
    volumeMensile: z.number().int().min(0).max(10_000_000),
    attivita: z
      .array(
        z.object({
          id,
          nome,
          tempoMinuti: z.number().min(0).max(10_000),
          attesaEsternaMinuti: z.number().min(0).max(1_000_000),
          iniziale: z.boolean(),
        }),
      )
      .min(1, "Serve almeno un'attività.")
      .max(LIMITI.attivita),
    collegamenti: z
      .array(z.object({ da: id, a: id.nullable(), probabilita: z.number().min(0).max(1) }))
      .max(LIMITI.collegamenti),
    risorse: z
      .array(
        z.object({
          id,
          nome,
          quantita: z.number().int().min(1).max(1000),
          costoMensile: z.number().min(0).max(1_000_000),
          oreSettimanali: z.number().gt(0).max(168),
          attivitaIds: z.array(id).max(LIMITI.attivita),
        }),
      )
      .max(LIMITI.risorse),
    strumenti: z
      .array(
        z.object({
          id,
          nome,
          costoMensile: z.number().min(0).max(1_000_000),
          effetti: z
            .array(
              z.object({
                attivitaId: id.nullable(),
                automazionePct: z.number().min(0).max(100),
                riduzioneTempoPct: z.number().min(0).max(100),
              }),
            )
            .max(LIMITI.effetti),
        }),
      )
      .max(LIMITI.strumenti),
    calendario: z.object({
      giorni: z.array(z.number().int().min(1).max(7)).min(1, "Scegli almeno un giorno.").max(7),
      oraInizio: orario,
      oraFine: orario,
    }),
    /** null = nessun obiettivo di servizio. */
    obiettivo: z
      .object({ ore: z.number().gt(0).max(1000), percentuale: z.number().gt(0).max(100) })
      .nullable(),
    /** null = default del motore (0,75). */
    fattoreProduttivita: z.number().gt(0).max(1).nullable(),
  })
  .superRefine((m, ctx) => {
    const errore = (message: string, path: (string | number)[]) =>
      ctx.addIssue({ code: "custom", message, path });

    if (m.calendario.oraFine <= m.calendario.oraInizio) {
      errore("L'orario di fine deve venire dopo l'inizio.", ["calendario", "oraFine"]);
    }
    if (m.attivita.filter(({ iniziale }) => iniziale).length !== 1) {
      errore("Serve una sola attività iniziale.", ["attivita"]);
    }

    for (const [chiave, elenco] of [
      ["attivita", m.attivita],
      ["risorse", m.risorse],
      ["strumenti", m.strumenti],
    ] as const) {
      const ids = elenco.map(({ id }) => id);
      if (new Set(ids).size !== ids.length) errore("Id ripetuti.", [chiave]);
    }

    const attivita = new Set(m.attivita.map(({ id }) => id));
    const coppie = new Set<string>();
    m.collegamenti.forEach(({ da, a }, i) => {
      if (!attivita.has(da) || (a !== null && !attivita.has(a))) {
        errore("Collegamento verso un'attività che non esiste.", ["collegamenti", i]);
      }
      const coppia = `${da}→${a ?? ""}`;
      if (coppie.has(coppia)) errore("Collegamento ripetuto.", ["collegamenti", i]);
      coppie.add(coppia);
    });
    m.risorse.forEach(({ attivitaIds }, i) => {
      if (attivitaIds.some((a) => !attivita.has(a))) {
        errore("Attività che non esiste.", ["risorse", i, "attivitaIds"]);
      }
    });
    m.strumenti.forEach(({ effetti }, i) => {
      if (effetti.some(({ attivitaId }) => attivitaId !== null && !attivita.has(attivitaId))) {
        errore("Attività che non esiste.", ["strumenti", i, "effetti"]);
      }
    });
  });

export type ModelloProcesso = z.infer<typeof modelloSchema>;
export type AttivitaModello = ModelloProcesso["attivita"][number];
export type RisorsaModello = ModelloProcesso["risorse"][number];
export type StrumentoModello = ModelloProcesso["strumenti"][number];

export const nomeProcessoSchema = nome;
