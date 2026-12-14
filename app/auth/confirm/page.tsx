import type { Metadata } from "next";
import Link from "next/link";

import { PaginaCentrata } from "@/components/pagina-centrata";
import { buttonVariants } from "@/components/ui/button";

import { confermaAccesso } from "./actions";
import { PulsanteConferma } from "./pulsante-conferma";

export const metadata: Metadata = {
  title: "Conferma accesso",
  referrer: "no-referrer",
};

// Il token si consuma solo premendo il pulsante: i filtri antispam aziendali
// aprono i link delle email in anticipo e altrimenti li renderebbero inutilizzabili.
export default async function ConfirmPage({
  searchParams,
}: PageProps<"/auth/confirm">) {
  const { token_hash: tokenHash } = await searchParams;

  if (typeof tokenHash !== "string" || !tokenHash) {
    return (
      <PaginaCentrata
        titolo="Link non valido"
        descrizione="Il link è scaduto o è già stato usato."
      >
        <Link
          href="/login"
          className={buttonVariants({ size: "lg", className: "w-full" })}
        >
          Richiedi un nuovo link
        </Link>
      </PaginaCentrata>
    );
  }

  return (
    <PaginaCentrata
      titolo="Conferma l'accesso"
      descrizione="Premi il pulsante per entrare nel tuo account."
    >
      <form action={confermaAccesso}>
        <input type="hidden" name="token_hash" value={tokenHash} />
        <PulsanteConferma />
      </form>
    </PaginaCentrata>
  );
}
