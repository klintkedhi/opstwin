import Link from "next/link";

import { PaginaCentrata } from "@/components/pagina-centrata";
import { buttonVariants } from "@/components/ui/button";

export default function ReportNonTrovato() {
  return (
    <PaginaCentrata
      titolo="Report non trovato"
      descrizione="Forse è stato eliminato."
    >
      <Link
        href="/confronto"
        className={buttonVariants({ size: "lg", className: "w-full" })}
      >
        Torna al confronto
      </Link>
    </PaginaCentrata>
  );
}
