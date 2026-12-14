const intero = new Intl.NumberFormat("it-IT", {
  maximumFractionDigits: 0,
  useGrouping: "always",
});
const decimale = new Intl.NumberFormat("it-IT", {
  maximumFractionDigits: 1,
  useGrouping: "always",
});
const euro = new Intl.NumberFormat("it-IT", {
  style: "currency",
  currency: "EUR",
  useGrouping: "always",
});

export const formatoIntero = (n: number) => intero.format(n);
export const formatoOre = (ore: number) => `${decimale.format(ore)} h`;
export const formatoPercentuale = (pct: number) => `${decimale.format(pct)}%`;
export const formatoEuro = (importo: number) => euro.format(importo);

/** Minuti sotto l'ora, altrimenti ore. */
export const formatoAttesa = (minuti: number) =>
  minuti < 60 ? `${decimale.format(minuti)} min` : formatoOre(minuti / 60);

export const formatoDecimale = (n: number) => decimale.format(n);

const euroBreve = new Intl.NumberFormat("it-IT", {
  style: "currency",
  currency: "EUR",
  useGrouping: "always",
  trailingZeroDisplay: "stripIfInteger",
});
/** "300 €", ma "299,90 €": senza decimali inutili nelle frasi. */
export const formatoEuroBreve = (importo: number) => euroBreve.format(importo);

const data = new Intl.DateTimeFormat("it-IT", {
  dateStyle: "long",
  timeZone: "Europe/Rome",
});
export const formatoData = (iso: string) => data.format(new Date(iso));
