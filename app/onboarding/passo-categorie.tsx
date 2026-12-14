"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useFieldArray, useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  categorieSchema,
  type CategorieDati,
  type CategorieInput,
  type TeamInput,
} from "@/lib/onboarding/schema";

import { salvaCategorie } from "./actions";
import { Campo, GruppoCheckbox } from "./campi";
import { esegui, PassoForm, Voce, type PassoProps } from "./passo-form";

export function PassoCategorie({
  valori,
  persone,
  onIndietro,
  onSalvato,
}: PassoProps<CategorieInput> & { persone: TeamInput["persone"] }) {
  const tutte = persone.map(({ id }) => id);
  const nuovaCategoria = (): CategorieInput["categorie"][number] => ({
    id: crypto.randomUUID(),
    nome: "",
    volumeMensile: "",
    ahtMinuti: "",
    personeIds: tutte,
  });

  const {
    control,
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CategorieInput, unknown, CategorieDati>({
    resolver: zodResolver(categorieSchema),
    defaultValues: {
      categorie:
        valori.categorie.length > 0
          ? valori.categorie.map((c) => ({
              ...c,
              // Ignora le persone tolte tornando al passo precedente.
              personeIds: c.personeIds.filter((id) => tutte.includes(id)),
            }))
          : [nuovaCategoria()],
    },
  });
  const { fields, append, remove } = useFieldArray({
    control,
    name: "categorie",
    keyName: "key",
  });

  const invia = handleSubmit(async (dati) => {
    const esito = await esegui(() => salvaCategorie(dati));
    if (esito.ok) onSalvato(getValues(), esito.completato);
    else setError("root", { message: esito.messaggio });
  });

  return (
    <PassoForm
      titolo="Quali ticket ricevete?"
      descrizione="Bastano stime: volumi di un mese normale e tempo medio per gestire un ticket."
      errore={errors.root?.message}
      inCorso={isSubmitting}
      onSubmit={invia}
      onIndietro={() => onIndietro?.(getValues())}
    >
      {fields.map((field, i) => {
        const errore = errors.categorie?.[i];
        return (
          <Voce
            key={field.key}
            titolo={`Categoria ${i + 1}`}
            onRimuovi={fields.length > 1 ? () => remove(i) : undefined}
          >
            <div className="grid items-start gap-4 sm:grid-cols-3">
              <Campo
                id={`categoria-${i}-nome`}
                label="Nome"
                placeholder="Fatturazione"
                errore={errore?.nome}
                {...register(`categorie.${i}.nome`)}
              />
              <Campo
                id={`categoria-${i}-volume`}
                label="Ticket al mese"
                inputMode="numeric"
                placeholder="500"
                errore={errore?.volumeMensile}
                {...register(`categorie.${i}.volumeMensile`)}
              />
              <Campo
                id={`categoria-${i}-aht`}
                label="Minuti per ticket"
                inputMode="decimal"
                placeholder="12"
                errore={errore?.ahtMinuti}
                {...register(`categorie.${i}.ahtMinuti`)}
              />
            </div>
            <GruppoCheckbox
              control={control}
              name={`categorie.${i}.personeIds`}
              legenda="Chi la gestisce?"
              opzioni={persone.map(({ id, nome }) => ({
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
        onClick={() => append(nuovaCategoria())}
      >
        <Plus /> Aggiungi categoria
      </Button>
    </PassoForm>
  );
}
