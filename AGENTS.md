# Guida tecnica (per sviluppatori e AI)

Leggi prima il [README](README.md) per scopo, comandi e stato. Qui c'è quello che serve per modificare il codice senza rompere niente.

## Contesto
- Chi usa il bot: Laura, **non tecnica**, usa solo WhatsApp; e Samuele, che la aiuta da Telegram. Messaggi brevi, italiano semplice, pulsanti quando si può.
- Vincolo principale: **costo quasi zero**. Niente servizi a canone né dipendenze che escano dal piano gratuito di Cloudflare senza chiedere.
- Interfaccia, commenti, nomi e commit sono in italiano. Mantienili così.

## Struttura
Un solo Cloudflare Worker in JavaScript (moduli ES), senza framework, senza build e senza dipendenze in produzione (`wrangler` serve solo a sviluppare e pubblicare).

| File | Cosa fa |
|---|---|
| `src/index.js` | ingressi: `/`, `/foto/:id`, `/telegram`, `/whatsapp`, `/collega`; pulizia notturna (`scheduled`) |
| `src/bot.js` | tutta la conversazione, uguale per i due canali |
| `src/canali.js` | traduttori Telegram e WhatsApp: verifica, lettura, download, invio |
| `src/ai.js` | testi, vocali, categorie, rimozione dei prezzi, alternativa senza AI |
| `src/testi.js` | tutti i testi del sito modificabili dal bot, con testo di partenza e lunghezza massima |
| `src/colori.js` | i tre colori modificabili, i nomi e i controlli di leggibilità; genera `/colori.css` |
| `src/dati.js` | tabelle, impostazioni, contatti, categorie, lavori di esempio |
| `src/conta.js` | statistiche anonime: riceve `/conta` dal sito e scrive il riepilogo per il bot |
| `src/gestione.js` | pagina di gestione `/gestione`: accessi (link, password, Google), API per i lavori |
| `src/collega.js` | collega i bot aprendo `/collega?c=CODICE` |
| `src/pagina.js` | HTML del sito, scritto dal server |
| `public/` | CSS, JavaScript del sito, caratteri, foto di esempio (`foto-prova/`) e foto dei cataloghi PDF (`catalogo/`) |
| `test/prova.mjs` | prova completa con database in memoria e servizi finti |

## Cloudflare
Configurazione in `wrangler.jsonc`.

| Binding | Tipo | Uso |
|---|---|---|
| `DB` | D1 (`fatto-a-mano`) | tutti i dati |
| `FOTO` | KV (`fatto-a-mano-foto`) | le foto, chiave UUID, tipo nei metadati |
| `AI` | Workers AI | modelli in `MODELLO_TESTO` e `MODELLO_VOCE` |

`NOME_BOT` è il nome del bot visibile su Telegram: dopo averlo cambiato e pubblicato, riapri `/collega?c=CODICE`.

`META_VERSIONE` è la versione dell'API di Meta: va aggiornata quando Meta ritira quella in uso.

Secret, impostati solo su Cloudflare: `TELEGRAM_TOKEN`, `CODICE`, e per WhatsApp `WHATSAPP_TOKEN`, `WHATSAPP_NUMERO_ID`, `WHATSAPP_ACCOUNT_ID`, `WHATSAPP_APP_ID`, `WHATSAPP_APP_SECRET`. Sopravvivono ai deploy.

`CODICE` fa due cose: apre `/collega`, e nomina il primo gestore **solo se la tabella `persone` è vuota**.

Le foto stanno in KV perché passarle da D1 consumerebbe troppo tempo di CPU del piano gratuito (10 ms per richiesta). Per lo stesso motivo il Worker non ridimensiona le immagini.

## Dati (D1)
Le tabelle si creano da sole al primo avvio (`prepara` in `dati.js`).

