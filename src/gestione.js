// Pagina di gestione (/gestione): Laura carica e modifica i lavori dal browser. Si entra con un link
// personale creato dal bot, con email e password, oppure con Google. Nessuno può registrarsi da solo.
import { STATI, MAX_CATEGORIE, uno, tutti, fai, leggi, scrivi, impostazioni, categorie, salvaCategorie, leggiPrimi, primoPiano, colori, tipoFoto } from './dati.js';
import { componi, haPrezzo, togliPrezzo } from './ai.js';
import { testi, registro, salvaTesto, pulisci, nascoste } from './testi.js';
import { completi, adatta, valido, PARTI, NOMI } from './colori.js';
import { uguali } from './canali.js';
import { VERSIONE, logo } from './pagina.js';

export const FOTO_MAX = 8, PESO_MAX = 2.5e6; // come nel bot
const GIORNO = 864e5, DURATA = 180 * GIORNO, LINK = 7 * GIORNO;
const esa = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const impronta = async s => esa(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const caso = () => esa(crypto.getRandomValues(new Uint8Array(32)));
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const BISCOTTO = '__Host-gestione', PASSO = '__Host-google';
const biscotto = (req, n) => (req.headers.get('cookie') || '').split(/;\s*/).find(x => x.startsWith(n + '='))?.slice(n.length + 1) || '';
const metti = (n, v, s) => `${n}=${v}; Path=/; Max-Age=${s}; HttpOnly; Secure; SameSite=Lax`;
const rispondi = (o, stato = 200, h = {}) => new Response(JSON.stringify(o), { status: stato, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...h } });
const no = (errore, stato = 400) => rispondi({ errore }, stato);
export const conGoogle = env => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

/* ---------- accessi ---------- */
// Nel database restano solo le impronte di link, sessioni e password: chi lo leggesse non potrebbe entrare.
export async function creaLink(env, nome, sito) {
  const a = await uno(env, `SELECT id FROM accessi WHERE lower(nome)=lower(?)`, nome) || await uno(env, `INSERT INTO accessi(nome,creato) VALUES(?,?) RETURNING id`, nome, Date.now());
  const t = caso();
  await fai(env, `DELETE FROM links WHERE accesso=?`, a.id); // vale solo l'ultimo
  await fai(env, `INSERT INTO links VALUES(?,?,?)`, await impronta(t), a.id, Date.now() + LINK);
  return `${sito}/gestione#entra=${t}`; // dopo il # non arriva mai al server né alle anteprime delle chat
}
export const elencoAccessi = env => tutti(env, `SELECT a.id,a.nome,a.email,a.google,(SELECT COUNT(*) FROM sessioni s WHERE s.accesso=a.id AND s.fino>?) dispositivi FROM accessi a ORDER BY a.id`, Date.now());
export async function blocca(env, id) {
  for (const t of ['sessioni', 'links']) await fai(env, `DELETE FROM ${t} WHERE accesso=?`, id);
  return fai(env, `DELETE FROM accessi WHERE id=?`, id);
}
export async function pulisciAccessi(env) { for (const t of ['sessioni', 'links', 'tentativi']) await fai(env, `DELETE FROM ${t} WHERE fino<?`, Date.now()); }

async function sessione(env, id) {
  const t = caso();
  await fai(env, `INSERT INTO sessioni VALUES(?,?,?)`, await impronta(t), id, Date.now() + DURATA);
  return t;
}
const apri = async (env, id) => metti(BISCOTTO, await sessione(env, id), DURATA / 1000);
// L'app non usa i cookie: manda "X-App" e la chiave in "Authorization". Un altro sito non può imitarla,
// perché il browser non lascia aggiungere queste intestazioni senza un permesso (CORS) che qui non c'è.
const daApp = req => req.headers.get('x-app') === '1';
async function chi(req, env) {
  const t = daApp(req) ? (req.headers.get('authorization') || '').replace(/^Bearer /, '') : biscotto(req, BISCOTTO);
  if (!/^[0-9a-f]{64}$/.test(t)) return null;
  const h = await impronta(t);
  const a = await uno(env, `SELECT a.*,s.fino FROM sessioni s JOIN accessi a ON a.id=s.accesso WHERE s.h=? AND s.fino>?`, h, Date.now());
  return a && { ...a, h, t, app: daApp(req) };
}
// Conta i tentativi: true se sono troppi.
async function troppi(env, k, max, minuti) {
  const ora = Date.now(), r = await uno(env, `INSERT INTO tentativi VALUES(?1,1,?3) ON CONFLICT(k) DO UPDATE SET n=CASE WHEN fino<?2 THEN 1 ELSE n+1 END,fino=CASE WHEN fino<?2 THEN ?3 ELSE fino END RETURNING n`, k, ora, ora + minuti * 6e4);
  return r.n > max;
}
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/, CHIAVE = /^[0-9a-f]{64}$/;

