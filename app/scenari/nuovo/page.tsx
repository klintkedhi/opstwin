import type { Metadata } from "next";

import { AppHeader } from "@/components/app-header";
import { requireTeam } from "@/lib/onboarding/dati";
import { PREDEFINITI } from "@/lib/scenari/predefiniti";

import { EditorScenario } from "../editor-scenario";

export const metadata: Metadata = { title: "Nuovo scenario" };

export default async function NuovoScenarioPage({
  searchParams,
}: PageProps<"/scenari/nuovo">) {
  const { email, team } = await requireTeam();
  const { modello } = await searchParams;
  const predefinito = PREDEFINITI.find(({ slug }) => slug === modello);

  return (
    <>
      <AppHeader email={email} sezione="scenari" />
      <EditorScenario
        key={predefinito?.slug ?? "vuoto"}
        team={team}
        nomeIniziale={predefinito?.nome ?? ""}
        modificheIniziali={predefinito?.crea(team) ?? []}
      />
    </>
  );
}
