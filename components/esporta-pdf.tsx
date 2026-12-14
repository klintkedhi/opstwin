"use client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Apre la stampa del browser, da cui si sceglie "Salva come PDF". */
export function EsportaPdf({ onEsporta }: { onEsporta?: () => void }) {
  function esporta() {
    onEsporta?.();
    window.print();
  }

  return (
    <Button type="button" size="lg" onClick={esporta}>
      <Printer /> Esporta PDF
    </Button>
  );
}
