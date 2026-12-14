import {
  formatoDecimale,
  formatoEuroBreve,
  formatoOre,
  formatoPercentuale,
} from "@/lib/formato";

import { SOGLIA_RISCHIO } from "./capacity";
import { scenarioImpact } from "./compare";
import { fteEquivalent } from "./costs";
import { distributeWorkload } from "./distribution";
import { evaluateTeam } from "./evaluate";
import { applyScenario } from "./scenario";
import type { Results, ScenarioChange, Team } from "./types";

// Frasi costruite solo dai numeri. Non citano i nomi delle persone: i report
// si possono condividere con un link pubblico.

/** "l'8%", "dell'11%", "il 30%": davanti a 1, 8, 11, 80-89 e 800-899 l'articolo si elide. */
function conArticolo(
  pct: number,
  [elisa, intera]: readonly [string, string],
): string {
  const testo = formatoPercentuale(pct);
  return /^(1|11|8\d{0,2})(?!\d|\.\d)/.test(testo)
    ? `${elisa}${testo}`
    : `${intera} ${testo}`;
}
const AL = ["all'", "al"] as const;
const DEL = ["dell'", "del"] as const;
const IL = ["l'", "il"] as const;

function elenco(parti: readonly string[]): string {
  return parti.length < 2
    ? (parti[0] ?? "")
    : `${parti.slice(0, -1).join(", ")} e ${parti.at(-1)}`;
}

const maiuscola = (testo: string) => testo[0].toUpperCase() + testo.slice(1);

/** Le modifiche come condizioni: "esce una persona", "i ticket crescono del 30%". */
function condizioni(
  { categories }: Team,
  modifiche: readonly ScenarioChange[],
): string[] {
  const nomeDi = (id: string) =>
    `"${categories.find((c) => c.id === id)?.nome ?? "?"}"`;
  const uscite = modifiche.filter((m) => m.tipo === "rimuovi_persona").length;
  const entrate = modifiche.filter((m) => m.tipo === "aggiungi_persona").length;

  const parti: string[] = [];
  if (uscite > 0) {
    parti.push(uscite === 1 ? "esce una persona" : `escono ${uscite} persone`);
  }
  if (entrate > 0) {
    parti.push(entrate === 1 ? "entra una persona" : `entrano ${entrate} persone`);
  }
  for (const m of modifiche) {
    switch (m.tipo) {
      case "cambia_ore":
        parti.push(
          m.oreSettimanali === 0
            ? "una persona è assente tutto il mese"
            : `una persona passa a ${formatoOre(m.oreSettimanali)} a settimana`,
        );
        break;
      case "crescita_volumi": {
        const ticket = m.categoriaId
          ? `i ticket di ${nomeDi(m.categoriaId)}`
          : "i ticket";
        parti.push(
          m.percentuale === 0
            ? `${ticket} restano uguali`
            : `${ticket} ${m.percentuale > 0 ? "crescono" : "calano"} ${conArticolo(Math.abs(m.percentuale), DEL)}`,
        );
        break;
      }
      case "adotta_strumento":
        parti.push(`si adotta "${m.strumento.nome}"`);
        break;
      case "cambia_aht":
        parti.push(
          `un ticket di ${nomeDi(m.categoriaId)} richiede ${formatoDecimale(m.ahtMinuti)} minuti`,
        );
        break;
    }
  }
  return parti;
}

/** Persone a tempo pieno da aggiungere per scendere sotto la soglia di rischio. */
export function peopleNeeded(
  { caricoOre, capacitaOre }: Results,
  fattoreProduttivita?: number,
): number {
  const oreMancanti = caricoOre / SOGLIA_RISCHIO - capacitaOre;
  if (oreMancanti <= 0) return 0;
  return Math.ceil(fteEquivalent(oreMancanti, fattoreProduttivita));
}

function servonoPersone(n: number): string {
  return `${n === 1 ? "serve circa 1 persona" : `servono circa ${n} persone`} in più per restare sotto l'85%`;
}

