# PRD – OpsTwin (v2)

Digital twin dei processi aziendali per consulenti e analisti: descrivi un processo a parole, ottieni la mappa con attività, persone e strumenti, simula scenari "what if" e porta al cliente numeri concreti.

> **v2, approvata il 2026-12-20.** Sostituisce la v1 (solo customer support), le cui decisioni restano nel registro in fondo.
> Scelte di partenza: target consulenti e analisti; mappa con attività e diramazioni, senza attività in parallelo; il processo nasce da una descrizione testuale con AI; il lavoro esistente si converte e si tiene.

---

## 1. Visione e problema

**Problema.** Chi ottimizza processi per mestiere (consulenti di operations, analisti, PMO esterni) lavora con strumenti separati: la mappa in Visio o Miro, i numeri in Excel, gli scenari in una presentazione. Mappare un processo richiede giorni di interviste, i numeri non sono collegati alla mappa e ogni "e se…?" del cliente significa rifare i fogli di calcolo a mano.

**Soluzione.** OpsTwin tiene in un unico modello processo, persone e strumenti. Il consulente descrive il processo a parole (dagli appunti di un'intervista, per esempio), l'AI propone la mappa con attività, ruoli, tempi e volumi, il consulente la corregge e il motore calcola subito colli di bottiglia, tempi di attraversamento e costi. Su questo modello si simulano scenari e si consegna al cliente un report confrontabile.

**Target iniziale.** Consulenti indipendenti e piccole società di consulenza (1–20 consulenti) che lavorano su processi e operations di PMI e medie imprese; analisti interni che svolgono lo stesso lavoro. Utente e decisore d'acquisto coincidono spesso (il consulente o il partner dello studio).

**Promessa commerciale.** "Dall'intervista al cliente a una mappa del processo con numeri e scenari, in un'ora invece che in una settimana."

**Cosa cambia rispetto alla v1.** Il customer support non è più il prodotto ma uno dei processi che si possono modellare; diventa un esempio pronto. Il motore passa da "un reparto con categorie di ticket" a "un processo fatto di attività collegate".

---

## 2. Concetti del modello

| Concetto | Cos'è | Esempio |
| --- | --- | --- |
| **Studio** | L'account del consulente o della società di consulenza (oggi `organizations`) | Rossi Consulting |
| **Cliente** | L'azienda su cui il consulente lavora; uno studio ne ha molti | Alfa Srl |
| **Processo** | Un flusso di lavoro di un cliente, con un volume in ingresso al mese | Gestione ordini, 1.200 ordini/mese |
| **Attività** | Un passaggio del processo: tempo per unità, chi lo svolge, eventuale attesa esterna | "Verifica disponibilità", 6 minuti |
| **Collegamento** | Da un'attività alla successiva, con una probabilità | 30% "Escalation al secondo livello", 70% "Chiusura" |
| **Risorsa** | Persona o ruolo: costo mensile, ore settimanali, attività che sa svolgere | 2 × Addetto ordini, 2.100 €/mese |
| **Strumento** | Software o automazione: costo mensile, effetti su attività precise | OCR che automatizza l'80% della "Registrazione fattura" |
| **Calendario** | Giorni e ore in cui il processo lavora | Lun–Ven, 9–18 |
| **Obiettivo di servizio** | Facoltativo: tempo massimo di attraversamento | Ordine evaso entro 24 ore lavorative |

Le diramazioni sono esclusive: ogni unità segue un solo ramo. Sono ammessi i ritorni indietro (rilavorazioni, es. "10% torna alla verifica"). Le attività in parallelo sono fuori dallo scope dell'MVP.

---

## 3. Funzionalità MVP

### 3.1 Studio e clienti
- Login con email (magic link) tramite Supabase Auth, come oggi.
- Elenco clienti dello studio; ogni cliente ha i suoi processi, scenari e report.
- Più consulenti nello stesso studio (ruoli: titolare, membro), tutti vedono tutti i clienti dello studio.

### 3.2 Creazione del processo da descrizione (AI)
- Il consulente incolla o scrive una descrizione libera del processo: attività, chi le fa, quanto durano, quanti casi al mese, dove si blocca.
- L'AI restituisce un modello strutturato (attività, collegamenti con probabilità, ruoli, strumenti, volumi, calendario), validato con Zod prima di salvarlo.
- **Nessun numero inventato in silenzio.** Ogni valore che non compare nella descrizione è segnato "stimato" e mostrato in evidenza finché il consulente non lo conferma o lo corregge. Le domande che l'AI non sa risolvere ("quanto dura la verifica?") compaiono come lista di dati mancanti.
- La descrizione si può riprendere: "aggiungi un controllo qualità dopo l'imballaggio" modifica il modello esistente invece di rigenerarlo.
- Esempio pronto: il customer support della v1 (5 persone, 2.000 ticket/mese) come processo già compilato.

### 3.3 Mappa del processo e correzioni
- Mappa visuale del flusso (React Flow, disposizione automatica): attività, diramazioni con le percentuali, chi svolge ogni attività, strumenti attivi.
- Ogni attività si colora in base all'utilizzo di chi la svolge (stesse soglie della v1: verde fino all'85%, arancione oltre, rosso dal 100%).
- Correzioni da un pannello laterale: cliccando un'attività se ne modificano tempo, risorse, strumenti, collegamenti e probabilità; si aggiungono ed eliminano attività. Il disegno libero con trascinamento è fuori dallo scope dell'MVP.
- Controlli di coerenza: probabilità in uscita che non sommano a 100%, attività irraggiungibili, cicli senza uscita, attività senza nessuno che la svolga.

