import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";

import type { UtilizationStatus } from "@/lib/engine";
import { STATO_UTILIZZO } from "@/lib/indicatori";

const ASPETTO = {
  ok: { Icona: CircleCheck, colore: "text-green-700" },
  rischio: { Icona: TriangleAlert, colore: "text-orange-700" },
  sovraccarico: { Icona: CircleAlert, colore: "text-red-700" },
} as const;

export const coloreUtilizzo = (stato: UtilizationStatus) => ASPETTO[stato].colore;

/** Stato dell'utilizzo con icona e testo, per non affidarsi al solo colore. */
export function StatoUtilizzo({ stato }: { stato: UtilizationStatus }) {
  const { Icona, colore } = ASPETTO[stato];
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium ${colore}`}>
      <Icona aria-hidden className="size-4 shrink-0" />
      {STATO_UTILIZZO[stato]}
    </span>
  );
}
