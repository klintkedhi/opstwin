"use client";

import { useActionState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { inviaLink, type LoginState } from "./actions";

const iniziale: LoginState = { stato: "iniziale" };

export function LoginForm() {
  const [state, action, pending] = useActionState(inviaLink, iniziale);

  if (state.stato === "inviato") {
    return (
      <Alert>
        <AlertTitle>Controlla la tua email</AlertTitle>
        <AlertDescription>
          Abbiamo inviato un link di accesso a {state.email}. Vale un&apos;ora.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="email">Email di lavoro</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="nome@azienda.it"
          defaultValue={state.email}
          aria-invalid={state.stato === "errore"}
          aria-describedby={state.stato === "errore" ? "email-errore" : undefined}
          required
        />
        {state.stato === "errore" && (
          <p id="email-errore" role="alert" className="text-sm text-destructive">
            {state.messaggio}
          </p>
        )}
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Invio in corso…" : "Inviami il link di accesso"}
      </Button>
    </form>
  );
}
