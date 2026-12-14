import { Differenza } from "@/components/differenza";
import { coloreUtilizzo, StatoUtilizzo } from "@/components/stato-utilizzo";
import { formatoEuro, formatoOre } from "@/lib/formato";
import {
  conSegno,
  frasePuntoCritico,
  KPI,
  senzaCostoTotale,
  testoValore,
} from "@/lib/indicatori";
import type { valutaScenario } from "@/lib/scenari/valuta";

const formatoPersone = new Intl.NumberFormat("it-IT", {
  maximumFractionDigits: 2,
});

/** Indicatori dello scenario accanto a quelli di oggi. */
export function RisultatiScenario({
  valutazione: { confronto, impatto, risultati, scoperte, puntoCritico },
}: {
  valutazione: ReturnType<typeof valutaScenario>;
}) {
  const { oreLiberate, personeEquivalenti, differenzaCosto } = impatto;

  return (
    <section aria-label="Risultati dello scenario" className="grid gap-4">
      <dl className="grid gap-px overflow-hidden rounded-xl bg-border ring-1 ring-border sm:grid-cols-2">
        {senzaCostoTotale(confronto).map((c) => (
          <div key={c.chiave} className="bg-card p-4">
            <dt className="text-sm text-muted-foreground">{KPI[c.chiave].nome}</dt>
            <dd>
              <p
                className={`text-2xl font-semibold tabular-nums ${
                  c.chiave === "utilizzoPct"
                    ? coloreUtilizzo(risultati.statoUtilizzo)
                    : ""
                }`}
              >
                {testoValore(c.chiave, c.scenario)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                Oggi {testoValore(c.chiave, c.baseline)}
              </p>
              <p className="text-sm tabular-nums">
                <Differenza confronto={c} />
              </p>
              {c.chiave === "utilizzoPct" && (
                <p className="mt-1 text-sm">
                  <StatoUtilizzo stato={risultati.statoUtilizzo} />
                </p>
              )}
            </dd>
          </div>
        ))}
      </dl>

      <dl className="grid gap-2 text-sm">
        <div className="flex flex-wrap justify-between gap-x-4">
          <dt className="text-muted-foreground">
            {oreLiberate < 0 ? "Ore di lavoro in più" : "Ore di lavoro liberate"}
          </dt>
          <dd className="tabular-nums">
            {formatoOre(Math.abs(oreLiberate))} al mese
            {oreLiberate !== 0 &&
              `, pari a ${formatoPersone.format(Math.abs(personeEquivalenti))} persone a tempo pieno`}
          </dd>
        </div>
        <div className="flex flex-wrap justify-between gap-x-4">
          <dt className="text-muted-foreground">Costo totale al mese</dt>
          <dd className="tabular-nums">
            {formatoEuro(risultati.costoTotale)}
            {differenzaCosto !== 0 &&
              ` (${conSegno(differenzaCosto, formatoEuro)})`}
          </dd>
        </div>
      </dl>

      {scoperte.length > 0 && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">
          Nessuno può gestire {scoperte.map(({ nome }) => `"${nome}"`).join(", ")}.
          Attesa e SLA qui sopra valgono per il team intero e non ne tengono
          conto.
        </p>
      )}

      <div className="rounded-xl bg-muted p-4">
        <h2 className="text-sm text-muted-foreground">Punto critico</h2>
        <p className="mt-1 font-medium">{frasePuntoCritico(puntoCritico)}</p>
      </div>
    </section>
  );
}
