# Il sito e il suo bot

Il sito si aggiorna scrivendo a un bot, su Telegram o su WhatsApp. Gira su Cloudflare con il piano gratuito.

Indirizzo: https://sito-laura.sito-laura.workers.dev. Ogni modifica al ramo `main` va online da sola.

## Parte 1: Telegram
1. Su Telegram scrivi a **@BotFather** `/newbot` e copia la chiave che ti dà.
2. Su Cloudflare: Workers & Pages > sito-laura > Settings > Variables and Secrets. Aggiungi un **Secret** `TELEGRAM_TOKEN` con la chiave.
3. Apri il link di collegamento (`/collega?c=CODICE`, dove CODICE è il secret omonimo) e premi "Apri il bot".
4. Scrivi al bot i contatti: `whatsapp di Laura 333 1234567`, `telegram di Laura @nomeutente`, `email di Laura nome@esempio.it`. Si possono salvare più persone; `usa Laura` o `usa tutti` decide chi si vede sul sito.

## Parte 2: WhatsApp (circa 30-45 minuti)
I nomi delle voci di Meta cambiano spesso: se una non corrisponde, cerca quella più simile.

1. Su **developers.facebook.com** registrati come sviluppatore e crea un'app con WhatsApp.
2. In WhatsApp > Configurazione API trovi il numero di prova, il **Phone number ID** e l'**ID account WhatsApp Business**.
3. Nella stessa pagina aggiungi come destinatari il tuo numero e quello della zia (massimo 5 con il numero di prova).
4. In Impostazioni app > Di base trovi **ID app** e **Chiave segreta**.
5. Per il **token**: quello della pagina API scade presto e va bene solo per provare. Per quello stabile vai su business.facebook.com > Impostazioni > Utenti di sistema, crea un utente, assegnagli l'app e l'account WhatsApp, e genera un token con i permessi `whatsapp_business_messaging` e `whatsapp_business_management`.
6. Su Cloudflare, nello stesso punto di prima, aggiungi questi **Secret**: `WHATSAPP_TOKEN`, `WHATSAPP_NUMERO_ID` (Phone number ID), `WHATSAPP_ACCOUNT_ID`, `WHATSAPP_APP_ID`, `WHATSAPP_APP_SECRET`. Poi riapri il link di collegamento.
7. Scrivi `invita` al bot su Telegram e manda il codice al numero di prova da WhatsApp. Fai lo stesso per la zia, con un altro codice.

Se WhatsApp smette di rispondere dopo un giorno, stavi usando il token che scade: rifai il punto 5 e aggiorna `WHATSAPP_TOKEN`.

## Passare a un dominio a pagamento
1. Compra il dominio dove preferisci.
2. Su Cloudflare aggiungilo con il piano **Free** e copia i due "nameserver" nel sito dove l'hai comprato. Può volerci qualche ora.
3. Su Cloudflare apri Workers > sito-laura > Settings > Domains & Routes > Add > Custom domain e scrivi il dominio.
4. Apri il sito dal nuovo indirizzo. Da quel momento diventa quello ufficiale, e il vecchio ci rimanda da solo.

Lavori, foto, contatti e bot restano come sono. Per tornare indietro scrivi al bot `togli dominio`.

## Quando il sito è pronto per tutti
Scrivi al bot `sito pronto`: toglie la scritta "in prova" e permette ai motori di ricerca di trovarlo.

## Per chi mette mano al codice
- `src/bot.js` conversazione, `src/canali.js` Telegram e WhatsApp, `src/ai.js` testi e vocali, `src/pagina.js` e `public/` il sito.
- `npm test` prova tutto senza Internet.
- Le chiavi stanno solo su Cloudflare, non in questa cartella.
