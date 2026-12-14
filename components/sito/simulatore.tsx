"use client";

import { useState } from "react";

import { formatoAttesa, formatoIntero, formatoPercentuale } from "@/lib/formato";

import { OGGI, valutaEsempio } from "./esempio";
import { Flusso } from "./flusso";

function Cursore({
  label,
  valore,
  ...props
}: React.ComponentProps<"input"> & { label: string; valore: string }) {
  return (
    <label className="grid gap-3">
      <span className="flex items-baseline justify-between gap-4">
        <span className="text-sm text-neutral-400">{label}</span>
        <span className="text-xl font-semibold tabular-nums">{valore}</span>
      </span>
      <input
        type="range"
        className="h-6 w-full cursor-pointer accent-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        {...props}
      />
    </label>
  );
}

/** Il gemello digitale da provare nella prima schermata del sito. */
export function Simulatore() {
  const [ipotesi, setIpotesi] = useState(OGGI);
  const { utilizzo, servizio } = valutaEsempio(ipotesi);
  const calcolato = servizio.stato === "calcolato";

  const numeri = [
    ["Team occupato", formatoPercentuale((utilizzo ?? 0) * 100)],
    [
      "Attesa media",
      calcolato ? formatoAttesa(servizio.attesaMediaMinuti) : "Cresce sempre",
    ],
    [
      "Risposte entro 4 ore",
      calcolato ? formatoPercentuale(servizio.entroSlaPct) : "Fuori controllo",
    ],
  ];

  return (
    <div className="border border-white/25">
      <div className="px-5 pt-5 sm:px-8">
        <p className="mb-6 text-lg font-medium">
          Un team di assistenza. Cambia qualcosa e guarda la coda.
        </p>
        <Flusso persone={ipotesi.persone} utilizzo={utilizzo ?? 0} />
      </div>

      <output className="grid border-y border-white/25 sm:grid-cols-3 sm:divide-x sm:divide-white/25">
        {numeri.map(([nome, valore]) => (
          <span
            key={nome}
            className="flex items-baseline justify-between gap-4 px-5 py-3 sm:block sm:px-8 sm:py-5"
          >
            <span className="block text-sm text-neutral-400">{nome}</span>
            <span className="block text-2xl font-semibold tabular-nums sm:text-3xl">
              {valore}
            </span>
          </span>
        ))}
      </output>

      <div className="grid gap-6 px-5 py-6 sm:grid-cols-3 sm:gap-10 sm:px-8">
        <Cursore
          label="Persone nel team"
          valore={String(ipotesi.persone)}
          min={1}
          max={10}
          value={ipotesi.persone}
          onChange={(e) =>
            setIpotesi({ ...ipotesi, persone: e.target.valueAsNumber })
          }
        />
        <Cursore
          label="Richieste al mese"
          valore={formatoIntero(ipotesi.richieste)}
          min={500}
          max={4000}
          step={100}
          value={ipotesi.richieste}
          onChange={(e) =>
            setIpotesi({ ...ipotesi, richieste: e.target.valueAsNumber })
          }
        />
        <label className="flex cursor-pointer items-center gap-4">
          <input
            type="checkbox"
            role="switch"
            checked={ipotesi.assistente}
            onChange={(e) =>
              setIpotesi({ ...ipotesi, assistente: e.target.checked })
            }
            className="relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full border border-white/50 transition-colors before:absolute before:top-1/2 before:left-1 before:size-4.5 before:-translate-y-1/2 before:rounded-full before:bg-white before:transition-transform checked:bg-white checked:before:translate-x-5 checked:before:bg-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white motion-reduce:before:transition-none"
          />
          <span className="text-sm text-neutral-400">
            Assistente automatico che risolve il 40% delle richieste
          </span>
        </label>
      </div>
    </div>
  );
}
