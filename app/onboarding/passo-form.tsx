"use client";

import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldError } from "@/components/ui/field";

import type { Esito } from "./actions";

/** Props comuni ai passi. I valori passati sono quelli grezzi del form. */
export type PassoProps<T> = {
  valori: T;
  onIndietro?: (bozza: T) => void;
  /** completato: l'onboarding è concluso e il wizard va chiuso. */
  onSalvato: (valori: T, completato: boolean) => void;
};

/** Esegue una action trasformando anche gli errori di rete in un esito. */
export async function esegui(action: () => Promise<Esito>): Promise<Esito> {
  try {
    return await action();
  } catch {
    return {
      ok: false,
      messaggio: "Connessione non riuscita. Controlla la rete e riprova.",
    };
  }
}

/** Struttura di un passo: titolo, campi, errore e pulsanti. */
export function PassoForm({
  titolo,
  descrizione,
  errore,
  inCorso,
  ultimo = false,
  onSubmit,
  onIndietro,
  children,
}: {
  titolo: string;
  descrizione: string;
  errore?: string;
  inCorso: boolean;
  ultimo?: boolean;
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  onIndietro?: () => void;
  children: React.ReactNode;
}) {
  return (
    <form onSubmit={onSubmit} noValidate>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{titolo}</h2>
          </CardTitle>
          <CardDescription>{descrizione}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {children}
          {errore && <FieldError>{errore}</FieldError>}
        </CardContent>
        <CardFooter>
          {onIndietro && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={inCorso}
              onClick={onIndietro}
            >
              Indietro
            </Button>
          )}
          <Button type="submit" size="lg" disabled={inCorso} className="ml-auto">
            {inCorso ? "Salvataggio…" : ultimo ? "Completa" : "Avanti"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}

/** Riquadro di una voce dell'elenco (persona, categoria, strumento). */
export function Voce({
  titolo,
  onRimuovi,
  children,
}: {
  titolo: string;
  /** Assente se la voce non si può togliere. */
  onRimuovi?: () => void;
  children: React.ReactNode;
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h3>{titolo}</h3>
        </CardTitle>
        {onRimuovi && (
          <CardAction>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Rimuovi ${titolo.toLowerCase()}`}
              onClick={onRimuovi}
            >
              <Trash2 />
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="grid gap-4">{children}</CardContent>
    </Card>
  );
}
