import type {
  CategorieDati,
  CoperturaDati,
  StrumentiDati,
  TeamDati,
} from "./schema";

const PERSONE = ["Giulia", "Marco", "Sara", "Luca", "Elena"];

/** true se sono le persone dell'azienda di esempio. */
export function sonoPersoneDemo(nomi: readonly string[]): boolean {
  return nomi.length === PERSONE.length && PERSONE.every((n) => nomi.includes(n));
}

/** Azienda di esempio: 5 persone, 2.000 ticket al mese in 3 categorie. */
export function creaDatiDemo(): {
  team: TeamDati;
  categorie: CategorieDati;
  copertura: CoperturaDati;
  strumenti: StrumentiDati;
} {
  const persone = PERSONE.map((nome) => ({
    id: crypto.randomUUID(),
    nome,
    costoMensile: 3000,
    oreSettimanali: 40,
  }));
  const personeIds = persone.map(({ id }) => id);

  return {
    team: { persone },
    categorie: {
      categorie: [
        { nome: "Domande semplici", volumeMensile: 1000, ahtMinuti: 6 },
        { nome: "Problemi tecnici", volumeMensile: 700, ahtMinuti: 18 },
        { nome: "Fatturazione", volumeMensile: 300, ahtMinuti: 14 },
      ].map((categoria) => ({
        id: crypto.randomUUID(),
        ...categoria,
        personeIds,
      })),
    },
    copertura: {
      giorni: [1, 2, 3, 4, 5],
      oraInizio: "09:00",
      oraFine: "18:00",
      slaOre: 4,
      slaPercentuale: 80,
    },
    strumenti: { strumenti: [] },
  };
}
