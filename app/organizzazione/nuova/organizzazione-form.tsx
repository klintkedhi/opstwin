"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { creaOrganizzazione, type OrganizzazioneState } from "./actions";

const campi = [
  { name: "nome_utente", label: "Il tuo nome", autoComplete: "name", required: true },
  {
    name: "nome_organizzazione",
    label: "Nome dell'azienda",
    autoComplete: "organization",
    required: true,
  },
  { name: "settore", label: "Settore (facoltativo)" },
  {
    name: "numero_dipendenti",
    label: "Numero di dipendenti (facoltativo)",
    inputMode: "numeric",
  },
] as const;

const iniziale: OrganizzazioneState = {};

export function OrganizzazioneForm() {
  const [state, action, pending] = useActionState(creaOrganizzazione, iniziale);

  return (
    <form action={action} className="grid gap-4">
      {campi.map(({ name, label, ...props }) => {
        const errore = state.errori?.[name]?.[0];
        return (
          <div key={name} className="grid gap-2">
            <Label htmlFor={name}>{label}</Label>
            <Input
              id={name}
              name={name}
              defaultValue={state.valori?.[name]}
              aria-invalid={Boolean(errore)}
              aria-describedby={errore ? `${name}-errore` : undefined}
              {...props}
            />
            {errore && (
              <p id={`${name}-errore`} className="text-sm text-destructive">
                {errore}
              </p>
            )}
          </div>
        );
      })}
      {state.messaggio && (
        <p role="alert" className="text-sm text-destructive">
          {state.messaggio}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Creazione in corso…" : "Crea l'azienda"}
      </Button>
    </form>
  );
}
