import { describe, expect, it } from "vitest";

import {
  ErroreModello,
  applicaModifiche,
  calcolaVisite,
  valutaProcesso,
  type Processo,
} from "../index";

import { attivita, inFila, persona } from "./processo-helpers";

/** a → b; b → c 60% / d 40%; c e d chiudono. */
function diramato(): Processo {
  return inFila({
    attivita: [attivita("a", 10, { iniziale: true }), attivita("b"), attivita("c"), attivita("d")],
    collegamenti: [
      { da: "a", a: "b", probabilita: 1 },
      { da: "b", a: "c", probabilita: 0.6 },
      { da: "b", a: "d", probabilita: 0.4 },
    ],
    risorse: [persona("r1", ["a", "b"]), persona("r2")],
    strumenti: [
      { id: "s", nome: "S", costoMensile: 50, effetti: [{ attivitaId: "b", automazionePct: 10, riduzioneTempoPct: 0 }] },
    ],
    volumeMensile: 100,
  });
}

const visite = (p: Processo) => Object.fromEntries(calcolaVisite(p));

describe("eliminare un'attività", () => {
  it("i collegamenti entranti passano alle attività seguenti", () => {
    const p = applicaModifiche(diramato(), [{ tipo: "elimina_attivita", attivitaId: "b" }]);
    expect(p.attivita.map(({ id }) => id)).toEqual(["a", "c", "d"]);
    expect(p.collegamenti).toEqual([
      { da: "a", a: "c", probabilita: 0.6 },
      { da: "a", a: "d", probabilita: 0.4 },
    ]);
    expect(p.risorse[0].attivitaIds).toEqual(["a"]);
    expect(p.strumenti[0].effetti).toEqual([]);
  });

  it("un ritorno su sé stessa sparisce e le uscite si riproporzionano", () => {
    const p = inFila({
      attivita: [attivita("a", 10, { iniziale: true }), attivita("b"), attivita("c")],
      collegamenti: [
        { da: "a", a: "b", probabilita: 1 },
        { da: "b", a: "b", probabilita: 0.5 },
        { da: "b", a: "c", probabilita: 0.5 },
      ],
    });
    const senzaB = applicaModifiche(p, [{ tipo: "elimina_attivita", attivitaId: "b" }]);
    expect(senzaB.collegamenti).toEqual([{ da: "a", a: "c", probabilita: 1 }]);
  });

  it("un'attività finale eliminata fa chiudere il processo prima", () => {
    const p = inFila({
      attivita: [attivita("a", 10, { iniziale: true }), attivita("b"), attivita("c")],
      collegamenti: [
        { da: "a", a: "b", probabilita: 0.5 },
        { da: "a", a: "c", probabilita: 0.5 },
      ],
    });
    const senzaB = applicaModifiche(p, [{ tipo: "elimina_attivita", attivitaId: "b" }]);
    expect(senzaB.collegamenti).toEqual([
      { da: "a", a: null, probabilita: 0.5 },
      { da: "a", a: "c", probabilita: 0.5 },
    ]);
  });

  it("i collegamenti che finiscono nello stesso punto si sommano", () => {
    // a → b 50% / c 50%; b → c: senza b, a → c al 100%.
    const p = inFila({
      attivita: [attivita("a", 10, { iniziale: true }), attivita("b"), attivita("c")],
      collegamenti: [
        { da: "a", a: "b", probabilita: 0.5 },
        { da: "a", a: "c", probabilita: 0.5 },
        { da: "b", a: "c", probabilita: 1 },
      ],
    });
    const senzaB = applicaModifiche(p, [{ tipo: "elimina_attivita", attivitaId: "b" }]);
    expect(senzaB.collegamenti).toEqual([{ da: "a", a: "c", probabilita: 1 }]);
  });

  it("l'attività iniziale passa il ruolo all'unica seguente", () => {
    const p = applicaModifiche(inFila(), [{ tipo: "elimina_attivita", attivitaId: "a" }]);
    expect(p.attivita).toEqual([{ ...attivita("b"), iniziale: true }]);
    expect(visite(p)).toEqual({ b: 1 });
  });

  it("l'attività iniziale che si dirama non si elimina", () => {
    const p = inFila({
      attivita: [attivita("a", 10, { iniziale: true }), attivita("b"), attivita("c")],
      collegamenti: [
        { da: "a", a: "b", probabilita: 0.5 },
        { da: "a", a: "c", probabilita: 0.5 },
      ],
    });
    expect(() => applicaModifiche(p, [{ tipo: "elimina_attivita", attivitaId: "a" }])).toThrow(/iniziale/);
  });

  it("eliminare un passaggio riduce carico e attraversamento", () => {
    const prima = valutaProcesso(diramato());
    const dopo = valutaProcesso(applicaModifiche(diramato(), [{ tipo: "elimina_attivita", attivitaId: "b" }]));
    expect(dopo.caricoOre).toBeLessThan(prima.caricoOre);
    expect(dopo.attraversamentoMinuti!).toBeLessThan(prima.attraversamentoMinuti!);
  });
});

