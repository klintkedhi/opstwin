import {
  ErroreModello,
  type Avviso,
  type ErroreStruttura,
  type Processo,
} from "./tipi";

/** Tolleranza sulla somma delle probabilità in uscita da un'attività. */
const TOLLERANZA_SOMMA = 1e-6;

type Grafo = {
  iniziale: string | undefined;
  /** Collegamenti con probabilità > 0, per attività di partenza. */
  uscite: Map<string, { a: string | null; probabilita: number }[]>;
  raggiungibili: Set<string>;
};

function costruisciGrafo({ attivita, collegamenti }: Processo): Grafo {
  const iniziali = attivita.filter(({ iniziale }) => iniziale);
  const iniziale = iniziali.length === 1 ? iniziali[0].id : undefined;
  const ids = new Set(attivita.map(({ id }) => id));

  const uscite = new Map<string, { a: string | null; probabilita: number }[]>(
    attivita.map(({ id }) => [id, []]),
  );
  for (const { da, a, probabilita } of collegamenti) {
    if (ids.has(da) && (a === null || ids.has(a)) && probabilita > 0) {
      uscite.get(da)!.push({ a, probabilita });
    }
  }

  const raggiungibili = new Set<string>();
  const coda = iniziale ? [iniziale] : [];
  while (coda.length > 0) {
    const id = coda.pop()!;
    if (raggiungibili.has(id)) continue;
    raggiungibili.add(id);
    for (const { a } of uscite.get(id)!) if (a !== null) coda.push(a);
  }

  return { iniziale, uscite, raggiungibili };
}

/** Attività raggiungibili da cui non si arriva mai alla fine del processo. */
function senzaUscita({ uscite, raggiungibili }: Grafo): string[] {
  // Un'attività senza collegamenti chiude il processo, come un collegamento a null.
  const chiude = (id: string) => {
    const u = uscite.get(id)!;
    return u.length === 0 || u.some(({ a }) => a === null);
  };
  const entranti = new Map<string, string[]>();
  for (const [da, u] of uscite) {
    for (const { a } of u) {
      if (a !== null) entranti.set(a, [...(entranti.get(a) ?? []), da]);
    }
  }

  const arrivaAllaFine = new Set<string>();
  const coda = [...uscite.keys()].filter(chiude);
  while (coda.length > 0) {
    const id = coda.pop()!;
    if (arrivaAllaFine.has(id)) continue;
    arrivaAllaFine.add(id);
    coda.push(...(entranti.get(id) ?? []));
  }
  return [...raggiungibili].filter((id) => !arrivaAllaFine.has(id));
}

/** Errori che impediscono il calcolo; vuoto se la struttura è valida. */
export function verificaStruttura(processo: Processo): ErroreStruttura[] {
  const errori: ErroreStruttura[] = [];
  const { attivita, collegamenti } = processo;

  const visti = new Set<string>();
  for (const { id } of attivita) {
    if (visti.has(id)) errori.push({ tipo: "id_duplicato", id });
    visti.add(id);
  }

  const iniziali = attivita.filter(({ iniziale }) => iniziale);
  if (iniziali.length === 0 && attivita.length > 0) {
    errori.push({ tipo: "nessuna_attivita_iniziale" });
  }
  if (iniziali.length > 1) {
    errori.push({ tipo: "piu_attivita_iniziali", attivitaIds: iniziali.map(({ id }) => id) });
  }

  const coppie = new Set<string>();
  const somme = new Map<string, number>();
  for (const { da, a, probabilita } of collegamenti) {
    if (!visti.has(da) || (a !== null && !visti.has(a))) {
      errori.push({ tipo: "collegamento_sconosciuto", da, a });
      continue;
    }
    const chiave = `${da}→${a ?? ""}`;
    if (coppie.has(chiave)) errori.push({ tipo: "collegamento_duplicato", da, a });
    coppie.add(chiave);
    if (!(probabilita >= 0 && probabilita <= 1)) {
      errori.push({ tipo: "probabilita_non_valida", da, a, probabilita });
      continue;
    }
    somme.set(da, (somme.get(da) ?? 0) + probabilita);
  }
  for (const [attivitaId, somma] of somme) {
    if (Math.abs(somma - 1) > TOLLERANZA_SOMMA) {
      errori.push({ tipo: "probabilita_non_sommano", attivitaId, somma });
    }
  }

  // Il controllo dei cicli ha senso solo su una struttura altrimenti valida.
  if (errori.length === 0) {
    const bloccate = senzaUscita(costruisciGrafo(processo));
    if (bloccate.length > 0) {
      errori.push({ tipo: "ciclo_senza_uscita", attivitaIds: bloccate });
    }
  }
  return errori;
}

