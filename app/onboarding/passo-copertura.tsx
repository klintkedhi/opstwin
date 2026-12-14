"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import {
  coperturaSchema,
  type CoperturaDati,
  type CoperturaInput,
} from "@/lib/onboarding/schema";

import { salvaCopertura } from "./actions";
import { Campo, GruppoCheckbox } from "./campi";
import { esegui, PassoForm, type PassoProps } from "./passo-form";

const GIORNI = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"].map(
  (label, i) => ({ valore: i + 1, label }),
);

export function PassoCopertura({
  valori,
  onIndietro,
  onSalvato,
}: PassoProps<CoperturaInput>) {
  const {
    control,
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CoperturaInput, unknown, CoperturaDati>({
    resolver: zodResolver(coperturaSchema),
    defaultValues: valori,
  });

  const invia = handleSubmit(async (dati) => {
    const esito = await esegui(() => salvaCopertura(dati));
    if (esito.ok) onSalvato(getValues(), esito.completato);
    else setError("root", { message: esito.messaggio });
  });

  return (
    <PassoForm
      titolo="Quando rispondete e con che obiettivo?"
      descrizione="Gli orari in cui il supporto è attivo e il tempo di prima risposta che volete garantire."
      errore={errors.root?.message}
      inCorso={isSubmitting}
      onSubmit={invia}
      onIndietro={() => onIndietro?.(getValues())}
    >
      <GruppoCheckbox
        control={control}
        name="giorni"
        legenda="Giorni di copertura"
        opzioni={GIORNI}
      />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Campo
          id="ora-inizio"
          type="time"
          label="Dalle"
          errore={errors.oraInizio}
          {...register("oraInizio")}
        />
        <Campo
          id="ora-fine"
          type="time"
          label="Alle"
          errore={errors.oraFine}
          {...register("oraFine")}
        />
        <Campo
          id="sla-percentuale"
          label="Ticket da gestire in tempo (%)"
          inputMode="decimal"
          aiuto="Per esempio 80: otto ticket su dieci."
          errore={errors.slaPercentuale}
          {...register("slaPercentuale")}
        />
        <Campo
          id="sla-ore"
          label="Prima risposta entro (ore)"
          inputMode="decimal"
          aiuto="Si contano solo le ore di copertura."
          errore={errors.slaOre}
          {...register("slaOre")}
        />
      </div>
    </PassoForm>
  );
}