/* ---------- ingresso ---------- */
export async function gestione(req, env, u) {
  const i = await impostazioni(env), via = u.pathname.replace(/\/$/, '');
  // un solo indirizzo: quello ufficiale (dopo il # il browser conserva da solo il codice)
  if (i.dominio && u.hostname !== i.dominio && !/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) return Response.redirect(`https://${i.dominio}${u.pathname}`, 302);
  if (via === '/gestione' && req.method === 'GET') return guscio(env, u);
  if (via === '/gestione/google' && req.method === 'GET') return versoGoogle(env, u);
  if (via === '/gestione/google/ritorno' && req.method === 'GET') return daGoogle(req, env, u);
  if (!via.startsWith('/gestione/api/') || req.method !== 'POST') return Response.redirect(u.origin + '/gestione', 302);
  // le richieste valgono solo se partono da questa pagina
  if (!daApp(req) && req.headers.get('origin') !== u.origin) return no('Richiesta non valida.', 403);
  const cosa = via.slice(14), io = await chi(req, env);
  if (cosa === 'foto') return io ? foto(req, env) : no('Devi entrare di nuovo.', 401);
  let d; try { const t = await req.text(); if (t.length > 2e4) return no('Troppo lungo.', 413); d = JSON.parse(t || '{}'); } catch { return no('Richiesta non valida.'); }
  if (!d || typeof d !== 'object') return no('Richiesta non valida.');
  if (cosa === 'link' || cosa === 'entra') return ingresso(req, env, cosa, d);
  if (!io) return no('Devi entrare di nuovo.', 401);
  return (Object.hasOwn(AZIONI, cosa) ? AZIONI[cosa](env, io, d, i) : no('Richiesta non valida.', 404));
}

async function ingresso(req, env, cosa, d) {
  if (await troppi(env, 'ip:' + (await impronta(req.headers.get('cf-connecting-ip') || '')).slice(0, 24), 30, 15)) return no('Troppi tentativi. Riprova tra un quarto d’ora.', 429);
  if (cosa === 'link') {
    const l = CHIAVE.test(d.t || '') && await uno(env, `DELETE FROM links WHERE h=? AND fino>? RETURNING accesso`, await impronta(d.t), Date.now());
    if (l && daApp(req)) return rispondi({ chiave: await sessione(env, l.accesso) });
    return l ? rispondi({ ok: true }, 200, { 'set-cookie': await apri(env, l.accesso) }) : no('Questo link è già stato usato o è scaduto. Fattene mandare uno nuovo.', 403);
  }
  const email = String(d.email || '').trim().toLowerCase();
  if (!EMAIL.test(email) || !CHIAVE.test(d.chiave || '')) return no('Email o password non giuste.', 403);
  if (await troppi(env, 'em:' + email, 10, 15)) return no('Troppi tentativi. Riprova tra un quarto d’ora, oppure fatti mandare un link nuovo.', 429);
  const a = await uno(env, `SELECT id,sale,parola FROM accessi WHERE email=?`, email);
  const giusta = uguali(await impronta(`${a?.sale || 'x'}:${d.chiave}`), a?.parola || 'x');
  if (!a || !giusta) return no('Email o password non giuste.', 403);
  await fai(env, `DELETE FROM tentativi WHERE k=?`, 'em:' + email);
  return rispondi({ ok: true }, 200, { 'set-cookie': await apri(env, a.id) });
}

