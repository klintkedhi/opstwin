import {
  calculateCapacity,
  calculateUtilization,
  equivalentAgents,
  monthlyCoverageHours,
  utilizationStatus,
} from "./capacity";
import { calculateTotalCost, costPerTicket } from "./costs";
import { analyzeQueue } from "./erlang";
import type { Results, ServiceLevel, Team } from "./types";
import { calculateWorkload, type Workload } from "./workload";

function serviceLevel(
  team: Team,
  workload: Workload,
  agenti: number,
  oreCopertura: number,
): ServiceLevel {
  const coda = analyzeQueue({
    arriviOrari: workload.ticket / oreCopertura,
    tempoServizioOre: workload.ahtMedioMinuti / 60,
    agenti,
  });
  if (!coda) return { stato: "sla_non_raggiungibile" };

  const entroSlaPct = coda.quotaEntro(team.sla.ore) * 100;
  return {
    stato: "calcolato",
    probabilitaAttesa: coda.probabilitaAttesa,
    attesaMediaMinuti: coda.attesaMediaOre * 60,
    entroSlaPct,
    obiettivoRaggiunto: entroSlaPct >= team.sla.percentuale,
  };
}

/** Calcola tutti gli indicatori di un modello (baseline o scenario). */
export function evaluateTeam(team: Team): Results {
  const workload = calculateWorkload(team);
  const capacitaOre = calculateCapacity(team.members, team.fattoreProduttivita);
  const oreCopertura = monthlyCoverageHours(team.coverage);
  const agentiEquivalenti = equivalentAgents(capacitaOre, oreCopertura);
  const utilizzo = calculateUtilization(workload.ore, capacitaOre);
  const statoUtilizzo = utilizationStatus(utilizzo);
  const costoTotale = calculateTotalCost(team);
  const ticketRicevuti = team.categories.reduce(
    (sum, category) => sum + category.volumeMensile,
    0,
  );

  return {
    caricoOre: workload.ore,
    capacitaOre,
    utilizzo,
    statoUtilizzo,
    agentiEquivalenti,
    servizio:
      statoUtilizzo === "sovraccarico"
        ? { stato: "sla_non_raggiungibile" }
        : serviceLevel(team, workload, agentiEquivalenti, oreCopertura),
    costoTotale,
    costoPerTicket: costPerTicket(costoTotale, ticketRicevuti),
  };
}
