import Link from "next/link";

import { PaginaCentrata } from "@/components/pagina-centrata";
import { buttonVariants } from "@/components/ui/button";

export default function ScenarioNonTrovato() {
  return (
    <PaginaCentrata
      titolo="Scenario non trovato"
      descrizione="Forse è stato eliminato."
    >
      <Link
        href="/scenari"
        className={buttonVariants({ size: "lg", className: "w-full" })}
      >
        Torna agli scenari
      </Link>
    </PaginaCentrata>
  );
}
