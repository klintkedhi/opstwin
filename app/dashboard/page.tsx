import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppHeader } from "@/components/app-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireProfile } from "@/lib/auth";
import { evaluateTeam, type Results, type Team } from "@/lib/engine";
import {
  formatoAttesa,
  formatoEuro,
  formatoIntero,
  formatoOre,
  formatoPercentuale,
} from "@/lib/formato";
import { caricaReparto } from "@/lib/onboarding/dati";
import { repartoToTeam } from "@/lib/reparto";

export const metadata: Metadata = { title: "Situazione attuale" };

const NOTE_UTILIZZO: Record<Results["statoUtilizzo"], string> = {
  ok: "Il team ha margine",
  rischio: "Sopra l'85%: il team è a rischio",
  sovraccarico: "Il carico supera la capacità: la coda cresce",
};

type Indicatore = { nome: string; valore: string; nota: string };

/** Attesa media e % entro SLA, se il team riesce a smaltire il carico. */
function indicatoriServizio({ sla }: Team, { servizio }: Results): Indicatore[] {
  const nomeSla = `Ticket entro ${formatoOre(sla.ore)}`;
  const obiettivo = `Obiettivo ${formatoPercentuale(sla.percentuale)}`;

  if (servizio.stato !== "calcolato") {
    return [
      {
        nome: "Attesa media",
        valore: "Non calcolabile",
        nota: "Il carico supera la capacità del team",
      },
      { nome: nomeSla, valore: "SLA non raggiungibile", nota: obiettivo },
    ];
  }
  return [
    {
      nome: "Attesa media",
      valore: formatoAttesa(servizio.attesaMediaMinuti),
      nota: "prima che qualcuno prenda in carico il ticket",
    },
    {
      nome: nomeSla,
      valore: formatoPercentuale(servizio.entroSlaPct),
      nota: `${obiettivo}: ${servizio.obiettivoRaggiunto ? "raggiunto" : "non raggiunto"}`,
    },
  ];
}

function indicatori(team: Team, results: Results): Indicatore[] {
  const { utilizzo, costoPerTicket } = results;
  const ticket = team.categories.reduce((sum, c) => sum + c.volumeMensile, 0);

  return [
    {
      nome: "Carico di lavoro",
      valore: formatoOre(results.caricoOre),
      nota: `al mese, per ${formatoIntero(ticket)} ticket`,
    },
    {
      nome: "Capacità",
      valore: formatoOre(results.capacitaOre),
      nota: "al mese, tolte riunioni, pause e formazione",
    },
    {
      nome: "Utilizzo del team",
      valore: utilizzo === null ? "n.d." : formatoPercentuale(utilizzo * 100),
      nota: NOTE_UTILIZZO[results.statoUtilizzo],
    },
    ...indicatoriServizio(team, results),
    {
      nome: "Costo per ticket",
      valore: costoPerTicket === null ? "n.d." : formatoEuro(costoPerTicket),
      nota: `${formatoEuro(results.costoTotale)} al mese in totale`,
    },
  ];
}

export default async function DashboardPage() {
  const { email, profile } = await requireProfile();
  const reparto = await caricaReparto();
  if (!reparto?.onboarding_completato_il) redirect("/onboarding");

  const team = repartoToTeam(reparto);

  return (
    <>
      <AppHeader email={email} />
      <main className="mx-auto grid w-full max-w-5xl gap-6 p-4 py-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Situazione attuale
          </h1>
          <p className="text-muted-foreground">
            {profile.organization.nome} · Supporto clienti
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {indicatori(team, evaluateTeam(team)).map(({ nome, valore, nota }) => (
            <Card key={nome}>
              <CardHeader>
                <CardDescription>{nome}</CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums">
                  {valore}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground">{nota}</CardContent>
            </Card>
          ))}
        </div>
      </main>
    </>
  );
}
