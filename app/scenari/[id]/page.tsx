import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { AppHeader } from "@/components/app-header";
import { requireTeam } from "@/lib/onboarding/dati";
import { caricaScenario } from "@/lib/scenari/dati";

import { EditorScenario } from "../editor-scenario";

export const metadata: Metadata = { title: "Scenario" };

export default async function ScenarioPage({
  params,
  searchParams,
}: PageProps<"/scenari/[id]">) {
  const { email, team } = await requireTeam();
  const { id } = await params;
  const { salvato } = await searchParams;
  const scenario = z.uuid().safeParse(id).success
    ? await caricaScenario(id)
    : null;
  if (!scenario) notFound();

  return (
    <>
      <AppHeader email={email} sezione="scenari" />
      <EditorScenario
        key={scenario.id}
        id={scenario.id}
        team={team}
        nomeIniziale={scenario.nome}
        modificheIniziali={scenario.modifiche}
        appenaSalvato={salvato === "1"}
      />
    </>
  );
}
