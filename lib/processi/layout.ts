import { graphlib, layout } from "@dagrejs/dagre";

import type { ModelloProcesso } from "./schema";

/** Id del nodo "Fine" sulla mappa: non è un uuid, quindi non si confonde. */
export const ID_FINE = "fine";

export const DIMENSIONI = {
  attivita: { larghezza: 240, altezza: 112 },
  fine: { larghezza: 96, altezza: 44 },
} as const;

export type Posizione = { x: number; y: number };

/** Il processo arriva alla fine da qualche parte (collegamento o attività senza uscite). */
export function haFine(m: ModelloProcesso): boolean {
  const conUscite = new Set(m.collegamenti.map(({ da }) => da));
  return m.collegamenti.some(({ a }) => a === null) || m.attivita.some(({ id }) => !conUscite.has(id));
}

/**
 * Posizioni dei nodi da sinistra a destra, angolo in alto a sinistra.
 * Dipende solo dalla struttura (attività e collegamenti), non dai numeri.
 */
export function disponi(m: ModelloProcesso): Map<string, Posizione> {
  const g = new graphlib.Graph();
  g.setGraph({ rankdir: "LR", nodesep: 36, ranksep: 72, marginx: 16, marginy: 16 });
  g.setDefaultEdgeLabel(() => ({}));

  const conUscite = new Set(m.collegamenti.map(({ da }) => da));
  for (const a of m.attivita) {
    g.setNode(a.id, { width: DIMENSIONI.attivita.larghezza, height: DIMENSIONI.attivita.altezza });
  }
  const fine = haFine(m);
  if (fine) g.setNode(ID_FINE, { width: DIMENSIONI.fine.larghezza, height: DIMENSIONI.fine.altezza });

  // L'attività iniziale per prima: dagre ordina i livelli seguendo gli archi.
  for (const { da, a } of m.collegamenti) {
    if (da !== a) g.setEdge(da, a ?? ID_FINE);
  }
  for (const { id } of m.attivita) {
    if (!conUscite.has(id)) g.setEdge(id, ID_FINE);
  }

  layout(g);

  const posizioni = new Map<string, Posizione>();
  for (const id of g.nodes()) {
    const { x, y, width, height } = g.node(id);
    posizioni.set(id, { x: x - width / 2, y: y - height / 2 });
  }
  return posizioni;
}
