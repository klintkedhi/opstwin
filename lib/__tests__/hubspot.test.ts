import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  creaTrattativa,
  inDemoPrenotata,
  salvaContatto,
  trovaOCreaAzienda,
} from "@/lib/hubspot";

type Finta = [stato: number, corpo?: unknown];
const chiamate: { metodo: string; url: string; corpo: unknown }[] = [];

/** Risponde in ordine alle chiamate a HubSpot. */
function rispondi(...risposte: Finta[]) {
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    chiamate.push({
      metodo: init.method!,
      url: url.replace("https://api.hubapi.com", ""),
      corpo: init.body ? JSON.parse(init.body as string) : undefined,
    });
    const [stato, corpo] = risposte.shift()!;
    return new Response(corpo === undefined ? null : JSON.stringify(corpo), {
      status: stato,
    });
  });
}

const PIPELINE = {
  results: [
    { id: "altra", stages: [{ id: "1", label: "Nuova" }] },
    {
      id: "default",
      stages: [
        { id: "11", label: " demo prenotata " },
        { id: "22", label: "Prova attiva" },
      ],
    },
  ],
};

beforeEach(() => {
  chiamate.length = 0;
  vi.stubEnv("HUBSPOT_ACCESS_TOKEN", "segreto");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("salvaContatto", () => {
  const DATI = { email: "a+b@rossi.it", nome: "Anna De Rossi", leadScore: 0 };

  it("aggiorna il contatto che esiste già", async () => {
    rispondi([200, { id: "7" }]);
    expect(
      await salvaContatto({
        ...DATI,
        uso: { onboardingCompletato: false, scenariCreati: 0, ultimoAccesso: "2026-12-14" },
      }),
    ).toBe("7");
    expect(chiamate).toEqual([
      {
        metodo: "PATCH",
        url: "/crm/v3/objects/contacts/a%2Bb%40rossi.it?idProperty=email",
        corpo: {
          properties: {
            firstname: "Anna",
            lastname: "De Rossi",
            opstwin_lead_score: "0",
            opstwin_onboarding_completato: "false",
            opstwin_scenari_creati: "0",
            opstwin_ultimo_accesso: "2026-12-14",
          },
        },
      },
    ]);
  });

  it("lo crea se manca", async () => {
    rispondi([404], [201, { id: "8" }]);
    expect(await salvaContatto(DATI)).toBe("8");
    expect(chiamate[1]).toMatchObject({
      metodo: "POST",
      corpo: { properties: { email: "a+b@rossi.it" } },
    });
  });

  it("lo aggiorna se qualcuno lo crea nel frattempo", async () => {
    rispondi([404], [409], [200, { id: "9" }]);
    expect(await salvaContatto(DATI)).toBe("9");
  });

  it("l'errore dice quale proprietà manca, senza dati personali né token", async () => {
    rispondi([
      400,
      { message: "a+b@rossi.it: Property opstwin_lead_score does not exist" },
    ]);
    const errore = await salvaContatto(DATI).catch((e: Error) => e.message);
    expect(errore).toBe("HubSpot ha risposto 400 (proprietà: opstwin_lead_score)");
  });

  it("un problema di rete diventa un errore leggibile", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new Error("segreto a+b@rossi.it");
    });
    await expect(salvaContatto(DATI)).rejects.toThrow(/^HubSpot non risponde$/);
  });
});

describe("trovaOCreaAzienda", () => {
  it("cerca per dominio e non crea doppioni", async () => {
    rispondi([200, { results: [{ id: "5" }] }]);
    expect(await trovaOCreaAzienda({ nome: "Rossi", dominio: "rossi.it" })).toBe("5");
    expect(JSON.stringify(chiamate[0].corpo)).toContain('"domain"');
  });

  it("senza dominio cerca per nome, poi crea", async () => {
    rispondi([200, { results: [] }], [201, { id: "6" }]);
    expect(
      await trovaOCreaAzienda({ nome: "Rossi", dominio: null, numeroDipendenti: 40 }),
    ).toBe("6");
    expect(chiamate[1].corpo).toEqual({
      properties: { name: "Rossi", numberofemployees: "40" },
    });
  });
});

describe("trattative", () => {
  it("trova la fase per nome e collega contatto e azienda", async () => {
    rispondi([200, PIPELINE], [201, { id: "3" }]);
    await creaTrattativa({ nome: "Rossi", fase: "prova", contatto: "7", azienda: "5" });
    expect(chiamate[1].corpo).toMatchObject({
      properties: { pipeline: "default", dealstage: "22" },
      associations: [
        { to: { id: "7" }, types: [{ associationTypeId: 3 }] },
        { to: { id: "5" }, types: [{ associationTypeId: 341 }] },
      ],
    });
  });

  it("dice quale fase manca", async () => {
    rispondi([200, { results: [] }]);
    await expect(
      creaTrattativa({ nome: "Rossi", fase: "demo", contatto: "7", azienda: "5" }),
    ).rejects.toThrow('In HubSpot manca la fase "Demo prenotata"');
  });

  it("riconosce una trattativa ferma in demo, avanzata o eliminata", async () => {
    rispondi([200, { id: "3", properties: { dealstage: "11" } }], [200, PIPELINE]);
    expect(await inDemoPrenotata("3")).toBe(true);
    rispondi([200, { id: "3", properties: { dealstage: "99" } }], [200, PIPELINE]);
    expect(await inDemoPrenotata("3")).toBe(false);
    rispondi([404]);
    expect(await inDemoPrenotata("3")).toBe(false);
  });
});