### 3.4 Stato attuale (baseline)
Per il processo: volume gestibile al massimo, collo di bottiglia, tempo medio di attraversamento, costo per unità, costo mensile totale, ore liberabili.
Per attività: volume, ore di lavoro, utilizzo, attesa media, costo (activity-based costing).
Per risorsa: carico, capacità, utilizzo, attività su cui pesa di più.

### 3.5 Scenari "what if"
Le modifiche della v1 restano, generalizzate dalle categorie alle attività:
- **Persone**: aggiungi, rimuovi, cambia ore.
- **Volumi**: crescita o calo % del volume in ingresso.
- **Strumenti**: adotta uno strumento con i suoi effetti su attività precise.
- **Tempi**: cambia il tempo di un'attività.

Nuove modifiche sul processo:
- **Elimina un'attività** (i collegamenti passano alla successiva).
- **Cambia le probabilità** di una diramazione (es. escalation dal 30% al 15%).
- **Riassegna un'attività** a un altro ruolo.
- **Automatizza un'attività** (scorciatoia di "adotta strumento" con effetto al 100% su quell'attività).

Ogni scenario mostra gli stessi indicatori della baseline, la differenza e la mappa con le attività cambiate evidenziate.

### 3.6 Confronto e report per il cliente
- Confronto affiancato di 2–3 scenari, come oggi.
- Frasi di sintesi deterministiche, es. "Automatizzare la registrazione fatture costa 200 €/mese, libera 54 ore e sposta il collo di bottiglia sull'approvazione".
- Report con nome e logo dello studio e nome del cliente, export PDF e link in sola lettura revocabile (come oggi: mai costi individuali delle persone).

### 3.7 Abbonamento
Prova gratuita 14 giorni, poi Stripe Checkout e Customer Portal (fase G).

### Fuori dallo scope dell'MVP
Attività in parallelo; disegno libero della mappa; import CSV o registri eventi (process mining); integrazioni con ERP, CRM o help desk dei clienti; simulazione a eventi discreti; ruoli e permessi per cliente; accesso del cliente finale all'app.

---

## 4. Motore di calcolo

Resta in `lib/engine/` come funzioni pure, con test. Si riusano capacità, distribuzione per competenze, Erlang C con agenti decimali, costi, confronto e sintesi; cambia il modello su cui lavorano.

