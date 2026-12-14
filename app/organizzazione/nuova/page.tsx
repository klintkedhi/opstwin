import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PaginaCentrata } from "@/components/pagina-centrata";
import { getSession } from "@/lib/auth";

import { OrganizzazioneForm } from "./organizzazione-form";

export const metadata: Metadata = { title: "Crea la tua azienda" };

export default async function NuovaOrganizzazionePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.profile) redirect("/dashboard");

  return (
    <PaginaCentrata
      titolo="Crea la tua azienda"
      descrizione="Bastano pochi dati per iniziare."
    >
      <OrganizzazioneForm />
    </PaginaCentrata>
  );
}
