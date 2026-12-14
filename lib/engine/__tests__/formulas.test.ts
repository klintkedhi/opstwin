import { describe, expect, it } from "vitest";

import {
  analyzeQueue,
  calculateCapacity,
  calculateWorkload,
  equivalentAgents,
  erlangC,
  utilizationStatus,
  type Tool,
} from "../index";
import { baseline, expectNear } from "./fixtures";

describe("soglie di utilizzo", () => {
  it.each([
    [0.85, "ok"],
    [0.8501, "rischio"],
    [0.9999, "rischio"],
    [1, "sovraccarico"],
  ])("%d → %s", (utilizzo, stato) => {
    expect(utilizationStatus(utilizzo)).toBe(stato);
  });
});

describe("capacità", () => {
  it("usa il fattore di produttività indicato", () => {
    expectNear(calculateCapacity(baseline.members, 0.5), 433);
  });

  it("rifiuta un fattore fuori scala", () => {
    expect(() => calculateCapacity(baseline.members, 75)).toThrow(RangeError);
  });

  it("non arrotonda gli agenti equivalenti", () => {
    expect(equivalentAgents(250, 100)).toBe(2.5);
  });
});

describe("Erlang C", () => {
  it("con un agente coincide con M/M/1", () => {
    expect(erlangC(0.6, 1)).toBeCloseTo(0.6, 10);
    const coda = analyzeQueue({ arriviOrari: 3, tempoServizioOre: 0.2, agenti: 1 });
    expect(coda!.attesaMediaOre).toBeCloseTo(0.3, 10); // ρ / (μ − λ)
    expect(coda!.quotaEntro(0)).toBeCloseTo(0.4, 10);
  });

  it("con due agenti coincide con la formula chiusa 2ρ²/(1+ρ)", () => {
    expect(erlangC(1, 2)).toBeCloseTo(1 / 3, 10);
  });

  it("con 3 agenti interi dà 47% e circa 6 minuti", () => {
    // 2.000 ticket da 12 minuti su 194,85 ore di copertura.
    const coda = analyzeQueue({
      arriviOrari: 2000 / 194.85,
      tempoServizioOre: 0.2,
      agenti: 3,
    });
    expectNear(coda!.probabilitaAttesa, 0.47);
    expectNear(coda!.attesaMediaOre * 60, 6);
  });

  // Valori calcolati a parte, con un altro metodo di integrazione.
  it.each([
    [1.7, 2.5, 0.5033887997],
    [0.2, 0.5, 0.5664236232],
    [45, 50.5, 0.3245101994],
  ])("traffico %d con %d agenti decimali", (traffico, agenti, atteso) => {
    expect(erlangC(traffico, agenti)).toBeCloseTo(atteso, 8);
  });

  it("è continua attorno ai valori interi", () => {
    expect(erlangC(2, 3 - 1e-7)).toBeCloseTo(erlangC(2, 3), 6);
    expect(erlangC(2, 3 + 1e-7)).toBeCloseTo(erlangC(2, 3), 6);
  });

  it("resta stabile con molti agenti", () => {
    const p = erlangC(480, 500);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
  });

  it("restituisce null se gli agenti non smaltiscono gli arrivi", () => {
    expect(
      analyzeQueue({ arriviOrari: 10, tempoServizioOre: 0.2, agenti: 2 }),
    ).toBeNull();
  });
});

describe("effetti degli strumenti sul carico", () => {
  const tool = (id: string, effetto: Partial<Tool["effetti"][number]>): Tool => ({
    id,
    nome: id,
    costoMensile: 0,
    effetti: [
      { categoriaId: null, deflessionePct: 0, riduzioneTempoPct: 0, ...effetto },
    ],
  });

  it("applica la riduzione di tempo a tutte le categorie", () => {
    const tools = [tool("macro", { riduzioneTempoPct: 25 })];
    const carico = calculateWorkload({ ...baseline, tools });
    expectNear(carico.ore, 300);
    expectNear(carico.ahtMedioMinuti, 9);
  });

  it("compone più strumenti senza superare il 100%", () => {
    const tools = [
      tool("a", { deflessionePct: 60 }),
      tool("b", { deflessionePct: 60 }),
    ];
    expectNear(calculateWorkload({ ...baseline, tools }).ticket, 2000 * 0.16);
  });

  it("pesa l'AHT medio sui volumi", () => {
    const categories = [
      { id: "a", nome: "A", volumeMensile: 300, ahtMinuti: 10 },
      { id: "b", nome: "B", volumeMensile: 100, ahtMinuti: 30 },
    ];
    expectNear(calculateWorkload({ categories, tools: [] }).ahtMedioMinuti, 15);
  });

  it("rifiuta percentuali fuori scala", () => {
    const tools = [tool("a", { deflessionePct: 140 })];
    expect(() => calculateWorkload({ ...baseline, tools })).toThrow(RangeError);
  });
});
