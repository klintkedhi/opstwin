import type {
  CriticalPoint,
  KpiComparison,
  KpiKey,
  UtilizationStatus,
} from "@/lib/engine";
import {
  formatoAttesa,
  formatoEuro,
  formatoOre,
  formatoPercentuale,
} from "@/lib/formato";

type DescrizioneKpi = {
  nome: string;
  formato: (valore: number) => string;
  /** Unità della differenza, se diversa dal valore ("punti" per le %). */
  formatoDifferenza?: (valore: number) => string;
  /** Testo quando il valore non è calcolabile. */
  assente: string;
};

const punti = (n: number) => formatoPercentuale(n).replace("%", " punti");

export const KPI: Record<KpiKey, DescrizioneKpi> = {
  caricoOre: { nome: "Carico di lavoro", formato: formatoOre, assente: "n.d." },
  capacitaOre: { nome: "Capacità", formato: formatoOre, assente: "n.d." },
  utilizzoPct: {
    nome: "Utilizzo del team",
    formato: formatoPercentuale,
    formatoDifferenza: punti,
    assente: "Nessuna capacità",
  },
  attesaMediaMinuti: {
    nome: "Attesa media",
    formato: formatoAttesa,
    assente: "Cresce sempre",
  },
  entroSlaPct: {
    nome: "Ticket entro SLA",
    formato: formatoPercentuale,
    formatoDifferenza: punti,
    assente: "Non raggiungibile",
  },
  costoPerTicket: {
    nome: "Costo per ticket",
    formato: formatoEuro,
    assente: "n.d.",
  },
  costoTotale: {
    nome: "Costo mensile totale",
    formato: formatoEuro,
    assente: "n.d.",
  },
};

/** Gli indicatori dei riquadri: il costo totale lì è già scritto a parte. */
export const senzaCostoTotale = (indicatori: readonly KpiComparison[]) =>
  indicatori.filter(({ chiave }) => chiave !== "costoTotale");

export function testoValore(chiave: KpiKey, valore: number | null): string {
  return valore === null ? KPI[chiave].assente : KPI[chiave].formato(valore);
}

/** "+14,6 punti", "−40 h". */
export function conSegno(valore: number, formato: (n: number) => string): string {
  return `${valore < 0 ? "−" : "+"}${formato(Math.abs(valore))}`;
}

const PAROLA_ESITO = { migliora: "migliora", peggiora: "peggiora" } as const;

export function testoDifferenza({
  chiave,
  differenza,
  esito,
}: KpiComparison): string {
  if (esito === "invariato") return "Invariato";
  const { formato, formatoDifferenza = formato } = KPI[chiave];
  const parola = esito === "neutro" ? "" : PAROLA_ESITO[esito];
  if (differenza === null) return parola || "Non confrontabile";
  const testo = conSegno(differenza, formatoDifferenza);
  return parola ? `${testo}, ${parola}` : testo;
}

export const STATO_UTILIZZO: Record<UtilizationStatus, string> = {
  ok: "Il team ha margine",
  rischio: "Sopra l'85%: team a rischio",
  sovraccarico: "La coda cresce senza limite",
};

/** Punto critico in una frase. */
export function frasePuntoCritico(punto: CriticalPoint): string {
  switch (punto.tipo) {
    case "categoria_scoperta":
      return `Nessuno può gestire "${punto.categoria.nome}": ${formatoOre(punto.categoria.ore)} di lavoro al mese restano scoperte.`;
    case "persona": {
      const { nome, utilizzoPct, caricoOre, capacitaOre, statoUtilizzo } =
        punto.persona;
      const dettaglio = `${formatoOre(caricoOre)} di lavoro su ${formatoOre(capacitaOre)} disponibili (${testoValore("utilizzoPct", utilizzoPct)})`;
      return statoUtilizzo === "ok"
        ? `${nome} è la persona più carica, ma ha ancora margine: ${dettaglio}.`
        : `${nome} è la persona più in difficoltà: ${dettaglio}.`;
    }
    case "categoria":
      return `"${punto.categoria.nome}" è la categoria che pesa di più: ${formatoOre(punto.categoria.ore)} al mese, il ${formatoPercentuale(punto.quotaPct)} del lavoro. Il carico è distribuito in modo uniforme tra le persone.`;
    case "nessuno":
      return "Non ci sono ticket da gestire.";
  }
}
