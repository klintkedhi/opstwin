"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";

import { prenotaDemo, type DemoState } from "@/app/demo/actions";
import type { CampoDemo } from "@/lib/crm/schema";
import { RUOLI } from "@/lib/scoring";

const CAMPO =
  "h-12 w-full border border-white/50 bg-black px-3 text-base text-white aria-invalid:border-red-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

const TESTI: {
  name: CampoDemo;
  label: string;
  type?: string;
  autoComplete?: string;
  inputMode?: "numeric";
}[] = [
  { name: "nome", label: "Nome e cognome", autoComplete: "name" },
  { name: "email", label: "Email aziendale", type: "email", autoComplete: "email" },
  { name: "azienda", label: "Azienda", autoComplete: "organization" },
];
const TELEFONO: (typeof TESTI)[number] = {
  name: "telefono",
  label: "Telefono (facoltativo)",
  type: "tel",
  autoComplete: "tel",
};
const NUMERI: typeof TESTI = [
  { name: "numero_dipendenti", label: "Numero di dipendenti", inputMode: "numeric" },
  { name: "team_supporto", label: "Persone nel team di supporto", inputMode: "numeric" },
];

const iniziale: DemoState = {};

export function FormDemo() {
  const [state, action, pending] = useActionState(prenotaDemo, iniziale);
  const form = useRef<HTMLFormElement>(null);
  const conferma = useRef<HTMLDivElement>(null);

  // Dopo l'invio porta l'attenzione sull'esito, anche con un lettore di schermo.
  useEffect(() => {
    if (state.inviata) conferma.current?.focus();
    else if (state.errori) {
      form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
    }
  }, [state]);

  if (state.inviata) {
    return (
      <div ref={conferma} tabIndex={-1} className="border border-white/50 p-6 outline-none sm:p-8">
        <p className="text-2xl font-semibold">Richiesta ricevuta.</p>
        <p className="mt-3 leading-relaxed text-neutral-300">
          Ti scriviamo all&apos;email che hai indicato per fissare la demo. Nel
          frattempo puoi già provare OpsTwin gratis.
        </p>
      </div>
    );
  }

  const attributi = (name: CampoDemo) => {
    const errore = state.errori?.[name]?.[0];
    return {
      id: `demo-${name}`,
      name,
      "aria-invalid": Boolean(errore),
      "aria-describedby": errore ? `demo-${name}-errore` : undefined,
    };
  };
  const errore = (name: CampoDemo) =>
    state.errori?.[name] && (
      <p id={`demo-${name}-errore`} className="text-sm text-red-400">
        {state.errori[name][0]}
      </p>
    );
  const input = ({ name, label, ...props }: (typeof TESTI)[number]) => (
    <div key={name} className="grid content-start gap-2">
      <label htmlFor={`demo-${name}`} className="text-sm text-neutral-300">
        {label}
      </label>
      <input
        {...attributi(name)}
        {...props}
        defaultValue={state.valori?.[name]}
        className={CAMPO}
      />
      {errore(name)}
    </div>
  );

  return (
    <form ref={form} action={action} noValidate className="grid gap-5">
      {TESTI.map(input)}
      <div className="grid gap-2">
        <label htmlFor="demo-ruolo" className="text-sm text-neutral-300">
          Il tuo ruolo
        </label>
        <select
          // Dopo l'invio React azzera i campi: la chiave ripristina la scelta.
          key={state.valori?.ruolo}
          {...attributi("ruolo")}
          defaultValue={state.valori?.ruolo ?? ""}
          className={CAMPO}
        >
          <option value="" disabled>
            Scegli
          </option>
          {RUOLI.map(({ valore, etichetta }) => (
            <option key={valore} value={valore}>
              {etichetta}
            </option>
          ))}
        </select>
        {errore("ruolo")}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">{NUMERI.map(input)}</div>
      {input(TELEFONO)}
      <div className="grid gap-2">
        <label htmlFor="demo-esigenza" className="text-sm text-neutral-300">
          Che cosa vorresti risolvere? (facoltativo)
        </label>
        <textarea
          {...attributi("esigenza")}
          rows={3}
          maxLength={1000}
          defaultValue={state.valori?.esigenza}
          className={`${CAMPO} h-auto py-3`}
        />
        {errore("esigenza")}
      </div>

      <div aria-hidden className="absolute -left-[9999px]">
        <label>
          Sito web
          <input name="sito_web" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid gap-2">
        <div className="flex items-start gap-3">
          <input
            key={state.valori?.privacy}
            type="checkbox"
            {...attributi("privacy")}
            defaultChecked={state.valori?.privacy === "on"}
            className="mt-0.5 size-5 shrink-0 accent-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          />
          <p className="text-sm leading-relaxed text-neutral-300">
            <label htmlFor="demo-privacy">
              Ho letto l&apos;informativa e accetto di essere ricontattato per la
              demo.
            </label>{" "}
            <Link href="/privacy" target="_blank" className="underline underline-offset-4">
              Leggi l&apos;informativa
            </Link>
          </p>
        </div>
        {errore("privacy")}
      </div>

      {state.messaggio && (
        <p role="alert" className="text-sm text-red-400">
          {state.messaggio}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="h-12 justify-self-start bg-white px-6 font-semibold text-black transition-colors hover:bg-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:opacity-60"
      >
        {pending ? "Invio in corso…" : "Prenota una demo"}
      </button>
    </form>
  );
}
