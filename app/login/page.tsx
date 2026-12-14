import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PaginaCentrata } from "@/components/pagina-centrata";
import { getSession } from "@/lib/auth";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Accedi" };

export default async function LoginPage() {
  if (await getSession()) redirect("/dashboard");

  return (
    <PaginaCentrata
      titolo="Accedi o registrati"
      descrizione="Ti inviamo un link via email: non serve una password."
    >
      <LoginForm />
    </PaginaCentrata>
  );
}
