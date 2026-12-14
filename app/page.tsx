import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import Link from "next/link";

import {
  DisegnoInformazioni,
  DisegnoMappa,
  DisegnoPersone,
  DisegnoProcesso,
} from "@/components/sito/disegni";
import { OGGI, valutaEsempio, type Ipotesi } from "@/components/sito/esempio";
import { Simulatore } from "@/components/sito/simulatore";
import { formatoAttesa, formatoEuro, formatoPercentuale } from "@/lib/formato";

const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
});

export const metadata: Metadata = {
  title: { absolute: "OpsTwin: prova le decisioni prima di prenderle" },
  description:
    "Mappiamo i processi della tua azienda e ne creiamo un gemello digitale: cambi qualcosa nel modello e vedi l'effetto prima di farlo davvero.",
};

const TITOLO =
  "font-[family-name:var(--font-archivo)] font-bold tracking-[-0.035em] text-balance [font-stretch:115%]";
const CONTENUTO = "mx-auto w-full max-w-6xl px-5 sm:px-8";

const SERVIZI = [
  {
    nome: "Mappatura dei processi",
    testo:
      "Ricostruiamo con chi ci lavora come si svolgono davvero le attività: passaggi, responsabili, tempi e punti in cui il lavoro si ferma.",
    Disegno: DisegnoMappa,
  },
  {
    nome: "Gemello digitale dei processi",
    testo:
      "Trasformiamo la mappa in un modello che calcola. Aumenti i volumi, togli un passaggio, aggiungi uno strumento: il modello ti dice cosa cambia.",
    Disegno: DisegnoProcesso,
  },
  {
    nome: "Gemello digitale delle informazioni",
    testo:
      "Seguiamo i dati da dove nascono a chi li usa. Emergono i doppi inserimenti, i file che conosce una persona sola e le informazioni che arrivano tardi.",
    Disegno: DisegnoInformazioni,
  },
  {
    nome: "Gemello digitale del team",
    testo:
      "Ruoli, competenze, ore e carichi in un unico modello. Serve a distribuire meglio il lavoro, non a controllare le singole persone.",
    Disegno: DisegnoPersone,
  },
];

const PASSI = [
  {
    nome: "Mappiamo",
    testo:
      "Partiamo da un solo reparto. Raccogliamo attività, volumi, tempi e strumenti.",
  },
  {
    nome: "Modelliamo",
    testo:
      "Costruiamo il gemello digitale e lo confrontiamo con i tuoi numeri reali.",
  },
  {
    nome: "Simuliamo",
    testo:
      "Proviamo le alternative sul modello e le mettiamo una accanto all'altra.",
  },
  {
    nome: "Miglioriamo",
    testo:
      "Applichi la scelta migliore. Il modello resta tuo, pronto per la prossima.",
  },
];

const SCENARI: { nome: string; ipotesi: Ipotesi }[] = [
  { nome: "Oggi", ipotesi: OGGI },
  { nome: "Una persona lascia il team", ipotesi: { ...OGGI, persone: 4 } },
  { nome: "Le richieste crescono del 30%", ipotesi: { ...OGGI, richieste: 2600 } },
  {
    nome: "Crescono del 30%, con un assistente automatico",
    ipotesi: { ...OGGI, richieste: 2600, assistente: true },
  },
];

function Pulsante() {
  return (
    <Link
      href="/login"
      className="inline-flex h-12 items-center bg-white px-6 font-semibold text-black outline-white transition-colors hover:bg-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-4"
    >
      Prova il gemello digitale
    </Link>
  );
}

