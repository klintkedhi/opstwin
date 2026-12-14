"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Campo } from "@/app/onboarding/campi";
import { creaReport } from "@/app/report/actions";
import { esegui } from "@/app/scenari/esegui";
import { Button } from "@/components/ui/button";

export function CreaReport({ idScenari }: { idScenari: string[] }) {
  const router = useRouter();
  const [titolo, setTitolo] = useState("Confronto scenari");
  const [errore, setErrore] = useState<string>();
  const [inCorso, startTransition] = useTransition();

  return (
    <form
      noValidate
      className="grid max-w-md gap-4 border-t pt-8"
      onSubmit={(e) => {
        e.preventDefault();
        setErrore(undefined);
        startTransition(async () => {
          const esito = await esegui(() => creaReport(titolo, idScenari));
          if (esito.ok) router.push(`/report/${esito.dati}`);
          else setErrore(esito.messaggio);
        });
      }}
    >
      <div>
        <h2 className="font-medium">Crea un report</h2>
        <p className="text-sm text-muted-foreground">
          Salva questi numeri così come sono oggi, da esportare in PDF o
          condividere con un link.
        </p>
      </div>
      <Campo
        id="titolo-report"
        label="Titolo"
        maxLength={120}
        value={titolo}
        onChange={(e) => setTitolo(e.target.value)}
        errore={errore ? { type: "custom", message: errore } : undefined}
      />
      <Button type="submit" size="lg" disabled={inCorso} className="justify-self-start">
        {inCorso ? "Creazione…" : "Crea report"}
      </Button>
    </form>
  );
}
