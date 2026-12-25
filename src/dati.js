// Database (D1) e foto (KV).
const DI_PARTENZA = ['Borse', 'Scaldacollo e scialli', 'Ghirlande', 'Coperte', 'Casa', 'Ricami', 'Bambini', 'Natale', 'Altro'];

// stato di un lavoro: online, venduto (si vede con il timbro), nascosto (venduto, ma non si vede sul sito), tolto
export const STATI = ['online', 'venduto', 'nascosto', 'tolto'];
const TABELLE = [
  `CREATE TABLE IF NOT EXISTS prodotti(id INTEGER PRIMARY KEY AUTOINCREMENT, titolo TEXT NOT NULL, testo TEXT NOT NULL, originale TEXT NOT NULL DEFAULT '', categoria TEXT NOT NULL, foto TEXT NOT NULL, amb INTEGER NOT NULL DEFAULT 0, stato TEXT NOT NULL DEFAULT 'online', creato INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS bozze(id INTEGER PRIMARY KEY AUTOINCREMENT, chat TEXT NOT NULL, stato TEXT NOT NULL DEFAULT 'raccolta', titolo TEXT NOT NULL DEFAULT '', testo TEXT NOT NULL DEFAULT '', originale TEXT NOT NULL DEFAULT '', categoria TEXT NOT NULL DEFAULT '', amb INTEGER NOT NULL DEFAULT 0, prodotto INTEGER, giro TEXT NOT NULL DEFAULT '', agg INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS bozza_foto(n INTEGER PRIMARY KEY AUTOINCREMENT, bozza INTEGER NOT NULL, chiave TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS impostazioni(k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS persone(chat TEXT PRIMARY KEY, nome TEXT NOT NULL, quando INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS visti(id TEXT PRIMARY KEY, quando INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS conteggi(giorno TEXT NOT NULL, cosa TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(giorno, cosa))`,
  // pagina di gestione: di link, sessioni e password c'è solo l'impronta
  `CREATE TABLE IF NOT EXISTS accessi(id INTEGER PRIMARY KEY AUTOINCREMENT, nome TEXT NOT NULL, email TEXT UNIQUE, sale TEXT, parola TEXT, google TEXT UNIQUE, gmail TEXT, creato INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessioni(h TEXT PRIMARY KEY, accesso INTEGER NOT NULL, fino INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS links(h TEXT PRIMARY KEY, accesso INTEGER NOT NULL, fino INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS tentativi(k TEXT PRIMARY KEY, n INTEGER NOT NULL, fino INTEGER NOT NULL)`,
];

// I lavori della prova: si modificano e si tolgono dal bot come tutti gli altri.
const PROVA = [
  ['collo', 'Scaldacollo nero', 'Scaldacollo nero ad anello, folto e morbido.', 'Scaldacollo e scialli', 1],
  ['bavaglini', 'Bavaglini di Natale', 'Bavaglini in stoffa con gnomi e cerbiatti, ognuno con una fantasia diversa.', 'Natale', 0],
  ['pelo', 'Borsetta effetto pelliccia', 'Borsetta nera a pelo lungo, con chiusura rigida e catena.', 'Borse', 1],
  ['tovaglietta', 'Tovaglietta per Babbo Natale', 'Tovaglietta per la notte della Vigilia, con il posto per la carota, i biscotti e la tazza di latte.', 'Natale', 0],
  ['paillettes', 'Pochette con paillettes', 'Pochette nera lavorata a mano, coperta di grandi paillettes nere e iridescenti.', 'Borse', 1],
  ['scialle', 'Scialle a righe', 'Scialle a righe senape, ruggine e verde, con bordo smerlato e nappine.', 'Scaldacollo e scialli', 1],
  ['cappuccio', 'Scaldacollo con cappuccio', 'Scaldacollo ampio nei toni del rosa e del corallo: si porta al collo o tirato su come cappuccio.', 'Scaldacollo e scialli', 1],
  ['treccia', 'Borsa nera a treccia', 'Borsa a treccia grossa, morbida, con manico intrecciato, catena nera e dorata, nappina e interno blu.', 'Borse', 0],
];

export const uno = (env, sql, ...p) => env.DB.prepare(sql).bind(...p).first();
export const tutti = async (env, sql, ...p) => (await env.DB.prepare(sql).bind(...p).all()).results;
export const fai = (env, sql, ...p) => env.DB.prepare(sql).bind(...p).run();

