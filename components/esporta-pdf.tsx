"use client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Apre la stampa del browser, da cui si sceglie "Salva come PDF". */
export function EsportaPdf() {
  return (
    <Button type="button" size="lg" onClick={() => window.print()}>
      <Printer /> Esporta PDF
    </Button>
  );
}
