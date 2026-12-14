import { calculateCapacity, calculateUtilization, utilizationStatus } from "./capacity";
import type { Member, Team, UtilizationStatus } from "./types";
import { calculateWorkload } from "./workload";

export type MemberWorkload = {
  personaId: string;
  nome: string;
  caricoOre: number;
  capacitaOre: number;
  /** null se c'è carico ma nessuna capacità. */
  utilizzoPct: number | null;
  statoUtilizzo: UtilizationStatus;
};

export type CategoryHours = { categoriaId: string; nome: string; ore: number };

export type Distribution = {
  perPersona: MemberWorkload[];
  perCategoria: CategoryHours[];
  /** Categorie con ore da lavorare ma nessuno che possa gestirle. */
  scoperte: CategoryHours[];
};

const handles = (member: Member, categoriaId: string) =>
  member.competenze?.includes(categoriaId) ?? true;

/** Divide le ore di ogni categoria tra chi la gestisce, in base alla capacità. */
export function distributeWorkload(team: Team): Distribution {
  const ore = new Map(
    calculateWorkload(team).perCategoria.map((c) => [c.categoriaId, c.ore]),
  );
  const perCategoria = team.categories.map(({ id, nome }) => ({
    categoriaId: id,
    nome,
    ore: ore.get(id) ?? 0,
  }));
  const persone = team.members.map((member) => ({
    member,
    capacitaOre: calculateCapacity([member], team.fattoreProduttivita),
    caricoOre: 0,
  }));
  const scoperte: CategoryHours[] = [];

  for (const categoria of perCategoria) {
    if (categoria.ore === 0) continue;
    const competenti = persone.filter(
      ({ member, capacitaOre }) =>
        capacitaOre > 0 && handles(member, categoria.categoriaId),
    );
    const capacita = competenti.reduce((sum, p) => sum + p.capacitaOre, 0);
    if (capacita === 0) scoperte.push(categoria);
    for (const persona of competenti) {
      persona.caricoOre += (categoria.ore * persona.capacitaOre) / capacita;
    }
  }

  return {
    perCategoria,
    scoperte,
    perPersona: persone.map(({ member, capacitaOre, caricoOre }) => {
      const utilizzo = calculateUtilization(caricoOre, capacitaOre);
      return {
        personaId: member.id,
        nome: member.nome,
        caricoOre,
        capacitaOre,
        utilizzoPct: utilizzo === null ? null : utilizzo * 100,
        statoUtilizzo: utilizationStatus(utilizzo),
      };
    }),
  };
}

export type CriticalPoint =
  | { tipo: "categoria_scoperta"; categoria: CategoryHours }
  | { tipo: "persona"; persona: MemberWorkload }
  | {
      tipo: "categoria";
      categoria: CategoryHours;
      /** % delle ore totali del team. */
      quotaPct: number;
    }
  | { tipo: "nessuno" };

/** Punti di utilizzo sotto cui due persone sono considerate alla pari. */
const PARITA = 0.5;

/** Categoria o persona più in difficoltà (PRD, sezione 3). */
export function findCriticalPoint({
  perPersona,
  perCategoria,
  scoperte,
}: Distribution): CriticalPoint {
  const perOre = (a: CategoryHours, b: CategoryHours) => b.ore - a.ore;

  const scoperta = [...scoperte].sort(perOre)[0];
  if (scoperta) return { tipo: "categoria_scoperta", categoria: scoperta };

  const categoria = [...perCategoria].sort(perOre)[0];
  if (!categoria || categoria.ore === 0) return { tipo: "nessuno" };

  const [prima, seconda] = [...perPersona].sort(
    (a, b) => (b.utilizzoPct ?? 0) - (a.utilizzoPct ?? 0),
  );
  if (
    prima &&
    seconda &&
    (prima.utilizzoPct ?? 0) - (seconda.utilizzoPct ?? 0) > PARITA
  ) {
    return { tipo: "persona", persona: prima };
  }

  const totale = perCategoria.reduce((sum, { ore }) => sum + ore, 0);
  return { tipo: "categoria", categoria, quotaPct: (categoria.ore / totale) * 100 };
}
