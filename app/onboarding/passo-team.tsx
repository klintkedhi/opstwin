"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useFieldArray, useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  teamSchema,
  type TeamDati,
  type TeamInput,
} from "@/lib/onboarding/schema";

import { salvaTeam } from "./actions";
import { Campo } from "./campi";
import { esegui, PassoForm, Voce, type PassoProps } from "./passo-form";

const nuovaPersona = (): TeamInput["persone"][number] => ({
  id: crypto.randomUUID(),
  nome: "",
  costoMensile: "",
  oreSettimanali: "40",
});

export function PassoTeam({ valori, onSalvato }: PassoProps<TeamInput>) {
  const {
    control,
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TeamInput, unknown, TeamDati>({
    resolver: zodResolver(teamSchema),
    defaultValues: {
      persone: valori.persone.length > 0 ? valori.persone : [nuovaPersona()],
    },
  });
  const { fields, append, remove } = useFieldArray({
    control,
    name: "persone",
    keyName: "key",
  });

  const invia = handleSubmit(async (dati) => {
    const esito = await esegui(() => salvaTeam(dati));
    if (esito.ok) onSalvato(getValues(), esito.completato);
    else setError("root", { message: esito.messaggio });
  });

  return (
    <PassoForm
      titolo="Chi lavora nel team di supporto?"
      descrizione="Puoi usare un nome o un ruolo. Il costo è quello totale per l'azienda."
      errore={errors.root?.message}
      inCorso={isSubmitting}
      onSubmit={invia}
    >
      {fields.map((field, i) => {
        const errore = errors.persone?.[i];
        return (
          <Voce
            key={field.key}
            titolo={`Persona ${i + 1}`}
            onRimuovi={fields.length > 1 ? () => remove(i) : undefined}
          >
            <div className="grid items-start gap-4 sm:grid-cols-3">
              <Campo
                id={`persona-${i}-nome`}
                label="Nome o ruolo"
                errore={errore?.nome}
                {...register(`persone.${i}.nome`)}
              />
              <Campo
                id={`persona-${i}-costo`}
                label="Costo mensile (€)"
                inputMode="decimal"
                placeholder="3.000"
                errore={errore?.costoMensile}
                {...register(`persone.${i}.costoMensile`)}
              />
              <Campo
                id={`persona-${i}-ore`}
                label="Ore a settimana"
                inputMode="decimal"
                errore={errore?.oreSettimanali}
                {...register(`persone.${i}.oreSettimanali`)}
              />
            </div>
          </Voce>
        );
      })}
      <Button
        type="button"
        variant="outline"
        className="justify-self-start"
        onClick={() => append(nuovaPersona())}
      >
        <Plus /> Aggiungi persona
      </Button>
    </PassoForm>
  );
}
