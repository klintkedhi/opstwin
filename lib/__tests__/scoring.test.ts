import { describe, expect, it } from "vitest";

import { dominioAziendale, leadScore } from "@/lib/scoring";

const NESSUNO = { email: "a@gmail.com" };

describe("leadScore", () => {
  it("somma tutti i criteri fino a 100", () => {
    expect(
      leadScore({ email: "a@rossi.it", numeroDipendenti: 50, teamSupporto: 5, ruolo: "coo" }),
    ).toBe(100);
  });

  it("vale zero se non c'è nessun criterio", () => {
    expect(leadScore(NESSUNO)).toBe(0);
    expect(
      leadScore({ ...NESSUNO, numeroDipendenti: null, teamSupporto: null, ruolo: null }),
    ).toBe(0);
  });

  it.each([[19, 0], [20, 30], [200, 30], [201, 0]])(
    "%i dipendenti valgono %i punti",
    (numeroDipendenti, punti) => {
      expect(leadScore({ ...NESSUNO, numeroDipendenti })).toBe(punti);
    },
  );

  it.each([[2, 0], [3, 20], [40, 20]])(
    "un team di %i persone vale %i punti",
    (teamSupporto, punti) => {
      expect(leadScore({ ...NESSUNO, teamSupporto })).toBe(punti);
    },
  );

  it.each([
    ["responsabile_supporto", 30],
    ["manager", 30],
    ["coo", 30],
    ["ceo", 30],
    ["altro", 0],
    ["inventato", 0],
  ])("il ruolo %s vale %i punti", (ruolo, punti) => {
    expect(leadScore({ ...NESSUNO, ruolo })).toBe(punti);
  });
});

describe("dominioAziendale", () => {
  it.each(["a@gmail.com", "a@LIBERO.it", "a@yahoo.co.uk", "a@proton.me", "senza-chiocciola"])(
    "%s non è aziendale",
    (email) => expect(dominioAziendale(email)).toBeNull(),
  );
  it("riconosce il dominio dell'azienda, anche se ricorda un servizio gratuito", () => {
    expect(dominioAziendale("a@Rossi.IT")).toBe("rossi.it");
    expect(dominioAziendale("a@gmail-consulting.com")).toBe("gmail-consulting.com");
    expect(dominioAziendale("a@mail.live.com")).toBe("mail.live.com");
  });
});
