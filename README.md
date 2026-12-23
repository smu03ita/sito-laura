# Creazioni Mamy – il sito di Laura

Sito vetrina per i lavori fatti a mano (borse, scaldacollo, coperte, bavaglini, ghirlande, cuscini, regali di Natale). Si aggiorna **scrivendo a un bot**, senza entrare in nessun pannello.

- **Sito:** https://sito-laura.sito-laura.workers.dev
- **Bot Telegram:** @SitoLaura_bot
- **Dove gira:** Cloudflare, piano gratuito
- **Per chi modifica il codice, persona o AI:** leggi [AGENTS.md](AGENTS.md)

## A che punto siamo (23 dicembre 2026)

| Cosa | Stato |
|---|---|
| Sito, ricerca, categorie, commissioni | online |
| Bot Telegram | collegato, risponde |
| Contatti sul sito | impostato il WhatsApp di Laura, si vede solo lei |
| Primo lavoro caricato dal bot, con foto e vocale | **da provare dal vivo** |
| WhatsApp per aggiornare il sito | codice pronto, **da collegare** (vedi sotto) |
| Dominio a pagamento | da fare |
| Ordini e spedizioni online | non esistono ancora |

Il 23 dicembre sono stati aggiunti 28 lavori dai cataloghi PDF "Creazioni Mamy", senza prezzi, e aggiornati bavaglini e tovagliette di Natale. Titoli e misure vengono dai cataloghi, le descrizioni sono scritte guardando le foto: si correggono dal bot. Restano fuori le lavette con il Grinch.

## Come funziona

```
foto + parole o vocale  →  bot  →  l'AI sistema il testo  →  anteprima  →  "Pubblica"  →  sito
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

## Passare a un dominio a pagamento
1. Compra il dominio dove preferisci.
2. Aggiungilo a Cloudflare con il piano **Free** e copia i due nameserver nel sito dove l'hai comprato. Può volerci qualche ora.
3. Workers & Pages > sito-laura > Settings > Domains & Routes > Add > **Custom domain**.
4. Apri il sito dal nuovo indirizzo: diventa quello ufficiale e il vecchio ci rimanda da solo.

Lavori, foto, contatti e bot restano come sono. Per tornare indietro scrivi `togli dominio`.

## Se qualcosa non va

| Problema | Cosa fare |
|---|---|
| Il bot non risponde | Riapri il link `/collega?c=CODICE`: ricollega il bot e dice se una chiave è sbagliata |
| WhatsApp smette dopo un giorno | Il token era temporaneo: crea quello stabile e aggiorna `WHATSAPP_TOKEN` |
| "Non sono riuscito a capire il vocale" | Riprova o scrivi. Può essere finita la quota AI gratuita del giorno, che riparte di notte |
| Il testo non è stato corretto | L'AI non ha risposto: il bot usa le parole originali. Si corregge a mano |
| Il sito si è rotto dopo una modifica | Cloudflare > sito-laura > **Deployments**: torna alla versione precedente |
| Vuoi cambiare bot Telegram | Crea un bot con @BotFather, aggiorna `TELEGRAM_TOKEN`, riapri il link `/collega` |

## Costi
Per ora 0 €. Con un dominio .it, circa 7-12 € più IVA l'anno (stima da confermare all'acquisto). Con un numero vero per il bot, l'eventuale SIM. I limiti gratuiti possono cambiare: controllali su cloudflare.com e nei prezzi WhatsApp di Meta.

## Prima di vendere davvero
- Le fonti consultate distinguono il sito vetrina **senza prezzi** dalla vendita online, che di norma richiede la partita IVA. Anche una vetrina stabile o le commissioni possono contare: chiedere a un commercialista prima di `sito pronto`.
- Non pubblicare lavori con personaggi famosi (Topolino, principesse Disney) senza licenza.
- Il numero mostrato è pubblico: avvisare Laura prima di metterlo.

## Far modificare il sito a un'altra AI
Dalle accesso a questo repository e scrivi, per esempio:

> Leggi AGENTS.md e README.md. Poi [descrivi la modifica]. Esegui `npm test` prima di caricare su `main`.

Quando la modifica arriva su `main`, Cloudflare aggiorna il sito da solo in circa un minuto. **Non dare mai le chiavi a un'AI in chat:** stanno solo su Cloudflare.
