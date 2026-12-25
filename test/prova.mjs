// Prova completa senza Internet: node test/prova.mjs
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import app from '../src/index.js';
import { numero, cambio } from '../src/bot.js';
import { segreto } from '../src/canali.js';
import { togliPrezzo, indovina } from '../src/ai.js';

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
let inviati = [], tokenGoogle;
globalThis.fetch = async (url, o = {}) => {
  url = String(url);
  if (url.includes('/getFile')) return Response.json({ result: { file_path: 'a.jpg' } });
  if (url.includes('/file/bot') || url === 'https://lookaside/x') return new Response(JPG);
  if (/graph\.facebook\.com\/v26\.0\/media/.test(url)) return Response.json({ url: 'https://lookaside/x' });
  if (url === 'https://oauth2.googleapis.com/token') return Response.json(tokenGoogle(o.body));
  if (url.endsWith('/getMe')) return Response.json({ ok: true, result: { username: 'prova_bot' } });
  inviati.push({ url, ...JSON.parse(o.body) });
  return Response.json({ ok: true });
};
function mondo(ai) {
  const db = new DatabaseSync(':memory:'), kv = new Map();
  const st = (sql, p = []) => ({ bind: (...q) => st(sql, q),
    first: async () => db.prepare(sql).get(...p) ?? null, all: async () => ({ results: db.prepare(sql).all(...p) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...p).changes) } }) });
  return { db, kv, DB: { prepare: s => st(s), batch: async l => { for (const x of l) await x.run(); } },
    FOTO: { put: async (k, v, o) => kv.set(k, { value: v, ...o }), delete: async k => kv.delete(k), getWithMetadata: async k => kv.get(k) || { value: null } },
    AI: ai && { run: ai }, ATTESA_MS: 60, CODICE: 'ABCDEFGH', TELEGRAM_TOKEN: 'T', 
    WHATSAPP_TOKEN: 'W', WHATSAPP_NUMERO_ID: '99', WHATSAPP_APP_SECRET: 'app', META_VERSIONE: 'v26.0' };
}
const B = 'https://prova.x.workers.dev';
const SEG = await segreto('T'), VER = await segreto('app');
let n = 0;
async function manda(env, via, corpo, h) {
  const att = [], r = await app.fetch(new Request(B + via, { method: 'POST', body: corpo, headers: h }), env, { waitUntil: p => att.push(p) });
  await Promise.all(att); return r.status;
}
const tg = (env, m, da = 7) => manda(env, '/telegram', JSON.stringify({ update_id: ++n, message: { chat: { id: da, type: 'private' }, from: { first_name: 'Samu' }, ...m } }), { 'x-telegram-bot-api-secret-token': SEG });
const tasto = (env, data) => manda(env, '/telegram', JSON.stringify({ update_id: ++n, callback_query: { id: 'q', data, from: { first_name: 'Samu' }, message: { chat: { id: 7, type: 'private' } } } }), { 'x-telegram-bot-api-secret-token': SEG });
const wa = (env, m, da = '393330000001', id = 'w' + ++n) => {
  const c = JSON.stringify({ entry: [{ changes: [{ value: { metadata: { phone_number_id: '99' }, contacts: [{ profile: { name: 'Zia' } }], messages: [{ id, from: da, ...m }] } }] }] });
  return manda(env, '/whatsapp', c, { 'x-hub-signature-256': 'sha256=' + createHmac('sha256', 'app').update(c).digest('hex') });
};
const ult = () => { const m = inviati.filter(x => !x.url.includes('answerCallback')).at(-1); return m?.text?.body ?? m?.interactive?.body?.text ?? m?.caption ?? m?.text ?? ''; };
const tasti = () => { const m = inviati.at(-1); return m.reply_markup?.inline_keyboard.map(r => r[0].callback_data) ?? m.interactive?.action.buttons?.map(b => b.reply.id) ?? m.interactive?.action.sections[0].rows.map(r => r.id) ?? []; };
const pagina = async (env, b = B) => (await app.fetch(new Request(b + '/'), env, {}));
const foto = { photo: [{ file_id: 'f', file_size: 1000 }] };

// --- funzioni piccole
assert.equal(numero('333 123 4567'), '393331234567'); assert.equal(numero('+39 333-1234567'), '393331234567'); assert.equal(numero('0039 0171 123456'), '390171123456'); assert.equal(numero('12'), null);
assert.deepEqual(cambio('cambia il numero whatsapp in 333 1234567'), { k: 'whatsapp', v: '393331234567' });
assert.deepEqual(cambio('Cambia telegram @maria_crea'), { k: 'telegram', v: 'maria_crea' });
assert.deepEqual(cambio('cambia telegram in maria_crea'), { k: 'telegram', v: 'maria_crea' });
assert.deepEqual(cambio('cambia l’email: Zia@Esempio.it'), { k: 'email', v: 'zia@esempio.it' });
for (const f of ['Si cambia whatsapp 3331234567', 'sì, puoi cambiare il numero in 333 123 4567', '3331234567', 'whatsapp 333 1234567', 'Il mio numero è +39 333 1234567']) assert.deepEqual((({ k, v }) => ({ k, v }))(cambio(f)), { k: 'whatsapp', v: '393331234567' }, f);
for (const f of ['whatsapp di Laura 333 1234567', 'cambia il whatsapp di laura in 333 1234567', 'whatsapp laura 3331234567', 'Laura 333 1234567', 'il numero di Laura è 333 1234567', 'Sì cambia il numero di Laura 3331234567']) assert.deepEqual(cambio(f), { k: 'whatsapp', v: '393331234567', chi: 'Laura' }, f);
assert.deepEqual(cambio('telegram di Laura laura_crea'.replace('telegram', 'cambia telegram')), { k: 'telegram', v: 'laura_crea', chi: 'Laura' }); assert.deepEqual(cambio('email Laura l@esempio.it'), { k: 'email', v: 'l@esempio.it', chi: 'Laura' }); assert.deepEqual(cambio('togli telegram di Laura'), { k: 'telegram', v: '', chi: 'Laura' }); assert.equal(cambio('il mio numero è 333 1234567').chi, '*'); assert.equal(cambio('borsa di lana porta telefono'), null); assert.equal(cambio('custodia di lana per cellulare'), null);
assert.equal(cambio('email zia@esempio.it').v, 'zia@esempio.it'); assert.equal(cambio('telegram @maria_crea').v, 'maria_crea');
assert.equal(cambio('borsa porta telefono 20x30'), null); assert.equal(cambio('sciarpa lunga 180 cm'), null); assert.equal(cambio('Sicuramente di lana'), null);
assert.deepEqual(cambio('togli telegram'), { k: 'telegram', v: '' });
assert.equal(cambio('cambia nome del sito in Le creazioni di Anna').v, 'Le creazioni di Anna');
assert.equal(cambio('nuova borsa porta telefono fatta a mano'), null); assert.equal(cambio('mettila in cotone'), null);
assert.equal(indovina('copertina con orsetto'), 'Coperte'); assert.equal(indovina('bavaglino di natale'), 'Bambini'); assert.equal(indovina('cuscino in velluto'), 'Casa'); assert.equal(indovina('cuscino di natale'), 'Natale');
assert.equal(togliPrezzo('Borsa in lana, costa 25 euro'), 'Borsa in lana'); assert.equal(togliPrezzo('Sciarpa 30x120 cm'), 'Sciarpa 30x120 cm');

