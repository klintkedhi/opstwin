"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  formatoEuro,
  formatoIntero,
  formatoOre,
  formatoPercentuale,
} from "@/lib/formato";

type Serie = { chiave: string; nome: string; colore: string };

const CARICO: Serie = { chiave: "carico", nome: "Carico", colore: "#257de0" };
const CAPACITA: Serie = {
  chiave: "capacita",
  nome: "Capacità",
  colore: "#8c8c8c",
};

const SPESSORE = 18;
const INCHIOSTRO = "var(--muted-foreground)";

const accorcia = (nome: string) =>
  nome.length > 18 ? `${nome.slice(0, 17)}…` : nome;

const UNITA = {
  ore: { valore: formatoOre, asse: formatoIntero },
  percentuale: {
    valore: formatoPercentuale,
    asse: (n: number) => `${formatoIntero(n)}%`,
  },
  euro: { valore: formatoEuro, asse: (n: number) => `${formatoIntero(n)} €` },
} as const;

/** Barre orizzontali, con una o due serie per riga. */
function Barre<T extends { id: string; nome: string }>({
  dati,
  serie,
  descrizione,
  unita = "ore",
}: {
  dati: readonly T[];
  serie: readonly Serie[];
  descrizione: string;
  unita?: keyof typeof UNITA;
}) {
  const formato = UNITA[unita];
  const righe = dati.length * (serie.length * (SPESSORE + 2) + 18);
  const nomi = new Map(dati.map(({ id, nome }) => [id, nome]));
  const nomeDi = (id: unknown) => nomi.get(String(id)) ?? "";

  return (
    <div role="group" aria-label={descrizione}>
      <BarChart
        responsive
        data={dati}
        layout="vertical"
        style={{ width: "100%", height: righe + (serie.length > 1 ? 72 : 40) }}
        margin={{ top: 4, right: unita === "euro" ? 80 : 56, bottom: 0, left: 0 }}
        barGap={2}
      >
        <CartesianGrid horizontal={false} stroke="var(--border)" />
        <XAxis
          type="number"
          tickFormatter={(n) => formato.asse(Number(n))}
          tick={{ fill: INCHIOSTRO, fontSize: 12 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="id"
          width={128}
          interval={0}
          tickFormatter={(id) => accorcia(nomeDi(id))}
          tick={{ fill: INCHIOSTRO, fontSize: 12 }}
          axisLine={{ stroke: "#c2c2c2" }}
          tickLine={false}
        />
        <Tooltip
          cursor={{ fill: "var(--muted)" }}
          formatter={(valore) => formato.valore(Number(valore))}
          labelFormatter={nomeDi}
          itemStyle={{ color: "var(--foreground)" }}
          contentStyle={{
            borderRadius: 8,
            borderColor: "var(--border)",
            fontSize: 13,
          }}
        />
        {serie.length > 1 && (
          <Legend
            iconType="square"
            iconSize={10}
            itemSorter={null}
            formatter={(nome) => (
              <span className="text-sm text-muted-foreground">{nome}</span>
            )}
          />
        )}
        {serie.map(({ chiave, nome, colore }) => (
          <Bar
            key={chiave}
            dataKey={chiave}
            name={nome}
            fill={colore}
            barSize={SPESSORE}
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
          >
            <LabelList
              dataKey={chiave}
              position="right"
              formatter={(valore) => formato.valore(Number(valore))}
              fill="var(--foreground)"
              fontSize={12}
            />
          </Bar>
        ))}
      </BarChart>
    </div>
  );
}

export function GraficoCategorie({
  dati,
}: {
  dati: readonly { id: string; nome: string; carico: number }[];
}) {
  return (
    <Barre
      dati={dati}
      serie={[CARICO]}
      descrizione="Ore di lavoro al mese per categoria di ticket"
    />
  );
}

export function GraficoCaricoCapacita({
  dati,
  descrizione,
}: {
  dati: readonly {
    id: string;
    nome: string;
    carico: number;
    capacita: number;
  }[];
  descrizione: string;
}) {
  return (
    <Barre dati={dati} serie={[CARICO, CAPACITA]} descrizione={descrizione} />
  );
}

/** Un indicatore per ogni scenario; "oggi" è in grigio come riferimento. */
export function GraficoConfronto({
  dati,
  nome,
  unita,
}: {
  dati: readonly { id: string; nome: string; valore: number; oggi: boolean }[];
  nome: string;
  unita: "percentuale" | "euro";
}) {
  return (
    <Barre
      dati={dati.map((d) => ({
        ...d,
        fill: d.oggi ? CAPACITA.colore : CARICO.colore,
      }))}
      serie={[{ chiave: "valore", nome, colore: CARICO.colore }]}
      descrizione={`${nome}: confronto tra oggi e gli scenari`}
      unita={unita}
    />
  );
}