- **Visite per attività.** Con P la matrice delle probabilità dei collegamenti, il numero medio di volte che un'unità passa da ogni attività è v = e + Pᵀ·v (e = 1 sull'attività iniziale). Si risolve come sistema lineare, così i ritorni indietro sono gestiti. Un ciclo senza uscita rende il sistema singolare e va segnalato come errore di modello.
- **Volume per attività** = volume in ingresso × visite, al netto della quota automatizzata dagli strumenti.
- **Carico per attività (ore/mese)** = volume × tempo per unità ÷ 60, al netto delle riduzioni di tempo. Più effetti si compongono come oggi.
- **Capacità per risorsa** = ore settimanali × 4,33 × fattore di produttività (default 0,75).
- **Distribuzione.** Le ore di ogni attività si dividono tra chi può svolgerla, in proporzione alla capacità (come `distributeWorkload` oggi, con le attività al posto delle categorie). Attività con ore ma senza nessuno: "scoperta".
- **Gruppi di lavoro e attese.** Due attività stanno nello stesso gruppo se almeno una persona le sa svolgere entrambe, anche passando per altre attività. Ogni gruppo è una coda M/M/c: arrivi orari = passaggi gestiti dalle persone ÷ ore di calendario; agenti = capacità del gruppo ÷ ore di calendario, senza arrotondare; servizio = ore del gruppo ÷ passaggi. Utilizzo ≥ 100% → "non sostenibile" invece di un numero. Un passaggio automatico non attende.
- **Tempo di attraversamento** = Σ visite × (quota gestita dalle persone × (attesa + tempo di lavoro) + attesa esterna) su tutte le attività, in minuti lavorativi. È un'approssimazione a rete di code indipendenti (Jackson): va dichiarata nel prodotto e nei report.
- **Collo di bottiglia** = prima l'attività scoperta con più ore; altrimenti il gruppo di lavoro con l'utilizzo più alto (a parità, quello con più ore), indicato con la sua attività con più ore.
- **Volume massimo sostenibile** = volume in ingresso ÷ utilizzo del gruppo più carico; zero se c'è un'attività scoperta.
- **Costo per attività** = costo delle persone ripartito sulle ore lavorate per attività + costo degli strumenti diviso in parti uguali tra le attività su cui agiscono. Il tempo pagato e non usato e gli strumenti senza effetti restano "non attribuiti": attività + non attribuito = costo totale. **Costo per unità** = costo totale ÷ volume in ingresso.
- **Obiettivo rispettato** = nessuna attività scoperta, nessun gruppo al 100% o oltre e, se c'è un obiettivo, quota presa in carico entro le ore indicate almeno pari alla percentuale in ogni gruppo (vale il gruppo peggiore). Con un solo gruppo coincide con lo SLA della v1.
- **Scenario migliore** = come oggi: tra quelli che rispettano l'obiettivo, il costo mensile più basso; a parità, l'utilizzo del collo di bottiglia più basso.
- **Test di regressione.** Un processo con una sola attività e le categorie come rami deve riprodurre i numeri del caso di riferimento v1 (5 persone, 2.000 ticket, AHT 12 minuti: 3,33 agenti, attesa circa 3,3 minuti).

---

## 5. AI per la creazione del processo

- Chiamata solo dal server; la chiave non arriva mai al browser.
- Output strutturato (tool use / JSON schema), sempre validato con lo stesso schema Zod del modello. Se la validazione fallisce si riprova una volta, poi si mostra l'errore.
- Il prompt chiede di usare ruoli e non nomi di persone, e di marcare ogni valore non presente nel testo come stimato.
- Le descrizioni sono dati dei clienti del consulente: vanno nell'informativa privacy e nel DPA (fornitore AI come sub-responsabile). Non si usano per addestrare modelli.
- Limite di generazioni al mese per piano, per tenere sotto controllo il costo.
- Modello e fornitore si scelgono nella fase D, dopo una prova su 5–10 descrizioni reali.

---

## 6. Modello dei dati (Supabase / Postgres)

| Tabella | Campi principali | Rispetto alla v1 |
| --- | --- | --- |
| organizations | id, nome, settore, numero_dipendenti, created_at; logo dalla fase E | Diventa lo studio |
| profiles | id, organization_id, nome, ruolo | Invariata |
| clienti | id, organization_id, nome, settore, numero_dipendenti | Nuova |
| processi | id, cliente_id, nome, modello (supporto o null), volume_mensile, giorni_lavorativi, ora_inizio, ora_fine, obiettivo_ore, obiettivo_pct, fattore_produttivita, onboarding_completato_il; descrizione_originale dalla fase D | Sostituisce departments |
| attivita | id, processo_id, nome, tempo_minuti, attesa_esterna_minuti, iniziale (una per processo); valori stimati dall'AI e posizione dalle fasi C-D | Sostituisce ticket_categories e process_steps |
| collegamenti | id, processo_id, da_attivita_id, a_attivita_id (null = fine), probabilita | Nuova |
| risorse | id, processo_id, nome o ruolo, quantita, costo_mensile (per persona), ore_settimanali (per persona), attivita_ids | Sostituisce members |
| strumenti | id, processo_id, nome, costo_mensile, effetti (jsonb: attività, % automazione, % riduzione tempo) | Come tools |
| scenari, scenario_results | come oggi, con processo_id al posto di department_id | Adattate |
| reports | come oggi, con cliente_id | Adattata |
| generazioni_ai | id, processo_id, richiesta, esito, token, created_at | Nuova, per limiti e costi |
| richieste_demo, crm_contatti, subscriptions | come oggi | Invariate |

