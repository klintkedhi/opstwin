"use client";

import { Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Differenza } from "@/components/differenza";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { KpiComparison, KpiKey } from "@/lib/engine";
import { KPI, testoValore } from "@/lib/indicatori";

import { elimina, rinomina } from "./actions";
import { EliminaConConferma } from "./elimina-con-conferma";
import { esegui } from "./esegui";

const IN_ELENCO: readonly KpiKey[] = [
  "utilizzoPct",
  "attesaMediaMinuti",
  "costoPerTicket",
];

function Rinomina({
  id,
  nome,
  onChiudi,
}: {
  id: string;
  nome: string;
  onChiudi: () => void;
}) {
  const [errore, setErrore] = useState<string>();
  const [inCorso, startTransition] = useTransition();

  return (
    <form
      className="flex w-full flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const nuovo = String(new FormData(e.currentTarget).get("nome"));
        startTransition(async () => {
          const esito = await esegui(() => rinomina(id, nuovo));
          if (esito.ok) onChiudi();
          else setErrore(esito.messaggio);
        });
      }}
    >
      <Input
        name="nome"
        aria-label="Nome dello scenario"
        defaultValue={nome}
        maxLength={120}
        autoFocus
        className="max-w-xs"
      />
      <Button type="submit" disabled={inCorso}>
        {inCorso ? "Salvataggio…" : "Salva nome"}
      </Button>
      <Button type="button" variant="outline" disabled={inCorso} onClick={onChiudi}>
        Annulla
      </Button>
      {errore && <FieldError className="w-full">{errore}</FieldError>}
    </form>
  );
}

export function RigaScenario({
  id,
  nome,
  confronto,
}: {
  id: string;
  nome: string;
  confronto: KpiComparison[];
}) {
  const router = useRouter();
  const [rinominando, setRinominando] = useState(false);

  return (
    <li className="grid gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {rinominando ? (
          <Rinomina id={id} nome={nome} onChiudi={() => setRinominando(false)} />
        ) : (
          <>
            <Link
              href={`/scenari/${id}`}
              className="min-w-0 font-medium break-words underline-offset-4 hover:underline"
            >
              {nome}
            </Link>
            <div className="flex flex-wrap gap-1">
              <Button
                type="button"
                variant="ghost"
                aria-label={`Rinomina ${nome}`}
                onClick={() => setRinominando(true)}
              >
                <Pencil /> Rinomina
              </Button>
              <EliminaConConferma
                elimina={() => elimina(id)}
                nome={nome}
                onEliminato={() => router.refresh()}
              />
            </div>
          </>
        )}
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        {confronto
          .filter(({ chiave }) => IN_ELENCO.includes(chiave))
          .map((c) => (
            <div key={c.chiave}>
              <dt className="text-muted-foreground">{KPI[c.chiave].nome}</dt>
              <dd className="tabular-nums">
                {testoValore(c.chiave, c.scenario)} · <Differenza confronto={c} />
              </dd>
            </div>
          ))}
      </dl>
    </li>
  );
}
