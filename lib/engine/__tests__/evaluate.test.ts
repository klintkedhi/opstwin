import { describe, expect, it } from "vitest";

import { applyScenario, evaluateTeam, fteEquivalent } from "../index";
import { baseline, calculated, expectNear } from "./fixtures";

describe("caso di riferimento", () => {
  const results = evaluateTeam(baseline);

  it("calcola carico, capacità e utilizzo", () => {
    expectNear(results.caricoOre, 400);
    expectNear(results.capacitaOre, 649.5);
    expectNear(results.utilizzo!, 0.616);
    expect(results.statoUtilizzo).toBe("ok");
  });

  it("calcola la coda con Erlang C", () => {
    const servizio = calculated(results);
    expectNear(results.agentiEquivalenti, 3.333);
    expectNear(servizio.probabilitaAttesa, 0.3505);
    expectNear(servizio.attesaMediaMinuti, 3.285);
    expect(servizio.entroSlaPct).toBeGreaterThan(99.9);
    expect(servizio.obiettivoRaggiunto).toBe(true);
  });

  it("calcola il costo per ticket", () => {
    expect(results.costoTotale).toBe(15000);
    expectNear(results.costoPerTicket!, 7.5);
  });
});

describe("persona rimossa", () => {
  const results = evaluateTeam(
    applyScenario(baseline, [{ tipo: "rimuovi_persona", personaId: "p1" }]),
  );

  it("riduce capacità e costi e alza l'utilizzo", () => {
    expectNear(results.capacitaOre, 519.6);
    expectNear(results.utilizzo!, 0.77);
    expectNear(results.costoPerTicket!, 6);
  });

  it("allunga le attese senza renderle incalcolabili", () => {
    const servizio = calculated(results);
    expectNear(results.agentiEquivalenti, 2.667);
    expectNear(servizio.probabilitaAttesa, 0.6203);
    expectNear(servizio.attesaMediaMinuti, 12.13);
    expect(servizio.obiettivoRaggiunto).toBe(true);
  });
});

describe("variazioni di orario", () => {
  it("ogni ora aggiunta riduce l'attesa, senza salti", () => {
    const attese = [38, 39, 40, 41, 42].map((oreSettimanali) => {
      const team = applyScenario(baseline, [
        { tipo: "cambia_ore", personaId: "p1", oreSettimanali },
      ]);
      return calculated(evaluateTeam(team)).attesaMediaMinuti;
    });
    for (let i = 1; i < attese.length; i++) {
      expect(attese[i]).toBeLessThan(attese[i - 1]);
      expect(attese[i]).toBeGreaterThan(attese[i - 1] * 0.9);
    }
  });
});

describe("crescita dei volumi del 30%", () => {
  const results = evaluateTeam(
    applyScenario(baseline, [{ tipo: "crescita_volumi", percentuale: 30 }]),
  );

  it("alza carico e utilizzo e abbassa il costo per ticket", () => {
    expectNear(results.caricoOre, 520);
    expectNear(results.utilizzo!, 0.8006);
    expect(results.statoUtilizzo).toBe("ok");
    expectNear(results.costoPerTicket!, 15000 / 2600);
  });

  it("allunga le attese", () => {
    const servizio = calculated(results);
    expectNear(servizio.probabilitaAttesa, 0.6302);
    expectNear(servizio.attesaMediaMinuti, 11.38);
  });
});

describe("chatbot che devia il 40% di una categoria", () => {
  const scenario = applyScenario(baseline, [
    {
      tipo: "adotta_strumento",
      strumento: {
        id: "chatbot",
        nome: "Chatbot",
        costoMensile: 300,
        effetti: [
          { categoriaId: "semplici", deflessionePct: 40, riduzioneTempoPct: 0 },
        ],
      },
    },
  ]);
  const results = evaluateTeam(scenario);

  it("libera 80 ore, pari a circa 0,6 persone a tempo pieno", () => {
    const oreLiberate = evaluateTeam(baseline).caricoOre - results.caricoOre;
    expectNear(oreLiberate, 80);
    expectNear(fteEquivalent(oreLiberate), 0.616);
  });

  it("include il costo del tool su tutti i ticket ricevuti", () => {
    expectNear(results.costoPerTicket!, 15300 / 2000);
  });

  it("riduce le attese", () => {
    expectNear(calculated(results).attesaMediaMinuti, 1.458);
  });
});

describe("utilizzo oltre il 100%", () => {
  it("restituisce SLA non raggiungibile invece dei numeri", () => {
    const results = evaluateTeam(
      applyScenario(baseline, [{ tipo: "crescita_volumi", percentuale: 70 }]),
    );
    expect(results.utilizzo).toBeGreaterThan(1);
    expect(results.statoUtilizzo).toBe("sovraccarico");
    expect(results.servizio).toEqual({ stato: "sla_non_raggiungibile" });
  });
});

describe("casi limite", () => {
  it("senza persone il team è sovraccarico", () => {
    const results = evaluateTeam({ ...baseline, members: [] });
    expect(results.utilizzo).toBeNull();
    expect(results.statoUtilizzo).toBe("sovraccarico");
    expect(results.servizio.stato).toBe("sla_non_raggiungibile");
  });

  it("senza ticket non c'è attesa né costo per ticket", () => {
    const results = evaluateTeam({ ...baseline, categories: [] });
    expect(results.utilizzo).toBe(0);
    expect(results.costoPerTicket).toBeNull();
    expect(calculated(results)).toMatchObject({
      attesaMediaMinuti: 0,
      entroSlaPct: 100,
    });
  });

  it("rifiuta una copertura di zero ore", () => {
    const coverage = { giorniSettimana: 0, oreGiorno: 9 };
    expect(() => evaluateTeam({ ...baseline, coverage })).toThrow(RangeError);
  });
});
