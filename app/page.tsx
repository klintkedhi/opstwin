import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import Link from "next/link";

import { OGGI, teamEsempio } from "@/components/sito/esempio";
import { FormDemo } from "@/components/sito/form-demo";
import { Simulatore } from "@/components/sito/simulatore";
import { summarizeScenario, type ScenarioChange } from "@/lib/engine";

const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
});

const TITOLO_PAGINA = "OpsTwin: quanto costa ogni decisione sul tuo team di supporto";
const DESCRIZIONE =
  "Crea il gemello digitale del tuo team di supporto e prova assunzioni, uscite e chatbot prima di decidere: tempi, costi e SLA in 15 minuti.";

export const metadata: Metadata = {
  title: { absolute: TITOLO_PAGINA },
  description: DESCRIZIONE,
  openGraph: {
    title: TITOLO_PAGINA,
    description: DESCRIZIONE,
    siteName: "OpsTwin",
    locale: "it_IT",
    type: "website",
  },
};

const TITOLO =
  "font-[family-name:var(--font-archivo)] font-bold tracking-[-0.035em] text-balance [font-stretch:115%]";
const CONTENUTO = "mx-auto w-full max-w-6xl px-5 sm:px-8";
const SEZIONE = "py-20 sm:py-32";

const DOMANDE = [
  {
    domanda: "Se esce una persona, reggiamo?",
    testo:
      "Lo scopri quando la coda è già lunga, e assumere richiede mesi.",
  },
  {
    domanda: "Il chatbot si ripaga?",
    testo:
      "Il fornitore promette ore risparmiate. Nessuno ti dice quante ne libera nel tuo team.",
  },
  {
    domanda: "Se i ticket crescono, quante persone servono?",
    testo:
      "A intuito si assume troppo tardi, oppure una persona di troppo.",
  },
];

const PASSI = [
  {
    nome: "Descrivi il team",
    testo:
      "Persone, categorie di ticket, orari e strumenti: quattro schermate. Oppure parti da un'azienda di esempio.",
  },
  {
    nome: "Guarda la situazione di oggi",
    testo:
      "Utilizzo del team, attesa media, ticket entro lo SLA, costo per ticket e il punto più in sofferenza.",
  },
  {
    nome: "Prova le alternative",
    testo:
      "Aggiungi o togli persone, cambia i volumi, adotta uno strumento. Poi confronta gli scenari e condividi il report.",
  },
];

const CHATBOT: ScenarioChange = {
  tipo: "adotta_strumento",
  strumento: {
    id: "chatbot",
    nome: "Chatbot",
    costoMensile: 300,
    effetti: [{ categoriaId: null, deflessionePct: 20, riduzioneTempoPct: 0 }],
  },
};
const ESEMPI: { domanda: string; modifiche: ScenarioChange[] }[] = [
  { domanda: "Un chatbot che risolve il 20% dei ticket", modifiche: [CHATBOT] },
  {
    domanda: "Una persona lascia il team",
    modifiche: [{ tipo: "rimuovi_persona", personaId: "p0" }],
  },
  {
    domanda: "I ticket crescono del 60%",
    modifiche: [{ tipo: "crescita_volumi", percentuale: 60 }],
  },
];

const PIANI = [
  {
    nome: "Starter",
    prezzo: 49,
    include: ["1 reparto", "Fino a 10 persone", "5 scenari salvati"],
  },
  {
    nome: "Pro",
    prezzo: 149,
    include: [
      "1 reparto",
      "Persone illimitate",
      "Scenari illimitati",
      "Esportazione in PDF",
      "Link condivisi",
    ],
  },
];

