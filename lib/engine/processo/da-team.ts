import type { Team } from "../types";

import type { Processo } from "./tipi";

/** Id dell'attività iniziale aggiunta nella conversione. */
export const ID_SMISTAMENTO = "__smistamento";

/**
 * Il modello di supporto della v1 come processo: uno smistamento iniziale
 * (0 minuti) diramato verso un'attività per categoria, con probabilità =
 * volume della categoria ÷ volume totale. Stessa struttura che salva il
 * database (migrazione 20261220120000_processi).
 */
export function processoDaTeam(team: Team): Processo {
  const volume = team.categories.reduce((sum, c) => sum + c.volumeMensile, 0);
  const n = team.categories.length;

  return {
    volumeMensile: volume,
    attivita: [
      { id: ID_SMISTAMENTO, nome: "Smistamento", tempoMinuti: 0, iniziale: true },
      ...team.categories.map((c) => ({ id: c.id, nome: c.nome, tempoMinuti: c.ahtMinuti })),
    ],
    collegamenti: team.categories.flatMap((c) => [
      {
        da: ID_SMISTAMENTO,
        a: c.id,
        probabilita: volume > 0 ? c.volumeMensile / volume : 1 / n,
      },
      { da: c.id, a: null, probabilita: 1 },
    ]),
    risorse: team.members.map((m) => ({
      id: m.id,
      nome: m.nome,
      costoMensile: m.costoMensile,
      oreSettimanali: m.oreSettimanali,
      attivitaIds: m.competenze,
    })),
    strumenti: team.tools.map((t) => ({
      id: t.id,
      nome: t.nome,
      costoMensile: t.costoMensile,
      effetti: t.effetti.map((e) => ({
        attivitaId: e.categoriaId,
        automazionePct: e.deflessionePct,
        riduzioneTempoPct: e.riduzioneTempoPct,
      })),
    })),
    calendario: team.coverage,
    obiettivo: team.sla,
    fattoreProduttivita: team.fattoreProduttivita,
  };
}
