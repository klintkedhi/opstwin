"use client";

import { Check, Copy, Link2, Link2Off } from "lucide-react";
import { useState, useTransition } from "react";

import { registraEsportazione } from "@/app/analytics-actions";
import { esegui } from "@/app/scenari/esegui";
import { EsportaPdf } from "@/components/esporta-pdf";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import { condividi, revoca } from "../actions";

export function AzioniReport({
  id,
  tokenIniziale,
}: {
  id: string;
  tokenIniziale: string | null;
}) {
  const [token, setToken] = useState(tokenIniziale);
  const [copiato, setCopiato] = useState(false);
  const [errore, setErrore] = useState<string>();
  const [inCorso, startTransition] = useTransition();

  function esegueCondividi() {
    setErrore(undefined);
    setCopiato(false);
    startTransition(async () => {
      const esito = await esegui(() => condividi(id));
      if (esito.ok) setToken(esito.dati);
      else setErrore(esito.messaggio);
    });
  }

  function esegueRevoca() {
    setErrore(undefined);
    startTransition(async () => {
      const esito = await esegui(() => revoca(id));
      if (esito.ok) setToken(null);
      else setErrore(esito.messaggio);
    });
  }

  async function copia() {
    setErrore(undefined);
    try {
      await navigator.clipboard.writeText(`${location.origin}/r/${token}`);
      setCopiato(true);
    } catch {
      setErrore("Copia non riuscita: seleziona il link e copialo a mano.");
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        <EsportaPdf onEsporta={() => void registraEsportazione().catch(() => {})} />
        {token === null && (
          <Button
            type="button"
            size="lg"
            variant="outline"
            disabled={inCorso}
            onClick={esegueCondividi}
          >
            <Link2 /> {inCorso ? "Creazione del link…" : "Condividi"}
          </Button>
        )}
      </div>
      {token !== null && (
        <div className="grid gap-3 rounded-xl bg-muted p-4">
          <p className="text-sm">
            Chiunque abbia questo link può vedere il report, senza accedere. Non
            vede nient&apos;altro della tua azienda.
          </p>
          <div className="flex flex-wrap gap-2">
            <Input
              readOnly
              aria-label="Link pubblico del report"
              // L'indirizzo del sito si conosce solo nel browser.
              suppressHydrationWarning
              value={`${typeof location === "undefined" ? "" : location.origin}/r/${token}`}
              onFocus={(e) => e.target.select()}
              className="min-w-56 flex-1 bg-background"
            />
            <Button type="button" variant="outline" onClick={copia}>
              {copiato ? <Check /> : <Copy />}
              {copiato ? "Copiato" : "Copia link"}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={inCorso}
              onClick={esegueRevoca}
            >
              <Link2Off /> {inCorso ? "Revoca…" : "Revoca link"}
            </Button>
          </div>
        </div>
      )}
      {errore && <FieldError>{errore}</FieldError>}
    </div>
  );
}
