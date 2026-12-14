/** Coda M/M/c (Erlang C). Arrivi e servizio usano la stessa unità: le ore. */

export type QueueInput = {
  arriviOrari: number;
  tempoServizioOre: number;
  /** Agenti presenti in media: può essere un valore decimale. */
  agenti: number;
};

export type QueueMetrics = {
  /** Probabilità di attesa (0–1). */
  probabilitaAttesa: number;
  attesaMediaOre: number;
  /** Quota (0–1) di ticket presi in carico entro le ore indicate. */
  quotaEntro: (ore: number) => number;
};

/**
 * Erlang B per meno di un agente (0 ≤ agenti < 1), con l'estensione continua
 * 1/B = a ∫₀^∞ e^(−at) (1+t)^c dt. Con t = e^v − 1 l'integranda è regolare
 * anche a traffico basso e basta la regola di Simpson.
 */
function erlangBFraction(traffico: number, agenti: number): number {
  if (agenti === 0) return 1;

  const intervalli = 1000;
  // Oltre questo punto l'integranda vale meno di e^−40.
  const passo = Math.log1p(40 / traffico) / intervalli;
  const integranda = (v: number) =>
    traffico * Math.exp(-traffico * Math.expm1(v) + (agenti + 1) * v);

  let somma = integranda(0) + integranda(intervalli * passo);
  for (let i = 1; i < intervalli; i++) {
    somma += (i % 2 === 1 ? 4 : 2) * integranda(i * passo);
  }
  return 3 / (somma * passo);
}

/**
 * Probabilità di attesa per un traffico offerto (in Erlang) e c agenti, anche
 * decimali; sugli interi coincide con la formula classica.
 * Parte da Erlang B della parte decimale e sale di un agente alla volta: così
 * evita i fattoriali e l'overflow. Richiede 0 < traffico < agenti.
 */
export function erlangC(traffico: number, agenti: number): number {
  const interi = Math.floor(agenti);
  const frazione = agenti - interi;

  let b = erlangBFraction(traffico, frazione);
  for (let n = 1; n <= interi; n++) {
    b = (traffico * b) / (frazione + n + traffico * b);
  }
  return b / (1 - (traffico / agenti) * (1 - b));
}

/** null se gli agenti non smaltiscono gli arrivi: la coda cresce senza limite. */
export function analyzeQueue({
  arriviOrari,
  tempoServizioOre,
  agenti,
}: QueueInput): QueueMetrics | null {
  const traffico = arriviOrari * tempoServizioOre;
  if (traffico === 0) {
    return { probabilitaAttesa: 0, attesaMediaOre: 0, quotaEntro: () => 1 };
  }
  if (traffico >= agenti) return null;

  const probabilitaAttesa = erlangC(traffico, agenti);
  // Ticket in più all'ora che il team potrebbe smaltire: c·μ − λ.
  const margineOrario = (agenti - traffico) / tempoServizioOre;

  return {
    probabilitaAttesa,
    attesaMediaOre: probabilitaAttesa / margineOrario,
    quotaEntro: (ore) => 1 - probabilitaAttesa * Math.exp(-margineOrario * ore),
  };
}
