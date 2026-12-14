import "server-only";

import {
  associaAzienda,
  creaTrattativa,
  HubspotError,
  hubspotConfigurato,
  inDemoPrenotata,
  salvaContatto,
  spostaInProva,
  trovaOCreaAzienda,
} from "@/lib/hubspot";
import { sonoPersoneDemo } from "@/lib/onboarding/demo";
import { dominioAziendale, etichettaRuolo, leadScore } from "@/lib/scoring";
import { createAdminClient, type AdminClient } from "@/lib/supabase/admin";

// HubSpot è un di più: nessuna di queste funzioni fa fallire l'app. Ciò che non
// parte resta segnato nel database e si ritenta alla visita o richiesta dopo.

/** Dopo questo tempo un invio rimasto a metà si considera interrotto. */
const SCADENZA_INVIO_MS = 2 * 60 * 1000;
const MAX_RICHIESTE = 5;

function liberoOScaduto() {
  const limite = new Date(Date.now() - SCADENZA_INVIO_MS).toISOString();
  return `in_corso_dal.is.null,in_corso_dal.lt.${limite}`;
}

/** Messaggio senza dati personali, da registrare. */
function descrivi(error: unknown): string {
  if (error instanceof HubspotError) return error.message;
  return `Errore interno ${(error as { code?: string })?.code ?? "sconosciuto"}`;
}

function oggi(): string {
  // "sv-SE" scrive le date come AAAA-MM-GG.
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format();
}

/** Esegue un lavoro accessorio: registra l'errore e non lo propaga. */
async function inSicurezza(lavoro: (db: AdminClient) => Promise<void>) {
  if (!hubspotConfigurato()) return;
  const db = createAdminClient();
  if (!db) {
    console.error("HubSpot: manca SUPABASE_SECRET_KEY, sincronizzazione saltata.");
    return;
  }
  try {
    await lavoro(db);
  } catch (error) {
    console.error("HubSpot: sincronizzazione non riuscita:", descrivi(error));
  }
}

// ------------------------------------------------------------ Richieste demo

async function inviaRichiesta(db: AdminClient, id: string) {
  const { data: r, error } = await db
    .from("richieste_demo")
    .update({ in_corso_dal: new Date().toISOString() })
    .eq("id", id)
    .is("inviata_il", null)
    .or(liberoOScaduto())
    .select()
    .maybeSingle();
  if (error) throw error;
  if (!r) return; // Già inviata, o la sta inviando un'altra richiesta.

  try {
    const azienda = await trovaOCreaAzienda({
      nome: r.azienda,
      dominio: dominioAziendale(r.email),
      numeroDipendenti: r.numero_dipendenti,
    });
    const contatto = await salvaContatto({
      email: r.email,
      nome: r.nome,
      azienda: r.azienda,
      ruolo: etichettaRuolo(r.ruolo),
      leadScore: leadScore({
        email: r.email,
        numeroDipendenti: r.numero_dipendenti,
        teamSupporto: r.team_supporto,
        ruolo: r.ruolo,
      }),
    });
    await associaAzienda(contatto, azienda);

    // Chi ripete la richiesta prima della demo non apre una seconda trattativa.
    const precedente = await trattativaDemo(db, r.email);
    const trattativa =
      precedente && (await inDemoPrenotata(precedente))
        ? precedente
        : await creaTrattativa({
            nome: `${r.azienda} – OpsTwin`,
            fase: "demo",
            contatto,
            azienda,
          });
    const { error } = await db
      .from("richieste_demo")
      .update({
        inviata_il: new Date().toISOString(),
        in_corso_dal: null,
        ultimo_errore: null,
        hubspot_deal_id: trattativa,
      })
      .eq("id", id);
    if (error) throw error;
  } catch (error) {
    await db
      .from("richieste_demo")
      .update({
        in_corso_dal: null,
        tentativi: r.tentativi + 1,
        ultimo_errore: descrivi(error),
      })
      .eq("id", id);
    throw error;
  }
}

