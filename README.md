# Creazioni Mamy – il sito di Laura

Sito vetrina per i lavori fatti a mano di Laura. Si aggiorna dalla **pagina admin** o **scrivendo al bot** su Telegram.

## I link

| Cosa | Link | Chi può usarlo |
|---|---|---|
| **Il sito** | https://creazionimamy.it | tutti |
| **Pagina admin**, con email e password | https://creazionimamy.it/gestione | chi ha un accesso |
| **Link personale**, entra senza password | scrivi al bot `link per Laura` oppure `link per me` | solo la persona a cui lo mandi: vale una volta, per 7 giorni |
| **Bot Telegram** | https://t.me/SitoLaura_bot | chi è stato invitato con `invita Laura` |
| **Codice** (GitHub, privato) | https://github.com/smu03ita/sito-laura | chi lavora al codice: serve un accesso al repository |
| Cloudflare (dove gira il sito) | https://dash.cloudflare.com | Samuele |
| Register.it (dove è comprato il dominio) | https://www.register.it | Samuele |

I link personali **non si scrivono qui**: chi li ha può cambiare i lavori sul sito.

## Cosa faccio se voglio…

| Voglio | Dalla pagina admin | Dal bot |
|---|---|---|
| aggiungere un lavoro | **+ Aggiungi un lavoro** | mando la foto e due parole, o un vocale |
| correggere nome, descrizione o foto | tocco il lavoro | "i dischetti sono di cotone" |
| segnarlo come venduto | tocco il lavoro > **Segna come venduto** | "ho venduto la pochette" |
| tenerlo tra i venduti senza mostrarlo | tocco il lavoro > **Nascondi dal sito** | `i miei prodotti` |
| toglierlo o rimetterlo | tocco il lavoro > **Togli dal sito** (poi è in **Tolti**) | `i miei prodotti` |
| scegliere le tre foto in alto | tocco il lavoro > **Metti in primo piano** | "metti in primo piano le ghirlande" |
| cambiare testi, sezioni, colori, categorie, contatti | – | `testi del sito`, `colori`, `categorie`, `contatti` |
| decidere quanti venduti si vedono in ogni pagina | – | `venduti` |
| vedere quante visite ci sono | – | `statistiche` |
| far entrare qualcuno nella pagina admin, o bloccarlo | – | `link per Laura`, `pagina di gestione` |
| tornare in un altro momento con un altro telefono | **Il mio accesso**: email e password, o Google | `link per Laura` |

## A che punto siamo (24 dicembre 2026)

| Cosa | Stato |
|---|---|
| Sito su creazionimamy.it, con certificato | online |
| Pagina admin | online; l'ingresso è provato, **il primo lavoro con foto vera è da provare** |
| Bot Telegram | risponde; **foto e vocali veri sono da provare** |
| Accesso con Google | pronto nel codice, **manca la configurazione su Google** (vedi sotto) |
| Google e Bing | il sito è ancora "in prova" e nascosto ai motori di ricerca |
| Dominio | intestato a Samuele: **da passare a Laura**, se si vuole |
| WhatsApp per aggiornare il sito | codice pronto, non collegato: con la pagina admin può non servire |
| Ordini, pagamenti e spedizioni online | non esistono ancora |

### Da fare, in ordine
1. Provare a caricare un lavoro dalla pagina admin e uno dal bot.
2. Laura controlla foto, testi e numero di telefono pubblico, e scrive due righe vere per "Chi sono".
3. Segnare i lavori già venduti davvero, e togliere la nota sull'intelligenza artificiale dalle foto vere ("togli la nota AI dal runner").
4. Sentire un commercialista (vedi "Prima di vendere davvero").
5. Scrivere `sito pronto` al bot: toglie "in prova" e apre il sito a Google.
6. Aggiungere il sito a Google Search Console, poi importarlo da lì in Bing Webmaster Tools.

## Come funziona

```
foto + parole o vocale  →  bot o pagina admin  →  l'AI sistema il testo  →  anteprima  →  "Pubblica"  →  sito
cliente sul sito  →  "Scrivimi su WhatsApp"  →  chat con Laura, messaggio già scritto
```

Chi **aggiorna** il sito e chi **si vede** sul sito sono due cose separate: Samuele può caricare i lavori e i clienti vedono solo Laura.

## Usare il bot

### Aggiungere un lavoro
1. Manda una o più foto (massimo 8), come foto normali e non come file.
2. Di' cos'è, scrivendo o con un vocale. Nomina sempre **colore, materiale e misure**: servono anche alla ricerca.
3. Arriva l'anteprima: **Pubblica**, **Correggi** oppure **Usa le mie parole**. Per correggere basta dirlo: "è di cotone, non di lana".

