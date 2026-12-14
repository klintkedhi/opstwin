import { describe, expect, it } from "vitest";

import { evaluateTeam } from "@/lib/engine";
import {
  primoPassoDaCompilare,
  repartoToTeam,
  repartoToValori,
  type Reparto,
} from "@/lib/reparto";

import { creaDatiDemo } from "../demo";
import {
  categorieSchema,
  coperturaSchema,
  parseNumero,
  strumentiSchema,
  teamSchema,
} from "../schema";

/** Il reparto demo come lo restituirebbe il database. */
function repartoDemo(): Reparto {
  const { team, categorie, copertura } = creaDatiDemo();
  return {
    id: crypto.randomUUID(),
    onboarding_completato_il: null,
    giorni_copertura: copertura.giorni,
    ora_inizio: `${copertura.oraInizio}:00`,
    ora_fine: `${copertura.oraFine}:00`,
    sla_target_hours: copertura.slaOre,
    sla_target_pct: copertura.slaPercentuale,
    members: team.persone.map((p) => ({
      id: p.id,
      nome: p.nome,
      costo_mensile: p.costoMensile,
      ore_settimanali: p.oreSettimanali,
      competenze: categorie.categorie.map(({ id }) => id),
    })),
    ticket_categories: categorie.categorie.map((c) => ({
      id: c.id,
      nome: c.nome,
      volume_mensile: c.volumeMensile,
      aht_minuti: c.ahtMinuti,
    })),
    tools: [],
  };
}

describe("parseNumero", () => {
  it.each([
    ["3000", 3000],
    ["3.000", 3000],
    ["1.234.567,8", 1234567.8],
    ["12,5", 12.5],
    ["12.5", 12.5],
    ["0.500", 0.5],
    [" 7 ", 7],
    ["", null],
    ["abc", null],
    ["-5", null],
    ["1,2,3", null],
  ])("%j → %j", (testo, atteso) => {
    expect(parseNumero(testo)).toBe(atteso);
  });
});

describe("dati demo", () => {
  it("rispettano le regole del wizard", () => {
    const demo = creaDatiDemo();
    expect(teamSchema.safeParse(demo.team).success).toBe(true);
    expect(categorieSchema.safeParse(demo.categorie).success).toBe(true);
    expect(coperturaSchema.safeParse(demo.copertura).success).toBe(true);
    expect(strumentiSchema.safeParse(demo.strumenti).success).toBe(true);
  });

  it("danno la baseline attesa", () => {
    // 1.000 × 6 + 700 × 18 + 300 × 14 = 22.800 minuti = 380 ore.
    const results = evaluateTeam(repartoToTeam(repartoDemo()));
    expect(results.caricoOre).toBeCloseTo(380);
    expect(results.capacitaOre).toBeCloseTo(649.5);
    expect(results.utilizzo).toBeCloseTo(0.585, 3);
    expect(results.costoPerTicket).toBeCloseTo(7.5);
    expect(results.agentiEquivalenti).toBeCloseTo(3.333, 3);
    expect(results.servizio).toMatchObject({
      stato: "calcolato",
      obiettivoRaggiunto: true,
    });
  });
});

describe("conversione del reparto", () => {
  it("calcola le ore di copertura anche con i minuti", () => {
    const reparto = { ...repartoDemo(), ora_inizio: "08:30:00" };
    expect(repartoToTeam(reparto).coverage.oreGiorno).toBe(9.5);
  });

  it("ricostruisce i valori del wizard", () => {
    const reparto = repartoDemo();
    const [categoria] = reparto.ticket_categories;
    reparto.members[0].competenze = [];
    reparto.tools = [
      {
        id: crypto.randomUUID(),
        nome: "Chatbot",
        costo_mensile: 300,
        effetti: [
          { categoriaId: categoria.id, deflessionePct: 40, riduzioneTempoPct: 5 },
        ],
      },
    ];

    const valori = repartoToValori(reparto);
    expect(valori.categorie[0].personeIds).toHaveLength(4);
    expect(valori.copertura.oraInizio).toBe("09:00");
    expect(valori.strumenti[0]).toMatchObject({
      categorieIds: [categoria.id],
      deflessionePct: 40,
      riduzioneTempoPct: 5,
    });
  });
});

describe("ripresa del wizard", () => {
  it("riparte dal primo passo incompleto", () => {
    const reparto = repartoDemo();
    const passo = (modifica: Partial<Reparto>) =>
      primoPassoDaCompilare(repartoToValori({ ...reparto, ...modifica }));

    expect(passo({ members: [] })).toBe(0);
    expect(passo({ ticket_categories: [] })).toBe(1);
    expect(passo({})).toBe(2);
  });

  it("torna alle categorie se una è rimasta senza persone", () => {
    const reparto = repartoDemo();
    for (const persona of reparto.members) persona.competenze.pop();
    expect(primoPassoDaCompilare(repartoToValori(reparto))).toBe(1);
  });
});

describe("validazione", () => {
  it("rifiuta un orario di fine precedente all'inizio", () => {
    const copertura = { ...creaDatiDemo().copertura, oraFine: "08:00" };
    const esito = coperturaSchema.safeParse(copertura);
    expect(esito.error?.issues[0].path).toEqual(["oraFine"]);
  });

  it("controlla volumi e persone di una categoria", () => {
    const [categoria] = creaDatiDemo().categorie.categorie;
    const valida = (modifica: object) =>
      categorieSchema.safeParse({ categorie: [{ ...categoria, ...modifica }] })
        .success;
    expect(valida({ volumeMensile: "1.500" })).toBe(true);
    expect(valida({ volumeMensile: "10,5" })).toBe(false);
    expect(valida({ personeIds: [] })).toBe(false);
  });
});
