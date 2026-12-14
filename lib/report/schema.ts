import { z } from "zod";

import type { Comparison } from "@/lib/engine";
import { nome } from "@/lib/onboarding/schema";

export const MIN_SCENARI = 2;
export const MAX_SCENARI = 3;

export const titoloSchema = nome;

export const idScenariSchema = z
  .array(z.uuid())
  .min(MIN_SCENARI)
  .max(MAX_SCENARI)
  .refine((ids) => new Set(ids).size === ids.length);

const valore = z.number().nullable();

const colonna = z.object({
  nome: z.string(),
  statoUtilizzo: z.enum(["ok", "rischio", "sovraccarico"]),
  rispettaSla: z.boolean(),
  indicatori: z.array(
    z.object({
      chiave: z.enum([
        "caricoOre",
        "capacitaOre",
        "utilizzoPct",
        "attesaMediaMinuti",
        "entroSlaPct",
        "costoPerTicket",
        "costoTotale",
      ]),
      scenario: valore,
      baseline: valore,
      differenza: valore,
      esito: z.enum(["migliora", "peggiora", "neutro", "invariato"]),
    }),
  ),
});

const confronto: z.ZodType<Comparison> = z.object({
  baseline: colonna,
  scenari: z.array(
    colonna.extend({
      frase: z.string(),
      oreLiberate: z.number(),
      personeEquivalenti: z.number(),
    }),
  ),
  migliore: z.number().nullable(),
});

/** Colonna reports.contenuto: tutto ciò che serve a mostrare il report. */
export const contenutoSchema = z.object({
  versione: z.literal(1),
  azienda: z.string(),
  sla: z.object({ ore: z.number(), percentuale: z.number() }),
  confronto,
});

export type ContenutoReport = z.output<typeof contenutoSchema>;
