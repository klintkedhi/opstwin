import { describe, expect, it } from "vitest";

import { evaluateTeam } from "@/lib/engine";
import {
  categorieDelProcesso,
  primoPassoDaCompilare,
  processoToTeam,
  processoToValori,
  type ProcessoSupporto,
} from "@/lib/processo-supporto";

import { creaDatiDemo } from "../demo";
import {
  categorieSchema,
  coperturaSchema,
  parseNumero,
  strumentiSchema,
  teamSchema,
} from "../schema";

const SMISTAMENTO = "00000000-0000-4000-8000-000000000001";

/**
 * Processo di supporto con le categorie date, come lo salva salva_onboarding:
 * smistamento iniziale diramato verso le categorie, in proporzione ai volumi.
 */
function processoConCategorie(
  categorie: { id: string; nome: string; volumeMensile: number; ahtMinuti: number }[],
): Pick<ProcessoSupporto, "volume_mensile" | "attivita" | "collegamenti"> {
  const totale = categorie.reduce((sum, c) => sum + c.volumeMensile, 0);
  return {
    volume_mensile: totale,
    attivita: [
      { id: SMISTAMENTO, nome: "Smistamento", tempo_minuti: 0, iniziale: true },
      ...categorie.map((c) => ({
        id: c.id,
        nome: c.nome,
        tempo_minuti: c.ahtMinuti,
        iniziale: false,
      })),
    ],
    collegamenti: categorie.flatMap((c) => [
      {
        da_attivita_id: SMISTAMENTO,
        a_attivita_id: c.id,
        probabilita: totale > 0 ? c.volumeMensile / totale : 1 / categorie.length,
      },
      { da_attivita_id: c.id, a_attivita_id: null, probabilita: 1 },
    ]),
  };
}

/** Il processo demo come lo restituirebbe il database. */
function processoDemo(): ProcessoSupporto {
  const { team, categorie, copertura } = creaDatiDemo();
  return {
    id: crypto.randomUUID(),
    cliente_id: crypto.randomUUID(),
    onboarding_completato_il: null,
    giorni_lavorativi: copertura.giorni,
    ora_inizio: `${copertura.oraInizio}:00`,
    ora_fine: `${copertura.oraFine}:00`,
    obiettivo_ore: copertura.slaOre,
    obiettivo_pct: copertura.slaPercentuale,
    fattore_produttivita: null,
    ...processoConCategorie(categorie.categorie),
    risorse: team.persone.map((p) => ({
      id: p.id,
      nome: p.nome,
      quantita: 1,
      costo_mensile: p.costoMensile,
      ore_settimanali: p.oreSettimanali,
      attivita_ids: categorie.categorie.map(({ id }) => id),
    })),
    strumenti: [],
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
    const results = evaluateTeam(processoToTeam(processoDemo()));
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

describe("conversione del processo", () => {
  it("calcola le ore di copertura anche con i minuti", () => {
    const processo = { ...processoDemo(), ora_inizio: "08:30:00" };
    expect(processoToTeam(processo).coverage.oreGiorno).toBe(9.5);
  });

  it("ricostruisce volumi interi anche da quote periodiche", () => {
    const categorie = [1000, 1000, 1000, 7].map((volumeMensile, i) => ({
      id: `c${i}`,
      nome: `Categoria ${i}`,
      volumeMensile,
      ahtMinuti: 5,
    }));
    const processo = { ...processoDemo(), ...processoConCategorie(categorie) };
    expect(categorieDelProcesso(processo)).toEqual(categorie);
  });

  it("con volumi a zero non perde le categorie", () => {
    const categorie = [
      { id: "a", nome: "A", volumeMensile: 0, ahtMinuti: 3 },
      { id: "b", nome: "B", volumeMensile: 0, ahtMinuti: 4 },
    ];
    const processo = { ...processoDemo(), ...processoConCategorie(categorie) };
    expect(categorieDelProcesso(processo)).toEqual(categorie);
  });

  it("somma le persone di una risorsa con quantità", () => {
    const processo = processoDemo();
    processo.risorse = [{ ...processo.risorse[0], quantita: 3 }];
    const [membro] = processoToTeam(processo).members;
    expect(membro.costoMensile).toBe(processo.risorse[0].costo_mensile * 3);
    expect(membro.oreSettimanali).toBe(processo.risorse[0].ore_settimanali * 3);
  });

  it("rifiuta un processo che non ha la forma del supporto", () => {
    const processo = processoDemo();
    processo.collegamenti = processo.collegamenti.slice(1);
    expect(() => processoToTeam(processo)).toThrow(/non raggiungibile/);
  });

  it("ricostruisce i valori del wizard", () => {
    const processo = processoDemo();
    const categoria = processo.attivita[1];
    processo.risorse[0].attivita_ids = [];
    processo.strumenti = [
      {
        id: crypto.randomUUID(),
        nome: "Chatbot",
        costo_mensile: 300,
        effetti: [
          { categoriaId: categoria.id, deflessionePct: 40, riduzioneTempoPct: 5 },
        ],
      },
    ];

    const valori = processoToValori(processo);
    expect(valori.categorie).toHaveLength(3);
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
    const processo = processoDemo();
    const passo = (modifica: Partial<ProcessoSupporto>) =>
      primoPassoDaCompilare(processoToValori({ ...processo, ...modifica }));

    expect(passo({ risorse: [] })).toBe(0);
    expect(passo({ attivita: [], collegamenti: [] })).toBe(1);
    expect(passo({})).toBe(2);
  });

  it("torna alle categorie se una è rimasta senza persone", () => {
    const processo = processoDemo();
    for (const risorsa of processo.risorse) risorsa.attivita_ids.pop();
    expect(primoPassoDaCompilare(processoToValori(processo))).toBe(1);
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
