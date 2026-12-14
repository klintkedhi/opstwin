import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy",
  // Segnaposto: da togliere quando ci sarà l'informativa vera.
  robots: { index: false },
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-6 px-5 py-16 leading-relaxed">
      <Link href="/" className="text-sm underline underline-offset-4">
        Torna alla pagina iniziale
      </Link>
      <h1 className="text-3xl font-semibold tracking-tight">
        Informativa sulla privacy
      </h1>
      <p className="border-l-4 border-black bg-neutral-100 p-4">
        Questa pagina è un segnaposto. L&apos;informativa completa, conforme al
        GDPR, sarà pubblicata prima dell&apos;apertura del servizio.
      </p>
      <h2 className="text-xl font-semibold">Che cosa registriamo oggi</h2>
      <ul className="grid list-disc gap-3 pl-5">
        <li>
          <strong>Richiesta di demo:</strong> nome, email, azienda, ruolo, numero
          di dipendenti, dimensione del team e, se li indichi, telefono e
          motivo della richiesta, per ricontattarti. Li gestiamo con
          HubSpot.
        </li>
        <li>
          <strong>Uso dell&apos;app:</strong> email, nome, azienda, settore, data
          dell&apos;ultimo accesso e avanzamento nell&apos;app, anche questi in
          HubSpot.
        </li>
        <li>
          <strong>Statistiche:</strong> le azioni principali nell&apos;app,
          collegate al tuo account e alla tua email, con PostHog. Non usiamo cookie
          di tracciamento.
        </li>
      </ul>
      <p>
        I dati del tuo team di supporto (persone, costi, volumi) restano nel
        database di OpsTwin e non vengono inviati a questi servizi.
      </p>
    </main>
  );
}
