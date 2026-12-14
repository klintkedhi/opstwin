import type { Team } from "@/lib/engine";
import { effettiSchema, type ValoriWizard } from "@/lib/onboarding/schema";
import type { Database } from "@/lib/supabase/database.types";

type Riga<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/** Reparto con persone, categorie e strumenti, come arriva dal database. */
export type Reparto = Pick<
  Riga<"departments">,
  | "id"
  | "giorni_copertura"
  | "ora_inizio"
  | "ora_fine"
  | "sla_target_hours"
  | "sla_target_pct"
  | "onboarding_completato_il"
> & {
  members: Pick<
    Riga<"members">,
    "id" | "nome" | "costo_mensile" | "ore_settimanali" | "competenze"
  >[];
  ticket_categories: Pick<
    Riga<"ticket_categories">,
    "id" | "nome" | "volume_mensile" | "aht_minuti"
  >[];
  tools: Pick<Riga<"tools">, "id" | "nome" | "costo_mensile" | "effetti">[];
};

/** "09:30:00" → 9,5 */
function oreDaMezzanotte(orario: string): number {
  const [ore, minuti] = orario.split(":").map(Number);
  return ore + minuti / 60;
}

/** Converte il reparto nel modello del motore di calcolo. */
export function repartoToTeam(reparto: Reparto): Team {
  return {
    members: reparto.members.map((m) => ({
      id: m.id,
      nome: m.nome,
      costoMensile: m.costo_mensile,
      oreSettimanali: m.ore_settimanali,
      competenze: m.competenze,
    })),
    categories: reparto.ticket_categories.map((c) => ({
      id: c.id,
      nome: c.nome,
      volumeMensile: c.volume_mensile,
      ahtMinuti: c.aht_minuti,
    })),
    tools: reparto.tools.map((t) => ({
      id: t.id,
      nome: t.nome,
      costoMensile: t.costo_mensile,
      effetti: effettiSchema.parse(t.effetti),
    })),
    coverage: {
      giorniSettimana: reparto.giorni_copertura.length,
      oreGiorno:
        oreDaMezzanotte(reparto.ora_fine) - oreDaMezzanotte(reparto.ora_inizio),
    },
    sla: {
      ore: reparto.sla_target_hours,
      percentuale: reparto.sla_target_pct,
    },
  };
}

/** Converte il reparto nei valori iniziali del wizard. */
export function repartoToValori(reparto: Reparto): ValoriWizard {
  const tutteLeCategorie = reparto.ticket_categories.map(({ id }) => id);

  return {
    persone: reparto.members.map((m) => ({
      id: m.id,
      nome: m.nome,
      costoMensile: m.costo_mensile,
      oreSettimanali: m.ore_settimanali,
    })),
    categorie: reparto.ticket_categories.map((c) => ({
      id: c.id,
      nome: c.nome,
      volumeMensile: c.volume_mensile,
      ahtMinuti: c.aht_minuti,
      personeIds: reparto.members
        .filter(({ competenze }) => competenze.includes(c.id))
        .map(({ id }) => id),
    })),
    copertura: {
      giorni: reparto.giorni_copertura,
      oraInizio: reparto.ora_inizio.slice(0, 5),
      oraFine: reparto.ora_fine.slice(0, 5),
      slaOre: reparto.sla_target_hours,
      slaPercentuale: reparto.sla_target_pct,
    },
    strumenti: reparto.tools.map((t) => {
      // Il wizard salva lo stesso effetto per ogni categoria scelta.
      const effetti = effettiSchema.parse(t.effetti);
      return {
        id: t.id,
        nome: t.nome,
        costoMensile: t.costo_mensile,
        categorieIds: effetti.flatMap(({ categoriaId }) =>
          categoriaId === null ? tutteLeCategorie : [categoriaId],
        ),
        deflessionePct: effetti[0]?.deflessionePct ?? 0,
        riduzioneTempoPct: effetti[0]?.riduzioneTempoPct ?? 0,
      };
    }),
  };
}

/** Passo (da 0) da cui riprendere il wizard. */
export function primoPassoDaCompilare({
  persone,
  categorie,
}: Pick<ValoriWizard, "persone" | "categorie">): number {
  if (persone.length === 0) return 0;
  // Una categoria può restare senza nessuno se le sue persone sono state tolte.
  const daCompletare =
    categorie.length === 0 ||
    categorie.some(({ personeIds }) => personeIds.length === 0);
  return daCompletare ? 1 : 2;
}
