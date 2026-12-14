"use client";

import { Campo } from "@/app/onboarding/campi";
import { Voce } from "@/app/onboarding/passo-form";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import type { Team } from "@/lib/engine";
import type { ModificaInput } from "@/lib/scenari/schema";
import type { ErroriModifica } from "@/lib/scenari/valuta";

type Tipo = ModificaInput["tipo"];

const TITOLI: Record<Tipo, string> = {
  aggiungi_persona: "Persona in più",
  rimuovi_persona: "Persona in meno",
  cambia_ore: "Cambio di orario",
  crescita_volumi: "Volume di ticket",
  adotta_strumento: "Nuovo strumento",
  cambia_aht: "Tempo per ticket",
};

/** Pulsanti "aggiungi" con i valori di partenza, presi dalla baseline. */
export const NUOVE_MODIFICHE: readonly {
  nome: string;
  crea: (team: Team) => ModificaInput;
}[] = [
  {
    nome: TITOLI.aggiungi_persona,
    crea: ({ categories }) => ({
      tipo: "aggiungi_persona",
      persona: {
        id: crypto.randomUUID(),
        nome: "Nuova persona",
        costoMensile: "",
        oreSettimanali: 40,
        competenze: categories.map(({ id }) => id),
      },
    }),
  },
  {
    nome: TITOLI.rimuovi_persona,
    crea: () => ({ tipo: "rimuovi_persona", personaId: "" }),
  },
  {
    nome: TITOLI.cambia_ore,
    crea: () => ({ tipo: "cambia_ore", personaId: "", oreSettimanali: "" }),
  },
  {
    nome: TITOLI.crescita_volumi,
    crea: () => ({ tipo: "crescita_volumi", percentuale: "" }),
  },
  {
    nome: TITOLI.adotta_strumento,
    crea: () => ({
      tipo: "adotta_strumento",
      strumento: {
        id: crypto.randomUUID(),
        nome: "",
        costoMensile: "",
        effetti: [],
      },
    }),
  },
  {
    nome: TITOLI.cambia_aht,
    crea: () => ({ tipo: "cambia_aht", categoriaId: "", ahtMinuti: "" }),
  },
];

/** I numeri salvati tornano nel campo con la virgola. */
const testo = (valore: string | number) =>
  typeof valore === "number" ? String(valore).replace(".", ",") : valore;

type CampoProps = React.ComponentProps<typeof Campo>;

/** Campo di testo o numero controllato dalla bozza. */
function CampoBozza({
  valore,
  errore,
  onValore,
  ...props
}: Pick<CampoProps, "id" | "label" | "aiuto" | "placeholder" | "inputMode"> & {
  valore: string | number;
  errore?: string;
  onValore: (valore: string) => void;
}) {
  return (
    <Campo
      {...props}
      value={testo(valore)}
      onChange={(e) => onValore(e.target.value)}
      errore={errore ? { type: "custom", message: errore } : undefined}
    />
  );
}

function Scelta({
  id,
  label,
  valore,
  opzioni,
  vuoto,
  errore,
  onValore,
}: {
  id: string;
  label: string;
  valore: string;
  opzioni: readonly { id: string; nome: string }[];
  /** Testo dell'opzione senza valore. */
  vuoto: string;
  errore?: string;
  onValore: (id: string) => void;
}) {
  return (
    <Field data-invalid={Boolean(errore)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <select
        id={id}
        value={valore}
        aria-invalid={Boolean(errore)}
        aria-describedby={errore && `${id}-errore`}
        onChange={(e) => onValore(e.target.value)}
        className="h-8 w-full min-w-0 rounded-lg border border-input bg-background px-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm"
      >
        <option value="">{vuoto}</option>
        {opzioni.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nome}
          </option>
        ))}
      </select>
      {errore && <FieldError id={`${id}-errore`}>{errore}</FieldError>}
    </Field>
  );
}

type CampiProps<T extends Tipo> = {
  id: string;
  team: Team;
  modifica: Extract<ModificaInput, { tipo: T }>;
  /** Messaggio del campo, se va mostrato. */
  errore: (campo: string) => string | undefined;
  onChange: (modifica: ModificaInput) => void;
};

const DUE_COLONNE = "grid items-start gap-4 sm:grid-cols-2";

