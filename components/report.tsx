import {
  EsitoConfronto,
  FrasiConfronto,
  GraficiConfronto,
  TabellaConfronto,
} from "@/components/confronto";
import { coloreUtilizzo } from "@/components/stato-utilizzo";
import { formatoData, formatoOre, formatoPercentuale } from "@/lib/formato";
import { KPI, testoValore } from "@/lib/indicatori";
import type { Report } from "@/lib/report/dati";

function Sezione({
  titolo,
  className = "",
  children,
}: {
  titolo: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`mt-8 print:mt-5 ${className}`}>
      <h2 className="mb-3 text-lg font-semibold tracking-tight break-after-avoid print:mb-2 print:text-base">
        {titolo}
      </h2>
      {children}
    </section>
  );
}

/**
 * Fotografia di un confronto, a schermo e su carta. La larghezza è quella utile
 * di un A4 (182 mm): i grafici non cambiano misura quando si stampa.
 */
export function VistaReport({ titolo, contenuto, creatoIl }: Report) {
  const { azienda, sla, confronto } = contenuto;
  const { baseline } = confronto;

  return (
    <article className="mx-auto w-full max-w-[182mm] [print-color-adjust:exact]">
      <header className="border-b-2 border-foreground pb-4 print:pb-3">
        <div className="flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm">
          <p className="font-semibold break-words">{azienda}</p>
          <p className="text-muted-foreground">{formatoData(creatoIl)}</p>
        </div>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight break-words print:mt-2 print:text-2xl">
          {titolo}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Supporto clienti · Obiettivo: {formatoPercentuale(sla.percentuale)} dei
          ticket entro {formatoOre(sla.ore)}
        </p>
      </header>

      <div className="mt-6 print:mt-4">
        <EsitoConfronto confronto={confronto} />
      </div>

      <Sezione titolo="Situazione attuale" className="break-inside-avoid">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4 print:grid-cols-4 print:gap-y-2">
          {baseline.indicatori.map(({ chiave, baseline: oggi }) => (
            <div key={chiave}>
              <dt className="text-xs text-muted-foreground">{KPI[chiave].nome}</dt>
              <dd
                className={`text-lg font-semibold tabular-nums print:text-base ${
                  chiave === "utilizzoPct"
                    ? coloreUtilizzo(baseline.statoUtilizzo)
                    : ""
                }`}
              >
                {testoValore(chiave, oggi)}
              </dd>
            </div>
          ))}
        </dl>
      </Sezione>

      <Sezione titolo="In sintesi">
        <FrasiConfronto confronto={confronto} />
      </Sezione>

      <Sezione titolo="Utilizzo e costo" className="break-inside-avoid">
        <GraficiConfronto confronto={confronto} />
      </Sezione>

      <Sezione titolo="Scenari a confronto" className="break-inside-avoid">
        <TabellaConfronto confronto={confronto} />
      </Sezione>

      <footer className="mt-8 border-t pt-3 text-xs text-muted-foreground print:mt-4">
        Stime calcolate con OpsTwin sui dati inseriti dall&apos;azienda. Utilizzo e
        attese sono medie mensili.
      </footer>
    </article>
  );
}
