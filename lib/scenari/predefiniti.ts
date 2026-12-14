import { distributeWorkload, type Team } from "@/lib/engine";

import type { Modifica } from "./schema";

/** Persona con più ore di lavoro: la sua uscita è il caso da provare. */
function personaPiuCarica(team: Team): string | undefined {
  return distributeWorkload(team).perPersona.reduce<
    { personaId: string; caricoOre: number } | undefined
  >((max, p) => (max && max.caricoOre >= p.caricoOre ? max : p), undefined)
    ?.personaId;
}

/** La categoria "semplice" per nome, altrimenti quella più rapida da gestire. */
function categoriaPiuSemplice({ categories }: Team): string | undefined {
  const perTempo = [...categories].sort((a, b) => a.ahtMinuti - b.ahtMinuti);
  return (perTempo.find(({ nome }) => /semplic/i.test(nome)) ?? perTempo[0])?.id;
}

type Predefinito = {
  slug: string;
  nome: string;
  descrizione: string;
  crea: (team: Team) => Modifica[];
};

export const PREDEFINITI: readonly Predefinito[] = [
  {
    slug: "esce-una-persona",
    nome: "Esce una persona",
    descrizione: "Chi ha più lavoro lascia il team e nessuno viene assunto.",
    crea: (team) => {
      const personaId = personaPiuCarica(team);
      return personaId ? [{ tipo: "rimuovi_persona", personaId }] : [];
    },
  },
  {
    slug: "ticket-30",
    nome: "Ticket +30%",
    descrizione: "I ticket crescono del 30% in tutte le categorie.",
    crea: () => [{ tipo: "crescita_volumi", percentuale: 30 }],
  },
  {
    slug: "chatbot",
    nome: "Chatbot sulle domande semplici",
    descrizione: "Risolve da solo il 40% delle domande semplici, per 300 € al mese.",
    crea: (team) => {
      const categoriaId = categoriaPiuSemplice(team);
      return [
        {
          tipo: "adotta_strumento",
          strumento: {
            id: crypto.randomUUID(),
            nome: "Chatbot",
            costoMensile: 300,
            effetti: categoriaId
              ? [{ categoriaId, deflessionePct: 40, riduzioneTempoPct: 0 }]
              : [],
          },
        },
      ];
    },
  },
];
