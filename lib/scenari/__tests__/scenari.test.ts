import { describe, expect, it } from "vitest";

import type { Team } from "@/lib/engine";
import { creaDatiDemo } from "@/lib/onboarding/demo";

import { PREDEFINITI } from "../predefiniti";
import { modificaSchema, type ModificaInput } from "../schema";
import { valutaScenario } from "../valuta";

function teamDemo(): Team {
  const { team, categorie } = creaDatiDemo();
  return {
    members: team.persone.map((p) => ({
      ...p,
      competenze: categorie.categorie.map(({ id }) => id),
    })),
    categories: categorie.categorie,
    tools: [],
    coverage: { giorniSettimana: 5, oreGiorno: 9 },
    sla: { ore: 4, percentuale: 80 },
  };
}

describe("scenari predefiniti sull'azienda di esempio", () => {
  const team = teamDemo();
  const casi: [string, number, number][] = [
    ["esce-una-persona", 73.1, 6],
    ["ticket-30", 76.1, 5.77],
    ["chatbot", 52.3, 7.65],
  ];

  it.each(casi)("%s", (slug, utilizzoPct, costo) => {
    const { crea } = PREDEFINITI.find((p) => p.slug === slug)!;
    const { valido, risultati } = valutaScenario(team, crea(team));
    expect(valido).toBe(true);
    expect(risultati.utilizzo! * 100).toBeCloseTo(utilizzoPct, 1);
    expect(risultati.costoPerTicket).toBeCloseTo(costo, 2);
  });
});

describe("valutaScenario", () => {
  const team = teamDemo();
  const personaId = team.members[0].id;

  it("salta una modifica incompleta, la segnala e applica le altre", () => {
    const esito = valutaScenario(team, [
      { tipo: "cambia_ore", personaId, oreSettimanali: "" },
      { tipo: "crescita_volumi", percentuale: "30" },
    ]);
    expect(esito.valido).toBe(false);
    expect(esito.errori).toEqual([
      { oreSettimanali: "Inserisci un numero." },
      null,
    ]);
    expect(esito.modifiche).toHaveLength(1);
    expect(esito.risultati.caricoOre).toBeCloseTo(494);
  });

  it("segnala le modifiche in conflitto", () => {
    const rimuovi: ModificaInput = { tipo: "rimuovi_persona", personaId };
    const { errori } = valutaScenario(team, [rimuovi, rimuovi]);
    expect(errori[0]).toBeNull();
    expect(errori[1]).toHaveProperty("");
  });

  it("togliere tutto il team non manda in errore il calcolo", () => {
    const { valido, risultati, scoperte } = valutaScenario(
      team,
      team.members.map(({ id }) => ({ tipo: "rimuovi_persona", personaId: id })),
    );
    expect(valido).toBe(true);
    expect(risultati.servizio.stato).toBe("sla_non_raggiungibile");
    expect(scoperte).toHaveLength(3);
  });
});

describe("percentuale dei volumi", () => {
  const leggi = (percentuale: string) =>
    modificaSchema.safeParse({ tipo: "crescita_volumi", percentuale });

  it.each([
    ["-20", -20],
    ["−12,5", -12.5],
    ["+30", 30],
    ["0", 0],
  ])("legge %s", (testo, atteso) => {
    expect(leggi(testo).data).toMatchObject({ percentuale: atteso });
  });

  it.each(["", "-", "--5", "-101", "abc"])("rifiuta '%s'", (testo) => {
    expect(leggi(testo).success).toBe(false);
  });
});
