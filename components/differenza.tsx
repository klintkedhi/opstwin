import type { KpiComparison } from "@/lib/engine";
import { testoDifferenza } from "@/lib/indicatori";

const COLORE = {
  migliora: "font-medium text-green-700",
  peggiora: "font-medium text-red-700",
  neutro: "text-muted-foreground",
  invariato: "text-muted-foreground",
} as const;

/** Differenza con la baseline: verde se migliora, rossa se peggiora. */
export function Differenza({ confronto }: { confronto: KpiComparison }) {
  return (
    <span className={COLORE[confronto.esito]}>{testoDifferenza(confronto)}</span>
  );
}
