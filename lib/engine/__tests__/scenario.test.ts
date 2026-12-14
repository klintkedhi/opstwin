import { describe, expect, it } from "vitest";

import { applyScenario, type ScenarioChange } from "../index";
import { baseline } from "./fixtures";

const modifiche: ScenarioChange[] = [
  {
    tipo: "aggiungi_persona",
    persona: { id: "p6", nome: "Nuova", costoMensile: 2500, oreSettimanali: 20 },
  },
  { tipo: "rimuovi_persona", personaId: "p1" },
  { tipo: "cambia_ore", personaId: "p2", oreSettimanali: 24 },
  { tipo: "crescita_volumi", percentuale: 10, categoriaId: "semplici" },
  { tipo: "cambia_aht", categoriaId: "complesse", ahtMinuti: 18 },
  {
    tipo: "adotta_strumento",
    strumento: { id: "t1", nome: "Tool", costoMensile: 100, effetti: [] },
  },
];

describe("applyScenario", () => {
  it("applica tutte le modifiche in ordine", () => {
    const team = applyScenario(baseline, modifiche);

    expect(team.members.map(({ id }) => id)).toEqual(["p2", "p3", "p4", "p5", "p6"]);
    expect(team.members[0].oreSettimanali).toBe(24);
    expect(team.categories[0].volumeMensile).toBeCloseTo(1100);
    expect(team.categories[1]).toMatchObject({ volumeMensile: 1000, ahtMinuti: 18 });
    expect(team.tools).toHaveLength(1);
  });

  it("non modifica l'originale né condivide oggetti con esso", () => {
    const copia = structuredClone(baseline);
    const team = applyScenario(baseline, modifiche);

    expect(baseline).toEqual(copia);
    expect(team.members[1]).not.toBe(baseline.members[2]);
    expect(team.coverage).not.toBe(baseline.coverage);
  });

  it("senza modifiche restituisce una copia uguale", () => {
    const team = applyScenario(baseline, []);
    expect(team).toEqual(baseline);
    expect(team).not.toBe(baseline);
  });

  it.each<[string, ScenarioChange]>([
    ["persona inesistente", { tipo: "rimuovi_persona", personaId: "x" }],
    ["categoria inesistente", { tipo: "crescita_volumi", percentuale: 5, categoriaId: "x" }],
    ["persona duplicata", { tipo: "aggiungi_persona", persona: baseline.members[0] }],
    ["calo oltre il 100%", { tipo: "crescita_volumi", percentuale: -101 }],
    ["ore negative", { tipo: "cambia_ore", personaId: "p1", oreSettimanali: -1 }],
    ["AHT nullo", { tipo: "cambia_aht", categoriaId: "semplici", ahtMinuti: 0 }],
  ])("rifiuta: %s", (_nome, modifica) => {
    expect(() => applyScenario(baseline, [modifica])).toThrow();
  });
});
