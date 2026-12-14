import { Trophy, TriangleAlert } from "lucide-react";

import { Differenza } from "@/components/differenza";
import { GraficoConfronto } from "@/components/grafici";
import { coloreUtilizzo } from "@/components/stato-utilizzo";
import type { Comparison, KpiKey } from "@/lib/engine";
import { formatoDecimale, formatoOre } from "@/lib/formato";
import { conSegno, KPI, testoValore } from "@/lib/indicatori";

/** Dice qual è lo scenario migliore e perché, oppure che non ce n'è uno. */
export function EsitoConfronto({ confronto }: { confronto: Comparison }) {
  const { migliore, scenari } = confronto;
  if (migliore === null) {
    return (
      <p className="flex gap-3 rounded-xl bg-red-50 p-4 text-red-800 print:border print:border-red-800">
        <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
        <span>
          <strong className="font-semibold">
            Nessuno di questi scenari rispetta lo SLA.
          </strong>{" "}
          Prova ad aggiungere persone o a ridurre il carico.
        </span>
      </p>
    );
  }
  return (
    <p className="flex gap-3 rounded-xl bg-green-50 p-4 text-green-900 print:border print:border-green-800">
      <Trophy aria-hidden className="mt-0.5 size-5 shrink-0" />
      <span className="min-w-0 break-words">
        <strong className="font-semibold">
          Scenario migliore: {scenari[migliore].nome}.
        </strong>{" "}
        Rispetta lo SLA e ha il costo mensile più basso tra quelli confrontati.
      </span>
    </p>
  );
}

const CELLA = "border-b px-3 py-2.5 text-right align-top";

/** Oggi e gli scenari affiancati, un indicatore per riga. */
export function TabellaConfronto({ confronto }: { confronto: Comparison }) {
  const { baseline, scenari, migliore } = confronto;
  const evidenzia = (i: number) =>
    i === migliore ? "bg-green-50 print:bg-green-50" : "";

  return (
    <div className="overflow-x-auto print:overflow-visible">
      <table className="w-full min-w-[40rem] table-fixed border-collapse text-sm tabular-nums print:min-w-0 print:text-xs">
        <thead>
          <tr>
            <th scope="col" className="w-[22%] border-b py-2.5 pr-3 text-left font-normal text-muted-foreground">
              Al mese
            </th>
            <th scope="col" className={`${CELLA} align-bottom font-medium`}>
              Oggi
            </th>
            {scenari.map(({ nome }, i) => (
              <th
                key={i}
                scope="col"
                className={`${CELLA} align-bottom font-medium break-words ${evidenzia(i)}`}
              >
                {i === migliore && (
                  <span className="block text-xs font-semibold text-green-800">
                    Migliore
                  </span>
                )}
                {nome}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {baseline.indicatori.map(({ chiave, baseline: oggi }, riga) => (
            <tr key={chiave}>
              <th scope="row" className="border-b py-2.5 pr-3 text-left align-top font-normal">
                {KPI[chiave].nome}
              </th>
              <td className={CELLA}>
                <span
                  className={
                    chiave === "utilizzoPct"
                      ? `font-medium ${coloreUtilizzo(baseline.statoUtilizzo)}`
                      : "font-medium"
                  }
                >
                  {testoValore(chiave, oggi)}
                </span>
              </td>
              {scenari.map(({ indicatori, statoUtilizzo }, i) => (
                <td key={i} className={`${CELLA} ${evidenzia(i)}`}>
                  <span
                    className={`block font-medium ${chiave === "utilizzoPct" ? coloreUtilizzo(statoUtilizzo) : ""}`}
                  >
                    {testoValore(chiave, indicatori[riga].scenario)}
                  </span>
                  <span className="block text-xs">
                    <Differenza confronto={indicatori[riga]} />
                  </span>
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row" className="border-b py-2.5 pr-3 text-left align-top font-normal">
              Ore liberate (+) o perse (−)
            </th>
            <td className={CELLA}>0 h</td>
            {scenari.map(({ oreLiberate }, i) => (
              <td key={i} className={`${CELLA} font-medium ${evidenzia(i)}`}>
                {oreLiberate === 0 ? "0 h" : conSegno(oreLiberate, formatoOre)}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className="border-b py-2.5 pr-3 text-left align-top font-normal">
              Pari a persone a tempo pieno
            </th>
            <td className={CELLA}>0</td>
            {scenari.map(({ personeEquivalenti }, i) => (
              <td key={i} className={`${CELLA} font-medium ${evidenzia(i)}`}>
                {personeEquivalenti === 0
                  ? "0"
                  : conSegno(personeEquivalenti, formatoDecimale)}
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row" className="border-b py-2.5 pr-3 text-left align-top font-normal">
              SLA rispettato
            </th>
            {[baseline, ...scenari].map(({ rispettaSla }, i) => (
              <td
                key={i}
                className={`${CELLA} font-medium ${evidenzia(i - 1)} ${rispettaSla ? "text-green-700" : "text-red-700"}`}
              >
                {rispettaSla ? "Sì" : "No"}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

const GRAFICI: readonly { chiave: KpiKey; unita: "percentuale" | "euro" }[] = [
  { chiave: "utilizzoPct", unita: "percentuale" },
  { chiave: "costoTotale", unita: "euro" },
];

/** Due grafici separati: percentuali ed euro non stanno sulla stessa scala. */
export function GraficiConfronto({ confronto }: { confronto: Comparison }) {
  const colonne = [confronto.baseline, ...confronto.scenari];
  return (
    <div className="grid gap-8 md:grid-cols-2 print:grid-cols-2 print:gap-4">
      {GRAFICI.map(({ chiave, unita }) => (
        <figure key={chiave} className="min-w-0 break-inside-avoid">
          <figcaption className="mb-2 text-sm font-medium">
            {KPI[chiave].nome}
          </figcaption>
          <GraficoConfronto
            nome={KPI[chiave].nome}
            unita={unita}
            dati={colonne.map(({ nome, indicatori }, i) => ({
              id: String(i),
              nome,
              oggi: i === 0,
              // Senza capacità l'utilizzo non esiste: nessuna barra.
              valore: indicatori.find((k) => k.chiave === chiave)?.scenario ?? 0,
            }))}
          />
        </figure>
      ))}
    </div>
  );
}

export function FrasiConfronto({ confronto }: { confronto: Comparison }) {
  return (
    <dl className="grid gap-4">
      {confronto.scenari.map(({ nome, frase }, i) => (
        <div key={i} className="break-inside-avoid">
          <dt className="text-sm break-words text-muted-foreground">{nome}</dt>
          <dd className="mt-0.5 break-words">{frase}</dd>
        </div>
      ))}
    </dl>
  );
}
