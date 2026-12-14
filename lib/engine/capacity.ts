import type { Coverage, Member, UtilizationStatus } from "./types";

export const SETTIMANE_PER_MESE = 4.33;
export const FATTORE_PRODUTTIVITA_DEFAULT = 0.75;
export const SOGLIA_RISCHIO = 0.85;
export const SOGLIA_SOVRACCARICO = 1;

/** Ore al mese che il team può dedicare ai ticket. */
export function calculateCapacity(
  members: readonly Member[],
  fattoreProduttivita = FATTORE_PRODUTTIVITA_DEFAULT,
): number {
  if (!(fattoreProduttivita > 0 && fattoreProduttivita <= 1)) {
    throw new RangeError(
      `Fattore di produttività fuori da 0–1: ${fattoreProduttivita}`,
    );
  }
  const oreSettimanali = members.reduce((sum, m) => sum + m.oreSettimanali, 0);
  return oreSettimanali * SETTIMANE_PER_MESE * fattoreProduttivita;
}

export function monthlyCoverageHours(coverage: Coverage): number {
  const ore =
    coverage.giorniSettimana * coverage.oreGiorno * SETTIMANE_PER_MESE;
  if (!(ore > 0)) {
    throw new RangeError("Le ore di copertura devono essere maggiori di zero");
  }
  return ore;
}

/**
 * Agenti presenti in media durante la copertura. Resta decimale: arrotondando,
 * part-time e uscite darebbero salti irreali nelle attese.
 */
export function equivalentAgents(
  capacitaOre: number,
  oreCoperturaMensili: number,
): number {
  return capacitaOre / oreCoperturaMensili;
}

/** Carico ÷ capacità; null se c'è carico ma nessuna capacità. */
export function calculateUtilization(
  caricoOre: number,
  capacitaOre: number,
): number | null {
  if (caricoOre === 0) return 0;
  return capacitaOre > 0 ? caricoOre / capacitaOre : null;
}

export function utilizationStatus(utilizzo: number | null): UtilizationStatus {
  if (utilizzo === null || utilizzo >= SOGLIA_SOVRACCARICO) {
    return "sovraccarico";
  }
  return utilizzo > SOGLIA_RISCHIO ? "rischio" : "ok";
}