/* ---------- Google ---------- */
const torna = (u, p, b = []) => { const h = new Headers({ location: `${u.origin}/gestione${p}`, 'cache-control': 'no-store' }); for (const x of [metti(PASSO, '', 0), ...b]) h.append('set-cookie', x); return new Response(null, { status: 302, headers: h }); };
function versoGoogle(env, u) {
  if (!conGoogle(env)) return torna(u, '');
  const s = `${caso()}.${caso()}.${u.searchParams.get('collega') ? 'c' : 'e'}`, [stato, nonce] = s.split('.');
  const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: u.origin + '/gestione/google/ritorno', response_type: 'code', scope: 'openid email', state: stato, nonce, prompt: 'select_account' });
  return new Response(null, { status: 302, headers: { location: 'https://accounts.google.com/o/oauth2/v2/auth?' + q, 'set-cookie': metti(PASSO, s, 600), 'cache-control': 'no-store' } });
}
async function daGoogle(req, env, u) {
  const [stato, nonce, modo] = biscotto(req, PASSO).split('.'), codice = u.searchParams.get('code');
  if (!conGoogle(env) || !codice || !CHIAVE.test(stato || '') || !uguali(stato, u.searchParams.get('state') || '')) return torna(u, '#google=no');
  let g = null;
  try {
    const r = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ code: codice, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: u.origin + '/gestione/google/ritorno', grant_type: 'authorization_code' }) })).json();
    // arriva direttamente da Google su connessione protetta: basta controllare a chi e per chi è
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(r.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
    if (p.aud === env.GOOGLE_CLIENT_ID && /^(https:\/\/)?accounts\.google\.com$/.test(p.iss) && p.exp * 1000 > Date.now() && uguali(p.nonce || '', nonce) && p.sub) g = p;
  } catch (x) { console.log('Google:', x.message); }
  if (!g) return torna(u, '#google=no');
  const a = await uno(env, `SELECT id FROM accessi WHERE google=?`, String(g.sub));
  if (modo === 'c') {
    const io = await chi(req, env);
    if (!io) return torna(u, '');
    if (a && a.id !== io.id) return torna(u, '#google=altro');
    await fai(env, `UPDATE accessi SET google=?,gmail=? WHERE id=?`, String(g.sub), String(g.email || '').slice(0, 200), io.id);
    return torna(u, '#google=ok');
  }
  return a ? torna(u, '', [await apri(env, a.id)]) : torna(u, '#google=ignoto');
}

