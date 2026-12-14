import type { Team, TicketCategory, Tool } from "./types";

export type CategoryWorkload = {
  categoriaId: string;
  /** Ticket al mese che restano da gestire alle persone. */
  ticket: number;
  ahtMinuti: number;
  ore: number;
};

export type Workload = {
  perCategoria: CategoryWorkload[];
  ticket: number;
  ore: number;
  /** AHT medio pesato sui volumi; 0 se non restano ticket. */
  ahtMedioMinuti: number;
};

/** Quota (0–1) che resta dopo una riduzione percentuale. */
function remaining(pct: number): number {
  if (!(pct >= 0 && pct <= 100)) {
    throw new RangeError(`Percentuale fuori da 0–100: ${pct}`);
  }
  return 1 - pct / 100;
}

function categoryWorkload(
  category: TicketCategory,
  tools: readonly Tool[],
): CategoryWorkload {
  let ticket = category.volumeMensile;
  let ahtMinuti = category.ahtMinuti;

  // Più effetti si compongono: ciascuno agisce su ciò che resta dopo gli altri,
  // quindi due tool al 60% non superano mai il 100%.
  for (const effect of tools.flatMap((tool) => tool.effetti)) {
    if (effect.categoriaId === null || effect.categoriaId === category.id) {
      ticket *= remaining(effect.deflessionePct);
      ahtMinuti *= remaining(effect.riduzioneTempoPct);
    }
  }

  return {
    categoriaId: category.id,
    ticket,
    ahtMinuti,
    ore: (ticket * ahtMinuti) / 60,
  };
}

/** Ticket ricevuti al mese, compresi quelli risolti in automatico. */
export function totalTickets(categories: readonly TicketCategory[]): number {
  return categories.reduce((sum, { volumeMensile }) => sum + volumeMensile, 0);
}

/** Carico mensile al netto di deflessione e riduzioni di tempo. */
export function calculateWorkload(
  team: Pick<Team, "categories" | "tools">,
): Workload {
  const perCategoria = team.categories.map((category) =>
    categoryWorkload(category, team.tools),
  );
  const ticket = perCategoria.reduce((sum, c) => sum + c.ticket, 0);
  const ore = perCategoria.reduce((sum, c) => sum + c.ore, 0);

  return {
    perCategoria,
    ticket,
    ore,
    ahtMedioMinuti: ticket > 0 ? (ore * 60) / ticket : 0,
  };
}