const FAQ = [
  {
    domanda: "Quali dati mi servono per iniziare?",
    risposta:
      "Quante persone siete, quanto costano e quante ore lavorano, quanti ticket ricevete al mese e quanti minuti richiedono in media. Vanno bene anche stime: potrai affinarle con dati più precisi.",
  },
  {
    domanda: "Come vengono calcolati i tempi di attesa?",
    risposta:
      "Con Erlang C, il modello matematico delle code usato per dimensionare i centri di assistenza. I risultati sono medie mensili stimate, non una previsione di ogni singola giornata.",
  },
  {
    domanda: "Serve la carta di credito per provare?",
    risposta: "No. La prova dura 14 giorni e non chiediamo la carta.",
  },
  {
    domanda: "Chi vede i dati della mia azienda?",
    risposta:
      "Solo chi accede con il tuo account. Se condividi un report, chi ha il link vede indicatori e costi totali, mai l'elenco delle persone o i loro costi. Puoi revocare il link quando vuoi.",
  },
  {
    domanda: "Funziona anche per altri reparti?",
    risposta: "Per ora solo per il supporto clienti.",
  },
];

function ProvaGratis({ scuro = false }: { scuro?: boolean }) {
  return (
    <Link
      href="/login"
      className={`inline-flex h-12 items-center px-6 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 ${
        scuro
          ? "bg-black text-white outline-black hover:bg-neutral-700"
          : "bg-white text-black outline-white hover:bg-neutral-300"
      }`}
    >
      Prova gratis
    </Link>
  );
}

function Titolo({ children }: { children: React.ReactNode }) {
  return (
    <h2 className={`${TITOLO} max-w-4xl text-4xl leading-[1.05] sm:text-6xl`}>
      {children}
    </h2>
  );
}

