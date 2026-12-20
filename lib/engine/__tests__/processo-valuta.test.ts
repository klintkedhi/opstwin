import { describe, expect, it } from "vitest";

import { ErroreModello, valutaProcesso, type RisultatiProcesso } from "../index";

import { attivita, inFila, persona } from "./processo-helpers";

function servizio(r: RisultatiProcesso, gruppo: number) {
  const s = r.perGruppo[gruppo].servizio;
  if (s.stato !== "calcolato") throw new Error("Gruppo non sostenibile");
  return s;
}

/** Costi per attività + non attribuiti = costo totale. */
function costiTornano(r: RisultatiProcesso) {
  const attribuiti = r.perAttivita.reduce((sum, a) => sum + a.costo, 0);
  expect(attribuiti + r.costoNonAttribuito).toBeCloseTo(r.costoTotale, 9);
}

describe("due code M/M/1 in fila", () => {
  const r = valutaProcesso(inFila());

  it("carichi, gruppi e utilizzi", () => {
    // 519,6 passaggi × 10 minuti = 86,6 ore per attività, metà della capacità.
    expect(r.perAttivita.map((a) => a.ore)).toEqual([expect.closeTo(86.6, 9), expect.closeTo(86.6, 9)]);
    expect(r.perGruppo).toHaveLength(2);
    expect(r.perGruppo[0]).toMatchObject({ attivitaIds: ["a"], risorsaIds: ["ra"] });
    expect(r.perGruppo[0].utilizzo).toBeCloseTo(0.5, 12);
    expect(r.perGruppo[0].agenti).toBeCloseTo(1, 12);
    expect(r.perRisorsa[1].utilizzo).toBeCloseTo(0.5, 12);
    expect(r.sostenibile).toBe(true);
  });

  it("attesa da manuale e tempo di attraversamento", () => {
    // M/M/1: P(attesa) = ρ = 0,5; Wq = ρ / (μ − λ) = 0,5 / 3 ore = 10 minuti.
    expect(servizio(r, 0).probabilitaAttesa).toBeCloseTo(0.5, 9);
    expect(servizio(r, 0).attesaMediaMinuti).toBeCloseTo(10, 9);
    expect(r.perAttivita[1].attesaMinuti).toBeCloseTo(10, 9);
    // Due passaggi da 10 di attesa + 10 di lavoro.
    expect(r.attraversamentoMinuti).toBeCloseTo(40, 9);
  });

  it("l'attesa esterna si somma al tempo di attraversamento", () => {
    const p = inFila();
    p.attivita = [p.attivita[0], { ...p.attivita[1], attesaEsternaMinuti: 30 }];
    expect(valutaProcesso(p).attraversamentoMinuti).toBeCloseTo(70, 9);
  });

  it("costi per attività e capacità non usata", () => {
    // Ogni persona usa metà del suo tempo: 1.500 € sull'attività, 1.500 € non attribuiti.
    expect(r.perAttivita.map((a) => a.costo)).toEqual([expect.closeTo(1500, 9), expect.closeTo(1500, 9)]);
    expect(r.costoNonAttribuito).toBeCloseTo(3000, 9);
    expect(r.costoPerUnita).toBeCloseTo(6000 / (3 * 173.2), 9);
    costiTornano(r);
  });

  it("obiettivo di servizio: quota presa in carico entro 15 minuti", () => {
    // 1 − ρ·e^(−(μ−λ)t) = 1 − 0,5·e^(−3 × 0,25) ≈ 76,4%.
    const atteso = (1 - 0.5 * Math.exp(-0.75)) * 100;
    const conObiettivo = valutaProcesso(inFila({ obiettivo: { ore: 0.25, percentuale: 80 } }));
    expect(conObiettivo.entroObiettivoPct).toBeCloseTo(atteso, 9);
    expect(conObiettivo.rispettaObiettivo).toBe(false);
    const piuMorbido = valutaProcesso(inFila({ obiettivo: { ore: 0.25, percentuale: 75 } }));
    expect(piuMorbido.rispettaObiettivo).toBe(true);
    expect(r.entroObiettivoPct).toBeNull();
    expect(r.rispettaObiettivo).toBe(true);
  });
});

