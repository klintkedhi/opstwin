/**
 * Il motore dei processi deve riprodurre il motore del supporto (v1) sul
 * modello convertito (PRD v2, sezione 4). Vale quando le persone formano un
 * unico gruppo di lavoro, come in tutti i casi della v1 con competenze che si
 * sovrappongono: la v1 calcola sempre un'unica coda per tutto il team.
 */
import { describe, expect, it } from "vitest";

import {
  applicaModifiche,
  applyScenario,
  distributeWorkload,
  evaluateTeam,
  processoDaTeam,
  valutaProcesso,
  type Team,
} from "../index";

import { baseline } from "./fixtures";

const chatbot = {
  id: "chatbot",
  nome: "Chatbot",
  costoMensile: 300,
  effetti: [{ categoriaId: null, deflessionePct: 20, riduzioneTempoPct: 0 }],
};

const varianti: [string, Team][] = [
  ["caso di riferimento", baseline],
  ["con chatbot", { ...baseline, tools: [chatbot] }],
  [
    "con strumento su una categoria",
    {
      ...baseline,
      tools: [
        {
          id: "kb",
          nome: "Base di conoscenza",
          costoMensile: 120,
          effetti: [{ categoriaId: "semplici", deflessionePct: 35, riduzioneTempoPct: 10 }],
        },
      ],
    },
  ],
  [
    "con un part-time e una persona in meno",
    {
      ...baseline,
      members: [{ ...baseline.members[0], oreSettimanali: 20 }, ...baseline.members.slice(2)],
    },
  ],
  [
    "con volumi e tempi diversi per categoria",
    {
      ...baseline,
      categories: [
        { id: "semplici", nome: "Semplici", volumeMensile: 1300, ahtMinuti: 6 },
        { id: "complesse", nome: "Complesse", volumeMensile: 450, ahtMinuti: 25 },
        { id: "fatture", nome: "Fatture", volumeMensile: 250, ahtMinuti: 14 },
      ],
    },
  ],
  [
    "con competenze che si sovrappongono",
    {
      ...baseline,
      members: baseline.members.map((m, i) => (i === 0 ? { ...m, competenze: ["semplici"] } : m)),
    },
  ],
  ["con fattore di produttività 0,8", { ...baseline, fattoreProduttivita: 0.8 }],
  ["con SLA stretto", { ...baseline, sla: { ore: 0.05, percentuale: 90 } }],
];

describe.each(varianti)("%s", (_, team) => {
  const v1 = evaluateTeam(team);
  const v2 = valutaProcesso(processoDaTeam(team));

  it("stessi carico, capacità, utilizzo e costi", () => {
    expect(v2.caricoOre).toBeCloseTo(v1.caricoOre, 9);
    expect(v2.capacitaOre).toBeCloseTo(v1.capacitaOre, 9);
    expect(v2.utilizzo).toBeCloseTo(v1.utilizzo!, 9);
    expect(v2.statoUtilizzo).toBe(v1.statoUtilizzo);
    expect(v2.costoTotale).toBeCloseTo(v1.costoTotale, 9);
    expect(v2.costoPerUnita).toBeCloseTo(v1.costoPerTicket!, 9);
  });

  it("stessa coda: un solo gruppo con gli stessi agenti e la stessa attesa", () => {
    expect(v2.perGruppo).toHaveLength(1);
    const [gruppo] = v2.perGruppo;
    expect(gruppo.agenti).toBeCloseTo(v1.agentiEquivalenti, 9);
    expect(v1.servizio.stato).toBe("calcolato");
    if (v1.servizio.stato !== "calcolato" || gruppo.servizio.stato !== "calcolato") return;
    expect(gruppo.servizio.probabilitaAttesa).toBeCloseTo(v1.servizio.probabilitaAttesa, 9);
    expect(gruppo.servizio.attesaMediaMinuti).toBeCloseTo(v1.servizio.attesaMediaMinuti, 9);
    expect(v2.entroObiettivoPct).toBeCloseTo(v1.servizio.entroSlaPct, 9);
    expect(v2.rispettaObiettivo).toBe(v1.servizio.obiettivoRaggiunto);
  });

  it("stesso carico per persona", () => {
    const perPersona = distributeWorkload(team).perPersona;
    expect(v2.perRisorsa.map((r) => r.caricoOre)).toEqual(
      perPersona.map((p) => expect.closeTo(p.caricoOre, 9)),
    );
  });
});

describe("casi particolari della conversione", () => {
  it("il caso di riferimento ha l'attesa nota e un attraversamento coerente", () => {
    const r = valutaProcesso(processoDaTeam(baseline));
    const [gruppo] = r.perGruppo;
    if (gruppo.servizio.stato !== "calcolato") throw new Error("Atteso calcolato");
    // PRD: 3,33 agenti, attesa media circa 3,3 minuti.
    expect(gruppo.agenti).toBeCloseTo(3.333, 3);
    expect(gruppo.servizio.attesaMediaMinuti).toBeCloseTo(3.3, 1);
    // Ogni ticket: attesa in coda + 12 minuti di lavoro.
    expect(r.attraversamentoMinuti).toBeCloseTo(gruppo.servizio.attesaMediaMinuti + 12, 9);
  });

  it("oltre la capacità entrambi i motori dicono che non è sostenibile", () => {
    // 400 ore × 1,7 = 680 ore, oltre le 649,5 di capacità.
    const team = applyScenario(baseline, [{ tipo: "crescita_volumi", percentuale: 70 }]);
    expect(evaluateTeam(team).servizio.stato).toBe("sla_non_raggiungibile");
    const r = valutaProcesso(processoDaTeam(team));
    expect(r.sostenibile).toBe(false);
    expect(r.rispettaObiettivo).toBe(false);
  });

  it("le modifiche equivalenti danno gli stessi risultati", () => {
    const v1 = evaluateTeam(
      applyScenario(baseline, [
        { tipo: "rimuovi_persona", personaId: "p1" },
        { tipo: "adotta_strumento", strumento: chatbot },
        { tipo: "cambia_ore", personaId: "p2", oreSettimanali: 30 },
      ]),
    );
    const v2 = valutaProcesso(
      applicaModifiche(processoDaTeam(baseline), [
        { tipo: "rimuovi_risorsa", risorsaId: "p1" },
        {
          tipo: "adotta_strumento",
          strumento: {
            ...chatbot,
            effetti: [{ attivitaId: null, automazionePct: 20, riduzioneTempoPct: 0 }],
          },
        },
        { tipo: "cambia_ore", risorsaId: "p2", oreSettimanali: 30 },
      ]),
    );
    expect(v2.caricoOre).toBeCloseTo(v1.caricoOre, 9);
    expect(v2.costoTotale).toBeCloseTo(v1.costoTotale, 9);
    if (v1.servizio.stato !== "calcolato") throw new Error("Atteso calcolato");
    expect(v2.entroObiettivoPct).toBeCloseTo(v1.servizio.entroSlaPct, 9);
  });

  it("senza categorie il processo non ha lavoro", () => {
    const r = valutaProcesso(processoDaTeam({ ...baseline, categories: [] }));
    expect(r.caricoOre).toBe(0);
    expect(r.costoPerUnita).toBeNull();
  });
});