let pronto = null; // il database già controllato da questa istanza
export async function prepara(env) {
  if (pronto === env.DB) return;
  let c = null;
  try { c = await uno(env, `SELECT v FROM impostazioni WHERE k='creato'`); } catch { /* prima volta: le tabelle non ci sono */ }
  if (!c) {
    await env.DB.batch(TABELLE.map(t => env.DB.prepare(t)));
    // chi scrive per primo la riga "creato" inserisce anche i lavori di prova
    const r = await fai(env, `INSERT OR IGNORE INTO impostazioni VALUES('creato',?)`, String(Date.now()));
    if (r.meta.changes) await env.DB.batch(PROVA.map(([f, t, d, c, a]) =>
      env.DB.prepare(`INSERT INTO prodotti(titolo,testo,originale,categoria,foto,amb,creato) VALUES(?,?,?,?,?,?,?)`)
        .bind(t, d, d, c, JSON.stringify([`/foto-prova/${f}.jpg`]), a, Date.now())));
  }
  pronto = env.DB;
}

export async function impostazioni(env) {
  const o = { nome: 'Creazioni Mamy', chi: '', prova: '1', dominio: '', venduti: '2' };
  for (const r of await tutti(env, `SELECT k,v FROM impostazioni WHERE k IN('nome','chi','prova','dominio','venduti')`)) o[r.k] = r.v;
  return o;
}
export const leggi = async (env, k) => (await uno(env, `SELECT v FROM impostazioni WHERE k=?`, k))?.v ?? null;
export const scrivi = (env, k, v) => fai(env, `INSERT INTO impostazioni VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v`, k, v);
export const cancella = (env, k) => fai(env, `DELETE FROM impostazioni WHERE k=?`, k);

// I contatti: [{nome, whatsapp, telegram, email, on}]. Sul sito vanno solo quelli con "on".
export async function rubrica(env) {
  const c = await leggi(env, 'contatti');
  if (c) return JSON.parse(c);
  const v = {}; // prima versione: un contatto solo, senza nome
  for (const r of await tutti(env, `SELECT k,v FROM impostazioni WHERE k IN('whatsapp','telegram','email')`)) v[r.k] = r.v;
  if (!v.whatsapp && !v.telegram && !v.email) return [];
  return [{ nome: (await uno(env, `SELECT nome FROM persone ORDER BY quando LIMIT 1`))?.nome || 'Gestore', whatsapp: '', telegram: '', email: '', ...v, on: true }];
}
export const salvaRubrica = (env, l) => scrivi(env, 'contatti', JSON.stringify(l));

// Categorie: [{n: nome, da: nome di partenza}]. "da" tiene collegate le parole chiave anche se il nome cambia.
export const MAX_CATEGORIE = 10; // un elenco WhatsApp ha dieci righe
export async function categorie(env) { return JSON.parse(await leggi(env, 'categorie') || 'null') || DI_PARTENZA.map(n => ({ n, da: n })); }
export const salvaCategorie = (env, l) => scrivi(env, 'categorie', JSON.stringify(l));
export const colori = async env => JSON.parse(await leggi(env, 'colori') || '{}');

// Primo piano: le tre foto in alto. Si salva [id|null, id|null, id|null]; i posti vuoti,
// o di lavori venduti e tolti, li riempiono i più recenti.
export const leggiPrimi = async env => { const l = JSON.parse(await leggi(env, 'primi') || '[]'); return [0, 1, 2].map(i => l[i] ?? null); };
export function primoPiano(prodotti, scelti) {
  const liberi = prodotti.filter(p => p.stato === 'online').sort((a, b) => b.id - a.id);
  const fissi = scelti.map(id => liberi.find(p => p.id === id) || null);
  const altri = liberi.filter(p => !fissi.includes(p));
  return fissi.map(p => p || altri.shift()).filter(Boolean);
}

export function codice(n = 8) {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(n));
  return [...b].map(x => a[x % 32]).join('');
}

// Riconosce il tipo dai primi byte, non da quello che dichiara chi invia.
export function tipoFoto(buf) {
  const b = new Uint8Array(buf, 0, Math.min(12, buf.byteLength)), s = String.fromCharCode(...b);
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (s.startsWith('\x89PNG')) return 'image/png';
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'image/webp';
  return null;
}
