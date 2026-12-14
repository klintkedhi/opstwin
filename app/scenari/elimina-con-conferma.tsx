"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";

import type { Esito } from "./actions";
import { esegui } from "./esegui";

/** Pulsante con conferma: l'eliminazione non si può annullare. */
export function EliminaConConferma({
  elimina,
  nome,
  onEliminato,
}: {
  elimina: () => Promise<Esito>;
  nome: string;
  onEliminato: () => void;
}) {
  const [conferma, setConferma] = useState(false);
  const [errore, setErrore] = useState<string>();
  const [inCorso, startTransition] = useTransition();

  if (!conferma) {
    return (
      <Button
        type="button"
        variant="ghost"
        aria-label={`Elimina ${nome}`}
        onClick={() => setConferma(true)}
      >
        <Trash2 /> Elimina
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="destructive"
        autoFocus
        disabled={inCorso}
        onClick={() =>
          startTransition(async () => {
            const esito = await esegui(elimina);
            if (esito.ok) onEliminato();
            else setErrore(esito.messaggio);
          })
        }
      >
        {inCorso ? "Eliminazione…" : "Elimina per sempre"}
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={inCorso}
        onClick={() => setConferma(false)}
      >
        Annulla
      </Button>
      {errore && <FieldError className="w-full">{errore}</FieldError>}
    </div>
  );
}