/** "lo SLA è rispettato.", "serve circa 1 persona in più...": senza maiuscola. */
function conseguenza(team: Team, prima: Results, dopo: Results): string {
  const { scoperte } = distributeWorkload(team);
  if (scoperte.length > 0) {
    return `nessuno può gestire ${elenco(scoperte.map(({ nome }) => `"${nome}"`))}.`;
  }

  const persone = peopleNeeded(dopo, team.fattoreProduttivita);
  if (dopo.servizio.stato !== "calcolato") {
    const nonPiu = prima.servizio.stato === "calcolato" ? "non è più" : "non è";
    return `lo SLA ${nonPiu} raggiungibile.${persone > 0 ? ` ${maiuscola(servonoPersone(persone))}.` : ""}`;
  }
  const { obiettivoRaggiunto } = dopo.servizio;
  if (persone > 0) {
    return `${obiettivoRaggiunto ? "" : "lo SLA non è rispettato e "}${servonoPersone(persone)}.`;
  }
  return `lo SLA ${obiettivoRaggiunto ? "è" : "non è"} rispettato.`;
}

function andamentoUtilizzo(prima: Results, dopo: Results): string {
  if (dopo.utilizzo === null) return "non resta nessuna capacità";
  const pct = dopo.utilizzo * 100;
  const differenza = pct - (prima.utilizzo ?? Infinity) * 100;
  const verbo =
    Math.abs(differenza) < 0.05 ? "resta" : differenza > 0 ? "sale" : "scende";
  return `l'utilizzo ${verbo} ${conArticolo(pct, AL)}`;
}

function fraseStrumento(
  baseline: Team,
  { nome, costoMensile }: Extract<ScenarioChange, { tipo: "adotta_strumento" }>["strumento"],
  prima: Results,
  dopo: Results,
): string {
  const { oreLiberate, personeEquivalenti } = scenarioImpact(
    prima,
    dopo,
    baseline.fattoreProduttivita,
  );
  const inizio = `"${nome}" costa ${formatoEuroBreve(costoMensile)} al mese`;
  if (oreLiberate < 0.05) return `${inizio}, ma non libera ore di lavoro.`;
  const persone =
    personeEquivalenti < 0.05
      ? ""
      : `, pari a ${formatoDecimale(personeEquivalenti)} persone a tempo pieno`;
  return `${inizio} e libera ${formatoOre(oreLiberate)}${persone}.`;
}

/** Sintesi di uno scenario rispetto alla baseline, in una o due frasi. */
export function summarizeScenario(
  baseline: Team,
  modifiche: readonly ScenarioChange[],
): string {
  if (modifiche.length === 0) return "Nessuna modifica rispetto a oggi.";

  const team = applyScenario(baseline, modifiche);
  const prima = evaluateTeam(baseline);
  const dopo = evaluateTeam(team);
  const effetto = `${andamentoUtilizzo(prima, dopo)}: ${conseguenza(team, prima, dopo)}`;

  const [unica] = modifiche;
  if (modifiche.length === 1 && unica.tipo === "adotta_strumento") {
    const frase = fraseStrumento(baseline, unica.strumento, prima, dopo);
    // Se va tutto bene bastano costo e ore; altrimenti si dice cosa manca.
    return dopo.statoUtilizzo === "ok" &&
      dopo.servizio.stato === "calcolato" &&
      dopo.servizio.obiettivoRaggiunto &&
      distributeWorkload(team).scoperte.length === 0
      ? frase
      : `${frase} ${maiuscola(effetto)}`;
  }
  if (
    modifiche.length === 1 &&
    unica.tipo === "crescita_volumi" &&
    unica.categoriaId === undefined &&
    unica.percentuale !== 0
  ) {
    return `Con ${conArticolo(Math.abs(unica.percentuale), IL)} di ticket in ${unica.percentuale > 0 ? "più" : "meno"} ${effetto}`;
  }
  return `Se ${elenco(condizioni(baseline, modifiche))}, ${effetto}`;
}
