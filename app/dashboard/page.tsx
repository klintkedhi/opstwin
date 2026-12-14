import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";

import { AppHeader } from "@/components/app-header";
import { GraficoCaricoCapacita, GraficoCategorie } from "@/components/grafici";
import { coloreUtilizzo, StatoUtilizzo } from "@/components/stato-utilizzo";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { registraVisita } from "@/lib/crm/sincronizza";
import {
  compareResults,
  distributeWorkload,
  evaluateTeam,
  findCriticalPoint,
  totalTickets,
  type Distribution,
  type KpiKey,
  type Results,
  type Team,
} from "@/lib/engine";
import {
  formatoEuro,
  formatoIntero,
  formatoOre,
  formatoPercentuale,
} from "@/lib/formato";
import {
  frasePuntoCritico,
  KPI,
  senzaCostoTotale,
  testoValore,
} from "@/lib/indicatori";
import { requireTeam } from "@/lib/onboarding/dati";

export const metadata: Metadata = { title: "Situazione attuale" };

function noteKpi(
  team: Team,
  { costoTotale, servizio, statoUtilizzo }: Results,
): Partial<Record<KpiKey, React.ReactNode>> {
  const { ore, percentuale } = team.sla;
  const raggiunto = servizio.stato === "calcolato" && servizio.obiettivoRaggiunto;
  return {
    caricoOre: `al mese, per ${formatoIntero(totalTickets(team.categories))} ticket`,
    capacitaOre: "al mese, tolte riunioni, pause e formazione",
    utilizzoPct: <StatoUtilizzo stato={statoUtilizzo} />,
    attesaMediaMinuti:
      servizio.stato === "calcolato"
        ? "prima che qualcuno prenda in carico il ticket"
        : "Il carico supera la capacità del team",
    entroSlaPct: `Obiettivo ${formatoPercentuale(percentuale)} entro ${formatoOre(ore)}: ${raggiunto ? "raggiunto" : "non raggiunto"}`,
    costoPerTicket: `${formatoEuro(costoTotale)} al mese in totale`,
  };
}

function TabellaPersone({ perPersona }: Pick<Distribution, "perPersona">) {
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
        Vedi i numeri in tabella
      </summary>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left tabular-nums">
          <thead className="text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="py-2 pr-4 font-normal">Persona</th>
              <th scope="col" className="py-2 pr-4 text-right font-normal">Carico</th>
              <th scope="col" className="py-2 pr-4 text-right font-normal">Capacità</th>
              <th scope="col" className="py-2 text-right font-normal">Utilizzo</th>
            </tr>
          </thead>
          <tbody>
            {perPersona.map((p) => (
              <tr key={p.personaId} className="border-b last:border-0">
                <th scope="row" className="py-2 pr-4 font-medium">{p.nome}</th>
                <td className="py-2 pr-4 text-right">{formatoOre(p.caricoOre)}</td>
                <td className="py-2 pr-4 text-right">{formatoOre(p.capacitaOre)}</td>
                <td className={`py-2 text-right font-medium ${coloreUtilizzo(p.statoUtilizzo)}`}>
                  {testoValore("utilizzoPct", p.utilizzoPct)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function Riquadro({
  titolo,
  descrizione,
  children,
}: {
  titolo: string;
  descrizione: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>
          <h2>{titolo}</h2>
        </CardTitle>
        <CardDescription>{descrizione}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export default async function DashboardPage() {
  const { id, email, profile, team } = await requireTeam();
  after(() => registraVisita(id));
  const risultati = evaluateTeam(team);
  const distribuzione = distributeWorkload(team);
  const note = noteKpi(team, risultati);

  return (
    <>
      <AppHeader email={email} sezione="dashboard" />
      <main className="mx-auto grid w-full max-w-5xl gap-6 p-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Situazione attuale
            </h1>
            <p className="text-muted-foreground">
              {profile.organization.nome} · Supporto clienti
            </p>
          </div>
          <Link href="/scenari" className={buttonVariants({ size: "lg" })}>
            Prova uno scenario
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {senzaCostoTotale(compareResults(risultati, risultati)).map(({ chiave, baseline }) => (
            <Card key={chiave}>
              <CardHeader>
                <CardDescription>{KPI[chiave].nome}</CardDescription>
                <CardTitle
                  className={`text-2xl font-semibold tabular-nums ${
                    chiave === "utilizzoPct"
                      ? coloreUtilizzo(risultati.statoUtilizzo)
                      : ""
                  }`}
                >
                  {testoValore(chiave, baseline)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground">
                {note[chiave]}
              </CardContent>
            </Card>
          ))}
        </div>

        <section className="rounded-xl bg-muted p-5">
          <h2 className="text-sm text-muted-foreground">Punto critico</h2>
          <p className="mt-1 max-w-3xl text-lg font-medium">
            {frasePuntoCritico(findCriticalPoint(distribuzione))}
          </p>
        </section>

        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Riquadro
            titolo="Carico per categoria"
            descrizione="Ore di lavoro al mese"
          >
            <GraficoCategorie
              dati={distribuzione.perCategoria.map(({ categoriaId, nome, ore }) => ({
                id: categoriaId,
                nome,
                carico: ore,
              }))}
            />
          </Riquadro>
          <Riquadro
            titolo="Carico e capacità del team"
            descrizione="Ore al mese: quelle richieste e quelle disponibili"
          >
            <GraficoCaricoCapacita
              descrizione="Carico e capacità del team in ore al mese"
              dati={[
                {
                  id: "team",
                  nome: "Team",
                  carico: risultati.caricoOre,
                  capacita: risultati.capacitaOre,
                },
              ]}
            />
          </Riquadro>
        </div>

        <Riquadro
          titolo="Carico per persona"
          descrizione="Ore al mese, divise tra chi gestisce ogni categoria"
        >
          <GraficoCaricoCapacita
            descrizione="Carico e capacità di ogni persona in ore al mese"
            dati={distribuzione.perPersona.map((p) => ({
              id: p.personaId,
              nome: p.nome,
              carico: p.caricoOre,
              capacita: p.capacitaOre,
            }))}
          />
          <TabellaPersone perPersona={distribuzione.perPersona} />
        </Riquadro>
      </main>
    </>
  );
}