describe("gruppi di lavoro", () => {
  it("chi sa fare entrambe le attività forma un'unica coda M/M/2", () => {
    // λ = 6/ora, μ = 6/ora, 2 persone: P(attesa) = 1/3, Wq = (1/3) / (12 − 6) ore.
    const r = valutaProcesso(inFila({ risorse: [persona("r1"), persona("r2")] }));
    expect(r.perGruppo).toHaveLength(1);
    expect(r.perGruppo[0].attivitaIds).toEqual(["a", "b"]);
    expect(servizio(r, 0).probabilitaAttesa).toBeCloseTo(1 / 3, 9);
    expect(servizio(r, 0).attesaMediaMinuti).toBeCloseTo(10 / 3, 9);
    expect(r.attraversamentoMinuti).toBeCloseTo(2 * (10 / 3 + 10), 9);
  });

  it("le competenze collegano le attività anche indirettamente", () => {
    const r = valutaProcesso(
      inFila({
        attivita: [attivita("a", 10, { iniziale: true }), attivita("b"), attivita("c")],
        collegamenti: [
          { da: "a", a: "b", probabilita: 1 },
          { da: "b", a: "c", probabilita: 1 },
        ],
        risorse: [persona("r1", ["a", "b"]), persona("r2", ["b", "c"]), persona("r3", ["c"])],
        volumeMensile: 100,
      }),
    );
    expect(r.perGruppo).toHaveLength(1);
    expect(r.perGruppo[0].risorsaIds).toEqual(["r1", "r2", "r3"]);
  });

  it("una persona sola per due attività al 100% non è sostenibile", () => {
    const r = valutaProcesso(inFila({ risorse: [persona("r1")] }));
    expect(r.perGruppo[0].servizio).toEqual({ stato: "non_sostenibile" });
    expect(r.perAttivita[0].attesaMinuti).toBeNull();
    expect(r.sostenibile).toBe(false);
    expect(r.attraversamentoMinuti).toBeNull();
    expect(r.rispettaObiettivo).toBe(false);
    expect(r.volumeMassimo).toBeCloseTo(3 * 173.2, 9);
  });

  it("una risorsa con quantità 2 vale come due persone uguali", () => {
    const due = valutaProcesso(inFila({ risorse: [persona("r1"), persona("r2")] }));
    const quantita = valutaProcesso(inFila({ risorse: [persona("r", undefined, { quantita: 2 })] }));
    expect(quantita.attraversamentoMinuti).toBeCloseTo(due.attraversamentoMinuti!, 9);
    expect(quantita.costoTotale).toBe(due.costoTotale);
    expect(quantita.perRisorsa[0].capacitaOre).toBeCloseTo(2 * 173.2, 9);
  });
});

describe("strumenti", () => {
  it("l'automazione toglie passaggi alle persone", () => {
    const r = valutaProcesso(
      inFila({
        strumenti: [
          { id: "s", nome: "S", costoMensile: 200, effetti: [{ attivitaId: "a", automazionePct: 50, riduzioneTempoPct: 0 }] },
        ],
      }),
    );
    expect(r.perAttivita[0].passaggiAutomatici).toBeCloseTo(1.5 * 173.2, 9);
    expect(r.perAttivita[0].ore).toBeCloseTo(43.3, 9);
    // Gruppo A: ρ = 0,25, Wq = 0,25 / 4,5 ore. Il passaggio automatico non attende.
    const wq = (0.25 / 4.5) * 60;
    expect(r.perAttivita[0].attesaMinuti).toBeCloseTo(wq, 9);
    expect(r.attraversamentoMinuti).toBeCloseTo(0.5 * (wq + 10) + 20, 9);
    expect(r.perAttivita[0].costo).toBeCloseTo(750 + 200, 9);
    costiTornano(r);
  });

  it("la riduzione di tempo vale per tutte le attività se non ne indica una", () => {
    const r = valutaProcesso(
      inFila({
        strumenti: [
          { id: "s", nome: "S", costoMensile: 200, effetti: [{ attivitaId: null, automazionePct: 0, riduzioneTempoPct: 50 }] },
        ],
      }),
    );
    // 5 minuti: ρ = 0,25, Wq = 0,25 / 9 ore.
    expect(r.attraversamentoMinuti).toBeCloseTo(2 * ((0.25 / 9) * 60 + 5), 9);
    expect(r.perAttivita.map((a) => a.costo - 750)).toEqual([expect.closeTo(100, 9), expect.closeTo(100, 9)]);
  });

  it("uno strumento senza effetti resta tra i costi non attribuiti", () => {
    const r = valutaProcesso(inFila({ strumenti: [{ id: "s", nome: "S", costoMensile: 99, effetti: [] }] }));
    expect(r.costoNonAttribuito).toBeCloseTo(3099, 9);
    costiTornano(r);
  });

  it("due automazioni al 60% si compongono senza superare il 100%", () => {
    const effetto = { attivitaId: "a", automazionePct: 60, riduzioneTempoPct: 0 };
    const r = valutaProcesso(
      inFila({
        strumenti: [
          { id: "s1", nome: "S1", costoMensile: 0, effetti: [effetto] },
          { id: "s2", nome: "S2", costoMensile: 0, effetti: [effetto] },
        ],
      }),
    );
    expect(r.perAttivita[0].ore).toBeCloseTo(86.6 * 0.16, 9);
  });
});

