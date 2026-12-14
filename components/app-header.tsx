import { esci } from "@/app/login/actions";
import { Button } from "@/components/ui/button";

/** Intestazione delle pagine riservate. */
export function AppHeader({ email }: { email?: string }) {
  return (
    <header className="border-b">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 p-4">
        <p className="font-semibold tracking-tight">OpsTwin</p>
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
