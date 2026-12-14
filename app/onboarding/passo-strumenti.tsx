"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useFieldArray, useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  strumentiSchema,
  type CategorieInput,
  type StrumentiDati,
  type StrumentiInput,
} from "@/lib/onboarding/schema";

import { salvaStrumenti } from "./actions";
import { Campo, GruppoCheckbox } from "./campi";
import { esegui, PassoForm, Voce, type PassoProps } from "./passo-form";

export function PassoStrumenti({
  valori,
  categorie,
  onIndietro,
  onSalvato,
}: PassoProps<StrumentiInput> & { categorie: CategorieInput["categorie"] }) {
  const tutte = categorie.map(({ id }) => id);
  const nuovoStrumento = (): StrumentiInput["strumenti"][number] => ({
    id: crypto.randomUUID(),
    nome: "",
    costoMensile: "",
    categorieIds: tutte,
    deflessionePct: "0",
    riduzioneTempoPct: "0",
  });

  const {
    control,
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<StrumentiInput, unknown, StrumentiDati>({
    resolver: zodResolver(strumentiSchema),
    defaultValues: {
      strumenti: valori.strumenti.map((s) => ({
        ...s,
        // Ignora le categorie tolte tornando ai passi precedenti.
        categorieIds: s.categorieIds.filter((id) => tutte.includes(id)),
      })),
    },
  });
  const { fields, append, remove } = useFieldArray({
    control,
    name: "strumenti",
    keyName: "key",
  });

  const invia = handleSubmit(async (dati) => {
    const esito = await esegui(() => salvaStrumenti(dati));
    if (esito.ok) onSalvato(getValues(), esito.completato);
    else setError("root", { message: esito.messaggio });
  });

  return (
    <PassoForm
      titolo="Quali strumenti usate già?"
      descrizione="Help desk, chatbot, risposte automatiche. Se non ne usate, premi Completa."
      errore={errors.root?.message}
      inCorso={isSubmitting}
      ultimo
      onSubmit={invia}
      onIndietro={() => onIndietro?.(getValues())}
    >
      {fields.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Lascia gli effetti a 0 se i volumi e i tempi che hai inserito ne
          tengono già conto: altrimenti verrebbero contati due volte.
        </p>
      )}
      {fields.map((field, i) => {
        const errore = errors.strumenti?.[i];
        return (
          <Voce
            key={field.key}
            titolo={`Strumento ${i + 1}`}
            onRimuovi={() => remove(i)}
          >
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Campo
                id={`strumento-${i}-nome`}
                label="Nome"
                placeholder="Chatbot"
                errore={errore?.nome}
                {...register(`strumenti.${i}.nome`)}
              />
              <Campo
                id={`strumento-${i}-costo`}
                label="Costo mensile (€)"
                inputMode="decimal"
                placeholder="300"
                errore={errore?.costoMensile}
                {...register(`strumenti.${i}.costoMensile`)}
              />
              <Campo
                id={`strumento-${i}-deflessione`}
                label="Ticket risolti in automatico (%)"
                inputMode="decimal"
                errore={errore?.deflessionePct}
                {...register(`strumenti.${i}.deflessionePct`)}
              />
              <Campo
                id={`strumento-${i}-riduzione`}
                label="Tempo risparmiato sugli altri (%)"
                inputMode="decimal"
                errore={errore?.riduzioneTempoPct}
                {...register(`strumenti.${i}.riduzioneTempoPct`)}
              />
            </div>
            <GruppoCheckbox
              control={control}
              name={`strumenti.${i}.categorieIds`}
              legenda="Su quali categorie ha effetto?"
              opzioni={categorie.map(({ id, nome }) => ({
                valore: id,
                label: nome,
              }))}
            />
          </Voce>
        );
      })}
      <Button
        type="button"
        variant="outline"
        className="justify-self-start"
        onClick={() => append(nuovoStrumento())}
      >
        <Plus /> Aggiungi strumento
      </Button>
    </PassoForm>
  );
}
