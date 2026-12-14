import { expect } from "vitest";

import type { Results, Team } from "../index";

/** Caso di riferimento: 5 persone, 2.000 ticket/mese, AHT 12 minuti. */
export const baseline: Team = {
  members: Array.from({ length: 5 }, (_, i) => ({
    id: `p${i + 1}`,
    nome: `Persona ${i + 1}`,
    costoMensile: 3000,
    oreSettimanali: 40,
  })),
  categories: [
    { id: "semplici", nome: "Semplici", volumeMensile: 1000, ahtMinuti: 12 },
    { id: "complesse", nome: "Complesse", volumeMensile: 1000, ahtMinuti: 12 },
  ],
  tools: [],
  coverage: { giorniSettimana: 5, oreGiorno: 9 },
  sla: { ore: 4, percentuale: 80 },
};

/** Verifica con tolleranza relativa (1% se non indicata). */
export function expectNear(actual: number, expected: number, tolleranza = 0.01) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(
    Math.abs(expected) * tolleranza,
  );
}

/** Restituisce il livello di servizio, fallendo se non è calcolabile. */
export function calculated(results: Results) {
  if (results.servizio.stato !== "calcolato") {
    throw new Error("SLA non raggiungibile");
  }
  return results.servizio;
}
