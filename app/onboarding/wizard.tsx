"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Progress, ProgressLabel } from "@/components/ui/progress";
import type { ValoriWizard } from "@/lib/onboarding/schema";

import { DemoButton } from "./demo-button";
import { PassoCategorie } from "./passo-categorie";
import { PassoCopertura } from "./passo-copertura";
import { PassoStrumenti } from "./passo-strumenti";
import { PassoTeam } from "./passo-team";

const PASSI = [
  "Team",
  "Categorie di ticket",
  "Orari e obiettivo di servizio",
  "Strumenti attuali",
];

export function Wizard({
  valoriIniziali,
  passoIniziale,
}: {
  valoriIniziali: ValoriWizard;
  /** Da 0: il primo passo non ancora compilato. */
  passoIniziale: number;
}) {
  const router = useRouter();
  const [passo, setPasso] = useState(passoIniziale);
  const [valori, setValori] = useState(valoriIniziali);

  /** Conserva i valori del passo (anche in bozza) e cambia schermata. */
  function vai(nuovoPasso: number, modifiche: Partial<ValoriWizard>) {
    setValori((attuali) => ({ ...attuali, ...modifiche }));
    setPasso(nuovoPasso);
    window.scrollTo(0, 0);
  }

  /** Dopo un salvataggio: passo successivo, o dashboard se è tutto concluso. */
  function avanti(modifiche: Partial<ValoriWizard>, completato: boolean) {
    if (completato) router.push("/dashboard");
    else vai(passo + 1, modifiche);
  }

  return (
    <div className="grid gap-6">
      <Progress value={passo + 1} max={PASSI.length}>
        <ProgressLabel>{PASSI[passo]}</ProgressLabel>
        <span
          className="ml-auto text-sm text-muted-foreground"
          aria-live="polite"
        >
          Passo {passo + 1} di {PASSI.length}
        </span>
      </Progress>

      {passo === 0 && (
        <>
          {valori.persone.length === 0 && <DemoButton />}
          <PassoTeam valori={valori} onSalvato={avanti} />
        </>
      )}
      {passo === 1 && (
        <PassoCategorie
          valori={valori}
          persone={valori.persone}
          onIndietro={(v) => vai(0, v)}
          onSalvato={avanti}
        />
      )}
      {passo === 2 && (
        <PassoCopertura
          valori={valori.copertura}
          onIndietro={(copertura) => vai(1, { copertura })}
          onSalvato={(copertura, completato) =>
            avanti({ copertura }, completato)
          }
        />
      )}
      {passo === 3 && (
        <PassoStrumenti
          valori={valori}
          categorie={valori.categorie}
          onIndietro={(v) => vai(2, v)}
          onSalvato={avanti}
        />
      )}
    </div>
  );
}
