# PRD – OpsTwin (nome provvisorio)

Digital twin dei processi aziendali per PMI: modella un dipartimento, simula scenari "what if" e ottieni numeri concreti prima di decidere.

Documento di riferimento per lo sviluppo in Cursor. Ogni prompt di sviluppo deve rispettare quanto scritto qui; se una scelta cambia, aggiorna prima questo file.

---

## 1. Visione e problema

**Problema.** Nelle PMI le decisioni sui team (assumere, sostituire chi se ne va, adottare un nuovo tool, cambiare un processo) si prendono a intuito. Nessuno sa dire con numeri quanto peggiora il servizio se esce una persona, o quante ore libera davvero un chatbot.

**Soluzione.** OpsTwin crea un gemello digitale di un dipartimento: persone, processi, volumi di lavoro e strumenti. Su questo modello l'utente simula scenari e confronta i risultati in termini di tempi, capacità, costi e livello di servizio.

**MVP:** solo il **customer support**. Altri dipartimenti (vendite, amministrazione) arrivano dopo.

**Target iniziale.** PMI italiane da 20 a 200 dipendenti con un team di supporto da 3 a 20 persone. Utente principale: responsabile customer support / operations. Decisore d'acquisto: COO, CEO o responsabile del supporto.

**Promessa commerciale.** "In 15 minuti sai quanto ti costa davvero ogni decisione sul tuo team di supporto."

---

## 2. Funzionalità MVP

### 2.1 Registrazione e onboarding guidato
- Login con email (magic link) tramite Supabase Auth.
- Wizard in 4 passi:
  1. **Team**: nome persona o ruolo, costo mensile, ore settimanali.
  2. **Categorie di ticket**: nome, volume mensile, tempo medio di gestione in minuti (AHT), chi le gestisce (competenze delle persone).
  3. **Orari e obiettivo di servizio**: giorni e ore di copertura, SLA (es. 80% dei ticket con prima risposta entro 4 ore).
  4. **Strumenti attuali**: nome, costo mensile, effetto (riduzione % del tempo su certe categorie o % di ticket risolti in automatico).
- In alternativa: **import CSV** dei ticket (data apertura, categoria, tempo di gestione) da cui il sistema calcola volumi e tempi medi.
- **Dati demo**: pulsante "Prova con un'azienda di esempio" (5 persone, 2.000 ticket/mese, 3 categorie).

### 2.2 Stato attuale (baseline)
Dashboard con: carico di lavoro mensile in ore, capacità disponibile, utilizzo del team (%), tempo medio di attesa stimato, % di ticket entro SLA, costo per ticket, persona o categoria più in sofferenza.

### 2.3 Mappa del processo
Diagramma del flusso del ticket (arrivo → smistamento → gestione → risoluzione/escalation) con tempi e responsabili per passaggio. Visualizzazione con React Flow, modificabile in modo semplice.

### 2.4 Scenari "what if"
L'utente crea uno scenario partendo dalla baseline e applica una o più modifiche:
- **Persone**: aggiungi / rimuovi una persona, cambia ore (part-time, ferie).
- **Volumi**: crescita o calo % dei ticket, per categoria o totale.
- **Strumenti**: adotta un tool (es. chatbot che risolve il 40% delle domande semplici, costo 300 €/mese).
- **Processo**: cambia il tempo medio di una categoria (formazione, nuova procedura).

Ogni scenario mostra gli stessi indicatori della baseline e la differenza rispetto a essa.

### 2.5 Confronto e report
- Confronto affiancato di 2–3 scenari.
- Frase di sintesi generata dai numeri, es. "Il chatbot costa 300 €/mese e libera 62 ore, pari a 0,4 persone a tempo pieno".
- Export PDF e link di condivisione in sola lettura.

### 2.6 Abbonamento
Prova gratuita 14 giorni, poi pagamento con Stripe Checkout; gestione piano dal Customer Portal di Stripe.

### Fuori dallo scope dell'MVP
Integrazioni dirette con help desk (Zendesk, Freshdesk), più dipartimenti, AI che genera il processo da una descrizione testuale, ruoli e permessi avanzati.

---

## 3. Motore di calcolo

