import { evaluateTeam, type Results, type Team } from "@/lib/engine";

export type Ipotesi = {
  persone: number;
  richieste: number;
  /** Assistente che risolve da solo il 40% delle richieste. */
  assistente: boolean;
};

export const OGGI: Ipotesi = { persone: 5, richieste: 2000, assistente: false };

/** Team di esempio del sito, valutato con lo stesso motore dell'app. */
export function teamEsempio({
  persone,
  richieste,
  assistente,
}: Ipotesi): Team {
  return {
    members: Array.from({ length: persone }, (_, i) => ({
      id: `p${i}`,
      nome: `Persona ${i + 1}`,
      costoMensile: 3000,
      oreSettimanali: 40,
    })),
    categories: [
      { id: "c", nome: "Richieste", volumeMensile: richieste, ahtMinuti: 12 },
    ],
    tools: assistente
      ? [
          {
            id: "a",
            nome: "Assistente",
            costoMensile: 300,
            effetti: [
              { categoriaId: null, deflessionePct: 40, riduzioneTempoPct: 0 },
            ],
          },
        ]
      : [],
    coverage: { giorniSettimana: 5, oreGiorno: 9 },
    sla: { ore: 4, percentuale: 80 },
  };
}

export function valutaEsempio(ipotesi: Ipotesi): Results {
  return evaluateTeam(teamEsempio(ipotesi));
}
