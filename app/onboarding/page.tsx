import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AppHeader } from "@/components/app-header";
import { requireProfile } from "@/lib/auth";
import { caricaProcessoSupporto } from "@/lib/onboarding/dati";
import type { ValoriWizard } from "@/lib/onboarding/schema";
import { primoPassoDaCompilare, processoToValori } from "@/lib/processo-supporto";

import { Wizard } from "./wizard";

export const metadata: Metadata = { title: "Configura il tuo team" };

const VALORI_VUOTI: ValoriWizard = {
  persone: [],
  categorie: [],
  copertura: {
    giorni: [1, 2, 3, 4, 5],
    oraInizio: "09:00",
    oraFine: "18:00",
    slaOre: "4",
    slaPercentuale: "80",
  },
  strumenti: [],
};

export default async function OnboardingPage() {
  const { email, profile } = await requireProfile();
  const processo = await caricaProcessoSupporto();
  if (processo?.onboarding_completato_il) redirect("/dashboard");

  const valori = processo ? processoToValori(processo) : VALORI_VUOTI;

  return (
    <>
      <AppHeader email={email} />
      <main className="mx-auto grid w-full max-w-3xl gap-6 p-4 py-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Configura il tuo team
          </h1>
          <p className="text-muted-foreground">
            {profile.organization.nome}: quattro passi per vedere la situazione
            di oggi.
          </p>
        </div>
        <Wizard
          valoriIniziali={valori}
          passoIniziale={primoPassoDaCompilare(valori)}
        />
      </main>
    </>
  );
}
