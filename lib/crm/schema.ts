import { z } from "zod";

import { RUOLI } from "@/lib/scoring";

const testo = (vuoto: string) =>
  z.string().trim().min(1, vuoto).max(120, "Massimo 120 caratteri.");

const intero = (max: number) =>
  z
    .string()
    .trim()
    .regex(/^[1-9]\d*$/, "Inserisci un numero intero maggiore di zero.")
    .transform(Number)
    .refine((n) => n <= max, "Il numero è troppo grande.");

/** Form "Prenota una demo". */
export const richiestaDemoSchema = z.object({
  nome: testo("Inserisci il tuo nome."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Inserisci un indirizzo email valido.")
    .pipe(z.email("Inserisci un indirizzo email valido.")),
  azienda: testo("Inserisci il nome dell'azienda."),
  ruolo: z.enum(
    RUOLI.map(({ valore }) => valore),
    "Scegli il tuo ruolo.",
  ),
  numero_dipendenti: intero(1_000_000),
  team_supporto: intero(100_000),
  privacy: z.literal("on", "Per inviare la richiesta accetta l'informativa sulla privacy."),
});
export type CampoDemo = keyof z.input<typeof richiestaDemoSchema>;
