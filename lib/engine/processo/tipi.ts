/**
 * Modello generico di un processo (PRD v2, sezioni 2 e 4) e risultati del
 * calcolo. Percentuali in 0–100, tempi in minuti lavorativi.
 */
import type { Coverage, UtilizationStatus } from "../types";

export type Attivita = {
  id: string;
  nome: string;
  /** Tempo di lavoro delle persone per ogni passaggio. */
  tempoMinuti: number;
  /** Attesa che non dipende dalle risorse (cliente, fornitore…), per passaggio. */
  attesaEsternaMinuti?: number;
  /** Le unità entrano nel processo da qui. Una sola attività iniziale. */
  iniziale?: boolean;
};

export type Collegamento = {
  da: string;
  /** null = fine del processo. */
  a: string | null;
  /** Quota (0–1) delle unità che da `da` passano ad `a`. */
  probabilita: number;
};

export type Risorsa = {
  id: string;
  nome: string;
  /** Persone uguali con lo stesso ruolo. Se assente vale 1. */
  quantita?: number;
  /** Euro al mese, per persona. */
  costoMensile: number;
  /** Per persona. */
  oreSettimanali: number;
  /** Attività che sa svolgere. Se assente le sa svolgere tutte. */
  attivitaIds?: readonly string[];
};

export type EffettoStrumento = {
  /** null = l'effetto vale per tutte le attività. */
  attivitaId: string | null;
  /** % di passaggi gestiti in automatico, senza lavoro delle persone. */
  automazionePct: number;
  /** % di tempo risparmiato sui passaggi gestiti dalle persone. */
  riduzioneTempoPct: number;
};

export type Strumento = {
  id: string;
  nome: string;
  /** Euro al mese. */
  costoMensile: number;
  effetti: readonly EffettoStrumento[];
};

/** Quota delle unità prese in carico entro un tempo, in ogni gruppo di lavoro. */
export type Obiettivo = {
  /** Ore lavorative. */
  ore: number;
  percentuale: number;
};

export type Processo = {
  /** Unità che entrano nel processo ogni mese. */
  volumeMensile: number;
  attivita: readonly Attivita[];
  /** Un'attività senza collegamenti in uscita chiude il processo. */
  collegamenti: readonly Collegamento[];
  risorse: readonly Risorsa[];
  strumenti: readonly Strumento[];
  /** Giorni e ore in cui il processo lavora. */
  calendario: Coverage;
  obiettivo?: Obiettivo;
  /** Quota di ore dedicate al processo (0–1]. Se assente vale 0,75. */
  fattoreProduttivita?: number;
};

// ---------------------------------------------------------------- Problemi

/** Errori che impediscono il calcolo. */
export type ErroreStruttura =
  | { tipo: "nessuna_attivita_iniziale" }
  | { tipo: "piu_attivita_iniziali"; attivitaIds: string[] }
  | { tipo: "id_duplicato"; id: string }
  | { tipo: "collegamento_sconosciuto"; da: string; a: string | null }
  | { tipo: "collegamento_duplicato"; da: string; a: string | null }
  | { tipo: "probabilita_non_valida"; da: string; a: string | null; probabilita: number }
  | { tipo: "probabilita_non_sommano"; attivitaId: string; somma: number }
  /** Attività da cui le unità non possono più arrivare alla fine. */
  | { tipo: "ciclo_senza_uscita"; attivitaIds: string[] };

/** Avvisi: il calcolo si fa, ma il modello va probabilmente corretto. */
export type Avviso =
  | { tipo: "attivita_irraggiungibile"; attivitaId: string }
  /** Ore da lavorare ma nessuna risorsa che sappia svolgerla. */
  | { tipo: "attivita_scoperta"; attivitaId: string; ore: number }
  | { tipo: "competenza_sconosciuta"; risorsaId: string; attivitaId: string }
  | { tipo: "effetto_sconosciuto"; strumentoId: string; attivitaId: string };

export class ErroreModello extends Error {
  constructor(readonly errori: readonly ErroreStruttura[]) {
    super(`Modello del processo non valido: ${errori.map((e) => e.tipo).join(", ")}`);
    this.name = "ErroreModello";
  }
}

