import type { Collegamento, Processo, Risorsa, Strumento } from "./tipi";

/** Modifiche di uno scenario (PRD v2, sezione 3.5). */
export type ModificaProcesso =
  | { tipo: "aggiungi_risorsa"; risorsa: Risorsa }
  | { tipo: "rimuovi_risorsa"; risorsaId: string }
  | { tipo: "cambia_ore"; risorsaId: string; oreSettimanali: number }
  | { tipo: "cambia_quantita"; risorsaId: string; quantita: number }
  /** Sul volume in ingresso. Percentuale negativa = calo. */
  | { tipo: "crescita_volumi"; percentuale: number }
  | { tipo: "adotta_strumento"; strumento: Strumento }
  | { tipo: "cambia_tempo"; attivitaId: string; tempoMinuti: number }
  /** I collegamenti entranti passano alle attività che seguivano. */
  | { tipo: "elimina_attivita"; attivitaId: string }
  /** Sostituisce tutti i collegamenti in uscita dall'attività. */
  | {
      tipo: "cambia_probabilita";
      daAttivitaId: string;
      uscite: readonly { a: string | null; probabilita: number }[];
    }
  /** Solo queste risorse sapranno svolgere l'attività. */
  | { tipo: "riassegna_attivita"; attivitaId: string; risorsaIds: readonly string[] }
  /** Scorciatoia per uno strumento che agisce su una sola attività. */
  | {
      tipo: "automatizza_attivita";
      attivitaId: string;
      strumentoId: string;
      nome: string;
      costoMensile: number;
      /** Se assente vale 100. */
      automazionePct?: number;
    };

type ConId = { id: string };

function trova<T extends ConId>(elementi: readonly T[], id: string): T {
  const elemento = elementi.find((e) => e.id === id);
  if (!elemento) throw new Error(`Elemento non trovato nel modello: ${id}`);
  return elemento;
}

function aggiungi<T extends ConId>(elementi: readonly T[], elemento: T): T[] {
  if (elementi.some(({ id }) => id === elemento.id)) {
    throw new Error(`Elemento già presente nel modello: ${elemento.id}`);
  }
  return [...elementi, structuredClone(elemento)];
}

function sostituisci<T extends ConId>(
  elementi: readonly T[],
  id: string,
  cambia: (elemento: T) => T,
): T[] {
  trova(elementi, id);
  return elementi.map((e) => (e.id === id ? cambia(e) : e));
}

/** Somma le probabilità dei collegamenti con la stessa partenza e destinazione. */
function unisciDuplicati(collegamenti: readonly Collegamento[]): Collegamento[] {
  const perCoppia = new Map<string, Collegamento>();
  for (const c of collegamenti) {
    const chiave = `${c.da}→${c.a ?? ""}`;
    const esistente = perCoppia.get(chiave);
    perCoppia.set(
      chiave,
      esistente ? { ...esistente, probabilita: esistente.probabilita + c.probabilita } : c,
    );
  }
  return [...perCoppia.values()];
}

function eliminaAttivita(p: Processo, id: string): Processo {
  const attivita = trova(p.attivita, id);
  const anello = p.collegamenti
    .filter((c) => c.da === id && c.a === id)
    .reduce((sum, c) => sum + c.probabilita, 0);
  if (anello >= 1) throw new Error(`L'attività "${attivita.nome}" ripete sé stessa all'infinito`);

  // Senza collegamenti in uscita l'attività chiudeva il processo. Il ritorno su
  // sé stessa sparisce e le altre uscite si riproporzionano.
  const uscite = p.collegamenti.filter((c) => c.da === id && c.a !== id);
  const seguenti =
    uscite.length === 0
      ? [{ a: null, probabilita: 1 }]
      : uscite.map((c) => ({ a: c.a, probabilita: c.probabilita / (1 - anello) }));

  let attivitaRestanti = p.attivita.filter((a) => a.id !== id);
  if (attivita.iniziale) {
    const [unica] = seguenti;
    if (seguenti.length !== 1 || unica.a === null) {
      throw new Error(
        "L'attività iniziale si può eliminare solo se porta sempre alla stessa attività",
      );
    }
    attivitaRestanti = attivitaRestanti.map((a) =>
      a.id === unica.a ? { ...a, iniziale: true } : a,
    );
  }

  const collegamenti = p.collegamenti.flatMap((c): Collegamento[] => {
    if (c.da === id) return [];
    if (c.a !== id) return [c];
    return seguenti.map((s) => ({ da: c.da, a: s.a, probabilita: c.probabilita * s.probabilita }));
  });

  return {
    ...p,
    attivita: attivitaRestanti,
    collegamenti: unisciDuplicati(collegamenti),
    risorse: p.risorse.map((r) =>
      r.attivitaIds ? { ...r, attivitaIds: r.attivitaIds.filter((a) => a !== id) } : r,
    ),
    strumenti: p.strumenti.map((s) => ({
      ...s,
      effetti: s.effetti.filter((e) => e.attivitaId !== id),
    })),
  };
}

