import { applicaModifiche, type Processo } from "@/lib/engine";

import { modelloToProcesso } from "./conversione";
import type { AttivitaModello, ModelloProcesso } from "./schema";

/** Operazioni della mappa sul modello. Pure: restituiscono un nuovo modello. */

export function nuovaAttivita(nome = "Nuova attività"): AttivitaModello {
  return { id: crypto.randomUUID(), nome, tempoMinuti: 10, attesaEsternaMinuti: 0, iniziale: false };
}

/**
 * Inserisce una nuova attività subito dopo quella indicata: la nuova prende
 * i collegamenti in uscita della prima, che passa tutta alla nuova.
 * Chi sapeva svolgere la prima sa svolgere anche la nuova.
 */
export function aggiungiDopo(m: ModelloProcesso, dopoId: string): ModelloProcesso {
  const nuova = nuovaAttivita();
  return {
    ...m,
    attivita: [...m.attivita, nuova],
    collegamenti: [
      ...m.collegamenti.map((k) => (k.da === dopoId ? { ...k, da: nuova.id } : k)),
      { da: dopoId, a: nuova.id, probabilita: 1 },
    ],
    risorse: m.risorse.map((r) =>
      r.attivitaIds.includes(dopoId) ? { ...r, attivitaIds: [...r.attivitaIds, nuova.id] } : r,
    ),
  };
}

/** Riporta nel modello attività, collegamenti, risorse e strumenti del motore. */
function daProcesso(m: ModelloProcesso, p: Processo): ModelloProcesso {
  return {
    ...m,
    attivita: p.attivita.map((a) => ({
      id: a.id,
      nome: a.nome,
      tempoMinuti: a.tempoMinuti,
      attesaEsternaMinuti: a.attesaEsternaMinuti ?? 0,
      iniziale: a.iniziale ?? false,
    })),
    collegamenti: p.collegamenti.map((k) => ({ ...k })),
    risorse: p.risorse.map((r) => ({
      id: r.id,
      nome: r.nome,
      quantita: r.quantita ?? 1,
      costoMensile: r.costoMensile,
      oreSettimanali: r.oreSettimanali,
      attivitaIds: [...(r.attivitaIds ?? [])],
    })),
    strumenti: p.strumenti.map((s) => ({ ...s, effetti: s.effetti.map((e) => ({ ...e })) })),
  };
}

/**
 * Elimina un'attività con la stessa regola degli scenari: i collegamenti
 * entranti passano alle attività seguenti. Errore se è l'attività iniziale
 * e si dirama, o se è l'unica.
 */
export function eliminaAttivita(m: ModelloProcesso, id: string): ModelloProcesso {
  if (m.attivita.length === 1) throw new Error("Il processo deve avere almeno un'attività");
  const p = applicaModifiche(modelloToProcesso(m), [{ tipo: "elimina_attivita", attivitaId: id }]);
  return daProcesso(m, p);
}

/** Le unità entrano nel processo dall'attività indicata. */
export function impostaIniziale(m: ModelloProcesso, id: string): ModelloProcesso {
  return { ...m, attivita: m.attivita.map((a) => ({ ...a, iniziale: a.id === id })) };
}

/** Copia del modello con id nuovi per attività, risorse e strumenti. */
export function duplica(m: ModelloProcesso, nome: string): ModelloProcesso {
  const nuovi = new Map<string, string>();
  const nuovo = (vecchio: string) => {
    if (!nuovi.has(vecchio)) nuovi.set(vecchio, crypto.randomUUID());
    return nuovi.get(vecchio)!;
  };
  return {
    ...structuredClone(m),
    nome,
    attivita: m.attivita.map((a) => ({ ...a, id: nuovo(a.id) })),
    collegamenti: m.collegamenti.map((k) => ({
      ...k,
      da: nuovo(k.da),
      a: k.a === null ? null : nuovo(k.a),
    })),
    risorse: m.risorse.map((r) => ({ ...r, id: nuovo(r.id), attivitaIds: r.attivitaIds.map(nuovo) })),
    strumenti: m.strumenti.map((s) => ({
      ...s,
      id: nuovo(s.id),
      effetti: s.effetti.map((e) => ({ ...e, attivitaId: e.attivitaId === null ? null : nuovo(e.attivitaId) })),
    })),
  };
}

/** Collegamenti in uscita dall'attività, senza toccare gli altri. */
export function impostaUscite(
  m: ModelloProcesso,
  daId: string,
  uscite: { a: string | null; probabilita: number }[],
): ModelloProcesso {
  return {
    ...m,
    collegamenti: [
      ...m.collegamenti.filter((k) => k.da !== daId),
      ...uscite.map((u) => ({ da: daId, ...u })),
    ],
  };
}