describe("collo di bottiglia e volume massimo", () => {
  it("vince il gruppo più carico", () => {
    const p = inFila();
    p.attivita = [p.attivita[0], { ...p.attivita[1], tempoMinuti: 16 }];
    const r = valutaProcesso(p);
    expect(r.colloDiBottiglia).toEqual({ tipo: "gruppo", gruppo: 1, attivitaId: "b", utilizzo: expect.closeTo(0.8, 9) });
    expect(r.volumeMassimo).toBeCloseTo((3 * 173.2) / 0.8, 9);
  });

  it("un'attività senza nessuno che la svolga viene prima di tutto", () => {
    const r = valutaProcesso(inFila({ risorse: [persona("ra", ["a"]), persona("rb", ["a"])] }));
    expect(r.colloDiBottiglia).toMatchObject({ tipo: "attivita_scoperta", attivitaId: "b" });
    expect(r.perAttivita[1]).toMatchObject({ scoperta: true, gruppo: null, attesaMinuti: null, costo: 0 });
    expect(r.avvisi).toContainEqual({ tipo: "attivita_scoperta", attivitaId: "b", ore: expect.closeTo(86.6, 9) });
    expect(r.sostenibile).toBe(false);
    expect(r.volumeMassimo).toBe(0);
    costiTornano(r);
  });

  it("senza volume non c'è carico né collo di bottiglia", () => {
    const r = valutaProcesso(inFila({ volumeMensile: 0 }));
    expect(r.caricoOre).toBe(0);
    expect(r.perGruppo).toEqual([]);
    expect(r.colloDiBottiglia).toEqual({ tipo: "nessuno" });
    expect(r.volumeMassimo).toBeNull();
    expect(r.costoPerUnita).toBeNull();
    // Senza code resta il solo tempo di lavoro.
    expect(r.attraversamentoMinuti).toBe(20);
    costiTornano(r);
  });
});

describe("ritorni indietro", () => {
  it("le rilavorazioni aumentano carico e attraversamento", () => {
    const p = inFila({
      collegamenti: [
        { da: "a", a: "b", probabilita: 1 },
        { da: "b", a: "a", probabilita: 0.25 },
        { da: "b", a: null, probabilita: 0.75 },
      ],
      volumeMensile: 2 * 173.2,
    });
    const r = valutaProcesso(p);
    // 2 unità/ora × 4/3 visite = 8/3 passaggi/ora per attività: ρ = 4/9.
    const rho = 4 / 9;
    const wq = (rho / (6 - 8 / 3)) * 60;
    expect(r.perAttivita[0].passaggiMensili).toBeCloseTo((2 * 173.2 * 4) / 3, 9);
    expect(r.perGruppo[0].utilizzo).toBeCloseTo(rho, 9);
    expect(r.attraversamentoMinuti).toBeCloseTo((4 / 3) * 2 * (wq + 10), 9);
  });
});

describe("validazione", () => {
  it("un modello non valido non si calcola", () => {
    expect(() => valutaProcesso(inFila({ collegamenti: [{ da: "a", a: "b", probabilita: 0.5 }] }))).toThrow(
      ErroreModello,
    );
  });

  it.each([
    ["volume negativo", { volumeMensile: -1 }],
    ["fattore oltre 1", { fattoreProduttivita: 1.2 }],
    ["obiettivo senza ore", { obiettivo: { ore: 0, percentuale: 80 } }],
  ])("rifiuta %s", (_, extra) => {
    expect(() => valutaProcesso(inFila(extra))).toThrow(RangeError);
  });

  it("rifiuta tempi, quantità e percentuali non validi", () => {
    expect(() => valutaProcesso(inFila({ attivita: [attivita("a", -1, { iniziale: true }), attivita("b")] }))).toThrow(RangeError);
    expect(() => valutaProcesso(inFila({ risorse: [persona("r", undefined, { quantita: 1.5 })] }))).toThrow(RangeError);
    expect(() =>
      valutaProcesso(
        inFila({
          strumenti: [{ id: "s", nome: "S", costoMensile: 0, effetti: [{ attivitaId: null, automazionePct: 120, riduzioneTempoPct: 0 }] }],
        }),
      ),
    ).toThrow(RangeError);
  });
});
