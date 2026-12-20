import { describe, expect, it } from "vitest";

import {
  ErroreModello,
  avvisiStruttura,
  calcolaVisite,
  verificaStruttura,
  type Collegamento,
  type Processo,
} from "../index";

import { attivita, inFila } from "./processo-helpers";

function con(collegamenti: Collegamento[], ids = ["a", "b", "c"]): Processo {
  return inFila({
    attivita: ids.map((id, i) => attivita(id, 10, { iniziale: i === 0 })),
    collegamenti,
  });
}

const visite = (p: Processo) => Object.fromEntries(calcolaVisite(p));

describe("visite per attività", () => {
  it("in fila ogni attività si visita una volta", () => {
    expect(visite(inFila())).toEqual({ a: 1, b: 1 });
  });

  it("una diramazione divide le unità", () => {
    const v = visite(
      con([
        { da: "a", a: "b", probabilita: 0.3 },
        { da: "a", a: "c", probabilita: 0.7 },
      ]),
    );
    expect(v.a).toBe(1);
    expect(v.b).toBeCloseTo(0.3, 12);
    expect(v.c).toBeCloseTo(0.7, 12);
  });

  it("un ritorno indietro aumenta le visite", () => {
    // v_a = 1 + 0,25 v_b e v_b = v_a, quindi v_a = v_b = 4/3.
    const v = visite(
      con(
        [
          { da: "a", a: "b", probabilita: 1 },
          { da: "b", a: "a", probabilita: 0.25 },
          { da: "b", a: null, probabilita: 0.75 },
        ],
        ["a", "b"],
      ),
    );
    expect(v.a).toBeCloseTo(4 / 3, 12);
    expect(v.b).toBeCloseTo(4 / 3, 12);
  });

  it("un'attività che ripete sé stessa al 50% si visita due volte", () => {
    const v = visite(
      con(
        [
          { da: "a", a: "a", probabilita: 0.5 },
          { da: "a", a: null, probabilita: 0.5 },
        ],
        ["a"],
      ),
    );
    expect(v.a).toBeCloseTo(2, 12);
  });

  it("un'attività senza uscite chiude il processo", () => {
    const v = visite(con([{ da: "a", a: "b", probabilita: 1 }], ["a", "b"]));
    expect(v).toEqual({ a: 1, b: 1 });
  });

  it("un'attività irraggiungibile ha zero visite ed è segnalata", () => {
    const p = con([{ da: "a", a: "b", probabilita: 1 }]);
    expect(visite(p).c).toBe(0);
    expect(avvisiStruttura(p)).toContainEqual({ tipo: "attivita_irraggiungibile", attivitaId: "c" });
  });

  it("rete con ritorni annidati: confronto con la soluzione esatta", () => {
    // a → b; b → c 0,8 / a 0,2; c → fine 0,9 / b 0,1.
    // v_a = 1 + 0,2 v_b; v_b = v_a + 0,1 v_c; v_c = 0,8 v_b.
    // v_b = v_a + 0,08 v_b → v_b = v_a / 0,92; v_a = 1 + 0,2 v_a / 0,92.
    const p = con([
      { da: "a", a: "b", probabilita: 1 },
      { da: "b", a: "c", probabilita: 0.8 },
      { da: "b", a: "a", probabilita: 0.2 },
      { da: "c", a: null, probabilita: 0.9 },
      { da: "c", a: "b", probabilita: 0.1 },
    ]);
    const va = 1 / (1 - 0.2 / 0.92);
    const v = visite(p);
    expect(v.a).toBeCloseTo(va, 12);
    expect(v.b).toBeCloseTo(va / 0.92, 12);
    expect(v.c).toBeCloseTo((0.8 * va) / 0.92, 12);
  });
});

describe("errori di struttura", () => {
  const errori = (p: Processo) => verificaStruttura(p).map(({ tipo }) => tipo);

  it("serve una sola attività iniziale", () => {
    expect(errori(inFila({ attivita: [attivita("a"), attivita("b")] }))).toContain(
      "nessuna_attivita_iniziale",
    );
    expect(
      errori(inFila({ attivita: [attivita("a", 1, { iniziale: true }), attivita("b", 1, { iniziale: true })] })),
    ).toContain("piu_attivita_iniziali");
  });

  it("rifiuta id duplicati e collegamenti sconosciuti o doppi", () => {
    expect(errori(inFila({ attivita: [attivita("a", 1, { iniziale: true }), attivita("a")] }))).toContain(
      "id_duplicato",
    );
    expect(errori(con([{ da: "a", a: "x", probabilita: 1 }]))).toEqual(["collegamento_sconosciuto"]);
    expect(
      errori(
        con([
          { da: "a", a: "b", probabilita: 0.5 },
          { da: "a", a: "b", probabilita: 0.5 },
        ]),
      ),
    ).toEqual(["collegamento_duplicato"]);
  });

  it("le probabilità sono tra 0 e 1 e in uscita sommano a 1", () => {
    expect(errori(con([{ da: "a", a: "b", probabilita: 1.2 }]))).toContain("probabilita_non_valida");
    expect(errori(con([{ da: "a", a: "b", probabilita: Number.NaN }]))).toContain(
      "probabilita_non_valida",
    );
    expect(
      errori(
        con([
          { da: "a", a: "b", probabilita: 0.5 },
          { da: "a", a: "c", probabilita: 0.4 },
        ]),
      ),
    ).toEqual(["probabilita_non_sommano"]);
  });

  it("segnala le attività da cui non si arriva alla fine", () => {
    const p = con([
      { da: "a", a: "b", probabilita: 0.5 },
      { da: "a", a: null, probabilita: 0.5 },
      { da: "b", a: "c", probabilita: 1 },
      { da: "c", a: "b", probabilita: 1 },
    ]);
    expect(verificaStruttura(p)).toEqual([{ tipo: "ciclo_senza_uscita", attivitaIds: expect.arrayContaining(["b", "c"]) }]);
    expect(() => calcolaVisite(p)).toThrow(ErroreModello);
  });

  it("un ciclo irraggiungibile non blocca il calcolo", () => {
    const p = con([
      { da: "a", a: null, probabilita: 1 },
      { da: "b", a: "c", probabilita: 1 },
      { da: "c", a: "b", probabilita: 1 },
    ]);
    expect(verificaStruttura(p)).toEqual([]);
    expect(visite(p)).toEqual({ a: 1, b: 0, c: 0 });
  });

  it("segnala competenze ed effetti su attività che non esistono", () => {
    const p = inFila();
    p.risorse = [{ ...p.risorse[0], attivitaIds: ["a", "x"] }];
    p.strumenti = [
      { id: "s", nome: "S", costoMensile: 0, effetti: [{ attivitaId: "y", automazionePct: 10, riduzioneTempoPct: 0 }] },
    ];
    expect(avvisiStruttura(p)).toEqual([
      { tipo: "competenza_sconosciuta", risorsaId: "ra", attivitaId: "x" },
      { tipo: "effetto_sconosciuto", strumentoId: "s", attivitaId: "y" },
    ]);
  });
});