/** Avvisi che non dipendono dai carichi: attività irraggiungibili, id sconosciuti. */
export function avvisiStruttura(processo: Processo): Avviso[] {
  const avvisi: Avviso[] = [];
  const ids = new Set(processo.attivita.map(({ id }) => id));
  const { iniziale, raggiungibili } = costruisciGrafo(processo);

  if (iniziale) {
    for (const { id } of processo.attivita) {
      if (!raggiungibili.has(id)) avvisi.push({ tipo: "attivita_irraggiungibile", attivitaId: id });
    }
  }
  for (const risorsa of processo.risorse) {
    for (const attivitaId of risorsa.attivitaIds ?? []) {
      if (!ids.has(attivitaId)) {
        avvisi.push({ tipo: "competenza_sconosciuta", risorsaId: risorsa.id, attivitaId });
      }
    }
  }
  for (const strumento of processo.strumenti) {
    for (const { attivitaId } of strumento.effetti) {
      if (attivitaId !== null && !ids.has(attivitaId)) {
        avvisi.push({ tipo: "effetto_sconosciuto", strumentoId: strumento.id, attivitaId });
      }
    }
  }
  return avvisi;
}

/**
 * Passaggi medi da ogni attività per un'unità in ingresso. Risolve
 * v = e + Pᵀ·v (e = 1 sull'attività iniziale) con l'eliminazione di Gauss,
 * solo sulle attività raggiungibili: così i ritorni indietro sono gestiti.
 * Errore se la struttura non è valida.
 */
export function calcolaVisite(processo: Processo): Map<string, number> {
  const errori = verificaStruttura(processo);
  if (errori.length > 0) throw new ErroreModello(errori);

  const visite = new Map(processo.attivita.map(({ id }) => [id, 0]));
  const grafo = costruisciGrafo(processo);
  if (!grafo.iniziale) return visite;

  const nodi = [...grafo.raggiungibili];
  const indice = new Map(nodi.map((id, i) => [id, i]));
  const n = nodi.length;
  // Matrice aumentata [I − Pᵀ | e].
  const m = nodi.map((_, i) => {
    const riga = new Array<number>(n + 1).fill(0);
    riga[i] = 1;
    return riga;
  });
  m[indice.get(grafo.iniziale)!][n] = 1;
  for (const da of nodi) {
    for (const { a, probabilita } of grafo.uscite.get(da)!) {
      if (a !== null) m[indice.get(a)!][indice.get(da)!] -= probabilita;
    }
  }

  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    }
    // Non succede con una struttura valida: ogni attività arriva alla fine.
    if (Math.abs(m[pivot][col]) < 1e-12) {
      throw new ErroreModello([{ tipo: "ciclo_senza_uscita", attivitaIds: nodi }]);
    }
    [m[col], m[pivot]] = [m[pivot], m[col]];
    for (let r = 0; r < n; r++) {
      if (r === col || m[r][col] === 0) continue;
      const f = m[r][col] / m[col][col];
      for (let c = col; c <= n; c++) m[r][c] -= f * m[col][c];
    }
  }
  nodi.forEach((id, i) => visite.set(id, Math.max(0, m[i][n] / m[i][i])));
  return visite;
}