Se la foto è creata o ambientata con l'AI, scrivi "foto ambientata": sotto la foto compare una nota piccola. Per toglierla o metterla dopo: "togli la nota AI dal runner", oppure il pulsante dentro "i miei prodotti". I prezzi vengono tolti dal testo.

### Chiedere le cose a parole
Si può scrivere o mandare un vocale, senza formule precise. Il bot mostra sempre cosa cambia e aspetta la conferma.

| Esempio | Cosa fa |
|---|---|
| "ho venduto la coperta col tigrotto" | la segna venduta |
| "chiama la pochette Pochette da sera", "i dischetti sono di cotone" | cambia nome o descrizione |
| "togli la copertina cupcake" | la toglie dal sito |
| "nel chi sono scrivi che ho iniziato a…" | cambia un testo del sito |
| "aggiungi un cappellino alle commissioni" | cambia le voci delle prenotazioni |
| "nascondi la sezione come ordinare" | nasconde una sezione, "mostra…" la rimette |
| "aggiungi una sezione Mercatini: domenica sono a…" | crea una sezione nuova (massimo 4), che poi si sposta, si nasconde o si elimina |
| "fai la testata verde salvia" | propone il colore con un link di anteprima, prima di cambiare |
| "aggiungi la categoria Bomboniere", "la categoria casa chiamala Casa e cucina" | gestisce le categorie (massimo 10) |
| foto con scritto "foto per la sezione Mercatini" | mette una foto nella sezione |
| foto con scritto "nuova foto per le calze" | cambia la foto di un lavoro |
| foto con scritto "foto per il chi sono" | cambia la foto di Laura |
| "metti in primo piano le ghirlande" | sceglie le foto in alto (cambia subito) |

### Comandi rapidi

