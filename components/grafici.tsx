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

import { formatoIntero, formatoOre } from "@/lib/formato";

type SerieOre = { chiave: string; nome: string; colore: string };

const CARICO: SerieOre = { chiave: "carico", nome: "Carico", colore: "#257de0" };
const CAPACITA: SerieOre = {
  chiave: "capacita",
  nome: "Capacità",
  colore: "#8c8c8c",
};

const SPESSORE = 18;
const INCHIOSTRO = "var(--muted-foreground)";

const accorcia = (nome: string) =>
  nome.length > 18 ? `${nome.slice(0, 17)}…` : nome;

/** Barre orizzontali in ore al mese, con una o due serie per riga. */
function GraficoOre<T extends { id: string; nome: string }>({
  dati,
  serie,
  descrizione,
}: {
  dati: readonly T[];
  serie: readonly SerieOre[];
  descrizione: string;
}) {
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
        margin={{ top: 4, right: 56, bottom: 0, left: 0 }}
        barGap={2}
      >
        <CartesianGrid horizontal={false} stroke="var(--border)" />
        <XAxis
          type="number"
          tickFormatter={(n) => formatoIntero(Number(n))}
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
          formatter={(valore) => `${formatoOre(Number(valore))} al mese`}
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
              formatter={(valore) => formatoOre(Number(valore))}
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
    <GraficoOre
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
    <GraficoOre dati={dati} serie={[CARICO, CAPACITA]} descrizione={descrizione} />
  );
}