Regole di base (tutte in un modulo puro, testabile, senza dipendenze dall'interfaccia: `lib/engine/`):

- **Carico di lavoro (ore/mese)** = Σ per categoria (volume × AHT) ÷ 60, al netto dei ticket risolti in automatico dagli strumenti e delle riduzioni di tempo.
- **Capacità (ore/mese)** = Σ per persona (ore settimanali × 4,33 × fattore di produttività). Fattore di default 0,75 (riunioni, pause, formazione), modificabile.
- **Utilizzo** = carico ÷ capacità. Sopra l'85% segnalare rischio; sopra il 100% la coda cresce senza limite.
- **Tempo di attesa e % entro SLA**: modello a coda Erlang C (M/M/c). Arrivi orari = volume mensile ÷ ore di copertura mensili; c = agenti equivalenti presenti in media = capacità mensile ÷ ore di copertura mensili, **senza arrotondare** (estensione di Erlang C ai valori decimali); tempo di servizio = AHT medio pesato. Se utilizzo ≥ 100% mostrare "SLA non raggiungibile" invece di un numero.
- **Costo per ticket** = (costo persone + costo strumenti) ÷ ticket gestiti.
- **Equivalente FTE** di un risparmio = ore liberate ÷ (ore mensili di una persona a tempo pieno × fattore di produttività).
- **Carico per persona** = le ore di ogni categoria divise tra chi la gestisce (competenze), in proporzione alla capacità di ciascuno. Una categoria con ore da lavorare ma senza nessuno che la gestisca è "scoperta" e va segnalata. Capacità, utilizzo e coda restano calcolati sul team intero.
- **Punto critico** = nell'ordine: categoria scoperta con più ore; persona con l'utilizzo più alto; se più persone sono alla pari, categoria con più ore.
- **Confronto con la baseline**: utilizzo, attesa e costo per ticket migliorano se scendono, la % entro SLA se sale. Carico e capacità sono neutri: mostrano la differenza senza giudizio. Il costo mensile totale migliora se scende.
- **SLA rispettato** = obiettivo raggiunto e nessuna categoria scoperta.
- **Scenario migliore** = tra quelli che rispettano lo SLA, il costo mensile più basso; a parità, l'utilizzo più basso. Se nessuno rispetta lo SLA non c'è un migliore e va detto.
- **Frasi di sintesi** (`lib/engine/summary.ts`): template deterministici, senza AI. Non citano mai i nomi delle persone, perché finiscono nei report condivisi.

Il motore deve avere test unitari con casi noti (es. 5 persone, 2.000 ticket, AHT 12 minuti).

---

## 4. Modello dei dati (Supabase / Postgres)

| Tabella | Campi principali |
| --- | --- |
| organizations | id, nome, settore, numero dipendenti, created_at |
| profiles | id (= auth user), organization_id, nome, ruolo |
| departments | id, organization_id, tipo (support), orari di copertura, sla_target_hours, sla_target_pct, onboarding_completato_il; un solo reparto per tipo in ogni organizzazione |
| members | id, department_id, nome o ruolo, costo_mensile, ore_settimanali, competenze (array di category_id) |
| ticket_categories | id, department_id, nome, volume_mensile, aht_minuti |
| tools | id, department_id, nome, costo_mensile, effetti (jsonb: categoria, % deflessione, % riduzione tempo) |
| process_steps | id, department_id, ordine, nome, responsabile, tempo_minuti |
| scenarios | id, department_id, nome, modifiche (jsonb), created_by, created_at |
| scenario_results | id, scenario_id, indicatori (jsonb), calcolato_il |
| reports | id, organization_id, titolo, contenuto (jsonb, fotografia immutabile del confronto), share_token (null = non condiviso), created_at |
| richieste_demo | id, nome, email, azienda, ruolo, numero_dipendenti, team_supporto, telefono, esigenza, privacy_accettata_il, stato dell'invio a HubSpot, created_at; solo il server la legge e la scrive |
| crm_contatti | user_id, ultimo_accesso, stato della sincronizzazione con HubSpot, hubspot_deal_id; solo il server la legge e la scrive |
| subscriptions | id, organization_id, stripe_customer_id, stripe_subscription_id, piano, stato, fine_prova |

Row Level Security attiva su tutte le tabelle: ogni utente vede solo i dati della propria organizzazione. Unica eccezione: chi ha il link di un report condiviso ne legge la fotografia tramite la funzione `leggi_report(token)`.

---

## 5. Stack tecnico

- **Frontend e backend**: Next.js (App Router) + TypeScript
- **UI**: Tailwind CSS + shadcn/ui; grafici con Recharts; mappa processo con React Flow
- **Database e login**: Supabase (Postgres, Auth, RLS)
- **Pagamenti**: Stripe (modalità test finché non si vende davvero), Checkout + Customer Portal + webhook
- **Product analytics**: PostHog, solo dal server
- **Email transazionali**: Resend
- **Hosting**: Vercel
- **Test**: Vitest per il motore di calcolo

Lingua dell'interfaccia: italiano. Valuta: euro.

---

## 6. Prezzi (ipotesi da validare)

| Piano | Prezzo | Include |
| --- | --- | --- |
| Starter | 49 €/mese | 1 dipartimento, fino a 10 persone, 5 scenari salvati |
| Pro | 149 €/mese | 1 dipartimento, persone illimitate, scenari illimitati, export PDF, link condivisi |
| Annuale | 2 mesi gratis | Stesso piano, pagamento anticipato |

Prova gratuita 14 giorni senza carta; la carta si chiede alla fine della prova.

---

## 7. Eventi da tracciare (analytics)

`signup`, `onboarding_step_completed` (con numero passo), `onboarding_completed`, `demo_data_loaded`, `csv_imported`, `scenario_created`, `scenario_compared`, `report_exported`, `report_shared`, `checkout_started`, `subscription_started`, `subscription_cancelled`.

**Attivazione** = primo scenario creato e confrontato entro 7 giorni dalla registrazione. È la metrica guida del prodotto.

---

## 8. Operations dietro al prodotto

Questa parte è il cuore del progetto per i colloqui: dimostra di saper gestire tutto ciò che sta intorno al software.

### 8.1 Go-to-market e CRM
- Landing page con prezzi e form → contatto in HubSpot CRM (free).
- Lead scoring semplice (`lib/scoring.ts`): 20–200 dipendenti +30, team di supporto di almeno 3 persone +20, responsabile/manager/COO/CEO +30, email aziendale +20.
- Pipeline: Lead → Demo prenotata → Prova attiva → Cliente → Rinnovo.

### 8.2 Automazioni (Make o Zapier)
1. Nuova registrazione nell'app → crea/aggiorna contatto in HubSpot, fase "Prova attiva". *Fatto nel codice, senza Make o Zapier (fase 6).*
2. Webhook Stripe `subscription_started` → trattativa vinta in HubSpot + email di benvenuto.
3. Nessuno scenario creato dopo 3 giorni → email di aiuto + task al customer success.
4. Fine prova tra 3 giorni senza pagamento → email con offerta.
5. Pagamento fallito → sequenza di solleciti (dunning) + avviso su Slack.
6. Calo di utilizzo oltre il 50% in due settimane → segnalazione rischio churn.

### 8.3 Customer success e supporto
- Help desk semplice (inbox HubSpot gratuita o Crisp), base di conoscenza con 10 articoli.
- Checklist di onboarding cliente e health score (utilizzo, scenari creati, utenti attivi).

### 8.4 Metriche e reporting
Dashboard su Looker Studio o in PostHog: MRR, nuovi clienti, churn, conversione prova → pagante, attivazione, CAC (se si fa advertising), NRR.

### 8.5 Finance
Modello Excel a 12–24 mesi: MRR, costi (hosting, tool, marketing), burn, runway, break-even, budget vs consuntivo.

### 8.6 Legale e amministrazione (Italia)
- Privacy policy, cookie policy, termini di servizio e DPA (accordo sul trattamento dati) conformi al GDPR.
- Per vendere davvero: partita IVA o società, fatturazione elettronica tramite SdI per i clienti italiani, gestione IVA (anche Stripe Tax). Da verificare con un commercialista prima del primo incasso reale.

---

## 9. Roadmap di sviluppo

| Fase | Contenuto | Risultato |
| --- | --- | --- |
| 1 | Setup progetto, Supabase, login, schema dati | Utente si registra e ha la sua organizzazione |
| 2 | Motore di calcolo + test | Numeri corretti sui casi di prova |
| 3 | Wizard di onboarding + dati demo | Baseline visibile |
| 4 | Dashboard baseline + scenari what if | Scenari creati e salvati |
| 5 | Confronto scenari, report, export | Output da mostrare al cliente |
| 6 | Landing, HubSpot CRM, analytics | Contatti raccolti e uso misurabile |
| 7 | Stripe, prova 14 giorni, automazioni, dashboard metriche | Prodotto vendibile in modalità test, operations complete |
| 8 | Mappa processo, import CSV, rifiniture | Versione da presentare |

---

## 10. Come lavorare con Claude in Cursor

- Tieni questo file nella root come `PRD.md`.
- Un prompt per fase, per esempio: "Leggi PRD.md. Implementa la fase 2: il motore di calcolo in `lib/engine/` con i test descritti nella sezione 3. Non toccare altro."
- Dopo ogni fase: prova l'app, fai un commit, annota qui sotto decisioni e modifiche.

### Registro decisioni
- **2026-12-14 – Erlang C con agenti decimali.** Gli agenti equivalenti non si arrotondano. Per difetto, il caso di riferimento con una persona in meno (utilizzo 77%) risultava "SLA non raggiungibile" e i part-time potevano non avere effetto. Nel caso di riferimento (5 persone, 2.000 ticket, AHT 12 minuti) gli agenti sono 3,33, la probabilità di attesa circa 35% e l'attesa media circa 3,3 minuti.
- **2026-12-14 – Competenze nel passo 2 del wizard.** Si scelgono per categoria ("Chi la gestisce?"), perché nel passo 1 le categorie non esistono ancora.
- **2026-12-14 – Stato dell'onboarding.** `departments.onboarding_completato_il` registra quando il wizard è concluso; ogni organizzazione ha un solo reparto per tipo.
- **2026-12-14 – Conferma email obbligatoria.** In Supabase Auth "Confirm email" deve restare attivo, anche online: altrimenti chiunque può registrare l'email di un altro con una propria password e restare nel suo account.
- **2026-12-14 – Pagina iniziale anticipata.** La presentazione del prodotto su `/` è stata realizzata prima della fase 7; prezzi, form e CRM restano nella fase 7. L'app parte da `/dashboard`.
- **2026-12-14 – Carico per persona.** Serve alla dashboard e agli scenari: il motore ora conosce le competenze (sezione 3). Negli scenari, chi aggiunge una persona sceglie anche quali categorie gestisce.
- **2026-12-14 – Colori dell'utilizzo.** Verde fino all'85%, arancione oltre l'85%, rosso dal 100% compreso, dove lo SLA non è più raggiungibile.
- **2026-12-14 – Salvataggio degli scenari.** La funzione `salva_scenario` scrive insieme `scenarios` e `scenario_results`; gli indicatori li ricalcola il server e si conserva solo l'ultimo risultato. Gli scenari predefiniti si aprono compilati ma non salvati.
- **2026-12-14 – Report.** Il report è una fotografia: non cambia se dopo si modificano gli scenari. L'export PDF usa la stampa del browser. Il link pubblico (`/r/[token]`) mostra nome dell'azienda, indicatori e costi totali, mai persone o costi individuali, e si può revocare.

- **2026-12-14 – Fase 6 e 7 scambiate in parte.** Landing, HubSpot e analytics passano alla fase 6; Stripe e la prova di 14 giorni alla fase 7. Fino ad allora prezzi, limiti dei piani e durata della prova sono solo mostrati sul sito, non applicati.
- **2026-12-14 – Landing sul prodotto.** La pagina iniziale presenta il supporto clienti con la promessa della sezione 1; i testi sulla mappatura dei processi come servizio sono stati tolti.
- **2026-12-14 – Registrazione.** `signup` e la trattativa "Prova attiva" scattano quando l'utente crea l'azienda; alla conferma dell'email nasce solo il contatto. Chi aveva prenotato una demo continua con la stessa trattativa.
- **2026-12-14 – HubSpot.** Prima si salva nel database, poi si invia dopo la risposta; ciò che fallisce si ritenta alla visita o alla richiesta seguente. Le fasi si cercano per nome. `opstwin_scenari_creati` è il numero di scenari salvati al momento della sincronizzazione. Serve la chiave segreta di Supabase, solo sul server.
- **2026-12-14 – Una trattativa per persona.** Chi ha già una trattativa in "Demo prenotata" o "Prova attiva" non ne apre un'altra: la richiesta di demo diventa una nota nella descrizione. Il form demo chiede anche telefono ed esigenza, facoltativi; il settore va sul contatto.
- **2026-12-14 – PostHog solo dal server.** Nessuno script né cookie nel browser. Si inviano id utente ed email, mai nomi, aziende o dati del team. Con i dati di esempio partono sia `demo_data_loaded` sia `onboarding_completed` (`dati_demo: true`).

---

## 11. Domande aperte
- Nome definitivo del prodotto e dominio.
- Prezzi: validarli con 5–10 colloqui con responsabili di supporto.
- Fonte dati reale per i primi clienti: CSV basta o serve un'integrazione con un help desk già nell'MVP?
