import { fteEquivalent } from "./costs";
import type { Results } from "./types";

export type KpiKey =
  | "caricoOre"
  | "capacitaOre"
  | "utilizzoPct"
  | "attesaMediaMinuti"
  | "entroSlaPct"
  | "costoPerTicket"
  | "costoTotale";

export type Outcome = "migliora" | "peggiora" | "neutro" | "invariato";

export type KpiComparison = {
  chiave: KpiKey;
  /** null = non calcolabile (es. coda che cresce senza limite). */
  scenario: number | null;
  baseline: number | null;
  /** Scenario − baseline; null se uno dei due non è calcolabile. */
  differenza: number | null;
  esito: Outcome;
};

type Rule = {
  chiave: KpiKey;
  valore: (results: Results) => number | null;
  /** 1 = meglio se sale, -1 = meglio se scende, 0 = nessun giudizio. */
  verso: 1 | -1 | 0;
  /** Differenze più piccole non si vedono dopo l'arrotondamento. */
  soglia: number;
  /** Un valore non calcolabile è il caso peggiore possibile. */
  nullPeggiore?: boolean;
};

const REGOLE: readonly Rule[] = [
  { chiave: "caricoOre", valore: (r) => r.caricoOre, verso: 0, soglia: 0.05 },
  { chiave: "capacitaOre", valore: (r) => r.capacitaOre, verso: 0, soglia: 0.05 },
  {
    chiave: "utilizzoPct",
    valore: (r) => (r.utilizzo === null ? null : r.utilizzo * 100),
    verso: -1,
    soglia: 0.05,
    nullPeggiore: true,
  },
  {
    chiave: "attesaMediaMinuti",
    valore: ({ servizio }) =>
      servizio.stato === "calcolato" ? servizio.attesaMediaMinuti : null,
    verso: -1,
    soglia: 0.05,
    nullPeggiore: true,
  },
  {
    chiave: "entroSlaPct",
    valore: ({ servizio }) =>
      servizio.stato === "calcolato" ? servizio.entroSlaPct : null,
    verso: 1,
    soglia: 0.05,
    nullPeggiore: true,
  },
  {
    chiave: "costoPerTicket",
    valore: (r) => r.costoPerTicket,
    verso: -1,
    soglia: 0.005,
  },
  { chiave: "costoTotale", valore: (r) => r.costoTotale, verso: -1, soglia: 0.005 },
];

function outcome(
  { verso, soglia, nullPeggiore }: Rule,
  scenario: number | null,
  baseline: number | null,
): Outcome {
  if (scenario === null || baseline === null) {
    if (scenario === baseline) return "invariato";
    if (!nullPeggiore) return "neutro";
    return scenario === null ? "peggiora" : "migliora";
  }
  const differenza = scenario - baseline;
  if (Math.abs(differenza) < soglia) return "invariato";
  if (verso === 0) return "neutro";
  return differenza * verso > 0 ? "migliora" : "peggiora";
}

/** Confronta ogni indicatore dello scenario con la baseline. */
export function compareResults(
  baseline: Results,
  scenario: Results,
): KpiComparison[] {
  return REGOLE.map((regola) => {
    const prima = regola.valore(baseline);
    const dopo = regola.valore(scenario);
    return {
      chiave: regola.chiave,
      scenario: dopo,
      baseline: prima,
      differenza: prima === null || dopo === null ? null : dopo - prima,
      esito: outcome(regola, dopo, prima),
    };
  });
}

/** Effetto complessivo di uno scenario su ore e costi del mese. */
export function scenarioImpact(
  baseline: Results,
  scenario: Results,
  fattoreProduttivita?: number,
) {
  const oreLiberate = baseline.caricoOre - scenario.caricoOre;
  return {
    /** Negative se il carico aumenta. */
    oreLiberate,
    personeEquivalenti: fteEquivalent(oreLiberate, fattoreProduttivita),
    differenzaCosto: scenario.costoTotale - baseline.costoTotale,
  };
}
