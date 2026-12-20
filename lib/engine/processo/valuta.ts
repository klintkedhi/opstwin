import {
  FATTORE_PRODUTTIVITA_DEFAULT,
  SETTIMANE_PER_MESE,
  calculateUtilization,
  equivalentAgents,
  monthlyCoverageHours,
  utilizationStatus,
} from "../capacity";
import { analyzeQueue } from "../erlang";

import { avvisiStruttura, calcolaVisite } from "./struttura";
import type {
  Avviso,
  ColloDiBottiglia,
  Processo,
  RisultatiProcesso,
  RisultatoAttivita,
  RisultatoGruppo,
  ServizioGruppo,
} from "./tipi";

/**
 * Utilizzo da cui un gruppo è saturo. Con i decimali un carico pari alla
 * capacità può risultare 0,9999999999999999 e dare attese enormi ma finite.
 */
const SATURAZIONE = 1 - 1e-9;

/** Quota (0–1) che resta dopo una riduzione percentuale. */
function resta(pct: number): number {
  if (!(pct >= 0 && pct <= 100)) {
    throw new RangeError(`Percentuale fuori da 0–100: ${pct}`);
  }
  return 1 - pct / 100;
}

function nonNegativo(valore: number, nome: string): void {
  if (!(valore >= 0 && Number.isFinite(valore))) {
    throw new RangeError(`${nome} non valido: ${valore}`);
  }
}

function verificaNumeri(p: Processo): void {
  nonNegativo(p.volumeMensile, "Volume mensile");
  for (const a of p.attivita) {
    nonNegativo(a.tempoMinuti, `Tempo di "${a.nome}"`);
    nonNegativo(a.attesaEsternaMinuti ?? 0, `Attesa esterna di "${a.nome}"`);
  }
  for (const r of p.risorse) {
    nonNegativo(r.costoMensile, `Costo di "${r.nome}"`);
    nonNegativo(r.oreSettimanali, `Ore settimanali di "${r.nome}"`);
    if (!(Number.isInteger(r.quantita ?? 1) && (r.quantita ?? 1) >= 1)) {
      throw new RangeError(`Quantità di "${r.nome}" non valida: ${r.quantita}`);
    }
  }
  for (const s of p.strumenti) nonNegativo(s.costoMensile, `Costo di "${s.nome}"`);
  const fattore = p.fattoreProduttivita ?? FATTORE_PRODUTTIVITA_DEFAULT;
  if (!(fattore > 0 && fattore <= 1)) {
    throw new RangeError(`Fattore di produttività fuori da 0–1: ${fattore}`);
  }
  if (p.obiettivo && !(p.obiettivo.ore > 0 && p.obiettivo.percentuale >= 0 && p.obiettivo.percentuale <= 100)) {
    throw new RangeError("Obiettivo di servizio non valido");
  }
}

/** Unione per ranghi semplificata: abbastanza per qualche centinaio di nodi. */
function creaUnione() {
  const padre = new Map<string, string>();
  const trova = (x: string): string => {
    const p = padre.get(x) ?? x;
    if (p === x) return x;
    const radice = trova(p);
    padre.set(x, radice);
    return radice;
  };
  return {
    trova,
    unisci: (a: string, b: string) => padre.set(trova(a), trova(b)),
  };
}