export default function SitoPage() {
  const team = teamEsempio(OGGI);

  return (
    <div className={`${archivo.variable} bg-white text-black`}>
      <div className="bg-black text-white">
        <header
          className={`${CONTENUTO} flex h-18 items-center justify-between gap-6`}
        >
          <span className={`${TITOLO} text-xl`}>OpsTwin</span>
          <nav aria-label="Principale" className="flex items-center gap-7 text-sm">
            {[
              ["#come-funziona", "Come funziona"],
              ["#prezzi", "Prezzi"],
              ["#demo", "Prenota una demo"],
            ].map(([href, testo]) => (
              <a
                key={href}
                href={href}
                className="hidden underline-offset-4 hover:underline sm:block"
              >
                {testo}
              </a>
            ))}
            <Link
              href="/login"
              className="border border-white/50 px-4 py-2 font-medium transition-colors hover:bg-white hover:text-black"
            >
              Accedi
            </Link>
          </nav>
        </header>

        <section className={`${CONTENUTO} pt-14 pb-20 sm:pt-20 sm:pb-28`}>
          <h1 className={`${TITOLO} max-w-5xl text-[clamp(2.1rem,5.4vw,4.25rem)] leading-[1.02]`}>
            In 15 minuti sai quanto ti costa davvero ogni decisione sul tuo team di
            supporto.
          </h1>
          <div className="mt-8 mb-12 flex flex-col gap-8 sm:mb-16 lg:flex-row lg:items-end lg:justify-between">
            <p className="max-w-xl text-lg leading-relaxed text-neutral-300">
              OpsTwin crea un gemello digitale del tuo team. Cambi qualcosa nel
              modello e vedi l&apos;effetto su tempi, costi e livello di servizio,
              prima di farlo davvero.
            </p>
            <div className="flex shrink-0 flex-wrap items-center gap-x-7 gap-y-4">
              <ProvaGratis />
              <a href="#demo" className="underline underline-offset-4">
                Prenota una demo
              </a>
            </div>
          </div>
          <Simulatore />
        </section>
      </div>

      <main>
        <section className={`${CONTENUTO} ${SEZIONE}`}>
          <Titolo>Assumere, sostituire, automatizzare: oggi si decide a intuito.</Titolo>
          <ul className="mt-14 sm:mt-20">
            {DOMANDE.map(({ domanda, testo }) => (
              <li
                key={domanda}
                className="grid gap-4 border-t border-black py-8 md:grid-cols-2 md:gap-16"
              >
                <h3 className="text-2xl leading-tight font-semibold text-balance">
                  {domanda}
                </h3>
                <p className="max-w-xl text-lg leading-relaxed text-neutral-600">
                  {testo}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section id="come-funziona" className="bg-neutral-100">
          <div className={`${CONTENUTO} ${SEZIONE}`}>
            <Titolo>Dai tuoi numeri alla decisione in tre passi.</Titolo>
            <ol className="mt-14 grid gap-10 sm:mt-20 md:grid-cols-3">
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

        <section className={`${CONTENUTO} ${SEZIONE}`}>
          <Titolo>La risposta arriva in una frase.</Titolo>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-neutral-600">
            Calcolate da OpsTwin su un team di esempio: 5 persone, 2.000 ticket al
            mese, 12 minuti per ticket.
          </p>
          <dl className="mt-12">
            {ESEMPI.map(({ domanda, modifiche }) => (
              <div key={domanda} className="border-t border-black py-8">
                <dt className="text-neutral-600">{domanda}</dt>
                <dd className="mt-3 max-w-4xl text-2xl leading-snug font-semibold text-pretty sm:text-3xl">
                  {summarizeScenario(team, modifiche)}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="prezzi" className="bg-neutral-100">
          <div className={`${CONTENUTO} ${SEZIONE}`}>
            <Titolo>Provi gratis per 14 giorni, senza carta.</Titolo>
            <div className="mt-14 grid gap-6 sm:mt-20 md:grid-cols-2">
              {PIANI.map(({ nome, prezzo, include }) => (
                <div key={nome} className="flex flex-col border border-black bg-white p-6 sm:p-10">
                  <h3 className="text-xl font-semibold">{nome}</h3>
                  <p className="mt-4">
                    <span className={`${TITOLO} text-5xl sm:text-6xl`}>{prezzo} €</span>{" "}
                    <span className="text-neutral-600">al mese</span>
                  </p>
                  <ul className="mt-8 mb-10 grid gap-2">
                    {include.map((voce) => (
                      <li key={voce} className="border-t border-neutral-300 pt-2">
                        {voce}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto">
                    <ProvaGratis scuro />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-6 text-neutral-600">
              Con il pagamento annuale, 2 mesi sono gratis.
            </p>
          </div>
        </section>

        <section className={`${CONTENUTO} ${SEZIONE}`}>
          <Titolo>Domande frequenti</Titolo>
          <div className="mt-14 border-b border-black">
            {FAQ.map(({ domanda, risposta }) => (
              <details key={domanda} className="group border-t border-black">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-xl font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden">
                  {domanda}
                  <span aria-hidden className="text-2xl font-normal group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="max-w-2xl pb-8 text-lg leading-relaxed text-neutral-600">
                  {risposta}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <div className="bg-black text-white">
        <section
          id="demo"
          className={`${CONTENUTO} ${SEZIONE} grid gap-12 lg:grid-cols-2 lg:gap-20`}
        >
          <div>
            <h2 className={`${TITOLO} text-4xl leading-[1.05] sm:text-6xl`}>
              Vuoi vederlo con i tuoi numeri?
            </h2>
            <p className="mt-6 mb-8 max-w-md text-lg leading-relaxed text-neutral-300">
              Prenota una demo: partiamo dal tuo team e proviamo insieme la
              decisione che hai davanti. Se preferisci fare da solo, comincia
              subito.
            </p>
            <ProvaGratis />
          </div>
          <FormDemo />
        </section>
        <footer className="border-t border-white/25">
          <div className={`${CONTENUTO} flex flex-wrap items-center justify-between gap-6 py-8 text-sm text-neutral-400`}>
            <span>OpsTwin</span>
            <div className="flex gap-6">
              <Link href="/privacy" className="underline-offset-4 hover:underline">
                Privacy
              </Link>
              <Link href="/login" className="underline-offset-4 hover:underline">
                Accedi all&apos;app
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
