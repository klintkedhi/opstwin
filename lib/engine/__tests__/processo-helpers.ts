import type { Attivita, Processo, Risorsa } from "../index";

/** 5 giorni × 8 ore × 4,33 settimane = 173,2 ore di calendario al mese. */
export const CALENDARIO = { giorniSettimana: 5, oreGiorno: 8 };
export const ORE_CALENDARIO = 5 * 8 * 4.33;

export function attivita(id: string, tempoMinuti = 10, extra: Partial<Attivita> = {}): Attivita {
  return { id, nome: id.toUpperCase(), tempoMinuti, ...extra };
}

/**
 * Con fattore di produttività 1 una persona a 40 ore ha 173,2 ore al mese,
 * quanto il calendario: vale esattamente un agente.
 */
export function persona(id: string, attivitaIds?: string[], extra: Partial<Risorsa> = {}): Risorsa {
  return { id, nome: id, costoMensile: 3000, oreSettimanali: 40, attivitaIds, ...extra };
}

/**
 * Due attività in fila (A → B → fine) da 10 minuti, ciascuna con la sua
 * persona: due code M/M/1 con 3 arrivi l'ora e servizio 6 l'ora (ρ = 0,5).
 */
export function inFila(extra: Partial<Processo> = {}): Processo {
  return {
    volumeMensile: 3 * ORE_CALENDARIO,
    attivita: [attivita("a", 10, { iniziale: true }), attivita("b")],
    collegamenti: [
      { da: "a", a: "b", probabilita: 1 },
      { da: "b", a: null, probabilita: 1 },
    ],
    risorse: [persona("ra", ["a"]), persona("rb", ["b"])],
    strumenti: [],
    calendario: CALENDARIO,
    fattoreProduttivita: 1,
    ...extra,
  };
}