| Tabella | Contenuto |
|---|---|
| `prodotti` | `stato`: `online`, `venduto` (si vede con il timbro), `nascosto` (venduto, ma non si vede sul sito), `tolto` (fuori dal sito, non cancellato). `foto`: JSON di percorsi. `amb`: 1 se la foto è ambientata |
| `bozze` | lavori in preparazione. `stato`: `raccolta` → `anteprima` → `fatta` oppure `annullata`. `prodotto` valorizzato = modifica di uno esistente |
| `bozza_foto` | foto di una bozza |
| `impostazioni` | chiave/valore: `testi` (JSON, solo quelli cambiati), `nascoste` (sezioni), `ritratto` (foto di Chi sono), `sezioni` (quelle aggiunte: `[{id, titolo, testo, foto, dopo}]`), `colori`, `categorie` (`[{n, da}]`: `da` è il nome di partenza, serve alle parole chiave), `nome` e `chi` (vecchio formato, valgono se mancano in `testi`), `prova`, `dominio`, `venduti` (quanti per pagina, da 0 a 5; ordine in `ordina` di `sito.js`), `contatti`, `primi` (id dei tre lavori in alto), `invito`, `attesa:<chat>`, `creato` |
| `persone` | chi può usare il bot. `chat` è `tg:<id>` oppure `wa:<numero>` |
| `visti` | messaggi già gestiti, contro i doppioni |
| `accessi`, `sessioni`, `links`, `tentativi` | pagina di gestione: chi può entrare, dispositivi collegati, link ancora da usare, freno ai tentativi. Solo impronte SHA-256 |
| `conteggi` | statistiche: totali per `giorno` e `cosa` (`visita`, `tempo` in secondi, `apre:<id>`, `scrive:<id>`…). Mai dati di chi visita |

`contatti` è un JSON: `[{nome, whatsapp, telegram, email, on}]`. Solo quelli con `on` arrivano alla pagina.

**Cambiare le tabelle:** `CREATE TABLE IF NOT EXISTS` non aggiunge colonne a una tabella esistente, e `prepara` si ferma se trova `creato`. Per una colonna nuova serve un `ALTER TABLE` eseguito una volta sul database online, oltre a modificare `TABELLE`.

## Percorso di un messaggio
1. Il webhook verifica la firma e risponde subito `ok`; il lavoro continua in `ctx.waitUntil`.
2. `canali.js` lo traduce in `{id, chat, nome, tipo, testo, media}`.
3. `gestisci` scarta i doppioni e chi non è in `persone`.
4. I vocali diventano testo e seguono la stessa strada del testo scritto.
5. `comando` prova a riconoscere un comando. Se non c'è un lavoro aperto, `libero` chiede all'AI (`capisci`) che cosa vuole la persona e propone la modifica. Altrimenti `raccogli` lo mette nella bozza.
6. `raccogli` aspetta 4 secondi: più foto e testo arrivano come messaggi separati e deve rispondere **solo l'ultimo** (campo `giro`).
7. `elabora` chiede ciò che manca, poi manda l'anteprima. Si pubblica solo con la conferma.

I pulsanti hanno id come `pub:12` o `usa:1`, gestiti in `bottone`.

## Regole da non rompere
- **Mai** mettere chiavi, codici, numeri di telefono o email veri nel codice, nei test o nei commit.
- Niente va online senza conferma di chi usa il bot.
- Il bot non risponde agli estranei. Non togliere le verifiche delle firme.
- I testi degli utenti non diventano mai HTML: `e()` in `pagina.js`, `textContent` in `public/sito.js`. I dati nel JSON della pagina hanno `<` sostituito.
- La pagina ha una CSP `default-src 'self'`: niente script, stili in linea, font o immagini da altri siti.
- Non pubblicare lavori con personaggi o marchi altrui (Grinch, Disney…), nemmeno se sono in un catalogo ricevuto.
- I contatti nascosti non devono comparire nemmeno nel sorgente della pagina.
- Se l'AI non risponde, il bot deve funzionare lo stesso (`semplice` in `ai.js`).
- L'AI non modifica mai niente da sola: `capisci` restituisce un'azione tra quelle previste, il codice controlla id e chiavi e chiede conferma (tranne il primo piano).
- L'AI non deve inventare materiali o misure. Niente prezzi sul sito e nemmeno inviti a chiederli ("Chiedi informazioni", non "Chiedi il prezzo"), finché non si decide il contrario.
- Limiti di WhatsApp: massimo 3 pulsanti da 20 caratteri; oltre, un elenco di massimo 10 righe da 24 caratteri. `canali.js` sceglie e taglia da solo.
- WhatsApp permette risposte libere solo entro 24 ore dall'ultimo messaggio della persona. Oggi il bot risponde e basta; un avviso spontaneo richiede un modello approvato e si paga.