// --- senza AI, Telegram
let env = mondo(null);
assert.equal((await pagina(env)).status, 200);
assert.equal(await manda(env, '/telegram', '{}', {}), 401);
assert.equal(await manda(env, '/whatsapp', '{}', { 'x-hub-signature-256': 'sha256=00' }), 401);
await tg(env, { text: 'ciao' }, 666); assert.equal(inviati.length, 0, 'agli estranei non risponde');
await tg(env, { text: '/start ABCDEFGH' }); assert.match(ult(), /contatti/);
inviati = []; await tg(env, { text: 'ABCDEFGH' }, 666); assert.equal(inviati.length, 0, 'il codice iniziale vale una volta');
await tg(env, { text: 'cambia whatsapp 333 1234567' }); assert.match(ult(), /Di chi/); assert.deepEqual(tasti(), ['dichi:0', 'dichi:altro']); await tasto(env, 'dichi:0'); assert.match(ult(), /\+393331234567/); assert.deepEqual(tasti(), ['set:si', 'set:no']);
assert.ok(!(await (await pagina(env)).text()).includes('393331234567'), 'prima della conferma non cambia');
await tasto(env, 'set:si'); assert.ok((await (await pagina(env)).text()).includes('393331234567'));
await tg(env, { text: 'Sì cambia la mia email zia@esempio.it' }); await tg(env, { text: 'Sì' }); assert.ok((await (await pagina(env)).text()).includes('zia@esempio.it'));
// Laura: salvata ma nascosta finché non la scelgo
const C = async () => JSON.parse((await (await pagina(env)).text()).match(/<script type="application\/json" id="dati">(.*?)<\/script>/)[1]).C;
await tg(env, { text: 'whatsapp di Laura 333 7654321' }); await tg(env, { text: 'sì' }); assert.match(ult(), /Chi si deve vedere/); assert.deepEqual(tasti(), ['usa:0', 'usa:1', 'usa:tutti']);
assert.deepEqual((await C()).map(c => c.nome), ['Samu']); await tasto(env, 'usa:1'); assert.deepEqual((await C()).map(c => c.nome), ['Laura']);
assert.ok(!(await (await pagina(env)).text()).includes('393331234567'), 'chi è nascosto non compare nel codice'); await tg(env, { text: 'usa tutti' }); assert.equal((await C()).length, 2);
await tg(env, { text: 'usa Laura' }); await tg(env, { text: 'contatti' }); assert.match(ult(), /Samu – nascosto/);
await tg(env, { text: 'whatsapp 333 1234567' }); await tg(env, { text: 'laura' }); assert.match(ult(), /WhatsApp di Laura/); await tasto(env, 'set:no');
env.db.prepare(`INSERT INTO impostazioni VALUES('attesa:tg:7','{"k":"whatsapp","v":"393331234567"}')`).run(); await tasto(env, 'set:si'); assert.match(ult(), /Di chi/); await tg(env, { text: 'Samu' }); assert.match(ult(), /di Samu/); await tasto(env, 'set:no');
await tg(env, { text: 'Samuele' }); assert.match(ult(), /Non ho capito/); assert.equal(env.db.prepare(`SELECT COUNT(*) n FROM bozze WHERE stato='raccolta'`).get().n, 0);
await tg(env, { text: '333 9999999' }); await tasto(env, 'dichi:altro'); await tg(env, { text: 'anna' }); assert.match(ult(), /WhatsApp di Anna/); await tasto(env, 'set:no');
await tg(env, { text: 'cambia email boh' }); assert.match(ult(), /email di Laura nome@/);

// due foto e una didascalia insieme = un lavoro solo, una risposta sola
inviati = [];
await Promise.all([tg(env, { ...foto, caption: 'ghirlanda di natale con pigne, costa 20 euro' }), tg(env, foto)]);
assert.equal(inviati.length, 1); assert.match(ult(), /Ghirlanda di natale con pigne/); assert.match(ult(), /Foto: 2/); assert.match(ult(), /prezzo non lo metto/);
const pub = tasti()[0]; await Promise.all([tasto(env, pub), tasto(env, pub)]);
assert.equal(env.db.prepare(`SELECT COUNT(*) n FROM prodotti WHERE titolo LIKE 'Ghirlanda%'`).get().n, 1, 'doppio tocco');
let h = await (await pagina(env)).text(); assert.ok(h.includes('Ghirlanda di natale con pigne') && !h.includes('20 euro'));
const f = h.match(/\/foto\/[\w-]+/)[0]; assert.equal((await app.fetch(new Request(B + f), env, {})).headers.get('content-type'), 'image/jpeg');

