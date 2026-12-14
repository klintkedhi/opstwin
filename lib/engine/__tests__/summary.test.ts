import { describe, expect, it } from "vitest";

import {
  compareScenarios,
  evaluateTeam,
  peopleNeeded,
  summarizeScenario,
  type ScenarioChange,
  type Team,
} from "../index";
import { baseline } from "./fixtures";

/** Gli importi usano lo spazio non separabile prima di €. */
const frase = (modifiche: ScenarioChange[], team: Team = baseline) =>
  summarizeScenario(team, modifiche).replaceAll(" ", " ");

const esce = (personaId: string): ScenarioChange => ({
  tipo: "rimuovi_persona",
  personaId,
});
const ticket = (percentuale: number, categoriaId?: string): ScenarioChange => ({
  tipo: "crescita_volumi",
  percentuale,
  categoriaId,
});
const chatbot = (deflessionePct: number, costoMensile = 300): ScenarioChange => ({
  tipo: "adotta_strumento",
  strumento: {
    id: "bot",
    nome: "Chatbot",
    costoMensile,
    effetti: [{ categoriaId: "semplici", deflessionePct, riduzioneTempoPct: 0 }],
  },
});
/** 3 persone: utilizzo al 102,7%. */
const ridotto: Team = { ...baseline, members: baseline.members.slice(0, 3) };

describe("summarizeScenario", () => {
  it("strumento: costo, ore liberate e persone equivalenti", () => {
    expect(frase([chatbot(40)])).toBe(
      '"Chatbot" costa 300 € al mese e libera 80 h, pari a 0,6 persone a tempo pieno.',
    );
    expect(frase([chatbot(0, 299.9)])).toBe(
      '"Chatbot" costa 299,90 € al mese, ma non libera ore di lavoro.',
    );
  });

  it("strumento che non basta: dice anche cosa manca", () => {
    expect(frase([chatbot(10)], ridotto)).toBe(
      '"Chatbot" costa 300 € al mese e libera 20 h, pari a 0,2 persone a tempo pieno. L\'utilizzo scende al 97,5%: lo SLA non è rispettato e serve circa 1 persona in più per restare sotto l\'85%.',
    );
  });

  it("uscita con SLA ancora rispettato", () => {
    expect(frase([esce("p1")])).toBe(
      "Se esce una persona, l'utilizzo sale al 77%: lo SLA è rispettato.",
    );
  });

  it("uscite che rendono lo SLA irraggiungibile", () => {
    expect(frase([esce("p1"), esce("p2")])).toBe(
      "Se escono 2 persone, l'utilizzo sale al 102,6%: lo SLA non è più raggiungibile. Serve circa 1 persona in più per restare sotto l'85%.",
    );
  });

  it("crescita dei ticket con persone da aggiungere", () => {
    expect(frase([ticket(50)])).toBe(
      "Con il 50% di ticket in più l'utilizzo sale al 92,4%: serve circa 1 persona in più per restare sotto l'85%.",
    );
    expect(frase([ticket(-8)])).toMatch(/^Con l'8% di ticket in meno l'utilizzo scende al 56,7%/);
  });

  it("usa l'articolo giusto davanti alle percentuali", () => {
    const inizio = (n: number) => frase([ticket(n)]).split(" di ticket")[0];
    expect([1, 8, 11, 18, 80, 85.5, 88, 100, 108, 800].map(inizio)).toEqual([
      "Con l'1%",
      "Con l'8%",
      "Con l'11%",
      "Con il 18%",
      "Con l'80%",
      "Con l'85,5%",
      "Con l'88%",
      "Con il 100%",
      "Con il 108%",
      "Con l'800%",
    ]);
  });

  it("unisce più modifiche", () => {
    expect(frase([ticket(30, "semplici"), esce("p1"), chatbot(40)])).toMatch(
      /^Se esce una persona, i ticket di "Semplici" crescono del 30% e si adotta "Chatbot", l'utilizzo /,
    );
  });

  it("segnala una categoria scoperta", () => {
    const specializzati: Team = {
      ...baseline,
      members: baseline.members.map((m, i) => ({
        ...m,
        competenze: [i === 0 ? "complesse" : "semplici"],
      })),
    };
    expect(frase([esce("p1")], specializzati)).toMatch(
      /: nessuno può gestire "Complesse"\.$/,
    );
  });

  it("regge i casi limite", () => {
    expect(frase([])).toBe("Nessuna modifica rispetto a oggi.");
    expect(frase(baseline.members.map(({ id }) => esce(id)))).toMatch(
      /^Se escono 5 persone, non resta nessuna capacità: nessuno può gestire/,
    );
    expect(frase([ticket(0)])).toMatch(/l'utilizzo resta al 61,6%/);
  });

  it("non cita mai i nomi delle persone", () => {
    const tutte: ScenarioChange[] = [
      { tipo: "cambia_ore", personaId: "p2", oreSettimanali: 20 },
      {
        tipo: "aggiungi_persona",
        persona: { id: "x", nome: "Persona 9", costoMensile: 1, oreSettimanali: 40 },
      },
      esce("p1"),
    ];
    expect(frase(tutte)).not.toMatch(/Persona \d/);
  });
});

it("peopleNeeded arrotonda per eccesso ed è zero sotto la soglia", () => {
  expect(peopleNeeded(evaluateTeam(baseline))).toBe(0);
  expect(peopleNeeded(evaluateTeam(ridotto))).toBe(1);
});

describe("compareScenarios", () => {
  const scenario = (nome: string, ...modifiche: ScenarioChange[]) => ({
    nome,
    modifiche,
  });

  it("sceglie il meno caro tra chi rispetta lo SLA", () => {
    const { migliore, scenari } = compareScenarios(baseline, [
      scenario("Chatbot", chatbot(40)),
      scenario("Due in meno", esce("p1"), esce("p2")),
      scenario("Una in meno", esce("p1")),
    ]);
    expect(scenari.map((s) => s.rispettaSla)).toEqual([true, false, true]);
    expect(migliore).toBe(2);
  });

  it("a parità di costo sceglie l'utilizzo più basso", () => {
    expect(
      compareScenarios(baseline, [
        scenario("Più ticket", ticket(10)),
        scenario("Meno ticket", ticket(-10)),
      ]).migliore,
    ).toBe(1);
  });

  it("se nessuno rispetta lo SLA non c'è un migliore", () => {
    expect(
      compareScenarios(baseline, [
        scenario("A", ticket(100)),
        scenario("B", ticket(200)),
      ]).migliore,
    ).toBeNull();
  });

  it("una categoria scoperta esclude lo scenario", () => {
    const team: Team = {
      ...baseline,
      members: baseline.members.map((m, i) => ({
        ...m,
        competenze: i === 0 ? ["semplici", "complesse"] : ["semplici"],
      })),
    };
    expect(
      compareScenarios(team, [
        scenario("Esce l'unica", esce("p1")),
        scenario("Chatbot", chatbot(40)),
      ]).migliore,
    ).toBe(1);
  });

  it("affianca gli stessi indicatori alla baseline", () => {
    const { baseline: oggi, scenari } = compareScenarios(baseline, [
      scenario("Una in meno", esce("p1")),
    ]);
    const costo = scenari[0].indicatori.find((k) => k.chiave === "costoTotale");
    expect(costo).toMatchObject({
      baseline: 15000,
      scenario: 12000,
      esito: "migliora",
    });
    expect(oggi.indicatori.map((k) => k.chiave)).toEqual(
      scenari[0].indicatori.map((k) => k.chiave),
    );
  });
});
