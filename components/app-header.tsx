import Link from "next/link";

import { esci } from "@/app/login/actions";
import { Button } from "@/components/ui/button";

const SEZIONI = [
  { id: "dashboard", href: "/dashboard", nome: "Situazione attuale" },
  { id: "scenari", href: "/scenari", nome: "Scenari" },
  { id: "confronto", href: "/confronto", nome: "Confronto" },
] as const;

/** Intestazione delle pagine riservate. Senza sezione il menu non compare. */
export function AppHeader({
  email,
  sezione,
}: {
  email?: string;
  sezione?: (typeof SEZIONI)[number]["id"];
}) {
  return (
    <header className="border-b print:hidden">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <p className="font-semibold tracking-tight">OpsTwin</p>
          {sezione && (
            <nav aria-label="Principale" className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
              {SEZIONI.map(({ id, href, nome }) => (
                <Link
                  key={id}
                  href={href}
                  aria-current={id === sezione ? "page" : undefined}
                  className="text-muted-foreground underline-offset-8 hover:text-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:underline"
                >
                  {nome}
                </Link>
              ))}
            </nav>
          )}
        </div>
        <div className="flex min-w-0 items-center gap-3 text-sm">
          <span className="truncate text-muted-foreground">{email}</span>
          <form action={esci}>
            <Button type="submit" variant="outline">
              Esci
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