// pezzi mancanti, uno alla volta
await tg(env, foto); assert.match(ult(), /Cos’è/);
await tg(env, { text: 'coprispalle verde' }); assert.match(ult(), /gruppo/); await tasto(env, tasti()[1]); assert.match(ult(), /Scaldacollo e scialli/);
await tg(env, { text: 'titolo: Coprispalle <b>verde</b>' }); await tasto(env, tasti()[0]);
h = await (await pagina(env)).text(); assert.ok(!h.includes('<b>verde'), 'niente HTML dagli utenti');

// modifica, venduto, togli, rimetti
await tg(env, { text: 'i miei prodotti' }); const p = tasti()[0]; await tasto(env, p); const [vend, mod, togli] = tasti();
await tasto(env, vend); assert.ok((await (await pagina(env)).text()).includes('"venduto":true'));
await tasto(env, mod); await tg(env, { text: 'È in cotone morbido.' }); assert.match(ult(), /cotone/); assert.match(ult(), /Foto: 1/); await tasto(env, tasti()[0]); assert.match(ult(), /Salvato/);
await tasto(env, togli); assert.ok(!(await (await pagina(env)).text()).includes('cotone morbido')); await tasto(env, tasti()[0]); assert.ok((await (await pagina(env)).text()).includes('cotone morbido'));

// primo piano
const alto = async () => [...(await (await pagina(env)).text()).match(/<div class="pics">.*?<\/div><\/div>/s)[0].matchAll(/alt="(.*?)"/g)].map(x => x[1]);
const auto = await alto();
await tg(env, { text: 'primo piano' }); assert.match(ult(), /automatico/); assert.deepEqual(tasti(), ['posto:0', 'posto:1', 'posto:2']);
await tg(env, { text: 'Metti in primo piano la pochette' }); assert.equal((await alto())[0], 'Pochette con paillettes'); assert.equal((await alto()).length, 3);
await tg(env, { text: 'in primo piano scialle a righe, borsa nera a treccia e bavaglini di natale' }); assert.deepEqual(await alto(), ['Scialle a righe', 'Borsa nera a treccia', 'Bavaglini di Natale']);
await tg(env, { text: 'metti in evidenza lo scaldacollo' }); assert.match(ult(), /Quale di questi/); assert.equal(tasti().length, 2);
await tg(env, { text: 'primo piano astronave' }); assert.match(ult(), /Non trovo/);
await tasto(env, 'posto:1'); assert.equal(tasti()[0].split(':')[0], 'metti');
await tasto(env, 'metti:0:8'); assert.deepEqual(await alto(), ['Borsa nera a treccia', 'Scialle a righe', 'Bavaglini di Natale']); // si scambiano
await tasto(env, 'vend:8'); assert.ok(!(await alto()).includes('Borsa nera a treccia')); await tasto(env, 'primo:8'); assert.match(ult(), /non è disponibile/); await tasto(env, 'disp:8'); assert.equal((await alto())[0], 'Borsa nera a treccia');
await tasto(env, 'auto'); assert.deepEqual(await alto(), auto);

// la zia entra da WhatsApp con un invito
await tg(env, { text: 'invita Laura' }); assert.ok(inviati.some(x => /t\.me\/prova_bot\?start=[A-Z2-9]{8}/.test(x.text || '')), 'link di invito'); assert.match(ult(), /codice è/);
await tg(env, { text: 'invita' }); const inv = ult().match(/[A-Z2-9]{8}/)[0];
inviati = []; await wa(env, { type: 'text', text: { body: 'ciao' } }); assert.equal(inviati.length, 0);
await wa(env, { type: 'text', text: { body: inv } }); assert.match(inviati[0].text.body, /Ciao Zia/); assert.equal(inviati[0].to, '393330000001');
await wa(env, { type: 'text', text: { body: inv } }, '393330000009'); assert.ok(!inviati.some(x => x.to === '393330000009'));
await wa(env, { type: 'text', text: { body: 'i miei prodotti' } }); assert.equal(inviati.at(-1).interactive.type, 'list'); assert.ok(inviati.at(-1).interactive.action.sections[0].rows.length <= 10);

// --- con AI, vocale da WhatsApp
env = mondo(async (m, i) => { if (i.audio) return { text: 'questa è una borsa verde di lana costa trenta euro' };
  assert.ok(i.messages[1].content); return { response: '```json\n{"titolo":"Borsa verde in lana","testo":"Borsa verde in lana.' + (/cotone/.test(i.messages[1].content) ? ' Fodera in cotone.' : '') + '","categoria":"Borse","domanda":"Quanto è grande?"}\n```' }; });
await wa(env, { type: 'text', text: { body: 'abcdefgh' } });
await wa(env, { type: 'image', image: { id: 'media1' } }); inviati = [];
await wa(env, { type: 'audio', audio: { id: 'media2' } }, undefined, 'dup'); await wa(env, { type: 'audio', audio: { id: 'media2' } }, undefined, 'dup');
assert.equal(inviati.length, 1, 'messaggio ripetuto da Meta'); assert.match(ult(), /Borsa verde in lana[\s\S]*Quanto è grande/); assert.ok(inviati[0].interactive.header.image.link.startsWith(B + '/foto/'));
assert.ok(inviati[0].interactive.action.buttons.every(b => b.reply.title.length <= 20));
await wa(env, { type: 'text', text: { body: 'ha la fodera in cotone' } }); assert.match(ult(), /cotone/);
await wa(env, { type: 'interactive', interactive: { button_reply: { id: tasti()[0] } } }); assert.match(ult(), /è sul sito/);

