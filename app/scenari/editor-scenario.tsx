"use client";

import { Plus, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import { Campo } from "@/app/onboarding/campi";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import type { Team } from "@/lib/engine";
import {
  MAX_MODIFICHE,
  nomeScenarioSchema,
  type Modifica,
  type ModificaInput,
} from "@/lib/scenari/schema";
import { valutaScenario } from "@/lib/scenari/valuta";

import { elimina, salvaScenario } from "./actions";
import { EliminaConConferma } from "./elimina-con-conferma";
import { esegui } from "./esegui";
import { CampiModifica, NUOVE_MODIFICHE } from "./modifiche";
import { RisultatiScenario } from "./risultati";

type Bozza = { key: string; modifica: ModificaInput };

const impronta = (nome: string, bozze: readonly Bozza[]) =>
  JSON.stringify([nome, bozze.map(({ modifica }) => modifica)]);

export function EditorScenario({
  id,
  team,
  nomeIniziale,
  modificheIniziali,
  appenaSalvato = false,
}: {
  /** Assente per uno scenario non ancora salvato. */
  id?: string;
  team: Team;
  nomeIniziale: string;
  modificheIniziali: Modifica[];
  appenaSalvato?: boolean;
}) {
  const router = useRouter();
  const [nome, setNome] = useState(nomeIniziale);
  const [bozze, setBozze] = useState<Bozza[]>(() =>
    modificheIniziali.map((modifica, i) => ({ key: `m${i}`, modifica })),
  );
  const [salvata, setSalvata] = useState(() =>
    id ? impronta(nomeIniziale, bozze) : null,
  );
  const [messaggioSalvato, setMessaggioSalvato] = useState(appenaSalvato);
  // Gli errori dei campi compaiono solo dopo aver provato a salvare.
  const [mostraErrori, setMostraErrori] = useState(false);
  const [errore, setErrore] = useState<string>();
  const [inCorso, startTransition] = useTransition();

  const valutazione = useMemo(
    () => valutaScenario(team, bozze.map(({ modifica }) => modifica)),
    [team, bozze],
  );
  const nomeValido = nomeScenarioSchema.safeParse(nome);
  const completo = nomeValido.success && valutazione.valido;
  const attuale = impronta(nome, bozze);
  const daSalvare = salvata !== attuale;

  function aggiungi(crea: (team: Team) => ModificaInput) {
    const nuova = { key: crypto.randomUUID(), modifica: crea(team) };
    setBozze((prima) => [...prima, nuova]);
  }

  function salva(e: React.FormEvent) {
    e.preventDefault();
    setErrore(undefined);
    setMostraErrori(true);
    if (!completo) return;
    startTransition(async () => {
      const esito = await esegui(() =>
        salvaScenario({ id, nome, modifiche: valutazione.modifiche }),
      );
      if (!esito.ok) {
        setErrore(esito.messaggio);
        return;
      }
      setMostraErrori(false);
      if (id) {
        setSalvata(attuale);
        setMessaggioSalvato(true);
      } else {
        router.replace(`/scenari/${esito.dati}?salvato=1`);
      }
    });
  }

  return (
    <main className="mx-auto grid w-full max-w-5xl gap-6 p-4 py-8">
      <div className="min-w-0">
        <Link
          href="/scenari"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          Tutti gli scenari
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight break-words">
          {nome.trim() || "Nuovo scenario"}
        </h1>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-2">
        <form onSubmit={salva} noValidate className="grid min-w-0 gap-5">
          <Campo
            id="nome-scenario"
            label="Nome dello scenario"
            placeholder="Es. Assumiamo una persona part-time"
            maxLength={120}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            errore={
              mostraErrori && !nomeValido.success
                ? { type: "custom", message: nomeValido.error.issues[0].message }
                : undefined
            }
          />

          <section className="grid gap-4">
            <h2 className="font-medium">Cosa cambia rispetto a oggi</h2>
            {bozze.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Aggiungi una o più modifiche: i risultati si aggiornano subito.
              </p>
            )}
            {bozze.map(({ key, modifica }, i) => (
              <CampiModifica
                key={key}
                id={key}
                team={team}
                modifica={modifica}
                errori={valutazione.errori[i]}
                mostraErrori={mostraErrori}
                onChange={(nuova) =>
                  setBozze((prima) =>
                    prima.map((b) => (b.key === key ? { key, modifica: nuova } : b)),
                  )
                }
                onRimuovi={() =>
                  setBozze((prima) => prima.filter((b) => b.key !== key))
                }
              />
            ))}
            <div className="flex flex-wrap gap-2">
              {NUOVE_MODIFICHE.map(({ nome, crea }) => (
                <Button
                  key={nome}
                  type="button"
                  variant="outline"
                  disabled={bozze.length >= MAX_MODIFICHE}
                  onClick={() => aggiungi(crea)}
                >
                  <Plus /> {nome}
                </Button>
              ))}
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-3 border-t pt-5">
            <Button type="submit" size="lg" disabled={inCorso || !daSalvare}>
              {inCorso ? "Salvataggio…" : "Salva scenario"}
            </Button>
            {id && (
              <EliminaConConferma
                elimina={() => elimina(id)}
                nome={nomeIniziale}
                onEliminato={() => router.replace("/scenari")}
              />
            )}
            <p role="status" className="text-sm text-muted-foreground">
              {daSalvare
                ? id && "Modifiche non salvate"
                : messaggioSalvato && "Scenario salvato"}
            </p>
            {mostraErrori && !completo ? (
              <FieldError className="w-full">
                Completa i campi segnalati prima di salvare.
              </FieldError>
            ) : (
              errore && <FieldError className="w-full">{errore}</FieldError>
            )}
          </div>
        </form>

        <div className="grid min-w-0 gap-4 lg:sticky lg:top-6">
          {!valutazione.valido && (
            <p className="flex gap-2 text-sm text-muted-foreground">
              <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              Alcune modifiche sono incomplete e non sono ancora nel calcolo.
            </p>
          )}
          <RisultatiScenario valutazione={valutazione} />
        </div>
      </div>
    </main>
  );
}