## Pagina di gestione
- `public/gestione.js` e `gestione.css` sono il lato browser; `src/gestione.js` il server. Le API sono `POST /gestione/api/<azione>`, accettate solo con `Origin` uguale al sito e cookie di sessione `__Host-gestione`.
- L'app Android (repository `app-laura`) usa le stesse API con `X-App: 1` e `Authorization: Bearer <chiave>` al posto di `Origin` e cookie. La chiave arriva dallo stesso link personale. Non aggiungere mai intestazioni CORS a `/gestione/api/`: è ciò che impedisce ad altri siti di imitare l'app.
- Azioni usate solo dall'app: `sito` (legge tutto ciò che si personalizza), `scrivitesto`, `sezione`, `colore`, `categoria`, `venduti`, `ritratto`. `stato` accetta anche `ids`, per più lavori insieme.
- Non c'è registrazione: un accesso nasce solo da `link per …` nel bot. Il link ha il codice dopo `#`, vale 7 giorni e una volta sola.
- La password non arriva mai al server: il browser manda PBKDF2 (600.000 giri), il server ne salva l'impronta con un sale. Così non si supera la CPU del piano gratuito. Non cambiare giri o sale: nessuno riuscirebbe più a entrare.
- Google si attiva con i secret `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` (indirizzo di ritorno: `https://<dominio>/gestione/google/ritorno`). Entra solo un account già collegato da "Il mio accesso": non basta l'email uguale.
- Le foto si rimpiccioliscono nel browser (1600 px, JPEG) e si caricano solo quando si preme Pubblica.

## Modificare e pubblicare
Serve Node.js 22 o più recente.

```
npm ci
npm test                      # tutto senza Internet: deve finire con "Tutto bene."
npx wrangler deploy --dry-run # controlla la configurazione
git push origin main          # Cloudflare pubblica da solo in circa un minuto
```

Nel test la riga `AI testo: quota` è voluta: simula l'AI che non risponde.

- Per ogni comportamento nuovo del bot aggiungi un caso in `test/prova.mjs`, compresi i modi spontanei di scriverlo ("Sì cambia…", "il mio numero è…").
- Dopo ogni modifica a `sito.css`, `sito.js`, `gestione.css` o `gestione.js` in `public/` aggiorna `VERSIONE` in `src/pagina.js` (il test dice il valore): senza, i telefoni possono usare la grafica vecchia con la pagina nuova.
- Per vedere il sito in locale: `npx wrangler dev`. Il binding `AI` richiede l'accesso a Cloudflare; senza, usa una copia temporanea della configurazione senza la riga `"ai"`.
- Il nome in `wrangler.jsonc` deve restare `sito-laura`, come il progetto su Cloudflare.
- Log: Cloudflare > sito-laura > Observability.
- Tornare indietro: `git revert` e push, oppure Deployments su Cloudflare. **I dati non tornano indietro con il codice.**

## Dove mettere le mani

| Modifica | Dove |
|---|---|
| Categorie | si cambiano dal bot. L'elenco di partenza è `DI_PARTENZA` in `dati.js`, le parole chiave sono `PAROLE` in `ai.js`. Massimo 10: è il limite degli elenchi WhatsApp |
| Tono dei testi | `REGOLE` in `ai.js` |
| Testi del sito | si cambiano dal bot. Per aggiungerne uno: `TESTI` in `testi.js` e il punto in `pagina.js` |
| Azioni che l'AI capisce | `AZIONI` e il prompt in `ai.js`, poi `libero` in `bot.js` |
| Lavori per pagina | `PER_PAGINA` in `public/sito.js` |
| Colori | testata, pulsanti e sfondo dal bot; tinte pronte in `NOMI` (`colori.js`), il resto in `public/sito.css` |
| Nuovo comando | `comando` in `bot.js`, più `AIUTO` e la tabella nel README |