| Messaggio | Cosa fa |
|---|---|
| `i miei prodotti` | elenco: venduto, modifica, togli |
| `testi del sito` | tutte le sezioni, con i pulsanti per cambiare ogni testo |
| `colori` | testata, pulsanti e sfondo |
| `categorie` | aggiunge, rinomina, elimina |
| `primo piano` | mostra e cambia le tre foto in alto |
| `venduti` / `3 venduti per pagina` | quanti lavori venduti si vedono in mezzo agli altri in ogni pagina (all'inizio 2); gli altri vanno in fondo |
| `statistiche` | visite, tempo medio, lavori più aperti, chi ha premuto per scrivere. Solo totali anonimi |
| `contatti` | mostra i contatti e chi si vede |
| `whatsapp di Laura 333 1234567` | salva o cambia un contatto (anche `telegram di…`, `email di…`) |
| `usa Laura` / `usa tutti` | sceglie chi si vede sul sito |
| `annulla` | lascia stare quello che stavi facendo |
| `invita` | link Telegram da inoltrare, e codice, per far entrare un'altra persona o un altro telefono: vale 24 ore, una volta |
| `pagina di gestione` / `link per Laura` | chi può entrare in `/gestione`, link personale per entrare, e blocco |
| `persone` | chi può usare il bot, e per toglierlo |
| `sito pronto` / `sito in prova` | toglie o rimette la scritta "in prova" e il blocco ai motori di ricerca |
| `aiuto` | gli esempi |

Se il messaggio contiene più richieste, il bot fa la prima e chiede di ripetere le altre. Dal bot non si cambiano i caratteri e la struttura della pagina: serve modificare il codice.

Chi entra con `invita` può fare tutto, compreso cambiare i contatti. Agli sconosciuti il bot non risponde.

## Collegare WhatsApp (30-45 minuti, da computer)
Serve un numero per il bot **diverso** da quello di Laura. Per provare basta il numero di test gratuito di Meta. I nomi delle voci di Meta cambiano spesso: se una non corrisponde, cerca la più simile.

1. Su **developers.facebook.com** registrati e crea un'app con WhatsApp.
2. In WhatsApp > Configurazione API trovi il **Phone number ID** e l'**ID account WhatsApp Business**.
3. Nella stessa pagina aggiungi come destinatari i telefoni che devono usare il bot (massimo 5 con il numero di test).
4. In Impostazioni app > Di base trovi **ID app** e **Chiave segreta**.
5. Crea un **token stabile**: business.facebook.com > Impostazioni > Utenti di sistema. Crea un utente, assegnagli app e account WhatsApp, genera un token con `whatsapp_business_messaging` e `whatsapp_business_management`. Quello della pagina API scade presto.
6. Su Cloudflare: Workers & Pages > sito-laura > Settings > **Variables and Secrets**. Aggiungi come **Secret** (non "Build variables"):

   | Nome | Valore |
   |---|---|
   | `WHATSAPP_TOKEN` | il token stabile |
   | `WHATSAPP_NUMERO_ID` | Phone number ID |
   | `WHATSAPP_ACCOUNT_ID` | ID account WhatsApp Business |
   | `WHATSAPP_APP_ID` | ID app |
   | `WHATSAPP_APP_SECRET` | chiave segreta |

7. Apri `https://sito-laura.sito-laura.workers.dev/collega?c=CODICE`, dove CODICE è il valore del Secret `CODICE`. La pagina dice se il collegamento è riuscito.
8. Scrivi `invita` al bot su Telegram e manda il codice al numero del bot da WhatsApp. Uno per ogni telefono.

## Attivare "Entra con Google" (15 minuti, da computer)
1. Su https://console.cloud.google.com crea un progetto e configura la schermata di consenso, tipo **Esterno**, con nome del sito ed email.
2. **Credenziali > Crea > ID client OAuth > Applicazione web**. Indirizzo di reindirizzamento: `https://creazionimamy.it/gestione/google/ritorno`.
3. Copia ID e segreto **solo su Cloudflare**: sito-laura > Settings > Variables and Secrets, come `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`, tipo **Secret**.
4. Pubblica l'app su Google (stato "In produzione"), altrimenti entrano solo gli utenti di prova.
5. Ognuno collega il suo account da **Il mio accesso > Collega Google**, dopo essere entrato con il link.

## Il dominio
`creazionimamy.it` è comprato su Register.it e gestito da Cloudflare (nameserver `dimitris` e `mina`). **Va rinnovato ogni anno su Register.it**, altrimenti il sito smette di aprirsi con questo indirizzo. Sono stati comprati anche `creazionemamy.it` e `creazionemamy.eu`, per ora non collegati.

**La posta del dominio non va toccata alla cieca.** Le righe per le email (MX, SPF, DMARC, autoconfig, pop, ftp, authsmtp, autodiscover) sono rimaste quelle di prima. Prima di cambiare qualsiasi record DNS, verifica in Cloudflare > creazionimamy.it > DNS che ci siano ancora tutte, e chiedi a Samuele. Non è stato verificato che tutte siano presenti nella zona Cloudflare.

Per cambiarlo: aggiungi quello nuovo a Cloudflare, collegalo in sito-laura > Settings > Domains & Routes, scrivi `togli dominio` al bot e apri il sito dal nuovo indirizzo.

## Se qualcosa non va

| Problema | Cosa fare |
|---|---|
| Laura non riesce più a entrare nella pagina admin | Scrivi al bot `link per Laura` e mandale il link nuovo |
| Il link è finito alla persona sbagliata | `pagina di gestione` > **Blocca Laura**, poi creane uno nuovo |
| Il bot non risponde | Riapri il link `/collega?c=CODICE`: ricollega il bot e dice se una chiave è sbagliata |
| WhatsApp smette dopo un giorno | Il token era temporaneo: crea quello stabile e aggiorna `WHATSAPP_TOKEN` |
| "Non sono riuscito a capire il vocale" | Riprova o scrivi. Può essere finita la quota AI gratuita del giorno, che riparte di notte |
| Il testo non è stato corretto | L'AI non ha risposto: il bot usa le parole originali. Si corregge a mano |
| Il sito si è rotto dopo una modifica | Cloudflare > sito-laura > **Deployments**: torna alla versione precedente |
| Vuoi cambiare bot Telegram | Crea un bot con @BotFather, aggiorna `TELEGRAM_TOKEN`, riapri il link `/collega` |

## Costi
Il sito gira sul piano gratuito di Cloudflare: 0 €. Si paga solo il rinnovo annuale dei domini su Register.it. Ci stanno circa 500 lavori con 3 foto l'uno (1 GB gratuito, in comune con gli altri siti dello stesso account). I limiti gratuiti possono cambiare: controllali su cloudflare.com.

## Prima di vendere davvero
- Le fonti consultate distinguono il sito vetrina **senza prezzi** dalla vendita online, che di norma richiede la partita IVA. Anche una vetrina stabile o le commissioni possono contare: chiedere a un commercialista prima di `sito pronto`.
- Non pubblicare lavori con personaggi famosi (Topolino, principesse Disney) senza licenza.
- Il numero mostrato è pubblico: avvisare Laura prima di metterlo.

## Far modificare il sito a un'altra AI
Dalle accesso a questo repository e scrivi, per esempio:

> Leggi AGENTS.md e README.md. Poi [descrivi la modifica]. Esegui `npm test` prima di caricare su `main`.

Quando la modifica arriva su `main`, Cloudflare aggiorna il sito da solo in circa un minuto. **Non dare mai le chiavi a un'AI in chat:** stanno solo su Cloudflare.