// ---------------------------------------------------------------- Risultati

export type RisultatoAttivita = {
  attivitaId: string;
  nome: string;
  /** Passaggi medi per ogni unità in ingresso (più di 1 con i ritorni). */
  visite: number;
  /** Volume mensile × visite. */
  passaggiMensili: number;
  /** Passaggi gestiti in automatico dagli strumenti. */
  passaggiAutomatici: number;
  /** Tempo per passaggio dopo le riduzioni degli strumenti. */
  tempoMinuti: number;
  /** Ore di lavoro delle persone al mese. */
  ore: number;
  /** Indice in perGruppo; null se non ci sono ore o nessuno la svolge. */
  gruppo: number | null;
  scoperta: boolean;
  /** Attesa media in coda per passaggio; null se il gruppo non è sostenibile. */
  attesaMinuti: number | null;
  /** Costo del tempo delle persone e degli strumenti che agiscono qui. */
  costo: number;
};

export type RisultatoRisorsa = {
  risorsaId: string;
  nome: string;
  caricoOre: number;
  capacitaOre: number;
  /** null se c'è carico ma nessuna capacità. */
  utilizzo: number | null;
  statoUtilizzo: UtilizationStatus;
};

export type ServizioGruppo =
  | {
      stato: "calcolato";
      /** Probabilità che un passaggio debba attendere (0–1). */
      probabilitaAttesa: number;
      attesaMediaMinuti: number;
      /** % di passaggi presi in carico entro l'obiettivo; null senza obiettivo. */
      entroObiettivoPct: number | null;
    }
  /** Il carico raggiunge o supera la capacità: la coda cresce senza limite. */
  | { stato: "non_sostenibile" };

/**
 * Attività e risorse che condividono persone: lavorano come un'unica coda.
 * Due attività sono nello stesso gruppo se almeno una persona le sa svolgere
 * entrambe, anche passando per altre attività.
 */
export type RisultatoGruppo = {
  attivitaIds: string[];
  risorsaIds: string[];
  /** Passaggi gestiti dalle persone al mese. */
  passaggiMensili: number;
  caricoOre: number;
  capacitaOre: number;
  utilizzo: number;
  statoUtilizzo: UtilizationStatus;
  /** Persone presenti in media durante il calendario (decimale). */
  agenti: number;
  servizio: ServizioGruppo;
};

export type ColloDiBottiglia =
  | { tipo: "attivita_scoperta"; attivitaId: string; ore: number }
  | {
      tipo: "gruppo";
      gruppo: number;
      /** L'attività del gruppo con più ore. */
      attivitaId: string;
      utilizzo: number;
    }
  | { tipo: "nessuno" };

export type RisultatiProcesso = {
  caricoOre: number;
  capacitaOre: number;
  /** Carico ÷ capacità di tutte le risorse; null se c'è carico ma nessuna capacità. */
  utilizzo: number | null;
  statoUtilizzo: UtilizationStatus;
  /** Nessuna attività scoperta e nessun gruppo al 100% o oltre. */
  sostenibile: boolean;
  /** Tempo medio dall'ingresso alla fine; null se non sostenibile. */
  attraversamentoMinuti: number | null;
  /** Il valore del gruppo peggiore; null senza obiettivo o se non sostenibile. */
  entroObiettivoPct: number | null;
  /** Sostenibile e, se c'è un obiettivo, raggiunto in ogni gruppo. */
  rispettaObiettivo: boolean;
  colloDiBottiglia: ColloDiBottiglia;
  /** Volume in ingresso che porta il collo di bottiglia al 100%; null senza carico. */
  volumeMassimo: number | null;
  costoTotale: number;
  /** null se non entra nessuna unità. */
  costoPerUnita: number | null;
  /** Tempo pagato e non usato, e strumenti che non agiscono su nessuna attività. */
  costoNonAttribuito: number;
  perAttivita: RisultatoAttivita[];
  perRisorsa: RisultatoRisorsa[];
  perGruppo: RisultatoGruppo[];
  avvisi: Avviso[];
};