/** Trattativa dell'ultima richiesta di demo già inviata con questa email. */
async function trattativaDemo(
  db: AdminClient,
  email: string,
): Promise<string | null> {
  const { data, error } = await db
    .from("richieste_demo")
    .select("hubspot_deal_id")
    .eq("email", email)
    .not("hubspot_deal_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.hubspot_deal_id ?? null;
}

/** Invia le richieste di demo in attesa, comprese quelle fallite in passato. */
export async function inviaRichiesteDemo() {
  await inSicurezza(async (db) => {
    const { data, error } = await db
      .from("richieste_demo")
      .select("id")
      .is("inviata_il", null)
      .order("tentativi")
      .order("created_at")
      .limit(MAX_RICHIESTE);
    if (error) throw error;
    for (const { id } of data) {
      await inSicurezza((db) => inviaRichiesta(db, id));
    }
  });
}

// ------------------------------------------------------------ Utenti dell'app

async function caricaUtente(db: AdminClient, userId: string) {
  const [{ data: auth, error: erroreAuth }, { data: profilo, error }] =
    await Promise.all([
      db.auth.admin.getUserById(userId),
      db
        .from("profiles")
        .select(
          `nome, organization:organizations(nome, numero_dipendenti,
             departments(onboarding_completato_il, members(nome), scenarios(count)))`,
        )
        .eq("id", userId)
        .maybeSingle(),
    ]);
  if (erroreAuth) throw erroreAuth;
  if (error) throw error;
  return { email: auth.user.email?.toLowerCase(), profilo };
}

async function inviaUtente(
  db: AdminClient,
  stato: { user_id: string; ultimo_accesso: string; hubspot_deal_id: string | null },
) {
  const { email, profilo } = await caricaUtente(db, stato.user_id);
  if (!email) return;

  // Il form demo conosce ruolo e dimensioni che l'app non chiede.
  const { data: demo, error } = await db
    .from("richieste_demo")
    .select("ruolo, numero_dipendenti, team_supporto")
    .eq("email", email)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;

  const organizzazione = profilo?.organization;
  const reparto = organizzazione?.departments[0];
  const persone = reparto?.members.map(({ nome }) => nome) ?? [];
  const numeroDipendenti =
    organizzazione?.numero_dipendenti ?? demo?.numero_dipendenti;

  const azienda =
    organizzazione &&
    (await trovaOCreaAzienda({
      nome: organizzazione.nome,
      dominio: dominioAziendale(email),
      numeroDipendenti,
    }));
  const contatto = await salvaContatto({
    email,
    nome: profilo?.nome,
    azienda: organizzazione?.nome,
    leadScore: leadScore({
      email,
      numeroDipendenti,
      // Il team dell'azienda di esempio non dice nulla su quello vero.
      teamSupporto:
        persone.length > 0 && !sonoPersoneDemo(persone)
          ? persone.length
          : demo?.team_supporto,
      ruolo: demo?.ruolo,
    }),
    uso: {
      onboardingCompletato: Boolean(reparto?.onboarding_completato_il),
      scenariCreati: reparto?.scenarios[0]?.count ?? 0,
      ultimoAccesso: stato.ultimo_accesso,
    },
  });

  // La trattativa nasce quando c'è l'azienda; prima c'è solo il contatto.
  if (!organizzazione || !azienda) return;
  await associaAzienda(contatto, azienda);
  if (stato.hubspot_deal_id) return;

  // Chi aveva prenotato una demo prosegue con la stessa trattativa.
  const daDemo = await trattativaDemo(db, email);
  let trattativa: string;
  if (daDemo && (await inDemoPrenotata(daDemo))) {
    await spostaInProva(daDemo);
    trattativa = daDemo;
  } else {
    trattativa = await creaTrattativa({
      nome: `${organizzazione.nome} – OpsTwin`,
      fase: "prova",
      contatto,
      azienda,
    });
  }
  const { error: erroreStato } = await db
    .from("crm_contatti")
    .update({ hubspot_deal_id: trattativa })
    .eq("user_id", stato.user_id);
  if (erroreStato) throw erroreStato;
}

async function sincronizza(db: AdminClient, userId: string) {
  const { error } = await db.from("crm_contatti").upsert({
    user_id: userId,
    ultimo_accesso: oggi(),
    richiesto_il: new Date().toISOString(),
  });
  if (error) throw error;

  // Un solo invio alla volta per utente, altrimenti due richieste vicine
  // creerebbero due trattative. Chi arriva durante l'invio lo fa ripetere.
  for (let giro = 0; giro < 3; giro++) {
    const inizio = new Date().toISOString();
    const { data: stato, error } = await db
      .from("crm_contatti")
      .update({ in_corso_dal: inizio })
      .eq("user_id", userId)
      .or(liberoOScaduto())
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!stato) return;

    try {
      await inviaUtente(db, stato);
    } catch (error) {
      await db
        .from("crm_contatti")
        .update({ in_corso_dal: null, ultimo_errore: descrivi(error) })
        .eq("user_id", userId);
      throw error;
    }
    const { data: dopo, error: erroreFine } = await db
      .from("crm_contatti")
      .update({ in_corso_dal: null, ultimo_errore: null, sincronizzato_il: inizio })
      .eq("user_id", userId)
      .select("richiesto_il")
      .single();
    if (erroreFine) throw erroreFine;
    if (Date.parse(dopo.richiesto_il) <= Date.parse(inizio)) return;
  }
}

/** Porta in HubSpot lo stato attuale dell'utente. Si può ripetere senza danni. */
export async function sincronizzaUtente(userId: string) {
  await inSicurezza((db) => sincronizza(db, userId));
}

/** A ogni visita: una volta al giorno, o subito se l'ultimo invio è fallito. */
export async function registraVisita(userId: string) {
  await inSicurezza(async (db) => {
    const { data, error } = await db
      .from("crm_contatti")
      .select("ultimo_accesso, richiesto_il, sincronizzato_il")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    const aggiornato =
      data?.ultimo_accesso === oggi() &&
      data.sincronizzato_il !== null &&
      Date.parse(data.sincronizzato_il) >= Date.parse(data.richiesto_il);
    if (aggiornato) return;
    await inSicurezza((db) => sincronizza(db, userId));
    await inviaRichiesteDemo();
  });
}
