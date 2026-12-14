/** Modello di un reparto di supporto e risultati del calcolo. Percentuali in 0–100. */

export type Member = {
  id: string;
  nome: string;
  /** Euro al mese. */
  costoMensile: number;
  oreSettimanali: number;
  /** Id delle categorie che gestisce. Se assente le gestisce tutte. */
  competenze?: readonly string[];
};

export type TicketCategory = {
  id: string;
  nome: string;
  volumeMensile: number;
  /** Tempo medio di gestione di un ticket, in minuti. */
  ahtMinuti: number;
};

export type ToolEffect = {
  /** null = l'effetto vale per tutte le categorie. */
  categoriaId: string | null;
  /** % di ticket risolti in automatico. */
  deflessionePct: number;
  /** % di tempo risparmiato sui ticket gestiti dalle persone. */
  riduzioneTempoPct: number;
};

export type Tool = {
  id: string;
  nome: string;
  /** Euro al mese. */
  costoMensile: number;
  effetti: readonly ToolEffect[];
};

export type Coverage = {
  giorniSettimana: number;
  oreGiorno: number;
};

export type SlaTarget = {
  /** Tempo massimo di prima risposta, in ore di copertura. */
  ore: number;
  /** % di ticket da gestire entro quel tempo. */
  percentuale: number;
};

export type Team = {
  members: readonly Member[];
  categories: readonly TicketCategory[];
  tools: readonly Tool[];
  coverage: Coverage;
  sla: SlaTarget;
  /** Quota di ore dedicate ai ticket (0–1]. Se assente vale 0,75. */
  fattoreProduttivita?: number;
};

export type ScenarioChange =
  | { tipo: "aggiungi_persona"; persona: Member }
  | { tipo: "rimuovi_persona"; personaId: string }
  | { tipo: "cambia_ore"; personaId: string; oreSettimanali: number }
  /** Percentuale negativa = calo. Senza categoriaId vale per tutte. */
  | { tipo: "crescita_volumi"; percentuale: number; categoriaId?: string }
  | { tipo: "adotta_strumento"; strumento: Tool }
  | { tipo: "cambia_aht"; categoriaId: string; ahtMinuti: number };

export type Scenario = {
  nome: string;
  modifiche: readonly ScenarioChange[];
};

export type UtilizationStatus = "ok" | "rischio" | "sovraccarico";

export type ServiceLevel =
  | {
      stato: "calcolato";
      /** Probabilità che un ticket debba attendere (0–1). */
      probabilitaAttesa: number;
      attesaMediaMinuti: number;
      /** % dei ticket gestiti dalle persone con prima risposta entro lo SLA. */
      entroSlaPct: number;
      obiettivoRaggiunto: boolean;
    }
  /** Il carico raggiunge o supera la capacità: la coda cresce senza limite. */
  | { stato: "sla_non_raggiungibile" };

export type Results = {
  caricoOre: number;
  capacitaOre: number;
  /** Carico ÷ capacità (1 = 100%). null se c'è carico ma nessuna capacità. */
  utilizzo: number | null;
  statoUtilizzo: UtilizationStatus;
  /** Agenti presenti in media durante la copertura (decimale). */
  agentiEquivalenti: number;
  servizio: ServiceLevel;
  costoTotale: number;
  /** null se non ci sono ticket. */
  costoPerTicket: number | null;
};