/** Calcola tutti gli indicatori di un processo (baseline o scenario). */
export function valutaProcesso(processo: Processo): RisultatiProcesso {
  verificaNumeri(processo);
  const visite = calcolaVisite(processo);
  const avvisi: Avviso[] = avvisiStruttura(processo);
  const fattore = processo.fattoreProduttivita ?? FATTORE_PRODUTTIVITA_DEFAULT;
  const oreCalendario = monthlyCoverageHours(processo.calendario);
  const effetti = processo.strumenti.flatMap(({ effetti }) => effetti);

  // ------------------------------------------------ Lavoro per attività
  // Più effetti si compongono: ciascuno agisce su ciò che resta dopo gli altri.
  const lavori = processo.attivita.map((attivita) => {
    let quotaPersone = 1;
    let tempoMinuti = attivita.tempoMinuti;
    for (const e of effetti) {
      if (e.attivitaId === null || e.attivitaId === attivita.id) {
        quotaPersone *= resta(e.automazionePct);
        tempoMinuti *= resta(e.riduzioneTempoPct);
      }
    }
    const v = visite.get(attivita.id) ?? 0;
    const passaggi = processo.volumeMensile * v;
    const passaggiPersone = passaggi * quotaPersone;
    return {
      attivita,
      visite: v,
      passaggi,
      passaggiPersone,
      quotaPersone,
      tempoMinuti,
      ore: (passaggiPersone * tempoMinuti) / 60,
    };
  });

  // ------------------------------------------------ Risorse e distribuzione
  const risorse = processo.risorse.map((risorsa) => {
    const quantita = risorsa.quantita ?? 1;
    return {
      risorsa,
      capacitaOre: risorsa.oreSettimanali * quantita * SETTIMANE_PER_MESE * fattore,
      costo: risorsa.costoMensile * quantita,
      caricoOre: 0,
      orePerAttivita: new Map<string, number>(),
    };
  });
  const sa = (r: (typeof risorse)[number], attivitaId: string) =>
    r.risorsa.attivitaIds?.includes(attivitaId) ?? true;

  // Le ore di ogni attività si dividono tra chi la sa svolgere, in base alla capacità.
  const scoperte = new Set<string>();
  const unione = creaUnione();
  for (const lavoro of lavori) {
    if (lavoro.ore === 0) continue;
    const id = lavoro.attivita.id;
    const competenti = risorse.filter((r) => r.capacitaOre > 0 && sa(r, id));
    const capacita = competenti.reduce((sum, r) => sum + r.capacitaOre, 0);
    if (capacita === 0) {
      scoperte.add(id);
      avvisi.push({ tipo: "attivita_scoperta", attivitaId: id, ore: lavoro.ore });
      continue;
    }
    for (const r of competenti) {
      const ore = (lavoro.ore * r.capacitaOre) / capacita;
      r.caricoOre += ore;
      r.orePerAttivita.set(id, ore);
      unione.unisci(`a:${id}`, `r:${r.risorsa.id}`);
    }
  }

  // ------------------------------------------------ Gruppi di lavoro
  const radici: string[] = [];
  const indiceGruppo = new Map<string, number>();
  for (const lavoro of lavori) {
    if (lavoro.ore === 0 || scoperte.has(lavoro.attivita.id)) continue;
    const radice = unione.trova(`a:${lavoro.attivita.id}`);
    if (!indiceGruppo.has(radice)) {
      indiceGruppo.set(radice, radici.length);
      radici.push(radice);
    }
  }
  const gruppoDi = (chiave: string) => indiceGruppo.get(unione.trova(chiave)) ?? null;

  const perGruppo: RisultatoGruppo[] = radici.map((radice) => {
    const inGruppo = lavori.filter(
      (l) => l.ore > 0 && !scoperte.has(l.attivita.id) && unione.trova(`a:${l.attivita.id}`) === radice,
    );
    const membri = risorse.filter(
      (r) => r.capacitaOre > 0 && unione.trova(`r:${r.risorsa.id}`) === radice,
    );
    const passaggiMensili = inGruppo.reduce((sum, l) => sum + l.passaggiPersone, 0);
    const caricoOre = inGruppo.reduce((sum, l) => sum + l.ore, 0);
    const capacitaOre = membri.reduce((sum, r) => sum + r.capacitaOre, 0);
    const utilizzo = caricoOre / capacitaOre;
    const saturo = utilizzo >= SATURAZIONE;
    const statoUtilizzo = saturo ? "sovraccarico" : utilizationStatus(utilizzo);
    const agenti = equivalentAgents(capacitaOre, oreCalendario);

    let servizio: ServizioGruppo = { stato: "non_sostenibile" };
    const coda =
      saturo
        ? null
        : analyzeQueue({
            arriviOrari: passaggiMensili / oreCalendario,
            tempoServizioOre: caricoOre / passaggiMensili,
            agenti,
          });
    if (coda) {
      servizio = {
        stato: "calcolato",
        probabilitaAttesa: coda.probabilitaAttesa,
        attesaMediaMinuti: coda.attesaMediaOre * 60,
        entroObiettivoPct: processo.obiettivo
          ? coda.quotaEntro(processo.obiettivo.ore) * 100
          : null,
      };
    }

    return {
      attivitaIds: inGruppo.map((l) => l.attivita.id),
      risorsaIds: membri.map((r) => r.risorsa.id),
      passaggiMensili,
      caricoOre,
      capacitaOre,
      utilizzo,
      statoUtilizzo,
      agenti,
      servizio,
    };
  });

  // ------------------------------------------------ Costi
  const costoStrumenti = new Map<string, number>();
  let costoNonAttribuito = 0;
  const tutteLeAttivita = processo.attivita.map(({ id }) => id);
  const esiste = new Set(tutteLeAttivita);
  for (const strumento of processo.strumenti) {
    const bersagli = new Set(
      strumento.effetti.flatMap(({ attivitaId }) =>
        attivitaId === null ? tutteLeAttivita : esiste.has(attivitaId) ? [attivitaId] : [],
      ),
    );
    if (bersagli.size === 0) {
      costoNonAttribuito += strumento.costoMensile;
      continue;
    }
    for (const id of bersagli) {
      costoStrumenti.set(id, (costoStrumenti.get(id) ?? 0) + strumento.costoMensile / bersagli.size);
    }
  }
  // Ogni persona costa per intero: la parte non usata (o tutta, senza carico)
  // resta non attribuita. Oltre il 100% il costo si divide sulle ore lavorate.
  const costoPersone = new Map<string, number>();
  for (const r of risorse) {
    const base = Math.max(r.caricoOre, r.capacitaOre);
    if (base === 0) {
      costoNonAttribuito += r.costo;
      continue;
    }
    for (const [id, ore] of r.orePerAttivita) {
      costoPersone.set(id, (costoPersone.get(id) ?? 0) + (r.costo * ore) / base);
    }
    costoNonAttribuito += r.costo * (1 - r.caricoOre / base);
  }

  // ------------------------------------------------ Attività e totali
  const perAttivita: RisultatoAttivita[] = lavori.map((l) => {
    const id = l.attivita.id;
    const gruppo = l.ore > 0 && !scoperte.has(id) ? gruppoDi(`a:${id}`) : null;
    const servizio = gruppo === null ? null : perGruppo[gruppo].servizio;
    return {
      attivitaId: id,
      nome: l.attivita.nome,
      visite: l.visite,
      passaggiMensili: l.passaggi,
      passaggiAutomatici: l.passaggi - l.passaggiPersone,
      tempoMinuti: l.tempoMinuti,
      ore: l.ore,
      gruppo,
      scoperta: scoperte.has(id),
      attesaMinuti: scoperte.has(id)
        ? null
        : servizio === null
          ? 0
          : servizio.stato === "calcolato"
            ? servizio.attesaMediaMinuti
            : null,
      costo: (costoPersone.get(id) ?? 0) + (costoStrumenti.get(id) ?? 0),
    };
  });

  const caricoOre = lavori.reduce((sum, l) => sum + l.ore, 0);
  const capacitaOre = risorse.reduce((sum, r) => sum + r.capacitaOre, 0);
  const utilizzo = calculateUtilization(caricoOre, capacitaOre);
  const sostenibile =
    scoperte.size === 0 && perGruppo.every(({ servizio }) => servizio.stato === "calcolato");

  // Ogni passaggio: attesa in coda e lavoro per la quota gestita dalle
  // persone (l'automatico è immediato), più l'attesa esterna.
  const attraversamentoMinuti = sostenibile
    ? lavori.reduce((sum, l, i) => {
        const attesa = perAttivita[i].attesaMinuti ?? 0;
        return (
          sum +
          l.visite *
            (l.quotaPersone * (attesa + l.tempoMinuti) + (l.attivita.attesaEsternaMinuti ?? 0))
        );
      }, 0)
    : null;

  const entroObiettivoPct =
    processo.obiettivo && sostenibile
      ? Math.min(
          100,
          ...perGruppo.map(({ servizio }) =>
            servizio.stato === "calcolato" ? (servizio.entroObiettivoPct ?? 100) : 0,
          ),
        )
      : null;
  const rispettaObiettivo =
    sostenibile &&
    (!processo.obiettivo || (entroObiettivoPct ?? 0) >= processo.obiettivo.percentuale);

  const costoTotale =
    risorse.reduce((sum, r) => sum + r.costo, 0) +
    processo.strumenti.reduce((sum, s) => sum + s.costoMensile, 0);

  return {
    caricoOre,
    capacitaOre,
    utilizzo,
    statoUtilizzo: utilizationStatus(utilizzo),
    sostenibile,
    attraversamentoMinuti,
    entroObiettivoPct,
    rispettaObiettivo,
    colloDiBottiglia: colloDiBottiglia(perAttivita, perGruppo),
    volumeMassimo: volumeMassimo(processo.volumeMensile, caricoOre, scoperte.size, perGruppo),
    costoTotale,
    costoPerUnita: processo.volumeMensile > 0 ? costoTotale / processo.volumeMensile : null,
    costoNonAttribuito,
    perAttivita,
    perRisorsa: risorse.map((r) => {
      const u = calculateUtilization(r.caricoOre, r.capacitaOre);
      return {
        risorsaId: r.risorsa.id,
        nome: r.risorsa.nome,
        caricoOre: r.caricoOre,
        capacitaOre: r.capacitaOre,
        utilizzo: u,
        statoUtilizzo: utilizationStatus(u),
      };
    }),
    perGruppo,
    avvisi,
  };
}

