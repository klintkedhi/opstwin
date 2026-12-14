import { describe, expect, it } from "vitest";

import { richiestaDemoSchema } from "../schema";

const VALIDA = {
  nome: " Anna Rossi ",
  email: " Anna@Rossi.IT ",
  azienda: "Rossi Srl",
  ruolo: "coo",
  numero_dipendenti: "40",
  team_supporto: "5",
  privacy: "on",
};

describe("richiestaDemoSchema", () => {
  it("normalizza i dati validi", () => {
    expect(richiestaDemoSchema.parse(VALIDA)).toMatchObject({
      nome: "Anna Rossi",
      email: "anna@rossi.it",
      numero_dipendenti: 40,
      team_supporto: 5,
    });
  });

  it.each([
    ["nome", "  "],
    ["email", "anna"],
    ["azienda", ""],
    ["ruolo", "re"],
    ["numero_dipendenti", "0"],
    ["numero_dipendenti", "9999999"],
    ["team_supporto", "2,5"],
    ["privacy", ""],
  ])("rifiuta %s = %j", (campo, valore) => {
    const esito = richiestaDemoSchema.safeParse({ ...VALIDA, [campo]: valore });
    expect(esito.error?.issues.map(({ path }) => path[0])).toEqual([campo]);
  });
});
