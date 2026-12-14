import { z } from "zod";

/**
 * Legge un numero scritto all'italiana: "3.000" = 3000, "12,5" = 12,5.
 * Accetta anche il punto decimale ("12.5"). null se non è un numero.
 */
export function parseNumero(testo: string): number | null {
  const pulito = testo.trim();
  const normalizzato = /^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(pulito)
    ? pulito.replaceAll(".", "").replace(",", ".")
    : pulito.replace(",", ".");
  return /^\d+(\.\d+)?$/.test(normalizzato) ? Number(normalizzato) : null;
}

const formato = new Intl.NumberFormat("it-IT");

/** Come parseNumero, ma accetta anche un segno: "-20" o "+30". */
function parseNumeroConSegno(testo: string): number | null {
  const [, segno, resto] = /^\s*([+\-−]?)\s*(.*)$/.exec(testo) ?? [];
  const n = parseNumero(resto ?? "");
  return n !== null && segno && segno !== "+" ? -n : n;
}

/** Nel form è una stringa, dopo la validazione un numero. */
export function numero(min: number, max: number, { intero = false } = {}) {
  return z.union([z.string(), z.number()]).transform((valore, ctx) => {
    const n =
      typeof valore === "number"
        ? valore
        : (min < 0 ? parseNumeroConSegno : parseNumero)(valore);
    const errore = (message: string) => {
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    };
    if (n === null) return errore("Inserisci un numero.");
    if (!(n >= min && n <= max)) {
      return errore(
        `Inserisci un valore tra ${formato.format(min)} e ${formato.format(max)}.`,
      );
    }
    if (intero && !Number.isInteger(n)) {
      return errore("Inserisci un numero intero.");
    }
    return n;
  });
}

export const nome = z
  .string()
  .trim()
  .min(1, "Inserisci un nome.")
  .max(120, "Massimo 120 caratteri.");
const ora = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Inserisci un orario valido.");
export const costoMensile = numero(0, 1_000_000);
export const percentuale = numero(0, 100);

export const teamSchema = z.object({
  persone: z
    .array(
      z.object({
        id: z.uuid(),
        nome,
        costoMensile,
        oreSettimanali: numero(1, 80),
      }),
    )
    .min(1, "Aggiungi almeno una persona.")
    .max(100, "Massimo 100 persone."),
});

export const categorieSchema = z.object({
  categorie: z
    .array(
      z.object({
        id: z.uuid(),
        nome,
        volumeMensile: numero(1, 1_000_000, { intero: true }),
        ahtMinuti: numero(0.1, 10_000),
        personeIds: z.array(z.uuid()).min(1, "Scegli almeno una persona."),
      }),
    )
    .min(1, "Aggiungi almeno una categoria.")
    .max(50, "Massimo 50 categorie."),
});

export const coperturaSchema = z
  .object({
    /** Giorni ISO: 1 = lunedì, 7 = domenica. */
    giorni: z
      .array(z.int().min(1).max(7))
      .min(1, "Scegli almeno un giorno.")
      .max(7),
    oraInizio: ora,
    oraFine: ora,
    slaOre: numero(0.1, 1000),
    slaPercentuale: numero(1, 100),
  })
  .refine(({ oraInizio, oraFine }) => oraFine > oraInizio, {
    path: ["oraFine"],
    message: "Deve essere dopo l'ora di inizio.",
  });

export const strumentiSchema = z.object({
  strumenti: z
    .array(
      z.object({
        id: z.uuid(),
        nome,
        costoMensile,
        categorieIds: z.array(z.uuid()).min(1, "Scegli almeno una categoria."),
        deflessionePct: percentuale,
        riduzioneTempoPct: percentuale,
      }),
    )
    .max(50, "Massimo 50 strumenti."),
});

/** Formato della colonna jsonb tools.effetti, uguale a ToolEffect del motore. */
export const effettiSchema = z.array(
  z.object({
    categoriaId: z.uuid().nullable(),
    deflessionePct: z.number(),
    riduzioneTempoPct: z.number(),
  }),
);

export type TeamInput = z.input<typeof teamSchema>;
export type TeamDati = z.output<typeof teamSchema>;
export type CategorieInput = z.input<typeof categorieSchema>;
export type CategorieDati = z.output<typeof categorieSchema>;
export type CoperturaInput = z.input<typeof coperturaSchema>;
export type CoperturaDati = z.output<typeof coperturaSchema>;
export type StrumentiInput = z.input<typeof strumentiSchema>;
export type StrumentiDati = z.output<typeof strumentiSchema>;

/** Valori di tutti i passi così come stanno nei form (anche incompleti). */
export type ValoriWizard = TeamInput &
  CategorieInput &
  StrumentiInput & { copertura: CoperturaInput };
