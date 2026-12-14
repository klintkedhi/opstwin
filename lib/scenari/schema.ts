import { z } from "zod";

import { costoMensile, nome, numero, percentuale } from "@/lib/onboarding/schema";

const categoriaId = z.uuid("Scegli una categoria.");
const personaId = z.uuid("Scegli una persona.");

/** Una modifica alla baseline; l'output è uno ScenarioChange del motore. */
export const modificaSchema = z.discriminatedUnion("tipo", [
  z.object({
    tipo: z.literal("aggiungi_persona"),
    persona: z.object({
      id: z.uuid(),
      nome,
      costoMensile,
      oreSettimanali: numero(1, 80),
      competenze: z.array(z.uuid()).min(1, "Scegli almeno una categoria."),
    }),
  }),
  z.object({ tipo: z.literal("rimuovi_persona"), personaId }),
  z.object({
    tipo: z.literal("cambia_ore"),
    personaId,
    /** 0 = assente per tutto il mese. */
    oreSettimanali: numero(0, 80),
  }),
  z.object({
    tipo: z.literal("crescita_volumi"),
    percentuale: numero(-100, 1000),
    /** Assente = tutte le categorie. */
    categoriaId: categoriaId.optional(),
  }),
  z.object({
    tipo: z.literal("adotta_strumento"),
    strumento: z.object({
      id: z.uuid(),
      nome,
      costoMensile,
      effetti: z
        .array(
          z.object({
            categoriaId,
            deflessionePct: percentuale,
            riduzioneTempoPct: percentuale,
          }),
        )
        .max(50),
    }),
  }),
  z.object({
    tipo: z.literal("cambia_aht"),
    categoriaId,
    ahtMinuti: numero(0.1, 10_000),
  }),
]);

export const MAX_MODIFICHE = 20;

export const modificheSchema = z.array(modificaSchema).max(MAX_MODIFICHE);

export const nomeScenarioSchema = nome;

/** Modifica così com'è nell'editor: i numeri possono essere testo incompleto. */
export type ModificaInput = z.input<typeof modificaSchema>;
export type Modifica = z.output<typeof modificaSchema>;
