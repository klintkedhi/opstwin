"use client";

import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";

/** Si disattiva durante l'invio: il link vale una volta sola e un doppio clic
 * mostrerebbe "Link non valido" a chi è appena entrato. */
export function PulsanteConferma() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? "Accesso in corso…" : "Entra in OpsTwin"}
    </Button>
  );
}
