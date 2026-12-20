import type { Processo } from "@/lib/engine";
import { effettiSchema } from "@/lib/onboarding/schema";
import type { Database } from "@/lib/supabase/database.types";

import type { ModelloProcesso } from "./schema";

type Riga<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/** Colonne da chiedere al database per avere una RigaProcesso. */
export const COLONNE_RIGA_PROCESSO = `id, nome, modello, volume_mensile,
  giorni_lavorativi, ora_inizio, ora_fine, obiettivo_ore, obiettivo_pct,
  fattore_produttivita, onboarding_completato_il,
  attivita(id, nome, tempo_minuti, attesa_esterna_minuti, iniziale),
  collegamenti(da_attivita_id, a_attivita_id, probabilita),
  risorse(id, nome, quantita, costo_mensile, ore_settimanali, attivita_ids),
  strumenti(id, nome, costo_mensile, effetti)`;

export type RigaProcesso = Pick<
  Riga<"processi">,
  | "id"
  | "nome"
  | "modello"
  | "volume_mensile"
  | "giorni_lavorativi"
  | "ora_inizio"
  | "ora_fine"
  | "obiettivo_ore"
  | "obiettivo_pct"
  | "fattore_produttivita"
  | "onboarding_completato_il"
> & {
  attivita: Pick<
    Riga<"attivita">,
    "id" | "nome" | "tempo_minuti" | "attesa_esterna_minuti" | "iniziale"
  >[];
  collegamenti: Pick<Riga<"collegamenti">, "da_attivita_id" | "a_attivita_id" | "probabilita">[];
  risorse: Pick<
    Riga<"risorse">,
    "id" | "nome" | "quantita" | "costo_mensile" | "ore_settimanali" | "attivita_ids"
  >[];
  strumenti: Pick<Riga<"strumenti">, "id" | "nome" | "costo_mensile" | "effetti">[];
};

/**
 * Dal database alla mappa. Gli effetti degli strumenti sono salvati nel
 * formato della v1 fino alla fase E: categoriaId = id dell'attività,
 * deflessionePct = % di automazione.
 */
export function rigaToModello(riga: RigaProcesso): ModelloProcesso {
  return {
    nome: riga.nome,
    volumeMensile: riga.volume_mensile,
    attivita: riga.attivita.map((a) => ({
      id: a.id,
      nome: a.nome,
      tempoMinuti: a.tempo_minuti,
      attesaEsternaMinuti: a.attesa_esterna_minuti,
      iniziale: a.iniziale,
    })),
    collegamenti: riga.collegamenti.map((k) => ({
      da: k.da_attivita_id,
      a: k.a_attivita_id,
      probabilita: k.probabilita,
    })),
    risorse: riga.risorse.map((r) => ({
      id: r.id,
      nome: r.nome,
      quantita: r.quantita,
      costoMensile: r.costo_mensile,
      oreSettimanali: r.ore_settimanali,
      attivitaIds: r.attivita_ids,
    })),
    strumenti: riga.strumenti.map((s) => ({
      id: s.id,
      nome: s.nome,
      costoMensile: s.costo_mensile,
      effetti: effettiSchema.parse(s.effetti).map((e) => ({
        attivitaId: e.categoriaId,
        automazionePct: e.deflessionePct,
        riduzioneTempoPct: e.riduzioneTempoPct,
      })),
    })),
    calendario: {
      giorni: riga.giorni_lavorativi,
      oraInizio: riga.ora_inizio.slice(0, 5),
      oraFine: riga.ora_fine.slice(0, 5),
    },
    obiettivo:
      riga.obiettivo_ore !== null && riga.obiettivo_pct !== null
        ? { ore: riga.obiettivo_ore, percentuale: riga.obiettivo_pct }
        : null,
    fattoreProduttivita: riga.fattore_produttivita,
  };
}

/** Dalla mappa a salva_processo: stesso formato, effetti come nel database. */
export function modelloToDati(m: ModelloProcesso) {
  return {
    ...m,
    strumenti: m.strumenti.map((s) => ({
      ...s,
      effetti: s.effetti.map((e) => ({
        categoriaId: e.attivitaId,
        deflessionePct: e.automazionePct,
        riduzioneTempoPct: e.riduzioneTempoPct,
      })),
    })),
  };
}

/** "09:30" → 9,5 */
function ore(orario: string): number {
  const [h, m] = orario.split(":").map(Number);
  return h + m / 60;
}

/** Dalla mappa al motore di calcolo. */
export function modelloToProcesso(m: ModelloProcesso): Processo {
  return {
    volumeMensile: m.volumeMensile,
    attivita: m.attivita,
    collegamenti: m.collegamenti,
    risorse: m.risorse,
    strumenti: m.strumenti,
    calendario: {
      giorniSettimana: new Set(m.calendario.giorni).size,
      oreGiorno: ore(m.calendario.oraFine) - ore(m.calendario.oraInizio),
    },
    obiettivo: m.obiettivo ?? undefined,
    fattoreProduttivita: m.fattoreProduttivita ?? undefined,
  };
}
