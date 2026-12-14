import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";

import { EsportaPdf } from "@/components/esporta-pdf";
import { VistaReport } from "@/components/report";
import { caricaReportCondiviso } from "@/lib/report/dati";

const leggi = cache(async (token: string) =>
  z.uuid().safeParse(token).success ? caricaReportCondiviso(token) : null,
);

export async function generateMetadata({
  params,
}: PageProps<"/r/[token]">): Promise<Metadata> {
  const report = await leggi((await params).token);
  return {
    title: report?.titolo ?? "Report non disponibile",
    // Il link è il segreto: non va indicizzato né passato ad altri siti.
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

/** Report condiviso: si legge senza accedere, solo con il link esatto. */
export default async function ReportCondivisoPage({
  params,
}: PageProps<"/r/[token]">) {
  const report = await leggi((await params).token);
  if (!report) notFound();

  return (
    <main className="w-full p-4 py-8 print:p-0">
      <div className="mx-auto mb-8 w-full max-w-[182mm] print:hidden">
        <EsportaPdf />
      </div>
      <VistaReport {...report} />
    </main>
  );
}