/* ---------- cosa si può fare una volta dentro ---------- */
async function foto(req, env) {
  if (Number(req.headers.get('content-length')) > PESO_MAX) return no('Questa foto è troppo pesante.', 413);
  const buf = await req.arrayBuffer(), tipo = buf.byteLength && buf.byteLength <= PESO_MAX && tipoFoto(buf);
  if (!tipo) return no('Questa foto non si può usare. Provane un’altra.');
  const c = crypto.randomUUID();
  await env.FOTO.put(c, buf, { metadata: { tipo } });
  return rispondi({ foto: '/foto/' + c });
}
const AZIONI = {
  async dati(env, io, d, i) {
    const [P, cat, primi] = await Promise.all([tutti(env, `SELECT id,titolo,testo,categoria,foto,amb,stato FROM prodotti ORDER BY id DESC LIMIT 1000`), categorie(env), leggiPrimi(env)]);
    const alto = primoPiano(P, primi).map(p => p.id);
    // chi usa la pagina resta dentro: la durata si allunga da sola
    const h = {};
    if (io.fino - Date.now() < DURATA - 7 * GIORNO) { await fai(env, `UPDATE sessioni SET fino=? WHERE h=?`, Date.now() + DURATA, io.h); if (!io.app) h['set-cookie'] = metti(BISCOTTO, io.t, DURATA / 1000); }
    return rispondi({ io: { nome: io.nome, email: io.email || '', google: io.google ? io.gmail || 'collegato' : '' }, conGoogle: conGoogle(env), prova: !!i.prova, categorie: cat.map(c => c.n), max: FOTO_MAX, P: P.map(p => ({ ...p, foto: JSON.parse(p.foto), alto: alto.includes(p.id) })) }, 200, h);
  },
  async testo(env, io, d) {
    const t = `${String(d.titolo || '').slice(0, 100)}. ${String(d.testo || '').slice(0, 1500)}`.trim();
    if (t.length < 4) return no('Scrivi prima due parole sul lavoro.');
    if (await troppi(env, 'ai:' + io.id, 60, 1440)) return no('Per oggi l’aiuto con i testi è finito. Puoi pubblicare lo stesso.', 429);
    const r = await componi(env, t);
    return rispondi({ titolo: r.titolo, testo: r.testo, categoria: r.categoria, domanda: r.domanda || '' });
  },
  async salva(env, io, d) {
    const s = (k, n) => togliPrezzo(String(d[k] ?? '').trim()).slice(0, n), titolo = s('titolo', 70), testo = s('testo', 700);
    if (!titolo) return no('Manca il nome del lavoro.');
    if (!testo) return no('Manca la descrizione.');
    const categoria = (await categorie(env)).some(c => c.n === d.categoria) ? d.categoria : 'Altro';
    const p = d.id ? await uno(env, `SELECT id,foto FROM prodotti WHERE id=?`, Number(d.id) || 0) : null;
    if (d.id && !p) return no('Non trovo più questo lavoro.', 404);
    const mie = p ? JSON.parse(p.foto) : [];
    const f = Array.isArray(d.foto) ? [...new Set(d.foto)].filter(x => typeof x === 'string' && (mie.includes(x) || /^\/foto\/[0-9a-f-]{36}$/.test(x))) : [];
    if (!f.length) return no('Manca la foto.');
    if (f.length > FOTO_MAX) return no(`Al massimo ${FOTO_MAX} foto.`);
    const v = [titolo, testo, categoria, JSON.stringify(f), d.amb ? 1 : 0];
    let id = p?.id;
    if (p) await fai(env, `UPDATE prodotti SET titolo=?,testo=?,categoria=?,foto=?,amb=? WHERE id=?`, ...v, id);
    else id = (await uno(env, `INSERT INTO prodotti(titolo,testo,categoria,foto,amb,originale,creato) VALUES(?,?,?,?,?,?,?) RETURNING id`, ...v, testo, Date.now())).id;
    return rispondi({ id, prezzo: haPrezzo(`${d.titolo} ${d.testo}`) });
  },
  async stato(env, io, d) {
    if (!STATI.includes(d.stato)) return no('Richiesta non valida.');
    // uno solo (id) o più insieme (ids): un'unica richiesta al database
    const ids = [...new Set((Array.isArray(d.ids) ? d.ids : [d.id]).map(Number))].filter(x => Number.isInteger(x) && x > 0);
    if (!ids.length || ids.length > 1000) return no('Scegli almeno un lavoro.');
    const n = (await fai(env, `UPDATE prodotti SET stato=? WHERE id IN(SELECT value FROM json_each(?))`, d.stato, JSON.stringify(ids))).meta.changes;
    return n ? rispondi({ ok: true, n }) : no('Non trovo più questo lavoro.', 404);
  },
  async alto(env, io, d) {
    const p = await uno(env, `SELECT id FROM prodotti WHERE id=? AND stato='online'`, Number(d.id) || 0);
    if (!p) return no('Questo lavoro non è disponibile.');
    await scrivi(env, 'primi', JSON.stringify([p.id, ...(await leggiPrimi(env)).filter(x => x !== p.id)].slice(0, 3)));
    return rispondi({ ok: true });
  },
  // tutto quello che si può personalizzare del sito, con i valori di adesso
  async sito(env, io, d, i) {
    const [{ R, S, nascondibili }, T, via, tinte, cat, ritratto] = await Promise.all([registro(env), testi(env), nascoste(env), colori(env), categorie(env), leggi(env, 'ritratto')]);
    return rispondi({
      sezioni: Object.entries(S).map(([id, nome]) => ({ id, nome, nascondibile: nascondibili.includes(id), nascosta: via.includes(id), testi: Object.entries(R).filter(([, v]) => v[0] === id).map(([k, v]) => ({ k, nome: v[1], max: v[3], v: T[k] })) })),
      colori: completi(tinte), parti: Object.entries(PARTI).map(([id, v]) => ({ id, nome: v[0] })), tinte: Object.entries(NOMI).map(([nome, v]) => ({ nome, v })),
      categorie: cat.map(c => c.n), maxCategorie: MAX_CATEGORIE, venduti: Number(i.venduti), ritratto: ritratto || '', prova: !!i.prova });
  },
  async scrivitesto(env, io, d) {
    const { R } = await registro(env), k = String(d.k || '');
    if (!Object.hasOwn(R, k)) return no('Non trovo più questo testo.', 404);
    const v = pulisci(k, togliPrezzo(String(d.v ?? '')), R[k][3]);
    if (!v) return no('Il testo non può essere vuoto.');
    await salvaTesto(env, k, v);
    return rispondi({ v });
  },
  async sezione(env, io, d) {
    const { nascondibili } = await registro(env);
    if (!nascondibili.includes(d.id)) return no('Questa parte non si può nascondere.');
    const v = (await nascoste(env)).filter(x => x !== d.id);
    await scrivi(env, 'nascoste', JSON.stringify(d.nascosta ? [...v, d.id] : v));
    return rispondi({ ok: true });
  },
  async colore(env, io, d) {
    if (!Object.hasOwn(PARTI, d.parte) || !valido(d.v)) return no('Scegli un colore.');
    const nuovi = { ...completi(await colori(env)), [d.parte]: adatta(d.parte, d.v) };
    await scrivi(env, 'colori', JSON.stringify(nuovi));
    return rispondi({ colori: nuovi });
  },
  async categoria(env, io, d) {
    const l = await categorie(env), pulito = x => { x = String(x || '').trim().slice(0, 24); return x.charAt(0).toUpperCase() + x.slice(1); };
    const c = l.find(x => x.n === d.da), a = pulito(d.a);
    const doppia = l.some(x => x !== c && x.n.toLowerCase() === a.toLowerCase());
    if (d.da && (!c || c.n === 'Altro')) return no('Questo gruppo non si può cambiare.');
    if (!d.via && !a) return no('Scrivi il nome del gruppo.');
    if (!d.via && doppia) return no('C’è già un gruppo con questo nome.');
    if (!d.da) {
      if (l.length >= MAX_CATEGORIE) return no(`Puoi avere al massimo ${MAX_CATEGORIE} gruppi.`);
      await salvaCategorie(env, [...l.filter(x => x.n !== 'Altro'), { n: a }, ...l.filter(x => x.n === 'Altro')]);
      return rispondi({ ok: true });
    }
    if (d.via) await salvaCategorie(env, l.filter(x => x !== c));
    else { c.n = a; await salvaCategorie(env, l); }
    for (const t of ['prodotti', 'bozze']) await fai(env, `UPDATE ${t} SET categoria=? WHERE categoria=?`, d.via ? 'Altro' : a, d.da);
    return rispondi({ ok: true });
  },
  async venduti(env, io, d) {
    if (!Number.isInteger(d.n) || d.n < 0 || d.n > 5) return no('Scegli un numero da 0 a 5.');
    await scrivi(env, 'venduti', String(d.n));
    return rispondi({ ok: true });
  },
  async ritratto(env, io, d) {
    if (!/^\/foto\/[0-9a-f-]{36}$/.test(d.foto || '')) return no('Manca la foto.');
    await scrivi(env, 'ritratto', d.foto);
    return rispondi({ ok: true });
  },
  // la password non arriva mai qui: il browser manda una chiave ricavata da email e password
  async account(env, io, d) {
    const email = String(d.email || '').trim().toLowerCase();
    if (!EMAIL.test(email)) return no('Controlla l’email.');
    if (!CHIAVE.test(d.chiave || '')) return no('Controlla la password.');
    if (await uno(env, `SELECT 1 a FROM accessi WHERE email=? AND id!=?`, email, io.id)) return no('Questa email è già usata da un’altra persona.');
    const sale = caso();
    await fai(env, `UPDATE accessi SET email=?,sale=?,parola=? WHERE id=?`, email, sale, await impronta(`${sale}:${d.chiave}`), io.id);
    await fai(env, `DELETE FROM sessioni WHERE accesso=? AND h!=?`, io.id, io.h); // password nuova: gli altri dispositivi rientrano
    return rispondi({ ok: true });
  },
  async scollega(env, io) { await fai(env, `UPDATE accessi SET google=NULL,gmail=NULL WHERE id=?`, io.id); return rispondi({ ok: true }); },
  async esci(env, io, d) {
    await (d.tutti ? fai(env, `DELETE FROM sessioni WHERE accesso=?`, io.id) : fai(env, `DELETE FROM sessioni WHERE h=?`, io.h));
    return rispondi({ ok: true }, 200, io.app ? {} : { 'set-cookie': metti(BISCOTTO, '', 0) });
  },
};

async function guscio(env, u) {
  const [T, t] = [await testi(env), completi(await colori(env))];
  return new Response(`<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Gestione – ${e(T.nome)}</title><link rel="icon" href="/icona.svg"><link rel="stylesheet" href="/colori.css?v=3&amp;t=${t.testata}&amp;p=${t.pulsanti}&amp;s=${t.pagina}"><link rel="stylesheet" href="/gestione.css?v=${VERSIONE}"></head>
<body data-google="${conGoogle(env) ? 1 : ''}"><header><div class="w">${logo(T.nome)}<button id="mio" hidden>Il mio accesso</button></div></header><main class="w" id="qui"><p>Un momento…</p></main><div id="avviso" role="status"></div>
<noscript><p class="w">Per usare questa pagina serve JavaScript.</p></noscript><script src="/gestione.js?v=${VERSIONE}"></script></body></html>`, { headers: {
    'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin',
    'content-security-policy': "default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" } });
}
