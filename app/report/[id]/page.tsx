import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";

import { AppHeader } from "@/components/app-header";
import { VistaReport } from "@/components/report";
import { requireProfile } from "@/lib/auth";
import { caricaReport } from "@/lib/report/dati";

import { AzioniReport } from "./azioni-report";

const leggi = cache(async (id: string) =>
  z.uuid().safeParse(id).success ? caricaReport(id) : null,
);

/** Il titolo della pagina diventa il nome del file PDF. */
export async function generateMetadata({
  params,
}: PageProps<"/report/[id]">): Promise<Metadata> {
  const report = await leggi((await params).id);
  return { title: report?.titolo ?? "Report" };
}

export default async function ReportPage({ params }: PageProps<"/report/[id]">) {
  const { email } = await requireProfile();
  const { id } = await params;
  const report = await leggi(id);
  if (!report) notFound();

  return (
    <>
      <AppHeader email={email} sezione="confronto" />
      <main className="w-full p-4 py-8 print:p-0">
        <div className="mx-auto mb-10 grid w-full max-w-[182mm] gap-4 print:hidden">
          <Link
            href="/confronto"
            className="justify-self-start text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            Confronto e report salvati
          </Link>
          <AzioniReport id={id} tokenIniziale={report.shareToken} />
        </div>
        <VistaReport
          titolo={report.titolo}
          contenuto={report.contenuto}
          creatoIl={report.creatoIl}
        />
      </main>
    </>
  );
}
