import "server-only";

// API CRM di HubSpot. Il token vive solo sul server e non finisce mai nei log,
// così come email e nomi contenuti nelle risposte di errore.
const BASE = "https://api.hubapi.com";
const TIMEOUT_MS = 8000;

/** Etichette delle fasi nella pipeline delle trattative. */
export const FASI = { demo: "Demo prenotata", prova: "Prova attiva" } as const;
export type Fase = keyof typeof FASI;

/** Il messaggio è sicuro da registrare: non contiene dati personali. */
export class HubspotError extends Error {
  constructor(
    messaggio: string,
    readonly stato?: number,
  ) {
    super(messaggio);
  }
}

export function hubspotConfigurato(): boolean {
  return Boolean(process.env.HUBSPOT_ACCESS_TOKEN);
}

async function chiama<T>(
  metodo: "GET" | "POST" | "PATCH" | "PUT",
  percorso: string,
  corpo?: unknown,
): Promise<T> {
  let risposta: Response;
  try {
    risposta = await fetch(`${BASE}${percorso}`, {
      method: metodo,
      headers: {
        Authorization: `Bearer ${process.env.HUBSPOT_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new HubspotError("HubSpot non risponde");
  }
  const testo = await risposta.text().catch(() => "");
  if (!risposta.ok) {
    // Il testo può riportare l'email: si tengono solo i nomi delle proprietà.
    const proprieta = [...new Set(testo.match(/opstwin_[a-z_]+/g))].join(", ");
    throw new HubspotError(
      `HubSpot ha risposto ${risposta.status}${proprieta ? ` (proprietà: ${proprieta})` : ""}`,
      risposta.status,
    );
  }
  try {
    return (testo ? JSON.parse(testo) : undefined) as T;
  } catch {
    throw new HubspotError("Risposta di HubSpot non leggibile", risposta.status);
  }
}

type Proprieta = Record<string, string>;
type Oggetto = { id: string; properties: Record<string, string | null> };

const senzaVuoti = (proprieta: Record<string, string | undefined>): Proprieta =>
  Object.fromEntries(
    Object.entries(proprieta).filter((p): p is [string, string] => Boolean(p[1])),
  );

export type DatiContatto = {
  email: string;
  nome?: string;
  azienda?: string;
  ruolo?: string;
  telefono?: string;
  settore?: string;
  leadScore: number;
  /** Solo per chi usa l'app. */
  uso?: {
    onboardingCompletato: boolean;
    scenariCreati: number;
    /** AAAA-MM-GG */
    ultimoAccesso: string;
  };
};

/** Crea o aggiorna il contatto con questa email; restituisce l'id. */
export async function salvaContatto(dati: DatiContatto): Promise<string> {
  const [nome, ...cognome] = (dati.nome ?? "").trim().split(/\s+/);
  const properties = senzaVuoti({
    firstname: nome,
    lastname: cognome.join(" "),
    company: dati.azienda,
    jobtitle: dati.ruolo,
    phone: dati.telefono,
    // Testo libero: sull'azienda HubSpot accetta solo le voci di un suo elenco.
    industry: dati.settore,
    opstwin_lead_score: String(dati.leadScore),
    opstwin_onboarding_completato: dati.uso && String(dati.uso.onboardingCompletato),
    opstwin_scenari_creati: dati.uso && String(dati.uso.scenariCreati),
    opstwin_ultimo_accesso: dati.uso?.ultimoAccesso,
  });
  const aggiorna = () =>
    chiama<Oggetto>(
      "PATCH",
      `/crm/v3/objects/contacts/${encodeURIComponent(dati.email)}?idProperty=email`,
      { properties },
    );

  try {
    return (await aggiorna()).id;
  } catch (error) {
    if (!(error instanceof HubspotError) || error.stato !== 404) throw error;
  }
  try {
    const creato = await chiama<Oggetto>("POST", "/crm/v3/objects/contacts", {
      properties: { ...properties, email: dati.email },
    });
    return creato.id;
  } catch (error) {
    // 409: creato nel frattempo da qualcun altro.
    if (error instanceof HubspotError && error.stato === 409) {
      return (await aggiorna()).id;
    }
    throw error;
  }
}

/** Cerca l'azienda per dominio (o per nome, se manca) e la crea se non c'è. */
export async function trovaOCreaAzienda({
  nome,
  dominio,
  numeroDipendenti,
}: {
  nome: string;
  dominio: string | null;
  numeroDipendenti?: number | null;
}): Promise<string> {
  const { results } = await chiama<{ results: Oggetto[] }>(
    "POST",
    "/crm/v3/objects/companies/search",
    {
      filterGroups: [
        {
          filters: [
            {
              propertyName: dominio ? "domain" : "name",
              operator: "EQ",
              value: dominio ?? nome,
            },
          ],
        },
      ],
      limit: 1,
    },
  );
  if (results[0]) return results[0].id;

  const creata = await chiama<Oggetto>("POST", "/crm/v3/objects/companies", {
    properties: senzaVuoti({
      name: nome,
      domain: dominio ?? undefined,
      numberofemployees: numeroDipendenti ? String(numeroDipendenti) : undefined,
    }),
  });
  return creata.id;
}

export async function associaAzienda(contatto: string, azienda: string) {
  await chiama(
    "PUT",
    `/crm/v4/objects/contacts/${contatto}/associations/default/companies/${azienda}`,
  );
}

type Pipeline = { id: string; stages: { id: string; label: string }[] };

async function caricaPipeline(): Promise<Pipeline[]> {
  const { results } = await chiama<{ results: Pipeline[] }>(
    "GET",
    "/crm/v3/pipelines/deals",
  );
  return results;
}

/**
 * HubSpot assegna da solo gli id delle fasi: si cercano per etichetta, così
 * non c'è nessun codice da copiare.
 */
function trovaFase(
  results: Pipeline[],
  fase: Fase,
): { pipeline: string; id: string } {
  const etichetta = FASI[fase].toLowerCase();
  for (const pipeline of results) {
    const trovata = pipeline.stages.find(
      ({ label }) => label.trim().toLowerCase() === etichetta,
    );
    if (trovata) return { pipeline: pipeline.id, id: trovata.id };
  }
  throw new HubspotError(`In HubSpot manca la fase "${FASI[fase]}"`);
}

const HUBSPOT_DEFINED = "HUBSPOT_DEFINED";
const TRATTATIVA_CONTATTO = 3;
const TRATTATIVA_AZIENDA = 341;

/** Crea la trattativa collegata a contatto e azienda; restituisce l'id. */
export async function creaTrattativa({
  nome,
  fase,
  descrizione,
  contatto,
  azienda,
}: {
  nome: string;
  fase: Fase;
  descrizione?: string;
  contatto: string;
  azienda: string;
}): Promise<string> {
  const { pipeline, id } = trovaFase(await caricaPipeline(), fase);
  const collega = (a: string, tipo: number) => ({
    to: { id: a },
    types: [{ associationCategory: HUBSPOT_DEFINED, associationTypeId: tipo }],
  });
  const creata = await chiama<Oggetto>("POST", "/crm/v3/objects/deals", {
    properties: senzaVuoti({
      dealname: nome,
      pipeline,
      dealstage: id,
      description: descrizione,
    }),
    associations: [
      collega(contatto, TRATTATIVA_CONTATTO),
      collega(azienda, TRATTATIVA_AZIENDA),
    ],
  });
  return creata.id;
}

export type TrattativaAperta = { id: string; fase: Fase; descrizione: string };

/**
 * Trattativa del contatto ferma in "Prova attiva" o, se non c'è, in "Demo
 * prenotata". Quelle portate avanti a mano o chiuse non contano.
 */
export async function trovaTrattativaAperta(
  contatto: string,
): Promise<TrattativaAperta | null> {
  const { associations } = await chiama<{
    associations?: { deals?: { results: { id: string }[] } };
  }>("GET", `/crm/v3/objects/contacts/${contatto}?associations=deals`);
  const ids = [...new Set(associations?.deals?.results.map(({ id }) => id))];
  if (ids.length === 0) return null;

  const [pipeline, { results }] = await Promise.all([
    caricaPipeline(),
    chiama<{ results: Oggetto[] }>("POST", "/crm/v3/objects/deals/batch/read", {
      properties: ["dealstage", "description"],
      inputs: ids.slice(0, 100).map((id) => ({ id })),
    }),
  ]);
  for (const fase of ["prova", "demo"] as const) {
    const stage = trovaFase(pipeline, fase).id;
    const trovata = results.find((t) => t.properties.dealstage === stage);
    if (trovata) {
      return {
        id: trovata.id,
        fase,
        descrizione: trovata.properties.description ?? "",
      };
    }
  }
  return null;
}

/** Aggiunge una nota in fondo alla descrizione, senza toccare il resto. */
export async function annotaTrattativa(
  { id, descrizione }: TrattativaAperta,
  nota: string,
) {
  // Già scritta da un tentativo interrotto a metà.
  if (descrizione.includes(nota)) return;
  await chiama("PATCH", `/crm/v3/objects/deals/${id}`, {
    properties: { description: descrizione ? `${descrizione}\n\n${nota}` : nota },
  });
}

export async function spostaInProva(trattativa: string) {
  const { pipeline, id } = trovaFase(await caricaPipeline(), "prova");
  await chiama("PATCH", `/crm/v3/objects/deals/${trattativa}`, {
    properties: { pipeline, dealstage: id },
  });
}
