// Prova completa senza Internet: node test/prova.mjs
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import app from '../src/index.js';
import { numero, cambio } from '../src/bot.js';
import { segreto } from '../src/canali.js';
import { togliPrezzo } from '../src/ai.js';

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
let inviati = [];
globalThis.fetch = async (url, o = {}) => {
  url = String(url);
  if (url.includes('/getFile')) return Response.json({ result: { file_path: 'a.jpg' } });
  if (url.includes('/file/bot') || url === 'https://lookaside/x') return new Response(JPG);
  if (/graph\.facebook\.com\/v26\.0\/media/.test(url)) return Response.json({ url: 'https://lookaside/x' });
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
for (const f of ['Si cambia whatsapp 3331234567', 'sì, puoi cambiare il numero in 333 123 4567', '3331234567', 'whatsapp 333 1234567', 'Il mio numero è +39 333 1234567']) assert.deepEqual(cambio(f), { k: 'whatsapp', v: '393331234567' }, f);
assert.equal(cambio('email zia@esempio.it').v, 'zia@esempio.it'); assert.equal(cambio('telegram @maria_crea').v, 'maria_crea');
assert.equal(cambio('borsa porta telefono 20x30'), null); assert.equal(cambio('sciarpa lunga 180 cm'), null); assert.equal(cambio('Sicuramente di lana'), null);
assert.deepEqual(cambio('togli telegram'), { k: 'telegram', v: '' });
assert.equal(cambio('cambia nome del sito in Le creazioni di Anna').v, 'Le creazioni di Anna');
assert.equal(cambio('nuova borsa porta telefono fatta a mano'), null); assert.equal(cambio('mettila in cotone'), null);
assert.equal(togliPrezzo('Borsa in lana, costa 25 euro'), 'Borsa in lana'); assert.equal(togliPrezzo('Sciarpa 30x120 cm'), 'Sciarpa 30x120 cm');

// --- senza AI, Telegram
let env = mondo(null);
assert.equal((await pagina(env)).status, 200);
assert.equal(await manda(env, '/telegram', '{}', {}), 401);
assert.equal(await manda(env, '/whatsapp', '{}', { 'x-hub-signature-256': 'sha256=00' }), 401);
await tg(env, { text: 'ciao' }, 666); assert.equal(inviati.length, 0, 'agli estranei non risponde');
await tg(env, { text: '/start ABCDEFGH' }); assert.match(ult(), /contatti/);
inviati = []; await tg(env, { text: 'ABCDEFGH' }, 666); assert.equal(inviati.length, 0, 'il codice iniziale vale una volta');
await tg(env, { text: 'cambia whatsapp 333 1234567' }); assert.match(ult(), /\+393331234567/); assert.deepEqual(tasti(), ['set:si', 'set:no']);
assert.ok(!(await (await pagina(env)).text()).includes('393331234567'), 'prima della conferma non cambia');
await tasto(env, 'set:si'); assert.ok((await (await pagina(env)).text()).includes('393331234567'));
await tg(env, { text: 'Sì cambia email zia@esempio.it' }); await tg(env, { text: 'Sì' }); assert.ok((await (await pagina(env)).text()).includes('zia@esempio.it'));
await tg(env, { text: 'cambia email boh' }); assert.match(ult(), /cambia email nome@/);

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

// la zia entra da WhatsApp con un invito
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
h = await (await app.fetch(new Request(B + '/collega?c=ABCDEFGH'), env, {})).text(); assert.match(h, /t\.me\/prova_bot\?start=ABCDEFGH/); assert.ok(!h.includes(SEG)); assert.equal(inviati.at(-1).secret_token, SEG);
await app.scheduled({}, env);
console.log('Tutto bene.');