/** Prima l'attività scoperta con più ore, poi il gruppo più carico. */
function colloDiBottiglia(
  perAttivita: RisultatoAttivita[],
  perGruppo: RisultatoGruppo[],
): ColloDiBottiglia {
  const scoperta = perAttivita
    .filter(({ scoperta }) => scoperta)
    .sort((a, b) => b.ore - a.ore)[0];
  if (scoperta) {
    return { tipo: "attivita_scoperta", attivitaId: scoperta.attivitaId, ore: scoperta.ore };
  }

  const indici = perGruppo.map((_, i) => i);
  // A parità di utilizzo (entro un miliardesimo) vince il gruppo con più ore.
  indici.sort((a, b) => {
    const diff = perGruppo[b].utilizzo - perGruppo[a].utilizzo;
    return Math.abs(diff) > 1e-9 ? diff : perGruppo[b].caricoOre - perGruppo[a].caricoOre;
  });
  const gruppo = indici[0];
  if (gruppo === undefined) return { tipo: "nessuno" };

  const ids = new Set(perGruppo[gruppo].attivitaIds);
  const attivita = perAttivita
    .filter(({ attivitaId }) => ids.has(attivitaId))
    .sort((a, b) => b.ore - a.ore)[0];
  return {
    tipo: "gruppo",
    gruppo,
    attivitaId: attivita.attivitaId,
    utilizzo: perGruppo[gruppo].utilizzo,
  };
}

/** Il carico cresce in proporzione al volume: il primo gruppo a toccare il 100% decide. */
function volumeMassimo(
  volume: number,
  caricoOre: number,
  scoperte: number,
  perGruppo: RisultatoGruppo[],
): number | null {
  if (caricoOre === 0) return null;
  if (scoperte > 0) return 0;
  return volume / Math.max(...perGruppo.map(({ utilizzo }) => utilizzo));
}
