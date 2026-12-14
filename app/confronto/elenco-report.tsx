"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { elimina } from "@/app/report/actions";
import { EliminaConConferma } from "@/app/scenari/elimina-con-conferma";
import { formatoData } from "@/lib/formato";

export function ElencoReport({
  report,
}: {
  report: { id: string; titolo: string; creatoIl: string; condiviso: boolean }[];
}) {
  const router = useRouter();

  return (
    <section>
      <h2 className="font-medium">Report salvati</h2>
      <ul className="mt-3 divide-y rounded-xl ring-1 ring-foreground/10">
        {report.map(({ id, titolo, creatoIl, condiviso }) => (
          <li
            key={id}
            className="flex flex-wrap items-center justify-between gap-2 p-4"
          >
            <div className="min-w-0">
              <Link
                href={`/report/${id}`}
                className="font-medium break-words underline-offset-4 hover:underline"
              >
                {titolo}
              </Link>
              <p className="text-sm text-muted-foreground">
                {formatoData(creatoIl)}
                {condiviso && " · Link pubblico attivo"}
              </p>
            </div>
            <EliminaConConferma
              elimina={() => elimina(id)}
              nome={titolo}
              onEliminato={() => router.refresh()}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
