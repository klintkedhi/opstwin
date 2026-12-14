import {
  applyScenario,
  compareResults,
  distributeWorkload,
  evaluateTeam,
  findCriticalPoint,
  scenarioImpact,
  type Team,
} from "@/lib/engine";

import { modificaSchema, type Modifica, type ModificaInput } from "./schema";

/** Messaggi per campo ("persona.nome"); "" riguarda l'intera modifica. */
export type ErroriModifica = Record<string, string>;

/**
 * Applica le modifiche alla baseline nell'ordine dato. Quelle incomplete o in
 * conflitto vengono saltate e segnalate, così i numeri restano sempre visibili.
 */
export function valutaScenario(
  baseline: Team,
  bozze: readonly ModificaInput[],
) {
  let team = baseline;
  const modifiche: Modifica[] = [];

  const errori = bozze.map((bozza): ErroriModifica | null => {
    const parsed = modificaSchema.safeParse(bozza);
    if (!parsed.success) {
      return Object.fromEntries(
        parsed.error.issues.map(({ path, message }) => [path.join("."), message]),
      );
    }
    try {
      team = applyScenario(team, [parsed.data]);
    } catch {
      return {
        "": "La persona o la categoria scelta non è più presente: controlla le modifiche precedenti.",
      };
    }
    modifiche.push(parsed.data);
    return null;
  });

  const prima = evaluateTeam(baseline);
  const risultati = evaluateTeam(team);
  const distribuzione = distributeWorkload(team);

  return {
    errori,
    valido: errori.every((errore) => errore === null),
    modifiche,
    risultati,
    confronto: compareResults(prima, risultati),
    impatto: scenarioImpact(prima, risultati, baseline.fattoreProduttivita),
    scoperte: distribuzione.scoperte,
    puntoCritico: findCriticalPoint(distribuzione),
  };
}