describe("altre modifiche", () => {
  it("cambiare le probabilità sposta le visite", () => {
    const p = applicaModifiche(diramato(), [
      {
        tipo: "cambia_probabilita",
        daAttivitaId: "b",
        uscite: [
          { a: "c", probabilita: 0.9 },
          { a: "d", probabilita: 0.1 },
        ],
      },
    ]);
    expect(visite(p).c).toBeCloseTo(0.9, 12);
  });

  it("probabilità che non sommano a 1 bloccano il calcolo", () => {
    const p = applicaModifiche(diramato(), [
      { tipo: "cambia_probabilita", daAttivitaId: "b", uscite: [{ a: "c", probabilita: 0.5 }] },
    ]);
    expect(() => valutaProcesso(p)).toThrow(ErroreModello);
  });

  it("riassegnare un'attività cambia chi la sa svolgere", () => {
    const p = applicaModifiche(diramato(), [{ tipo: "riassegna_attivita", attivitaId: "a", risorsaIds: ["r2"] }]);
    expect(p.risorse[0].attivitaIds).toEqual(["b"]);
    // r2 le sapeva svolgere tutte: le tiene tutte.
    expect(p.risorse[1].attivitaIds).toEqual(expect.arrayContaining(["a", "b", "c", "d"]));
    const solo = applicaModifiche(diramato(), [{ tipo: "riassegna_attivita", attivitaId: "c", risorsaIds: ["r1"] }]);
    expect(solo.risorse[1].attivitaIds).toEqual(["a", "b", "d"]);
  });

  it("automatizzare un'attività toglie le sue ore e aggiunge il costo", () => {
    const prima = valutaProcesso(diramato());
    const r = valutaProcesso(
      applicaModifiche(diramato(), [
        { tipo: "automatizza_attivita", attivitaId: "c", strumentoId: "bot", nome: "Bot", costoMensile: 400 },
      ]),
    );
    expect(r.perAttivita[2].ore).toBe(0);
    expect(r.perAttivita[2].passaggiAutomatici).toBeCloseTo(60, 9);
    expect(r.costoTotale).toBe(prima.costoTotale + 400);
  });

  it("persone, quantità, ore, volumi e tempi", () => {
    const p = applicaModifiche(diramato(), [
      { tipo: "aggiungi_risorsa", risorsa: persona("r3", ["c"]) },
      { tipo: "rimuovi_risorsa", risorsaId: "r1" },
      { tipo: "cambia_quantita", risorsaId: "r2", quantita: 3 },
      { tipo: "cambia_ore", risorsaId: "r2", oreSettimanali: 20 },
      { tipo: "crescita_volumi", percentuale: -25 },
      { tipo: "cambia_tempo", attivitaId: "d", tempoMinuti: 4 },
    ]);
    expect(p.risorse.map(({ id }) => id)).toEqual(["r2", "r3"]);
    expect(p.risorse[0]).toMatchObject({ quantita: 3, oreSettimanali: 20 });
    expect(p.volumeMensile).toBe(75);
    expect(p.attivita[3].tempoMinuti).toBe(4);
  });

  it("non modifica la baseline", () => {
    const base = diramato();
    const copia = structuredClone(base);
    applicaModifiche(base, [
      { tipo: "elimina_attivita", attivitaId: "b" },
      { tipo: "riassegna_attivita", attivitaId: "a", risorsaIds: ["r2"] },
    ]);
    expect(base).toEqual(copia);
  });

  it("rifiuta id sconosciuti, duplicati e valori non validi", () => {
    const base = diramato();
    expect(() => applicaModifiche(base, [{ tipo: "rimuovi_risorsa", risorsaId: "x" }])).toThrow(/non trovato/);
    expect(() => applicaModifiche(base, [{ tipo: "aggiungi_risorsa", risorsa: persona("r1") }])).toThrow(/già presente/);
    expect(() => applicaModifiche(base, [{ tipo: "aggiungi_risorsa", risorsa: persona("r9", ["x"]) }])).toThrow(/non trovato/);
    expect(() => applicaModifiche(base, [{ tipo: "cambia_quantita", risorsaId: "r1", quantita: 0 }])).toThrow(RangeError);
    expect(() => applicaModifiche(base, [{ tipo: "crescita_volumi", percentuale: -101 }])).toThrow(RangeError);
    expect(() =>
      applicaModifiche(base, [{ tipo: "cambia_probabilita", daAttivitaId: "b", uscite: [{ a: "x", probabilita: 1 }] }]),
    ).toThrow(/non trovato/);
  });
});
