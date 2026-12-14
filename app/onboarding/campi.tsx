"use client";

import {
  Controller,
  type Control,
  type FieldError as ErroreCampo,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";

import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** Input con etichetta, aiuto ed errore. Accetta le props di register(). */
export function Campo({
  label,
  aiuto,
  errore,
  ...props
}: React.ComponentProps<typeof Input> & {
  id: string;
  label: string;
  aiuto?: string;
  errore?: ErroreCampo;
}) {
  const idAiuto = aiuto && `${props.id}-aiuto`;
  const idErrore = errore && `${props.id}-errore`;

  return (
    <Field data-invalid={Boolean(errore)}>
      <FieldLabel htmlFor={props.id}>{label}</FieldLabel>
      <Input
        aria-invalid={Boolean(errore)}
        aria-describedby={
          [idAiuto, idErrore].filter(Boolean).join(" ") || undefined
        }
        {...props}
      />
      {aiuto && <FieldDescription id={idAiuto}>{aiuto}</FieldDescription>}
      {errore && <FieldError id={idErrore}>{errore.message}</FieldError>}
    </Field>
  );
}

/** Scelta multipla: il valore del campo è l'elenco delle opzioni attive. */
export function GruppoCheckbox<
  TInput extends FieldValues,
  TOutput extends FieldValues,
>({
  control,
  name,
  legenda,
  opzioni,
}: {
  control: Control<TInput, unknown, TOutput>;
  name: FieldPath<TInput>;
  legenda: string;
  opzioni: { valore: string | number; label: string }[];
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => {
        const scelti: (string | number)[] = field.value;
        return (
          <FieldSet>
            <FieldLegend variant="label">{legenda}</FieldLegend>
            <div className="flex flex-wrap gap-x-5 gap-y-3">
              {opzioni.map(({ valore, label }, i) => {
                const id = `${name}-${valore}`;
                return (
                  <Field key={valore} orientation="horizontal" className="w-auto">
                    <Checkbox
                      id={id}
                      ref={i === 0 ? field.ref : undefined}
                      checked={scelti.includes(valore)}
                      aria-invalid={Boolean(error)}
                      onCheckedChange={(attivo) =>
                        field.onChange(
                          attivo
                            ? [...scelti, valore]
                            : scelti.filter((v) => v !== valore),
                        )
                      }
                    />
                    <FieldLabel htmlFor={id} className="font-normal">
                      {label}
                    </FieldLabel>
                  </Field>
                );
              })}
            </div>
            {error && <FieldError>{error.message}</FieldError>}
          </FieldSet>
        );
      }}
    />
  );
}
