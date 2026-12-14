import type { Metadata } from "next";
import Link from "next/link";

import { AppHeader } from "@/components/app-header";
import {
  EsitoConfronto,
  FrasiConfronto,
  GraficiConfronto,
  TabellaConfronto,
} from "@/components/confronto";
import { buttonVariants } from "@/components/ui/button";
import { compareScenarios } from "@/lib/engine";
import { requireTeam } from "@/lib/onboarding/dati";
import { caricaElencoReport } from "@/lib/report/dati";
import { idScenariSchema, MIN_SCENARI } from "@/lib/report/schema";
import { caricaScenari } from "@/lib/scenari/dati";

import { CreaReport } from "./crea-report";
import { ElencoReport } from "./elenco-report";
import { RegistraConfronto } from "./registra-confronto";
import { SceltaScenari } from "./scelta-scenari";

export const metadata: Metadata = { title: "Confronto" };

export default async function ConfrontoPage({
  searchParams,
}: PageProps<"/confronto">) {
  const { email, team } = await requireTeam();
  const [{ s }, scenari, report] = await Promise.all([
    searchParams,
    caricaScenari(),
    caricaElencoReport(),
  ]);

  const richiesti = idScenariSchema.safeParse([s ?? []].flat());
  const scelti = richiesti.success
    ? richiesti.data.flatMap((id) => scenari.find((sc) => sc.id === id) ?? [])
    : [];
  const ids = scelti.map(({ id }) => id);
  const confronto =
    scelti.length >= MIN_SCENARI ? compareScenarios(team, scelti) : null;

  return (
    <>
      <AppHeader email={email} sezione="confronto" />
      <main className="mx-auto grid w-full max-w-5xl gap-10 p-4 py-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Confronto</h1>
          <p className="text-muted-foreground">
            Metti 2 o 3 scenari accanto alla situazione attuale.
          </p>
        </div>

        {scenari.length < MIN_SCENARI ? (
          <div className="grid justify-items-start gap-4">
            <p>
              Servono almeno 2 scenari salvati.{" "}
              {scenari.length === 1 ? "Per ora ne hai 1." : "Non ne hai ancora."}
            </p>
            <Link href="/scenari" className={buttonVariants({ size: "lg" })}>
              Vai agli scenari
            </Link>
          </div>
        ) : (
          <SceltaScenari
            key={ids.join()}
            scenari={scenari.map(({ id, nome }) => ({ id, nome }))}
            iniziali={ids}
          />
        )}

        {confronto && (
          <section aria-label="Risultato del confronto" className="grid min-w-0 gap-8">
            <RegistraConfronto key={ids.join()} numeroScenari={ids.length} />
            <EsitoConfronto confronto={confronto} />
            <FrasiConfronto confronto={confronto} />
            <TabellaConfronto confronto={confronto} />
            <GraficiConfronto confronto={confronto} />
            <CreaReport key={ids.join()} idScenari={ids} />
          </section>
        )}

        {report.length > 0 && <ElencoReport report={report} />}
      </main>
    </>
  );
}
