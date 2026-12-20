import type { Team, TicketCategory } from "@/lib/engine";
import { effettiSchema, type ValoriWizard } from "@/lib/onboarding/schema";
import type { Database } from "@/lib/supabase/database.types";

type Riga<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/**
 * Processo di supporto con attività, collegamenti, risorse e strumenti, come
 * arriva dal database. Fino alla fase B il motore conosce solo il supporto:
 * un'attività iniziale "Smistamento" che si dirama verso un'attività per ogni
 * categoria di ticket, con probabilità = volume della categoria ÷ volume totale.
 */
export type ProcessoSupporto = Pick<
  Riga<"processi">,
  | "id"
  | "cliente_id"
  | "volume_mensile"
  | "giorni_lavorativi"
  | "ora_inizio"
  | "ora_fine"
  | "obiettivo_ore"
  | "obiettivo_pct"
  | "fattore_produttivita"
  | "onboarding_completato_il"
> & {
  attivita: Pick<Riga<"attivita">, "id" | "nome" | "tempo_minuti" | "iniziale">[];
  collegamenti: Pick<
    Riga<"collegamenti">,
    "da_attivita_id" | "a_attivita_id" | "probabilita"
  >[];
  risorse: Pick<
    Riga<"risorse">,
    "id" | "nome" | "quantita" | "costo_mensile" | "ore_settimanali" | "attivita_ids"
  >[];
  strumenti: Pick<Riga<"strumenti">, "id" | "nome" | "costo_mensile" | "effetti">[];
};

/** Colonne da chiedere al database per avere un ProcessoSupporto. */
export const COLONNE_PROCESSO = `id, cliente_id, volume_mensile, giorni_lavorativi,
  ora_inizio, ora_fine, obiettivo_ore, obiettivo_pct, fattore_produttivita,
  onboarding_completato_il,
  attivita(id, nome, tempo_minuti, iniziale),
  collegamenti(da_attivita_id, a_attivita_id, probabilita),
  risorse(id, nome, quantita, costo_mensile, ore_settimanali, attivita_ids),
  strumenti(id, nome, costo_mensile, effetti)`;

/** "09:30:00" → 9,5 */
function oreDaMezzanotte(orario: string): number {
  const [ore, minuti] = orario.split(":").map(Number);
  return ore + minuti / 60;
}

/**
 * Le categorie di ticket ricavate dalle attività: ogni attività non iniziale
 * è una categoria, con il volume che le arriva dallo smistamento. I volumi
 * erano interi, quindi l'arrotondamento toglie solo l'errore delle quote.
 */
export function categorieDelProcesso(processo: ProcessoSupporto): TicketCategory[] {
  const iniziali = processo.attivita.filter(({ iniziale }) => iniziale);
  if (iniziali.length > 1) {
    throw new Error("Il processo ha più di un'attività iniziale");
  }
  const smistamento = iniziali[0];

  return processo.attivita
    .filter(({ iniziale }) => !iniziale)
    .map((attivita) => {
      const quota = processo.collegamenti.find(
        (k) =>
          k.da_attivita_id === smistamento?.id && k.a_attivita_id === attivita.id,
      )?.probabilita;
      if (quota === undefined) {
        throw new Error(
          `Attività non raggiungibile dallo smistamento: ${attivita.nome}`,
        );
      }
      return {
        id: attivita.id,
        nome: attivita.nome,
        volumeMensile: Math.round(processo.volume_mensile * quota),
        ahtMinuti: attivita.tempo_minuti,
      };
    });
}

/** Converte il processo nel modello del motore di calcolo. */
export function processoToTeam(processo: ProcessoSupporto): Team {
  const { obiettivo_ore, obiettivo_pct } = processo;
  if (obiettivo_ore === null || obiettivo_pct === null) {
    throw new Error("Il processo di supporto non ha un obiettivo di servizio");
  }

  return {
    // Una risorsa con più persone uguali vale come la loro somma.
    members: processo.risorse.map((r) => ({
      id: r.id,
      nome: r.nome,
      costoMensile: r.costo_mensile * r.quantita,
      oreSettimanali: r.ore_settimanali * r.quantita,
      competenze: r.attivita_ids,
    })),
    categories: categorieDelProcesso(processo),
    tools: processo.strumenti.map((t) => ({
      id: t.id,
      nome: t.nome,
      costoMensile: t.costo_mensile,
      effetti: effettiSchema.parse(t.effetti),
    })),
    coverage: {
      giorniSettimana: processo.giorni_lavorativi.length,
      oreGiorno:
        oreDaMezzanotte(processo.ora_fine) - oreDaMezzanotte(processo.ora_inizio),
    },
    sla: { ore: obiettivo_ore, percentuale: obiettivo_pct },
    fattoreProduttivita: processo.fattore_produttivita ?? undefined,
  };
}

/** Converte il processo nei valori iniziali del wizard. */
export function processoToValori(processo: ProcessoSupporto): ValoriWizard {
  const categorie = categorieDelProcesso(processo);
  const tutteLeCategorie = categorie.map(({ id }) => id);

  return {
    persone: processo.risorse.map((r) => ({
      id: r.id,
      nome: r.nome,
      costoMensile: r.costo_mensile,
      oreSettimanali: r.ore_settimanali,
    })),
    categorie: categorie.map((c) => ({
      ...c,
      personeIds: processo.risorse
        .filter(({ attivita_ids }) => attivita_ids.includes(c.id))
        .map(({ id }) => id),
    })),
    copertura: {
      giorni: processo.giorni_lavorativi,
      oraInizio: processo.ora_inizio.slice(0, 5),
      oraFine: processo.ora_fine.slice(0, 5),
      slaOre: processo.obiettivo_ore ?? 4,
      slaPercentuale: processo.obiettivo_pct ?? 80,
    },
    strumenti: processo.strumenti.map((t) => {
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
