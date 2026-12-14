"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { MAX_SCENARI, MIN_SCENARI } from "@/lib/report/schema";

export function SceltaScenari({
  scenari,
  iniziali,
}: {
  scenari: { id: string; nome: string }[];
  iniziali: string[];
}) {
  const router = useRouter();
  const [scelti, setScelti] = useState(iniziali);
  const [inCorso, startTransition] = useTransition();
  const pieno = scelti.length >= MAX_SCENARI;

  return (
    <form
      className="grid justify-items-start gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const query = new URLSearchParams(scelti.map((id) => ["s", id]));
        startTransition(() =>
          router.push(`/confronto?${query}`, { scroll: false }),
        );
      }}
    >
      <FieldSet className="w-full">
        <FieldLegend variant="label">Quali scenari vuoi confrontare?</FieldLegend>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          {scenari.map(({ id, nome }) => {
            const attivo = scelti.includes(id);
            return (
              <Field key={id} orientation="horizontal" className="w-auto max-w-full">
                <Checkbox
                  id={`scenario-${id}`}
                  checked={attivo}
                  disabled={pieno && !attivo}
                  onCheckedChange={(valore) =>
                    setScelti((prima) =>
                      valore ? [...prima, id] : prima.filter((v) => v !== id),
                    )
                  }
                />
                <FieldLabel
                  htmlFor={`scenario-${id}`}
                  className="min-w-0 font-normal break-words"
                >
                  {nome}
                </FieldLabel>
              </Field>
            );
          })}
        </div>
      </FieldSet>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          size="lg"
          disabled={inCorso || scelti.length < MIN_SCENARI}
        >
          {inCorso ? "Calcolo…" : "Confronta"}
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {pieno
            ? `Hai scelto il massimo di ${MAX_SCENARI} scenari.`
            : scelti.length < MIN_SCENARI && "Scegline almeno 2."}
        </p>
      </div>
    </form>
  );
}
