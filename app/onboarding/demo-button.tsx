"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";

import { caricaDatiDemo } from "./actions";
import { esegui } from "./passo-form";

export function DemoButton() {
  const router = useRouter();
  const [errore, setErrore] = useState<string>();
  const [inCorso, startTransition] = useTransition();

  function carica() {
    startTransition(async () => {
      const esito = await esegui(caricaDatiDemo);
      if (esito.ok) router.push("/dashboard");
      else setErrore(esito.messaggio);
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-4">
      <p className="text-sm text-muted-foreground">
        Vuoi solo dare un&apos;occhiata? Parti da un team di 5 persone con 2.000
        ticket al mese.
      </p>
      <Button
        type="button"
        variant="outline"
        size="lg"
        disabled={inCorso}
        onClick={carica}
      >
        {inCorso ? "Caricamento…" : "Prova con un'azienda di esempio"}
      </Button>
      {errore && <FieldError className="w-full">{errore}</FieldError>}
    </div>
  );
}
