import { FATTORE_PRODUTTIVITA_DEFAULT, SETTIMANE_PER_MESE } from "./capacity";
import type { Team } from "./types";

export const ORE_SETTIMANALI_TEMPO_PIENO = 40;

/** Costo mensile di persone e strumenti, in euro. */
export function calculateTotalCost(
  team: Pick<Team, "members" | "tools">,
): number {
  return [...team.members, ...team.tools].reduce(
    (sum, item) => sum + item.costoMensile,
    0,
  );
}

/**
 * I ticket sono tutti quelli ricevuti, compresi quelli risolti in automatico:
 * anche quelli sono gestiti, e il costo dello strumento è nel totale.
 */
export function costPerTicket(
  costoTotale: number,
  ticket: number,
): number | null {
  return ticket > 0 ? costoTotale / ticket : null;
}

/** Persone a tempo pieno a cui equivalgono le ore liberate in un mese. */
export function fteEquivalent(
  oreLiberate: number,
  fattoreProduttivita = FATTORE_PRODUTTIVITA_DEFAULT,
  oreTempoPieno = ORE_SETTIMANALI_TEMPO_PIENO,
): number {
  return (
    oreLiberate / (oreTempoPieno * SETTIMANE_PER_MESE * fattoreProduttivita)
  );
}