function AggiungiPersona({
  id,
  team,
  modifica,
  errore,
  onChange,
}: CampiProps<"aggiungi_persona">) {
  const { persona } = modifica;
  const cambia = (parte: Partial<typeof persona>) =>
    onChange({ ...modifica, persona: { ...persona, ...parte } });
  const erroreCompetenze = errore("persona.competenze");

  return (
    <>
      <div className={DUE_COLONNE}>
        <CampoBozza
          id={`${id}-nome`}
          label="Nome o ruolo"
          valore={persona.nome}
          errore={errore("persona.nome")}
          onValore={(nome) => cambia({ nome })}
        />
        <CampoBozza
          id={`${id}-costo`}
          label="Costo mensile (€)"
          inputMode="decimal"
          placeholder="3000"
          valore={persona.costoMensile}
          errore={errore("persona.costoMensile")}
          onValore={(costoMensile) => cambia({ costoMensile })}
        />
        <CampoBozza
          id={`${id}-ore`}
          label="Ore a settimana"
          inputMode="decimal"
          valore={persona.oreSettimanali}
          errore={errore("persona.oreSettimanali")}
          onValore={(oreSettimanali) => cambia({ oreSettimanali })}
        />
      </div>
      <FieldSet>
        <FieldLegend variant="label">Quali categorie gestisce?</FieldLegend>
        <div className="flex flex-wrap gap-x-5 gap-y-3">
          {team.categories.map((c) => (
            <Field key={c.id} orientation="horizontal" className="w-auto">
              <Checkbox
                id={`${id}-${c.id}`}
                checked={persona.competenze.includes(c.id)}
                onCheckedChange={(attivo) =>
                  cambia({
                    competenze: attivo
                      ? [...persona.competenze, c.id]
                      : persona.competenze.filter((v) => v !== c.id),
                  })
                }
              />
              <FieldLabel htmlFor={`${id}-${c.id}`} className="font-normal">
                {c.nome}
              </FieldLabel>
            </Field>
          ))}
        </div>
        {erroreCompetenze && <FieldError>{erroreCompetenze}</FieldError>}
      </FieldSet>
    </>
  );
}

function RimuoviPersona({
  id,
  team,
  modifica,
  errore,
  onChange,
}: CampiProps<"rimuovi_persona">) {
  return (
    <Scelta
      id={`${id}-persona`}
      label="Chi lascia il team?"
      vuoto="Scegli…"
      valore={modifica.personaId}
      opzioni={team.members}
      errore={errore("personaId")}
      onValore={(personaId) => onChange({ ...modifica, personaId })}
    />
  );
}

function CambiaOre({
  id,
  team,
  modifica,
  errore,
  onChange,
}: CampiProps<"cambia_ore">) {
  return (
    <div className={DUE_COLONNE}>
      <Scelta
        id={`${id}-persona`}
        label="Persona"
        vuoto="Scegli…"
        valore={modifica.personaId}
        opzioni={team.members}
        errore={errore("personaId")}
        onValore={(personaId) =>
          onChange({
            ...modifica,
            personaId,
            // Si parte dalle ore attuali, così il campo non resta vuoto.
            oreSettimanali:
              team.members.find((m) => m.id === personaId)?.oreSettimanali ?? "",
          })
        }
      />
      <CampoBozza
        id={`${id}-ore`}
        label="Nuove ore a settimana"
        inputMode="decimal"
        aiuto="0 se è assente tutto il mese. Il costo resta uguale."
        valore={modifica.oreSettimanali}
        errore={errore("oreSettimanali")}
        onValore={(oreSettimanali) => onChange({ ...modifica, oreSettimanali })}
      />
    </div>
  );
}

function CrescitaVolumi({
  id,
  team,
  modifica,
  errore,
  onChange,
}: CampiProps<"crescita_volumi">) {
  return (
    <div className={DUE_COLONNE}>
      <Scelta
        id={`${id}-categoria`}
        label="Categoria"
        vuoto="Tutte le categorie"
        valore={modifica.categoriaId ?? ""}
        opzioni={team.categories}
        errore={errore("categoriaId")}
        onValore={(categoriaId) =>
          onChange({ ...modifica, categoriaId: categoriaId || undefined })
        }
      />
      <CampoBozza
        id={`${id}-percentuale`}
        label="Variazione (%)"
        aiuto="Con il segno meno se i ticket calano."
        placeholder="30"
        valore={modifica.percentuale}
        errore={errore("percentuale")}
        onValore={(percentuale) => onChange({ ...modifica, percentuale })}
      />
    </div>
  );
}