Row Level Security su tutte le tabelle: ogni utente vede solo i dati del proprio studio. Una migrazione converte i reparti di supporto esistenti in processi (le categorie diventano rami di un'unica attività di gestione).

---

## 7. Stack tecnico

Invariato rispetto alla v1, con due aggiunte:
- **Mappa**: React Flow (`@xyflow/react`) con disposizione automatica dei nodi.
- **AI**: un modello linguistico con output strutturato, chiamato dal server.

Lingua dell'interfaccia: italiano. Valuta: euro.

---

## 8. Prezzi (ipotesi da validare)

| Piano | Prezzo | Include |
| --- | --- | --- |
| Solo | 59 €/mese | 1 consulente, fino a 5 clienti attivi, 30 generazioni AI/mese, report con logo |
| Studio | 199 €/mese | Fino a 5 consulenti, clienti illimitati, 200 generazioni AI/mese, report con logo |
| Annuale | 2 mesi gratis | Stesso piano, pagamento anticipato |

Prova gratuita 14 giorni senza carta. Da validare con 5–10 colloqui con consulenti.

---

## 9. Eventi da tracciare (analytics)

Restano quelli della v1 (con `cliente_creato` al posto dell'onboarding del reparto) più: `processo_generato_ai`, `processo_rigenerato_ai`, `valore_stimato_confermato`, `attivita_modificata`, `report_condiviso_cliente`.

**Attivazione** = primo processo generato e primo scenario confrontato entro 7 giorni dalla registrazione.

---

## 10. Operations dietro al prodotto

Come nella v1 (CRM, automazioni, customer success, metriche, finance, legale), con queste differenze:
- **Lead scoring** riscritto per i consulenti: ruolo consulente/partner/analista +30, studio di 2–20 consulenti +20, email aziendale +20, settore consulenza +30.
- **Pipeline HubSpot** invariata: Lead → Demo prenotata → Prova attiva → Cliente → Rinnovo.
- **Form demo**: al posto di dipendenti e team di supporto chiede dimensione dello studio e tipo di processi su cui lavora.
- **Legale**: DPA obbligatorio, perché il consulente carica dati dei suoi clienti.

---

## 11. Roadmap di sviluppo

| Fase | Contenuto | Risultato |
| --- | --- | --- |
| A | Unione dei branch fase-4/5/6 in main; nuovo modello dati (studi, clienti, processi, attività, collegamenti) e migrazione del supporto | Il supporto esistente funziona come processo |
| B | Motore generalizzato alla rete di attività + test, regressione sul caso v1. Convive con il motore v1, che l'app usa ancora | Numeri corretti su processi con diramazioni e ritorni |
| C | Mappa del processo con React Flow, pannello di modifica, controlli di coerenza | Processo visibile e correggibile |
| D | Creazione del processo da descrizione con AI, valori stimati, ripresa della descrizione | Dall'intervista alla mappa |
| E | Clienti, baseline, scenari, confronto e report adattati ai processi; l'app passa al nuovo motore, migrazione di strumenti e scenari salvati al nuovo formato, rimozione del motore v1 | Output da consegnare al cliente |
| F | Landing, form demo, scoring e CRM riposizionati sui consulenti | Contatti dal nuovo target |
| G | Stripe, prova 14 giorni, limiti dei piani, automazioni, dashboard metriche (ex fase 7) | Prodotto vendibile in modalità test |
| H | Esempi pronti (ordini, fatture, onboarding), rifiniture, poi import CSV | Versione da presentare |

---

## 12. Domande aperte
- Nome definitivo e dominio.
- Fornitore e modello AI, e costo medio per generazione (da misurare nella fase D).
- Basta il pannello laterale per correggere la mappa, o serve presto il disegno libero?
- Obiettivo di servizio come tempo medio o come percentuale entro una soglia (più utile, ma non calcolabile in modo esatto sulla rete)?
- Il cliente finale deve poter accedere all'app, o bastano i report condivisi?
- Prezzi: validarli con 5–10 consulenti.

---

## 13. Come lavorare con Claude in Cursor

- Tieni questo file nella root come `PRD.md`.
- Un prompt per fase, per esempio: "Leggi PRD.md. Implementa la fase 2: il motore di calcolo in `lib/engine/` con i test descritti nella sezione 3. Non toccare altro."
- Dopo ogni fase: prova l'app, fai un commit, annota qui sotto decisioni e modifiche.

### Registro decisioni

#### v2

- **2026-12-20 – PRD v2.** Target consulenti e analisti; processi generici fatti di attività, diramazioni, risorse e strumenti; il processo nasce da una descrizione testuale con AI. Il supporto clienti diventa un modello pronto. Stripe, automazioni e metriche (ex fase 7) passano alla fase G.
- **2026-12-20 – Conversione con gli stessi id.** Il reparto diventa un processo con lo stesso id, ogni categoria un'attività, ogni persona una risorsa, ogni tool uno strumento. Competenze, effetti degli strumenti e modifiche degli scenari salvati restano validi senza riscriverli.
- **2026-12-20 – Il supporto come processo.** Attività iniziale "Smistamento" (0 minuti) che si dirama verso un'attività per categoria, con probabilità = volume della categoria ÷ volume totale; ogni categoria chiude il processo. Le probabilità sono `numeric` senza scala fissa, così i volumi si ricostruiscono esatti arrotondando. Con volume totale zero le probabilità sono uguali.
- **2026-12-20 – Un cliente per studio fino alla fase E.** `create_organization` crea anche il primo cliente con gli stessi dati dello studio. Wizard, scenari e report lavorano sul processo di supporto del primo cliente (`modello = 'supporto'`, uno per cliente), che nasce con l'obiettivo della v1: 80% entro 4 ore.
- **2026-12-20 – Formati JSON invariati fino alla fase E.** `strumenti.effetti` e `scenarios.modifiche` usano ancora `categoriaId` (ora = id dell'attività). Si rinominano nella fase E, quando le schermate passano ai processi, insieme a una migrazione dei dati salvati: così il formato degli scenari cambia una volta sola. *(Corretto il 2026-12-20: prima era previsto nella fase B.)*
- **2026-12-20 – Colonne rimandate.** Descrizione originale, valori stimati dall'AI e posizione sulla mappa arrivano con le fasi C e D; il logo dello studio con la fase E. `organizations.settore` e `numero_dipendenti` restano finché il CRM non viene riposizionato (fase F).
- **2026-12-20 – Risorse con quantità.** Nel motore una risorsa con quantità N vale come N persone uguali: costo e ore moltiplicati per N.
- **2026-12-20 – Report del cliente.** `reports.cliente_id` ha una chiave esterna su (cliente_id, organization_id): non si può salvare un report sul cliente di un altro studio.
- **2026-12-20 – Collegamenti chiusi nel processo.** Le chiavi esterne includono `processo_id`, quindi un collegamento non può puntare ad attività di un altro processo. Una sola attività iniziale per processo; collegamenti duplicati vietati (anche verso la fine).
- **2026-12-20 – Fase B: due motori affiancati.** Il motore dei processi (`lib/engine/processo/`) nasce accanto a quello del supporto, che l'app continua a usare fino alla fase E. `processoDaTeam` converte il modello v1; i test confrontano i due motori su otto varianti del supporto.
- **2026-12-20 – Gruppi di lavoro al posto della coda unica.** La v1 calcola una sola coda per tutto il team, anche quando le competenze dividono le persone in gruppi separati. Il nuovo motore fa una coda per gruppo: con competenze che si sovrappongono i numeri coincidono con la v1, con gruppi separati sono più realistici. Una persona che non sa svolgere nessuna attività non conta negli agenti.
- **2026-12-20 – Struttura del processo.** Un'attività senza collegamenti in uscita chiude il processo. Le probabilità in uscita devono sommare a 1 (tolleranza 10⁻⁶). Le attività irraggiungibili non bloccano il calcolo (zero visite, avviso); le attività raggiungibili da cui non si arriva alla fine sì.
- **2026-12-20 – Saturazione.** Un gruppo con utilizzo da 1 − 10⁻⁹ in su è saturo: con i decimali un carico pari alla capacità può risultare 0,9999999999999999 e dare attese enormi ma finite. Il motore v1 ha lo stesso caso limite e lo tiene fino alla sua rimozione.
- **2026-12-20 – Modifiche degli scenari.** La crescita dei volumi vale sul volume in ingresso (il mix si cambia con le probabilità). Eliminando un'attività i collegamenti entranti passano alle seguenti, moltiplicando le probabilità; un suo ritorno su sé stessa sparisce e le altre uscite si riproporzionano. L'attività iniziale si elimina solo se porta sempre alla stessa attività, che diventa iniziale.

#### v1 (solo customer support)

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