## Aspetto del sito
La grafica attuale (pulsanti a pillola, foto arrotondate, bordo a festone, versione scura) è quella scelta da Samuele. Sul telefono le voci del menu stanno in un riquadro sempre in vista in alto, e scorrendo resta un tasto Menu fisso; il logo è centrato, i due pulsanti in alto sono affiancati e di due colori diversi, le categorie e le scelte di "Cosa ti piacerebbe?" stanno su due righe che scorrono di lato ("Altro" è sempre l'ultima), il riquadro del tasto Menu sta a destra ed è largo quanto la voce più lunga. La scheda di un lavoro sul telefono deve stare in una schermata, con il pulsante per scrivere sempre in vista. I venduti hanno un timbro rosso che esce dall'angolo, a destra e a sinistra a turno, con inclinazioni diverse. Il 23 dicembre 2026 è stata scartata anche una versione con pizzo e cuciture tratteggiate. Prima ancora è stata provata una versione più spigolosa, con il nome gigante (commit 954436f), e **non è piaciuta**: non riproporla e non cambiare lo stile senza chiedere. Le foto non vanno tagliate.

Il logo in alto è testo vero (`logo` in `pagina.js`, `.logo` nel CSS): una parola per riga, lettere mosse. Segue il nome scelto dal bot; il colore della seconda parola lo decide `colori.js` perché si legga.

`public/anteprima.jpg` è l'immagine che compare quando si manda il link (1200×630, il nome sta nel quadrato centrale), `public/icona-app.png` l'icona se si salva il sito sul telefono. Il nome è disegnato dentro: se cambia, l'anteprima torna da sola alla prima foto in alto finché non se ne fa una nuova. Se si cambia il file, aumentare `?v=` in `pagina.js`.

## Limiti noti
- Vocali, foto e invio su WhatsApp sono provati solo con servizi finti. Alla prima prova dal vivo controlla i log.
- La pagina riceve al massimo 600 lavori (circa 0,4 ms di CPU e 230 KB) e ne mostra 20 per volta. `capisci` conosce i 200 più recenti.
- Le foto sostituite o dei lavori tolti restano in KV.
- Tutti quelli in `persone` hanno gli stessi poteri.
- Non c'è una copia di sicurezza automatica delle foto.

## Stato tecnico (24 dicembre 2026)
- Branch `main`, ultimo commit `57e2f7e` ("Cambiando pagina i lavori ripartono dall'alto"), pubblicato. `npm test` deve dire "Tutto bene.".
- Verificato con browser simulati (telefono 390 px e computer 1100 px, foto caricate lentamente): cambio pagina riparte dal titolo "I lavori". Non verificato su iPhone reale.
- Lo script di verifica con browser non è nel repository: per le prove grafiche scriverne uno di nuovo (Playwright) in una cartella fuori dal repository.
- DNS: il dominio usa i nameserver Cloudflare. Le righe della posta non vanno cambiate senza chiedere a Samuele; la loro presenza nella zona Cloudflare non è stata confermata.
- Nessuna chiave o ID di account è scritto qui: stanno su Cloudflare e su GitHub come Secret.

## Idea per ordini e spedizioni (non ancora fatta)
Da avviare solo dopo il parere del commercialista: prezzo e disponibilità in `prodotti`, tabella `ordini`, pagamento ospitato da un fornitore esterno (nessun dato di carta nel Worker), conferma tramite il suo webhook firmato, avviso a Laura con indirizzo di spedizione. Per le etichette, anche di reso, era stato individuato Packlink PRO, all'inizio usato a mano. Serviranno anche privacy, condizioni di vendita e diritto di recesso.
