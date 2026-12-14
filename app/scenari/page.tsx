import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AppHeader } from "@/components/app-header";
import { buttonVariants } from "@/components/ui/button";
import { requireTeam } from "@/lib/onboarding/dati";
import { caricaScenari } from "@/lib/scenari/dati";
import { PREDEFINITI } from "@/lib/scenari/predefiniti";
import { valutaScenario } from "@/lib/scenari/valuta";

import { RigaScenario } from "./riga-scenario";

export const metadata: Metadata = { title: "Scenari" };

export default async function ScenariPage() {
  const { email, team } = await requireTeam();
  const scenari = await caricaScenari();

  return (
    <>
      <AppHeader email={email} sezione="scenari" />
      <main className="mx-auto grid w-full max-w-5xl gap-10 p-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Scenari</h1>
            <p className="text-muted-foreground">
              Parti dalla situazione attuale, cambia qualcosa e guarda l&apos;effetto.
            </p>
          </div>
          <Link href="/scenari/nuovo" className={buttonVariants({ size: "lg" })}>
            <Plus /> Nuovo scenario
          </Link>
        </div>

        <section>
          <h2 className="font-medium">Parti da un esempio</h2>
          <ul className="mt-3 grid gap-4 sm:grid-cols-3">
            {PREDEFINITI.map(({ slug, nome, descrizione }) => (
              <li key={slug}>
                <Link
                  href={`/scenari/nuovo?modello=${slug}`}
                  className="block h-full rounded-xl p-4 ring-1 ring-foreground/10 transition-colors hover:bg-muted"
                >
                  <span className="font-medium">{nome}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {descrizione}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="font-medium">I tuoi scenari</h2>
          {scenari.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Non hai ancora salvato nessuno scenario.
            </p>
          ) : (
            <ul className="mt-3 divide-y rounded-xl ring-1 ring-foreground/10">
              {scenari.map(({ id, nome, modifiche }) => (
                <RigaScenario
                  key={id}
                  id={id}
                  nome={nome}
                  confronto={valutaScenario(team, modifiche).confronto}
                />
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