function applica(p: Processo, m: ModificaProcesso): Processo {
  switch (m.tipo) {
    case "aggiungi_risorsa":
      for (const id of m.risorsa.attivitaIds ?? []) trova(p.attivita, id);
      return { ...p, risorse: aggiungi(p.risorse, m.risorsa) };

    case "rimuovi_risorsa":
      trova(p.risorse, m.risorsaId);
      return { ...p, risorse: p.risorse.filter(({ id }) => id !== m.risorsaId) };

    case "cambia_ore":
      if (!(m.oreSettimanali >= 0 && m.oreSettimanali <= 168)) {
        throw new RangeError(`Ore settimanali non valide: ${m.oreSettimanali}`);
      }
      return {
        ...p,
        risorse: sostituisci(p.risorse, m.risorsaId, (r) => ({ ...r, oreSettimanali: m.oreSettimanali })),
      };

    case "cambia_quantita":
      if (!(Number.isInteger(m.quantita) && m.quantita >= 1)) {
        throw new RangeError(`Quantità non valida: ${m.quantita}`);
      }
      return {
        ...p,
        risorse: sostituisci(p.risorse, m.risorsaId, (r) => ({ ...r, quantita: m.quantita })),
      };

    case "crescita_volumi":
      if (!(m.percentuale >= -100)) {
        throw new RangeError(`Variazione dei volumi non valida: ${m.percentuale}`);
      }
      return { ...p, volumeMensile: p.volumeMensile * (1 + m.percentuale / 100) };

    case "adotta_strumento":
      for (const { attivitaId } of m.strumento.effetti) {
        if (attivitaId !== null) trova(p.attivita, attivitaId);
      }
      return { ...p, strumenti: aggiungi(p.strumenti, m.strumento) };

    case "cambia_tempo":
      if (!(m.tempoMinuti >= 0)) throw new RangeError(`Tempo non valido: ${m.tempoMinuti}`);
      return {
        ...p,
        attivita: sostituisci(p.attivita, m.attivitaId, (a) => ({ ...a, tempoMinuti: m.tempoMinuti })),
      };

    case "elimina_attivita":
      return eliminaAttivita(p, m.attivitaId);

    case "cambia_probabilita":
      trova(p.attivita, m.daAttivitaId);
      for (const { a } of m.uscite) if (a !== null) trova(p.attivita, a);
      return {
        ...p,
        collegamenti: [
          ...p.collegamenti.filter((c) => c.da !== m.daAttivitaId),
          ...m.uscite.map(({ a, probabilita }) => ({ da: m.daAttivitaId, a, probabilita })),
        ],
      };

    case "riassegna_attivita": {
      trova(p.attivita, m.attivitaId);
      for (const id of m.risorsaIds) trova(p.risorse, id);
      const tutte = p.attivita.map(({ id }) => id);
      return {
        ...p,
        risorse: p.risorse.map((r) => {
          const attuali = r.attivitaIds ?? tutte;
          const senza = attuali.filter((id) => id !== m.attivitaId);
          return {
            ...r,
            attivitaIds: m.risorsaIds.includes(r.id) ? [...senza, m.attivitaId] : senza,
          };
        }),
      };
    }

    case "automatizza_attivita": {
      trova(p.attivita, m.attivitaId);
      const strumento: Strumento = {
        id: m.strumentoId,
        nome: m.nome,
        costoMensile: m.costoMensile,
        effetti: [
          { attivitaId: m.attivitaId, automazionePct: m.automazionePct ?? 100, riduzioneTempoPct: 0 },
        ],
      };
      return { ...p, strumenti: aggiungi(p.strumenti, strumento) };
    }
  }
}

/** Applica le modifiche in ordine e restituisce un nuovo processo. */
export function applicaModifiche(
  baseline: Processo,
  modifiche: readonly ModificaProcesso[],
): Processo {
  return modifiche.reduce(applica, structuredClone(baseline));
}
