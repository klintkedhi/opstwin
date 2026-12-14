import { compareResults, scenarioImpact, type KpiComparison } from "./compare";
import { distributeWorkload } from "./distribution";
import { evaluateTeam } from "./evaluate";
import { applyScenario } from "./scenario";
import { summarizeScenario } from "./summary";
import type { Results, Scenario, Team, UtilizationStatus } from "./types";

export type ComparisonColumn = {
  nome: string;
  indicatori: KpiComparison[];
  statoUtilizzo: UtilizationStatus;
  /** Obiettivo raggiunto e nessuna categoria rimasta senza persone. */
  rispettaSla: boolean;
};

export type ScenarioColumn = ComparisonColumn & {
  frase: string;
  /** Negative se il carico aumenta. */
  oreLiberate: number;
  personeEquivalenti: number;
};

export type Comparison = {
  baseline: ComparisonColumn;
  scenari: ScenarioColumn[];
  /** Posizione dello scenario migliore; null se nessuno rispetta lo SLA. */
  migliore: number | null;
};

function meetsSla(team: Team, { servizio }: Results): boolean {
  return (
    servizio.stato === "calcolato" &&
    servizio.obiettivoRaggiunto &&
    distributeWorkload(team).scoperte.length === 0
  );
}

/** Rispetta lo SLA e costa meno; a parità di costo, l'utilizzo più basso. */
function findBest(
  candidati: readonly { risultati: Results; rispettaSla: boolean }[],
): number | null {
  let migliore: number | null = null;
  candidati.forEach(({ risultati, rispettaSla }, i) => {
    if (!rispettaSla) return;
    if (migliore === null) {
      migliore = i;
      return;
    }
    const attuale = candidati[migliore].risultati;
    const differenza = risultati.costoTotale - attuale.costoTotale;
    if (
      differenza < 0 ||
      (differenza === 0 && (risultati.utilizzo ?? 0) < (attuale.utilizzo ?? 0))
    ) {
      migliore = i;
    }
  });
  return migliore;
}

/** Affianca gli scenari alla baseline. */
export function compareScenarios(
  baseline: Team,
  scenari: readonly Scenario[],
): Comparison {
  const prima = evaluateTeam(baseline);
  const valutati = scenari.map(({ nome, modifiche }) => {
    const team = applyScenario(baseline, modifiche);
    const risultati = evaluateTeam(team);
    return {
      risultati,
      rispettaSla: meetsSla(team, risultati),
      nome,
      frase: summarizeScenario(baseline, modifiche),
    };
  });

  return {
    baseline: {
      nome: "Oggi",
      indicatori: compareResults(prima, prima),
      statoUtilizzo: prima.statoUtilizzo,
      rispettaSla: meetsSla(baseline, prima),
    },
    scenari: valutati.map(({ nome, frase, rispettaSla, risultati }) => {
      const { oreLiberate, personeEquivalenti } = scenarioImpact(
        prima,
        risultati,
        baseline.fattoreProduttivita,
      );
      return {
        nome,
        frase,
        rispettaSla,
        statoUtilizzo: risultati.statoUtilizzo,
        indicatori: compareResults(prima, risultati),
        oreLiberate,
        personeEquivalenti,
      };
    }),
    migliore: findBest(valutati),
  };
}