export default function SitoPage() {
  return (
    <div className={`${archivo.variable} bg-white text-black`}>
      <div className="bg-black text-white">
        <header
          className={`${CONTENUTO} flex h-18 items-center justify-between gap-6`}
        >
          <span className={`${TITOLO} text-xl`}>OpsTwin</span>
          <nav aria-label="Principale" className="flex items-center gap-7 text-sm">
            <a href="#servizi" className="hidden underline-offset-4 hover:underline sm:block">
              Servizi
            </a>
            <a href="#metodo" className="hidden underline-offset-4 hover:underline sm:block">
              Come lavoriamo
            </a>
            <a href="#esempio" className="hidden underline-offset-4 hover:underline sm:block">
              Un esempio
            </a>
            <Link
              href="/login"
              className="border border-white/50 px-4 py-2 font-medium transition-colors hover:bg-white hover:text-black"
            >
              Accedi
            </Link>
          </nav>
        </header>

        <section className={`${CONTENUTO} pt-14 pb-20 sm:pt-20 sm:pb-28`}>
          <h1 className={`${TITOLO} max-w-5xl text-[clamp(2.5rem,7.2vw,5.75rem)] leading-[0.98]`}>
            Prova le decisioni prima di prenderle.
          </h1>
          <div className="mt-8 mb-12 flex flex-col gap-8 sm:mb-16 lg:flex-row lg:items-end lg:justify-between">
            <p className="max-w-xl text-lg leading-relaxed text-neutral-300">
              Mappiamo i processi della tua azienda e ne creiamo un gemello
              digitale. Cambi qualcosa nel modello e vedi l&apos;effetto, prima di
              farlo davvero.
            </p>
            <div className="shrink-0">
              <Pulsante />
            </div>
          </div>
          <Simulatore />
        </section>
      </div>

      <main>
        <section id="servizi" className={`${CONTENUTO} scroll-mt-8 py-20 sm:py-32`}>
          <h2 className={`${TITOLO} max-w-3xl text-4xl leading-[1.05] sm:text-6xl`}>
            Rendiamo visibile come lavora la tua azienda.
          </h2>
          <ul className="mt-14 sm:mt-20">
            {SERVIZI.map(({ nome, testo, Disegno }) => (
              <li
                key={nome}
                className="grid items-center gap-8 border-t border-black py-10 md:grid-cols-[1fr_20rem] md:gap-16 lg:py-14"
              >
                <div>
                  <h3 className={`${TITOLO} text-2xl leading-tight sm:text-4xl`}>
                    {nome}
                  </h3>
                  <p className="mt-4 max-w-xl text-lg leading-relaxed text-neutral-600">
                    {testo}
                  </p>
                </div>
                <Disegno />
              </li>
            ))}
          </ul>
        </section>

        <section id="metodo" className="scroll-mt-0 bg-neutral-100">
          <div className={`${CONTENUTO} py-20 sm:py-32`}>
            <h2 className={`${TITOLO} max-w-3xl text-4xl leading-[1.05] sm:text-6xl`}>
              Un reparto alla volta, senza fermare il lavoro.
            </h2>
            <ol className="mt-14 grid gap-10 sm:mt-20 sm:grid-cols-2 lg:grid-cols-4">
              {PASSI.map(({ nome, testo }, i) => (
                <li key={nome} className="border-t-4 border-black pt-5">
                  <h3 className="text-xl font-semibold">
                    {i + 1}. {nome}
                  </h3>
                  <p className="mt-2 leading-relaxed text-neutral-600">{testo}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="esempio" className={`${CONTENUTO} scroll-mt-8 py-20 sm:py-32`}>
          <h2 className={`${TITOLO} max-w-3xl text-4xl leading-[1.05] sm:text-6xl`}>
            Che cosa succede se…
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-neutral-600">
            Un esempio calcolato con il nostro modello: 5 persone, 2.000 richieste
            al mese, 12 minuti per richiesta.
          </p>
          <div className="mt-12">
            <table className="block w-full text-left sm:table">
              <thead className="block text-sm text-neutral-600 sm:table-header-group">
                <tr className="grid grid-cols-3 items-end gap-x-4 border-b border-black sm:table-row">
                  <th scope="col" className="col-span-3 pt-3 font-normal sm:py-3 sm:pr-6">Scenario</th>
                  <th scope="col" className="py-3 font-normal sm:pr-6 sm:text-right">Team occupato</th>
                  <th scope="col" className="py-3 font-normal sm:pr-6 sm:text-right">Attesa media</th>
                  <th scope="col" className="py-3 font-normal sm:text-right">Costo per richiesta</th>
                </tr>
              </thead>
              <tbody className="block text-lg tabular-nums sm:table-row-group">
                {SCENARI.map(({ nome, ipotesi }) => {
                  const { utilizzo, servizio, costoPerTicket } =
                    valutaEsempio(ipotesi);
                  return (
                    <tr key={nome} className="grid grid-cols-3 gap-x-4 border-b border-neutral-300 py-5 sm:table-row">
                      <th scope="row" className="col-span-3 pb-2 font-semibold sm:py-5 sm:pr-6">{nome}</th>
                      <td className="sm:py-5 sm:pr-6 sm:text-right">
                        {formatoPercentuale((utilizzo ?? 0) * 100)}
                      </td>
                      <td className="sm:py-5 sm:pr-6 sm:text-right">
                        {servizio.stato === "calcolato"
                          ? formatoAttesa(servizio.attesaMediaMinuti)
                          : "Cresce sempre"}
                      </td>
                      <td className="sm:py-5 sm:text-right">
                        {formatoEuro(costoPerTicket ?? 0)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <div className="bg-black text-white">
        <section className={`${CONTENUTO} py-20 sm:py-32`}>
          <h2 className={`${TITOLO} max-w-4xl text-4xl leading-[1.02] sm:text-7xl`}>
            Parti da un reparto. Bastano pochi dati.
          </h2>
          <p className="mt-6 mb-10 max-w-xl text-lg leading-relaxed text-neutral-300">
            Inserisci il tuo team di assistenza, oppure carica l&apos;azienda di
            esempio e guarda come funziona.
          </p>
          <Pulsante />
        </section>
        <footer className="border-t border-white/25">
          <div className={`${CONTENUTO} flex items-center justify-between gap-6 py-8 text-sm text-neutral-400`}>
            <span>OpsTwin</span>
            <Link href="/login" className="underline-offset-4 hover:underline">
              Accedi all&apos;app
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