function AdottaStrumento({
  id,
  team,
  modifica,
  errore,
  onChange,
}: CampiProps<"adotta_strumento">) {
  const { strumento } = modifica;
  const { effetti } = strumento;
  const cambia = (parte: Partial<typeof strumento>) =>
    onChange({ ...modifica, strumento: { ...strumento, ...parte } });

  function cambiaEffetto(
    categoriaId: string,
    parte: Partial<(typeof effetti)[number]>,
  ) {
    const esiste = effetti.some((e) => e.categoriaId === categoriaId);
    const tutti = esiste
      ? effetti
      : [...effetti, { categoriaId, deflessionePct: 0, riduzioneTempoPct: 0 }];
    cambia({
      effetti: tutti.map((e) =>
        e.categoriaId === categoriaId ? { ...e, ...parte } : e,
      ),
    });
  }

  return (
    <>
      <div className={DUE_COLONNE}>
        <CampoBozza
          id={`${id}-nome`}
          label="Nome"
          placeholder="Chatbot"
          valore={strumento.nome}
          errore={errore("strumento.nome")}
          onValore={(nome) => cambia({ nome })}
        />
        <CampoBozza
          id={`${id}-costo`}
          label="Costo mensile (€)"
          inputMode="decimal"
          placeholder="300"
          valore={strumento.costoMensile}
          errore={errore("strumento.costoMensile")}
          onValore={(costoMensile) => cambia({ costoMensile })}
        />
      </div>
      {team.categories.map((c) => {
        const i = effetti.findIndex((e) => e.categoriaId === c.id);
        return (
          <FieldSet key={c.id}>
            <FieldLegend variant="label">{c.nome}</FieldLegend>
            <div className={DUE_COLONNE}>
              <CampoBozza
                id={`${id}-${c.id}-deflessione`}
                label="Risolti in automatico (%)"
                inputMode="decimal"
                valore={effetti[i]?.deflessionePct ?? 0}
                errore={errore(`strumento.effetti.${i}.deflessionePct`)}
                onValore={(deflessionePct) =>
                  cambiaEffetto(c.id, { deflessionePct })
                }
              />
              <CampoBozza
                id={`${id}-${c.id}-riduzione`}
                label="Tempo risparmiato sugli altri (%)"
                inputMode="decimal"
                valore={effetti[i]?.riduzioneTempoPct ?? 0}
                errore={errore(`strumento.effetti.${i}.riduzioneTempoPct`)}
                onValore={(riduzioneTempoPct) =>
                  cambiaEffetto(c.id, { riduzioneTempoPct })
                }
              />
            </div>
          </FieldSet>
        );
      })}
    </>
  );
}

function CambiaAht({
  id,
  team,
  modifica,
  errore,
  onChange,
}: CampiProps<"cambia_aht">) {
  return (
    <div className={DUE_COLONNE}>
      <Scelta
        id={`${id}-categoria`}
        label="Categoria"
        vuoto="Scegli…"
        valore={modifica.categoriaId}
        opzioni={team.categories}
        errore={errore("categoriaId")}
        onValore={(categoriaId) =>
          onChange({
            ...modifica,
            categoriaId,
            // Si parte dal tempo attuale, così il campo non resta vuoto.
            ahtMinuti:
              team.categories.find((c) => c.id === categoriaId)?.ahtMinuti ?? "",
          })
        }
      />
      <CampoBozza
        id={`${id}-aht`}
        label="Nuovo tempo medio (minuti)"
        inputMode="decimal"
        valore={modifica.ahtMinuti}
        errore={errore("ahtMinuti")}
        onValore={(ahtMinuti) => onChange({ ...modifica, ahtMinuti })}
      />
    </div>
  );
}

/** Riquadro con i campi di una modifica. */
export function CampiModifica({
  modifica,
  errori,
  mostraErrori,
  onRimuovi,
  ...props
}: {
  id: string;
  team: Team;
  modifica: ModificaInput;
  errori: ErroriModifica | null;
  mostraErrori: boolean;
  onChange: (modifica: ModificaInput) => void;
  onRimuovi: () => void;
}) {
  const comuni = {
    ...props,
    errore: (campo: string) => (mostraErrori ? errori?.[campo] : undefined),
  };

  function campi() {
    switch (modifica.tipo) {
      case "aggiungi_persona":
        return <AggiungiPersona {...comuni} modifica={modifica} />;
      case "rimuovi_persona":
        return <RimuoviPersona {...comuni} modifica={modifica} />;
      case "cambia_ore":
        return <CambiaOre {...comuni} modifica={modifica} />;
      case "crescita_volumi":
        return <CrescitaVolumi {...comuni} modifica={modifica} />;
      case "adotta_strumento":
        return <AdottaStrumento {...comuni} modifica={modifica} />;
      case "cambia_aht":
        return <CambiaAht {...comuni} modifica={modifica} />;
    }
  }

  return (
    <Voce titolo={TITOLI[modifica.tipo]} onRimuovi={onRimuovi}>
      {campi()}
      {/* I conflitti tra modifiche si segnalano subito. */}
      {errori?.[""] && <FieldError>{errori[""]}</FieldError>}
    </Voce>
  );
}
