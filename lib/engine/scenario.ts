import type { ScenarioChange, Team } from "./types";

type WithId = { id: string };

/** Sostituisce l'elemento indicato; errore se non esiste. */
function replaceById<T extends WithId>(
  items: readonly T[],
  id: string,
  update: (item: T) => T,
): T[] {
  assertExists(items, id);
  return items.map((item) => (item.id === id ? update(item) : item));
}

function assertExists(items: readonly WithId[], id: string): void {
  if (!items.some((item) => item.id === id)) {
    throw new Error(`Elemento non trovato nel modello: ${id}`);
  }
}

function append<T extends WithId>(items: readonly T[], item: T): T[] {
  if (items.some(({ id }) => id === item.id)) {
    throw new Error(`Elemento già presente nel modello: ${item.id}`);
  }
  return [...items, structuredClone(item)];
}

function applyChange(team: Team, change: ScenarioChange): Team {
  switch (change.tipo) {
    case "aggiungi_persona":
      for (const id of change.persona.competenze ?? []) {
        assertExists(team.categories, id);
      }
      return { ...team, members: append(team.members, change.persona) };

    case "rimuovi_persona":
      assertExists(team.members, change.personaId);
      return {
        ...team,
        members: team.members.filter(({ id }) => id !== change.personaId),
      };

    case "cambia_ore": {
      const { oreSettimanali } = change;
      if (!(oreSettimanali >= 0)) {
        throw new RangeError(`Ore settimanali non valide: ${oreSettimanali}`);
      }
      return {
        ...team,
        members: replaceById(team.members, change.personaId, (member) => ({
          ...member,
          oreSettimanali,
        })),
      };
    }

    case "crescita_volumi": {
      const { percentuale, categoriaId } = change;
      if (!(percentuale >= -100)) {
        throw new RangeError(`Variazione dei volumi non valida: ${percentuale}`);
      }
      if (categoriaId !== undefined) assertExists(team.categories, categoriaId);
      return {
        ...team,
        categories: team.categories.map((category) =>
          categoriaId === undefined || category.id === categoriaId
            ? {
                ...category,
                volumeMensile: category.volumeMensile * (1 + percentuale / 100),
              }
            : category,
        ),
      };
    }

    case "adotta_strumento":
      for (const { categoriaId } of change.strumento.effetti) {
        if (categoriaId !== null) assertExists(team.categories, categoriaId);
      }
      return { ...team, tools: append(team.tools, change.strumento) };

    case "cambia_aht": {
      const { ahtMinuti } = change;
      if (!(ahtMinuti > 0)) {
        throw new RangeError(`AHT non valido: ${ahtMinuti}`);
      }
      return {
        ...team,
        categories: replaceById(
          team.categories,
          change.categoriaId,
          (category) => ({ ...category, ahtMinuti }),
        ),
      };
    }
  }
}

/** Applica le modifiche in ordine e restituisce un nuovo modello. */
export function applyScenario(
  baseline: Team,
  modifiche: readonly ScenarioChange[],
): Team {
  return modifiche.reduce(applyChange, structuredClone(baseline));
}
