import { describe, expect, it } from "vitest";

import {
  applyScenario,
  compareResults,
  distributeWorkload,
  evaluateTeam,
  findCriticalPoint,
  scenarioImpact,
  type KpiKey,
  type ScenarioChange,
  type Team,
} from "../index";
import { baseline, expectNear } from "./fixtures";

/** p1 gestisce solo "complesse", gli altri solo "semplici". */
const specializzati: Team = {
  ...baseline,
  members: baseline.members.map((m, i) => ({
    ...m,
    competenze: [i === 0 ? "complesse" : "semplici"],
  })),
};

describe("distributeWorkload", () => {
  it("senza competenze divide tutto in parti uguali", () => {
    const { perPersona, scoperte } = distributeWorkload(baseline);
    for (const { caricoOre } of perPersona) expectNear(caricoOre, 80);
    expect(scoperte).toEqual([]);
  });

  it("assegna le ore solo a chi gestisce la categoria", () => {
    const { perPersona } = distributeWorkload(specializzati);
    expectNear(perPersona[0].caricoOre, 200);
    expect(perPersona[0].statoUtilizzo).toBe("sovraccarico");
    expectNear(perPersona[1].caricoOre, 50);
  });

  it("divide in proporzione alla capacità", () => {
    const team = applyScenario(baseline, [
      { tipo: "cambia_ore", personaId: "p1", oreSettimanali: 20 },
    ]);
    const { perPersona } = distributeWorkload(team);
    expectNear(perPersona[1].caricoOre, perPersona[0].caricoOre * 2);
  });

  it("segnala la categoria rimasta senza nessuno, anche per ore a zero", () => {
    const modifiche: ScenarioChange[] = [
      { tipo: "rimuovi_persona", personaId: "p1" },
      { tipo: "cambia_ore", personaId: "p1", oreSettimanali: 0 },
    ];
    for (const modifica of modifiche) {
      const { scoperte } = distributeWorkload(
        applyScenario(specializzati, [modifica]),
      );
      expect(scoperte.map(({ nome }) => nome)).toEqual(["Complesse"]);
    }
  });

  it("le ore distribuite e scoperte tornano con il carico del team", () => {
    const team = applyScenario(specializzati, [
      { tipo: "rimuovi_persona", personaId: "p1" },
    ]);
    const { perPersona, scoperte } = distributeWorkload(team);
    const totale = [
      ...perPersona.map((p) => p.caricoOre),
      ...scoperte.map((c) => c.ore),
    ].reduce((a, b) => a + b, 0);
    expectNear(totale, evaluateTeam(team).caricoOre);
  });
});

describe("findCriticalPoint", () => {
  const critico = (team: Team) => findCriticalPoint(distributeWorkload(team));

  it("a parità di persone indica la categoria con più ore", () => {
    const team = applyScenario(baseline, [
      { tipo: "cambia_aht", categoriaId: "complesse", ahtMinuti: 36 },
    ]);
    const punto = critico(team);
    expect(punto).toMatchObject({
      tipo: "categoria",
      categoria: { nome: "Complesse" },
    });
    expectNear((punto as { quotaPct: number }).quotaPct, 75);
  });

  it("indica la persona più carica", () => {
    expect(critico(specializzati)).toMatchObject({
      tipo: "persona",
      persona: { personaId: "p1" },
    });
  });

  it("dà la precedenza alla categoria scoperta", () => {
    expect(
      critico({ ...specializzati, members: specializzati.members.slice(1) }),
    ).toMatchObject({ tipo: "categoria_scoperta" });
  });

  it("senza ticket non c'è nessun punto critico", () => {
    expect(critico({ ...baseline, categories: [] })).toEqual({ tipo: "nessuno" });
  });
});

describe("compareResults", () => {
  const prima = evaluateTeam(baseline);
  const esiti = (modifiche: ScenarioChange[]) => {
    const dopo = evaluateTeam(applyScenario(baseline, modifiche));
    return Object.fromEntries(
      compareResults(prima, dopo).map((c) => [c.chiave, c.esito]),
    ) as Record<KpiKey, string>;
  };

  it("senza modifiche è tutto invariato", () => {
    expect(new Set(Object.values(esiti([])))).toEqual(new Set(["invariato"]));
  });

  it("più ticket: carico neutro, servizio peggiore, costo unitario migliore", () => {
    expect(esiti([{ tipo: "crescita_volumi", percentuale: 30 }])).toMatchObject({
      caricoOre: "neutro",
      capacitaOre: "invariato",
      utilizzoPct: "peggiora",
      attesaMediaMinuti: "peggiora",
      costoPerTicket: "migliora",
    });
  });

  it("uno SLA non più raggiungibile è un peggioramento senza differenza", () => {
    const dopo = evaluateTeam(
      applyScenario(baseline, [{ tipo: "crescita_volumi", percentuale: 200 }]),
    );
    const attesa = compareResults(prima, dopo).find(
      ({ chiave }) => chiave === "attesaMediaMinuti",
    );
    expect(attesa).toMatchObject({
      scenario: null,
      differenza: null,
      esito: "peggiora",
    });
    expect(
      compareResults(dopo, prima).find((c) => c.chiave === "entroSlaPct")?.esito,
    ).toBe("migliora");
  });

  it("senza ticket il costo per ticket non si giudica", () => {
    expect(
      esiti([{ tipo: "crescita_volumi", percentuale: -100 }]).costoPerTicket,
    ).toBe("neutro");
  });

  it("calcola ore liberate, persone equivalenti e costo", () => {
    const dopo = evaluateTeam(
      applyScenario(baseline, [
        {
          tipo: "adotta_strumento",
          strumento: {
            id: "bot",
            nome: "Chatbot",
            costoMensile: 300,
            effetti: [
              { categoriaId: "semplici", deflessionePct: 40, riduzioneTempoPct: 0 },
            ],
          },
        },
      ]),
    );
    const impatto = scenarioImpact(prima, dopo);
    expectNear(impatto.oreLiberate, 80);
    expectNear(impatto.personeEquivalenti, 80 / 129.9);
    expect(impatto.differenzaCosto).toBe(300);
  });
});

it("non accetta una persona con competenze inesistenti", () => {
  expect(() =>
    applyScenario(baseline, [
      {
        tipo: "aggiungi_persona",
        persona: {
          id: "x",
          nome: "X",
          costoMensile: 1,
          oreSettimanali: 1,
          competenze: ["ignota"],
        },
      },
    ]),
  ).toThrow();
});