// --- frasi libere
let risposta; env = mondo(async (m, i) => ({ response: i.messages[0].content.startsWith('Sei l') ? JSON.stringify(risposta) : '{"titolo":"Pochette da sera","testo":"Pochette nera con paillettes.","categoria":"Borse","domanda":""}' }));
const dati = async () => JSON.parse((await (await pagina(env)).text()).match(/id="dati">(.*?)<\/script>/)[1]);
await tg(env, { text: 'ABCDEFGH' });
risposta = { azione: 'venduto', ids: [5] }; await tg(env, { text: 'ho venduto la pochette' }); assert.match(ult(), /segno come venduto/); assert.ok(!(await dati()).P.find(p => p.id === 5).venduto, 'prima chiede'); await tasto(env, tasti()[0]); assert.ok((await dati()).P.find(p => p.id === 5).venduto);
risposta = { azione: 'modifica_lavoro', ids: [5] }; await tg(env, { text: 'cambia il nome della pochette in pochette da sera' }); assert.match(ult(), /Pochette da sera/); await tasto(env, tasti()[0]); assert.equal((await dati()).P.find(p => p.id === 5).n, 'Pochette da sera'); assert.equal((await dati()).P.length, 8);
risposta = { azione: 'togli', ids: [1, 7, 999] }; await tg(env, { text: 'togli lo scaldacollo' }); assert.match(ult(), /Di quale/); assert.equal(tasti().length, 2); await tasto(env, tasti()[0]); assert.match(ult(), /tolgo dal sito/); await tasto(env, 'niente'); assert.equal((await dati()).P.length, 8);
risposta = { azione: 'testo_sito', voce: 'chi', valore: 'Cucio da <b>sempre</b>.' }; await tg(env, { text: 'nel chi sono metti che cucio da sempre' }); assert.match(ult(), /Diventa:\nCucio/); await tg(env, { text: 'sì' }); h = await (await pagina(env)).text(); assert.ok(h.includes('Cucio da &#60;b') && h.includes('Laura Fusta'));
risposta = { azione: 'testo_sito', voce: 'com_testo', valore: '' }; await tg(env, { text: 'cambia le prenotazioni' }); assert.match(ult(), /Cosa vuoi cambiare/); await tasto(env, 'txt:com_voci'); await tg(env, { text: 'Una borsa, Un cappello' }); assert.match(ult(), /Un cappello/); await tasto(env, 'set:si'); assert.deepEqual((await dati()).T.voci, ['Una borsa', 'Un cappello']);
await tasto(env, 'txt:titolo'); await tg(env, { text: 'annulla' }); await tasto(env, 'std:com_voci'); await tasto(env, 'set:si'); assert.equal((await dati()).T.voci.length, 8);
await tasto(env, 'txt:msg_lavoro'); await tg(env, { text: 'Ciao, è disponibile?' }); assert.match(ult(), /\{lavoro\}/); await tasto(env, 'set:no');
risposta = { azione: 'nascondi', voce: 'ordinare' }; await tg(env, { text: 'nascondi come ordinare' }); await tasto(env, 'set:si'); assert.ok(!(await (await pagina(env)).text()).includes('id="ordinare"'));
await tg(env, { ...foto, caption: 'foto per il chi sono' }); assert.match(ult(), /Chi sono/); await tasto(env, 'set:si'); assert.match(await (await pagina(env)).text(), /<img src="\/foto\/[\w-]+" alt="Laura Fusta">/);
risposta = { azione: 'foto_lavoro', ids: [8] }; await tg(env, { ...foto, caption: 'nuova foto per la borsa a treccia' }); assert.match(ult(), /prende il posto/); await tasto(env, tasti()[0]); assert.match((await dati()).P.find(p => p.id === 8).f[0], /^\/foto\//);
risposta = { azione: 'altro' }; await tg(env, { text: 'quanto costa il sito e chi lo paga?' }); assert.match(ult(), /Non ho capito/);
risposta = { azione: 'nuovo_lavoro' }; await tg(env, { text: 'borsa rossa in lana con manici di legno' }); assert.match(ult(), /mandami una foto/); await tg(env, foto); await tasto(env, tasti()[0]); assert.equal((await dati()).P.length, 9);
// sezioni nuove
risposta = { azione: 'nuova_sezione', titolo: 'Mercatini', valore: 'Domenica sono a <i>Cuneo</i>.' }; await tg(env, { text: 'aggiungi una sezione mercatini, domenica sono a Cuneo' }); assert.match(ult(), /Aggiungo questa sezione/); await tasto(env, 'set:si'); h = await (await pagina(env)).text(); assert.ok(h.includes('id="x1"') && h.includes('&#60;i&#62;Cuneo') && h.includes('href="#x1"'));
await tasto(env, 'sposta:x1:lavori'); h = await (await pagina(env)).text(); assert.ok(h.indexOf('id="x1"') < h.indexOf('id="commissione"'));
risposta = { azione: 'testo_sito', voce: 'x1_testo', valore: 'Sabato a Mondovì.' }; await tg(env, { text: 'nei mercatini scrivi sabato a Mondovì' }); await tasto(env, 'set:si'); assert.ok((await (await pagina(env)).text()).includes('Mondovì'));
await tg(env, { ...foto, caption: 'foto per la sezione Mercatini' }); await tasto(env, 'set:si'); assert.match(await (await pagina(env)).text(), /alt="Mercatini"/);
await tasto(env, 'snuova'); await tg(env, { text: 'Avvisi' }); await tg(env, { text: 'Chiusa ad agosto' }); await tasto(env, 'set:si'); assert.ok((await (await pagina(env)).text()).includes('id="x2"'));
risposta = { azione: 'elimina_sezione', voce: 'x1' }; await tg(env, { text: 'elimina la sezione mercatini' }); await tasto(env, 'set:si'); assert.ok(!(await (await pagina(env)).text()).includes('id="x1"'));
risposta = { azione: 'togli', ids: [], voce: 'x2' }; await tg(env, { text: 'togli gli avvisi' }); assert.match(ult(), /Elimino la sezione/); await tasto(env, 'set:no');
risposta = { azione: 'venduto', ids: [2] }; await tg(env, { text: 'ho venduto lo scialle' }); assert.match(ult(), /Scialle a righe/); await tasto(env, 'niente');
risposta = { azione: 'elimina_sezione', voce: 'chi' }; await tg(env, { text: 'elimina il chi sono' }); assert.match(ult(), /solo le sezioni aggiunte/);
// colori
risposta = { azione: 'colore', voce: 'testata', valore: '#a9bd9b' }; await tg(env, { text: 'fai la testata verde salvia' }); assert.match(ult(), /Verde salvia/); assert.match(ult(), /\?colori=a9bd9b-/); assert.ok(!(await (await pagina(env)).text()).includes('t=a9bd9b')); await tasto(env, 'set:si'); assert.ok((await (await pagina(env)).text()).includes('t=a9bd9b'));
risposta = { azione: 'colore', voce: 'pulsanti', valore: '#ffff66' }; await tg(env, { text: 'pulsanti giallo chiaro' }); assert.match(ult(), /ritoccato/); await tasto(env, 'set:no');
{ const c = await (await app.fetch(new Request(B + '/colori.css?t=22355b&p=ffff00&s=}body{'), env, {})).text(); assert.match(c, /^:root\{--logo:light-dark\([^{}]+\);--field:light-dark\(#22355b,#[0-9a-f]{6}\);--su-field:light-dark\(#ffffff,#fbeef0\);--rose:#[0-9a-f]{6};--bg:light-dark\(#ffffff,#1d1417\)\}$/); }
await tasto(env, 'tinta:pagina:6'); assert.match(ult(), /ritoccato/); await tasto(env, 'set:no');
// categorie
risposta = { azione: 'categoria_rinomina', voce: 'Borse', valore: 'Borse e pochette' }; await tg(env, { text: 'chiama la categoria borse borse e pochette' }); await tasto(env, 'set:si'); assert.ok((await dati()).P.some(p => p.c === 'Borse e pochette') && !(await dati()).P.some(p => p.c === 'Borse'));
risposta = { azione: 'categoria_nuova', valore: 'bomboniere' }; await tg(env, { text: 'aggiungi la categoria bomboniere' }); await tasto(env, 'set:si'); await tg(env, { text: 'categorie' }); assert.match(ult(), /Bomboniere: 0/); assert.ok(tasti().length <= 10);
risposta = { azione: 'categoria_elimina', voce: 'natale' }; await tg(env, { text: 'togli la categoria natale' }); await tasto(env, 'set:si'); assert.ok(!(await dati()).P.some(p => p.c === 'Natale') && (await dati()).P.some(p => p.c === 'Altro'));
// "di quale lavoro parli?" si può rispondere a parole; più richieste insieme
risposta = { azione: 'venduto', ids: [1, 7] }; await tg(env, { text: 'ho venduto lo scaldacollo' }); risposta = { azione: 'venduto', ids: [1], altre: true }; await tg(env, { text: 'quello nero' }); assert.match(ult(), /Scaldacollo nero/); assert.ok(inviati.some(x => /Una cosa alla volta/.test(x.text || '')));
await tasto(env, 'niente');
assert.equal(cambio('cambia il nome della coperta in Coperta blu'), null); assert.equal(cambio('cambia il nome del sito in Mamy').v, 'Mamy');

// AI che si rompe: si va avanti lo stesso
env = mondo(async () => { throw new Error('quota'); });
await tg(env, { text: 'ABCDEFGH' }); await tg(env, { ...foto, caption: 'borsa rossa' }); assert.match(ult(), /Borsa rossa/);
await tg(env, { text: 'pubblica' }); assert.match(ult(), /è sul sito/); await tg(env, { ...foto, caption: 'borsa blu' });

// dominio: il primo vero diventa ufficiale
assert.equal((await pagina(env, 'https://www.creazioni.it')).status, 200);
assert.equal((await pagina(env)).headers.get('location'), 'https://www.creazioni.it/'); await tasto(env, tasti()[0]); assert.match(ult(), /https:\/\/www\.creazioni\.it\/#p/);
// verifica di Meta e pulizia
assert.equal(await (await app.fetch(new Request(B + '/whatsapp?hub.mode=subscribe&hub.verify_token=' + VER + '&hub.challenge=42'), env, {})).text(), '42');
assert.equal((await app.fetch(new Request(B + '/collega?c=NO'), env, {})).status, 404);
env.NOME_BOT = 'Creazioni Prova'; h = await (await app.fetch(new Request(B + '/collega?c=ABCDEFGH'), env, {})).text(); assert.match(h, /t\.me\/prova_bot\?start=ABCDEFGH/); assert.ok(!h.includes(SEG)); assert.equal(inviati.at(-1).secret_token, SEG); assert.equal(inviati.at(-2).name, 'Creazioni Prova'); assert.match(h, /ora si chiama/);
await app.scheduled({}, env);
{ const { createHash } = await import('node:crypto'), { readFileSync } = await import('node:fs'), { VERSIONE } = await import('../src/pagina.js');
  const h = createHash('sha256'); for (const f of ['sito.css', 'sito.js', 'gestione.css', 'gestione.js']) h.update(readFileSync(new URL('../public/' + f, import.meta.url)));
  const v = h.digest('hex').slice(0, 8); assert.equal(VERSIONE, v, `un file css o js in public è cambiato: in src/pagina.js metti VERSIONE = '${v}'`); }
{ // 500 lavori si vedono tutti
  const env = mondo(); await pagina(env);
  for (let i = 0; i < 500; i++) env.db.prepare(`INSERT INTO prodotti(titolo,testo,categoria,foto,creato) VALUES(?,?,?,?,1)`).run('Lavoro ' + i, 'Testo', 'Altro', '["/foto/x"]');
  assert.equal(JSON.parse((await (await pagina(env)).text()).match(/id="dati">(.*?)<\/script>/s)[1]).P.length, 508); }
{ // nota AI, si toglie e si mette
  const env = mondo(); await tg(env, { text: '/start ABCDEFGH' });
  const amb = id => env.db.prepare('SELECT amb FROM prodotti WHERE id=?').get(id).amb;
  await tg(env, { text: 'Togli la nota AI dallo scialle a righe' }); assert.deepEqual(tasti(), ['nota:6']); assert.equal(amb(6), 1, 'prima chiede');
  await tasto(env, 'nota:6'); assert.equal(amb(6), 0); assert.match(ult(), /non c’è più/);
  await tg(env, { text: 'togli la scritta intelligenza artificiale dalla pochette e dallo scaldacollo nero' }); assert.deepEqual(tasti().sort(), ['nota:1', 'nota:5']);
  await tg(env, { text: 'metti la nota AI allo scialle' }); assert.deepEqual(tasti(), ['nota:6']); await tasto(env, 'nota:6'); assert.equal(amb(6), 1);
  await tasto(env, 'p:6'); assert.ok(tasti().includes('nota:6'));
  assert.match(await (await app.fetch(new Request(B + '/sitemap.xml'), env, {})).text(), /<loc>https:\/\/prova\.x\.workers\.dev\/<\/loc>/);
  await pagina(env, 'https://esempio.it'); const w = await pagina(env, 'https://www.esempio.it'); assert.equal(w.status, 301); assert.equal(w.headers.get('location'), 'https://esempio.it/'); }
{ // pagina di gestione
  const env = mondo(), G = B + '/gestione', chiave = 'ab'.repeat(32);
  let bis = '';
  const segna = r => { for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split('='); assert.match(c, /HttpOnly; Secure; SameSite=Lax/); if (k === '__Host-gestione') bis = v ? `${k}=${v}` : ''; } return r; };
  const api = async (cosa, corpo = {}, h = {}) => { const r = segna(await app.fetch(new Request(`${G}/api/${cosa}`, { method: 'POST', body: Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo), headers: { origin: B, cookie: bis, 'cf-connecting-ip': '1.2.3.4', ...h } }), env, {})); return [r.status, await r.json()]; };
  await tg(env, { text: '/start ABCDEFGH' });
  const g = await app.fetch(new Request(G), env, {}); assert.equal(g.status, 200); assert.match(g.headers.get('content-security-policy'), /default-src 'self'/); assert.ok(!(await g.text()).includes('Google'));
  for (const c of ['dati', 'salva', 'stato', 'testo', 'account', 'foto', 'esci']) assert.equal((await api(c))[0], 401, c);
  // link dal bot: vale una volta sola, e solo l'ultimo
  await tg(env, { text: 'pagina admin' }); assert.match(ult(), /nessuno/); assert.deepEqual(tasti(), ['entra:0']);
  const link = () => inviati.map(x => x.text?.match?.(/#entra=([0-9a-f]{64})/)?.[1]).filter(Boolean).at(-1);
  await tg(env, { text: 'link per laura' }); const vecchio = link(); await tg(env, { text: 'Crea un link per Laura' }); const t = link(); assert.notEqual(t, vecchio);
  assert.ok(!JSON.stringify(env.db.prepare('SELECT * FROM links').all()).includes(t), 'nel database solo l’impronta');
  assert.equal((await api('link', { t: vecchio }))[0], 403); assert.equal((await api('link', { t }, { origin: 'https://altro.it' }))[0], 403);
  assert.equal((await api('link', { t }))[0], 200); const laura = bis; assert.equal((await api('link', { t }))[0], 403); bis = laura;
  let [, d] = await api('dati'); assert.equal(d.io.nome, 'Laura'); assert.equal(d.P.length, 8); assert.equal(d.conGoogle, false);
  // foto e lavoro nuovo
  assert.equal((await api('foto', Buffer.from('<svg>')))[0], 400); const [, f] = await api('foto', JPG); assert.match(f.foto, /^\/foto\//);
  assert.equal((await api('salva', { titolo: 'X', testo: 'Y', categoria: 'Borse', foto: ['https://altro.it/a.jpg', '/foto/../x'] }))[0], 400);
  const [, n] = await api('salva', { titolo: 'Borsa <b>blu</b>', testo: 'In cotone, 20 euro.', categoria: 'Borse', foto: [f.foto] }); assert.ok(n.prezzo);
  let h = await (await pagina(env)).text(); assert.ok(h.includes('Borsa \\u003cb>blu')); assert.ok(!h.includes('20 euro')); assert.ok(h.includes('In cotone.') && !h.includes('cotone,.'));
  const suo = async () => (await api('dati'))[1].P.find(p => p.id === n.id);
  await api('salva', { id: n.id, titolo: 'Borsa blu', testo: 'In cotone.', categoria: 'Boh', foto: [f.foto], amb: true }); assert.deepEqual(await suo(), { id: n.id, titolo: 'Borsa blu', testo: 'In cotone.', categoria: 'Altro', foto: [f.foto], amb: 1, stato: 'online', alto: true });
  await api('salva', { id: 1, titolo: 'Collo', testo: 'Nero.', categoria: 'Altro', foto: ['/foto-prova/collo.jpg'] }); assert.equal((await api('dati'))[1].P.find(p => p.id === 1).titolo, 'Collo');
  await api('stato', { id: n.id, stato: 'tolto' }); assert.ok(!(await (await pagina(env)).text()).includes('Borsa blu')); assert.equal((await api('alto', { id: n.id }))[0], 400); await api('stato', { id: n.id, stato: 'online' }); assert.equal((await api('stato', { id: n.id, stato: 'x' }))[0], 400);
  await api('alto', { id: 3 }); assert.ok((await api('dati'))[1].P.find(p => p.id === 3).alto); assert.ok((await api('testo', { titolo: 'borsa', testo: 'di lana verde' }))[1].testo);
  assert.equal((await api('constructor'))[0], 404);
  // email e password
  assert.equal((await api('account', { email: 'laura@esempio.it', chiave: 'corta' }))[0], 400); assert.equal((await api('account', { email: 'Laura@Esempio.it', chiave }))[0], 200);
  assert.ok(!JSON.stringify(env.db.prepare('SELECT * FROM accessi').all()).includes(chiave)); bis = '';
  assert.equal((await api('entra', { email: 'laura@esempio.it', chiave: 'cd'.repeat(32) }))[0], 403); assert.equal((await api('entra', { email: 'laura@esempio.it', chiave }))[0], 200); assert.equal((await api('dati'))[0], 200);
  for (let i = 0; i < 10; i++) await api('entra', { email: 'laura@esempio.it', chiave: 'cd'.repeat(32) }, { 'cf-connecting-ip': '9.9.9.' + i }); assert.equal((await api('entra', { email: 'laura@esempio.it', chiave }, { 'cf-connecting-ip': '8.8.8.8' }))[0], 429, 'troppi tentativi');
  // Google: solo gli account già collegati
  Object.assign(env, { GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'cs' }); assert.match(await (await app.fetch(new Request(G), env, {})).text(), /data-google="1"/);
  const conGoogle = async (sub, collega, storto = {}) => {
    const v = await app.fetch(new Request(G + '/google' + (collega ? '?collega=1' : '')), env, {}), q = new URL(v.headers.get('location')).searchParams, passo = v.headers.get('set-cookie').split(';')[0];
    tokenGoogle = c => { assert.equal(c.get('client_secret'), 'cs'); return { id_token: 'x.' + Buffer.from(JSON.stringify({ iss: 'https://accounts.google.com', aud: 'cid', exp: Date.now() / 1000 + 60, nonce: q.get('nonce'), sub, email: 'l@gmail.it', ...storto })).toString('base64url') + '.y' }; };
    return segna(await app.fetch(new Request(`${G}/google/ritorno?code=1&state=${storto.state || q.get('state')}`, { headers: { cookie: `${passo}; ${bis}` } }), env, {})).headers.get('location');
  };
  const dentro = bis; bis = ''; assert.match(await conGoogle('77'), /ignoto/); assert.equal(bis, ''); bis = dentro;
  assert.match(await conGoogle('77', true), /google=ok/); bis = ''; for (const s of [{ aud: 'altro' }, { nonce: 'x' }, { iss: 'https://altro.it' }, { exp: 1 }, { state: 'x' }]) { assert.match(await conGoogle('77', false, s), /google=no/); assert.equal(bis, ''); }
  assert.equal(await conGoogle('77'), G); assert.equal((await api('dati'))[1].io.google, 'l@gmail.it');
  // blocco dal bot
  await tg(env, { text: 'pagina di gestione' }); assert.match(ult(), /Laura: 3 dispositivi collegati, ha la password, ha Google/); await tasto(env, tasti()[1]); assert.equal((await api('dati'))[0], 401);
  await tg(env, { text: 'link per me' }); assert.ok(inviati.some(x => /Ciao Samu!/.test(x.text || ''))); await api('link', { t: link() }); assert.equal((await api('dati'))[0], 200); await api('esci', { tutti: true }); assert.equal(bis, '');
  await app.scheduled({}, env); }
{ // l'app: chiave al posto del cookie, più lavori insieme, personalizzazione
  const env = mondo(); await tg(env, { text: '/start ABCDEFGH' }); await tg(env, { text: 'link per Laura' });
  const t = inviati.map(x => x.text?.match?.(/#entra=([0-9a-f]{64})/)?.[1]).filter(Boolean).at(-1); let chiave = '';
  const api = async (cosa, corpo = {}, h = {}) => { const r = await app.fetch(new Request(`${B}/gestione/api/${cosa}`, { method: 'POST', body: Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo), headers: { 'x-app': '1', ...(chiave && { authorization: 'Bearer ' + chiave }), 'cf-connecting-ip': '1.2.3.4', ...h } }), env, {}); assert.equal(r.headers.get('set-cookie'), null, 'all’app niente cookie'); return [r.status, await r.json()]; };
  for (const c of ['dati', 'sito', 'stato', 'scrivitesto', 'colore', 'categoria', 'venduti', 'ritratto', 'sezione']) assert.equal((await api(c))[0], 401, c);
  const [, e1] = await api('link', { t }); assert.match(e1.chiave, /^[0-9a-f]{64}$/); assert.equal((await api('link', { t }))[0], 403); chiave = e1.chiave;
  // la chiave dell'app non vale come cookie da un altro sito, e il cookie non vale con X-App
  assert.equal((await app.fetch(new Request(`${B}/gestione/api/dati`, { method: 'POST', body: '{}', headers: { origin: 'https://altro.it', cookie: '__Host-gestione=' + chiave } }), env, {})).status, 403);
  assert.equal((await api('dati', {}, { authorization: '', cookie: '__Host-gestione=' + chiave }))[0], 401);
  const html = async () => (await (await pagina(env)).text()), stato = async id => (await api('dati'))[1].P.find(p => p.id === id).stato;
  assert.equal((await api('stato', { ids: [1, 2, 3], stato: 'venduto' }))[1].n, 3); assert.equal(await stato(2), 'venduto'); assert.equal(await stato(4), 'online');
  await api('stato', { ids: [2], stato: 'nascosto' }); let P = JSON.parse((await html()).match(/id="dati">(.*?)<\/script>/s)[1]).P; assert.ok(!P.some(p => p.id === 2)); assert.ok(P.find(p => p.id === 1).venduto);
  for (const x of [[], ['1;DROP'], undefined]) assert.equal((await api('stato', { ids: x, stato: 'tolto' }))[0], 400); assert.equal((await api('stato', { ids: [999], stato: 'tolto' }))[0], 404);
  await tasto(env, 'p:2'); assert.match(ult(), /nascosto dal sito/); assert.ok(tasti().includes('vend:2')); await tasto(env, 'vend:2'); assert.equal(await stato(2), 'venduto'); await tasto(env, 'nasc:2'); assert.equal(await stato(2), 'nascosto');
  let [, s] = await api('sito'); assert.ok(s.sezioni.find(x => x.id === 'chi').testi.some(x => x.k === 'chi')); assert.equal(s.venduti, 2);
  assert.equal((await api('scrivitesto', { k: 'chi', v: 'Cucio da <b>sempre</b>.' }))[0], 200); assert.ok((await html()).includes('Cucio da &#60;b&#62;')); assert.equal((await api('scrivitesto', { k: 'constructor', v: 'x' }))[0], 404); assert.equal((await api('scrivitesto', { k: 'chi', v: ' ' }))[0], 400);
  await api('sezione', { id: 'ordinare', nascosta: true }); assert.ok(!(await html()).includes('id="ordinare"')); await api('sezione', { id: 'ordinare', nascosta: false }); assert.ok((await html()).includes('id="ordinare"')); assert.equal((await api('sezione', { id: 'inizio', nascosta: true }))[0], 400);
  assert.equal((await api('colore', { parte: 'testata', v: 'a9bd9b' }))[1].colori.testata, 'a9bd9b'); assert.ok((await html()).includes('t=a9bd9b')); assert.equal((await api('colore', { parte: 'testata', v: 'rosso' }))[0], 400);
  assert.equal((await api('categoria', { a: 'bomboniere' }))[0], 200); assert.equal((await api('categoria', { a: 'Bomboniere' }))[0], 400); await api('categoria', { da: 'Borse', a: 'Borse e pochette' }); assert.ok((await api('dati'))[1].P.some(p => p.categoria === 'Borse e pochette')); await api('categoria', { da: 'Borse e pochette', via: true }); assert.ok(!(await api('dati'))[1].P.some(p => p.categoria === 'Borse e pochette')); assert.equal((await api('categoria', { da: 'Altro', via: true }))[0], 400);
  await api('venduti', { n: 0 }); assert.equal((await api('sito'))[1].venduti, 0); assert.equal((await api('venduti', { n: 9 }))[0], 400);
  const [, f] = await api('foto', JPG); assert.equal((await api('ritratto', { foto: f.foto }))[0], 200); assert.ok((await html()).includes(f.foto)); assert.equal((await api('ritratto', { foto: 'https://altro.it/x.jpg' }))[0], 400);
  await api('esci'); assert.equal((await api('dati'))[0], 401); }
{ // venduti per pagina
  const env = mondo(); await tg(env, { text: '/start ABCDEFGH' }); const V = async () => JSON.parse((await (await pagina(env)).text()).match(/id="dati">(.*?)<\/script>/s)[1]).V;
  assert.equal(await V(), 2); await tg(env, { text: 'venduti' }); assert.match(ult(), /massimo 2/); assert.deepEqual(tasti(), ['venduti:0', 'venduti:1', 'venduti:2', 'venduti:3']);
  await tasto(env, 'venduti:3'); assert.equal(await V(), 3); await tg(env, { text: 'Metti 1 venduti per pagina' }); assert.equal(await V(), 1);
  for (const [t, n] of [['due venduti per pagina', 2], ['mostra tre prodotti venduti in ogni pagina', 3], ['nessuno venduti per pagina', 0]]) { await tg(env, { text: t }); assert.equal(await V(), n, t); }
  await tg(env, { text: '9 venduti per pagina' }); assert.match(ult(), /massimo 5/); assert.equal(await V(), 0); await tasto(env, 'venduti'); assert.match(ult(), /tutti in fondo/); }
{ // statistiche
  const env = mondo(), c = (b, o = B) => app.fetch(new Request(B + '/conta', { method: 'POST', body: JSON.stringify(b), headers: { origin: o } }), env, {});
  await tg(env, { text: '/start ABCDEFGH' }); await tg(env, { text: 'statistiche' }); assert.match(ult(), /ancora visite/);
  for (let i = 0; i < 2; i++) assert.equal((await c(['visita', 'telefono', 'da:whatsapp'])).status, 204);
  await c([130]); await c(['apre:1']); await c(['scrive:1']); await c(['scrive:commissione']); await c(['va:chi']);
  assert.equal((await c(['visita'], 'https://altro.it')).status, 403); await c(['apre:1;DROP', '<b>', 99999, null]); assert.equal((await c({})).status, 400);
  assert.equal(env.db.prepare(`SELECT COUNT(*) n FROM conteggi`).get().n, 8);
  for (const t of ['Statistiche', 'quante visite ha fatto il sito?', 'fammi vedere le statistiche', 'quante persone sono entrate']) { inviati = []; await tg(env, { text: t }); assert.match(ult(), /Ultimi 7 giorni: 2[\s\S]*1 min e 5 s[\s\S]*100%[\s\S]*WhatsApp 2[\s\S]*Scaldacollo nero: 1[\s\S]*scrivere: 2/, t); }
  await tasto(env, 'visite'); assert.match(ult(), /Visite/);
  await app.scheduled({}, env); }
console.log('Tutto bene.');
