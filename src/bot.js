// La conversazione: uguale su Telegram e su WhatsApp.
import { CATEGORIE, uno, tutti, fai, impostazioni, rubrica, salvaRubrica, leggiPrimi, primoPiano, leggi, scrivi, cancella, codice, tipoFoto } from './dati.js';
import { componi, correggi, trascrivi, semplice, haPrezzo, indovina } from './ai.js';
import { canale, uguali } from './canali.js';

const ATTESA = 4000;              // quanto aspettare altre foto o parole prima di rispondere
const NUOVA_DOPO = 15 * 60e3;     // una foto dopo 15 minuti apre un lavoro nuovo
const FOTO_MAX = 8, PESO_MAX = 2.5e6;
const pausa = ms => new Promise(r => setTimeout(r, ms));

export async function gestisci(env, m, base) {
  // Meta e Telegram possono rimandare lo stesso messaggio: si lavora una volta sola
  if (!(await fai(env, `INSERT OR IGNORE INTO visti VALUES(?,?)`, m.id, Date.now())).meta.changes) return;
  const k = canale(m.chat), dest = m.chat.slice(3);
  const di = (testo, x = {}) => k.manda(env, dest, { testo, ...x });
  if (m.tocco) await k.tocco(env, m);
  const dominio = await leggi(env, 'dominio');
  const x = { env, m, base, sito: dominio ? 'https://' + dominio : base, di, k };

  if (!(await uno(env, `SELECT 1 a FROM persone WHERE chat=?`, m.chat))) return entra(x);
  try {
    if (m.tipo === 'bottone') return await bottone(x);
    if (m.tipo === 'altro') return await di('Questo non lo so leggere. Mandami foto, testo o un vocale.');
    if (m.tipo === 'voce') {
      if (m.peso > 5e6) return await di('Il vocale è troppo lungo. Me ne mandi uno più breve?');
      const b = await k.scarica(env, m.media);
      m.testo = b ? await trascrivi(env, b) : '';
      if (!m.testo) return await di('Non sono riuscito a capire il vocale. Puoi riprovare o scrivermelo?');
      m.tipo = 'testo';
    }
    m.testo = m.testo.trim().slice(0, 2000);
    if (m.tipo === 'testo' && await comando(x)) return;
    if (m.tipo === 'testo' && vago(m.testo) && !(await viva(env, m.chat))) return await di('Non ho capito. Per aggiungere un lavoro mandami prima la foto. Per il resto premi qui sotto.', {
      bottoni: [{ id: 'lista:0', t: 'I miei prodotti' }, { id: 'contatti', t: 'Contatti' }, { id: 'aiuto', t: 'Aiuto' }] });
    await raccogli(x);
  } catch (e) {
    console.log('Errore bot:', e.stack);
    await di('Qualcosa non ha funzionato. Riprova tra un minuto.');
  }
}

/* ---------- chi può usare il bot ---------- */
async function entra({ env, m, di }) {
  const c = (m.testo || '').toUpperCase().match(/\b[A-HJ-NP-Z2-9]{8}\b/)?.[0];
  if (!c) return; // agli estranei non risponde
  const primo = !(await uno(env, `SELECT 1 a FROM persone LIMIT 1`));
  let ok = primo && env.CODICE && uguali(c, env.CODICE);
  if (!ok) {
    const i = JSON.parse(await leggi(env, 'invito') || 'null');
    ok = !!i && i.fino > Date.now() && uguali(c, i.c) && (await cancella(env, 'invito')).meta.changes > 0;
  }
  if (!ok) return;
  await fai(env, `INSERT OR IGNORE INTO persone VALUES(?,?,?)`, m.chat, m.nome.slice(0, 40) || 'Senza nome', Date.now());
  await di(`Ciao${m.nome ? ' ' + m.nome : ''}! Da adesso puoi aggiornare il sito da qui.`);
  if (primo) return di('Per prima cosa imposta i contatti. Scrivimi, uno alla volta:\n\nwhatsapp di Laura 333 1234567\ntelegram di Laura @nomeutente\nemail di Laura nome@esempio.it\n\nPuoi salvare più persone e scegliere chi si vede sul sito.');
  return menu(di);
}

const menu = di => di('Per mettere un lavoro sul sito mandami le foto e dimmi cos’è, scrivendo o con un vocale.\n\nPer il resto premi qui sotto.', {
  bottoni: [{ id: 'lista:0', t: 'I miei prodotti' }, { id: 'contatti', t: 'Contatti' }, { id: 'aiuto', t: 'Aiuto' }] });

const AIUTO = `Cosa puoi scrivermi:

i miei prodotti
primo piano: le tre foto in alto
metti in primo piano le ghirlande
contatti
whatsapp di Laura 333 1234567
telegram di Laura @nomeutente
email di Laura nome@esempio.it
togli telegram di Laura
usa Laura / usa tutti: chi si vede sul sito
cambia nome Le creazioni di Anna
cambia chi sono Ho iniziato a…
invita: codice per far entrare un’altra persona o un altro numero
persone: chi può usare il bot
annulla: butta il lavoro che stai preparando
sito pronto / sito in prova`;

/* ---------- comandi scritti ---------- */
export function numero(s) {
  let n = s.replace(/[^\d+]/g, '').replace(/^00/, '+');
  if (n.startsWith('+')) n = n.slice(1);
  else if (/^3\d{8,9}$/.test(n) || /^0\d{7,10}$/.test(n)) n = '39' + n;
  return /^[1-9]\d{9,14}$/.test(n) ? n : null;
}
export function cambio(t) {
  // "Sì, puoi cambiare…", "ok cambia…": conta quello che viene dopo
  t = t.trim().replace(/^(?:(?:s[iì]|ok|allora|ciao|senti|per favore|per piacere|puoi|potresti|vorrei|voglio|devo|devi|bisogna)(?=[\s,.:!])[\s,.:!]*)+/i, '');
  let r = t.match(/^cambi\w*\s+(?:il\s+)?nome(?:\s+del\s+sito)?(?:\s+in)?\s*:?\s+([\s\S]+)$/i);
  if (r) return { k: 'nome', v: r[1].trim().slice(0, 40) };
  r = t.match(/^cambi\w*\s+(?:il\s+)?chi\s+sono(?:\s+in)?\s*:?\s+([\s\S]+)$/i);
  if (r) return { k: 'chi', v: r[1].trim().slice(0, 900) };
  const bello = n => n.toLowerCase().replace(/(^|[\s'’-])\S/g, x => x.toUpperCase());
  const NOME = "[a-zà-ÿ'’]{2,20}", CANALE = "whats?app|telegram|e-?mail|mail|numero|cellulare|telefono";
  let chi = '';
  // di chi è: "di Laura", "whatsapp Laura 333…", "Laura 333…", "il mio numero…"
  const via = (re, n) => { const x = t.match(re); if (!x || /^(?:in|con|nuovo|nuova|sito|numero|mio|mia|whats?app|telegram|e-?mail|mail|cellulare|telefono)$/i.test(x[n])) return; chi = bello(x[n]); t = t.replace(x[0], x[0].replace(new RegExp(`(?:di\\s+)?${x[n]}\\s*`, 'i'), '')).trim(); };
  if (new RegExp(`\\b(?:${CANALE})\\b`, 'i').test(t)) {
    via(new RegExp(`\\bdi\\s+(${NOME})(?=\\s|$|[.:])`, 'i'), 1);
    if (!chi) via(new RegExp(`\\b(${CANALE})\\s+(${NOME})\\s+(?=[@+\\d]|\\S+@)`, 'i'), 2);
    if (!chi && /\bmi[oa]\b/i.test(t)) chi = '*';
  } else via(new RegExp(`^(${NOME})\\s+(?=[+\\d][\\d\\s./-]{8,19}$|\\S+@\\S+$)`, 'i'), 1);
  const c = (k, v) => ({ k, v, ...(chi && { chi }) });

  r = t.match(/^(?:togli|cancella|elimina)\s+(?:il\s+|la\s+|l[’'])?(?:contatto\s+)?(whatsapp|telegram|e-?mail)\.?$/i);
  if (r) return c(r[1].toLowerCase().replace('e-mail', 'email'), '');
  // anche solo il contatto, senza altre parole
  if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(t)) return c('email', t.toLowerCase());
  if (/^\+?[\d\s./-]{9,20}$/.test(t) && numero(t)) return c('whatsapp', numero(t));
  if (new RegExp(`^(?:il |la |l[’'])?(?:mi[oa] )?(?:nuov[oa] )?(?:${CANALE})\\b[\\s:è]*(?:\\+?[\\d\\s./-]{9,20}|@\\w{5,32}|\\S+@\\S+)$`, 'i').test(t)) t = 'metti ' + t;
  if (!/^(?:cambi|modific|impost|mett|aggiorn|aggiung|nuov)/i.test(t)) return null;
  const forte = /^cambi/i.test(t);
  if (/\be-?mail\b|\bmail\b/i.test(t)) {
    const e = t.match(/[^\s@<>"'?&]+@[^\s@<>"'?&]+\.[a-z]{2,}/i);
    return e ? c('email', e[0].toLowerCase()) : forte ? { k: 'email', no: 'email di Laura nome@esempio.it' } : null;
  }
  if (/telegram/i.test(t)) {
    const u = t.match(/(?:@|t\.me\/)([a-z]\w{4,31})\b/i) || t.match(/telegram\s+(?:in\s+|con\s+)?([a-z]\w{4,31})\s*$/i);
    return u ? c('telegram', u[1]) : forte ? { k: 'telegram', no: 'telegram di Laura @nomeutente' } : null;
  }
  if (/whats?app|numero|cellulare|telefono/i.test(t)) {
    const n = numero(t.match(/\+?\d[\d\s./-]{7,}/)?.[0] || '');
    return n ? c('whatsapp', n) : forte ? { k: 'whatsapp', no: 'whatsapp di Laura 333 1234567' } : null;
  }
  return null;
}
const COSA = { nome: 'Nome del sito', chi: 'Chi sono', whatsapp: 'WhatsApp', telegram: 'Telegram', email: 'Email' };
const mostra = (k, v) => (!v ? 'non impostato' : k === 'whatsapp' ? '+' + v : k === 'telegram' ? '@' + v : v);

async function comando({ env, m, di, base, sito }) {
  const t = m.testo, p = t.toLowerCase().replace(/^\//, '').replace(/[.!?]+$/, '').trim();
  if (/^(start\b.*|menu|ciao|buongiorno|buonasera|salve)$/.test(p)) return await menu(di), true;
  if (/^(grazie( mille)?|ok|va bene|perfetto|👍|🙏)$/u.test(p)) return true;
  if (/^(aiuto|help)$/.test(p)) return await di(AIUTO), true;
  if (/^(lista|prodotti|i miei lavori)$|\bmiei prodotti\b/.test(p)) return await lista(env, di, 0), true;
  if (/\bprimo piano\b|\bin evidenza\b|^vetrina$/.test(p)) return await primiScritti(env, di, sito, p), true;
  if (/^(contatti|i miei contatti)$/.test(p)) return await contatti(env, di), true;
  if (p === 'annulla') {
    const r = await fai(env, `UPDATE bozze SET stato='annullata' WHERE chat=? AND stato IN('raccolta','anteprima')`, m.chat);
    await cancella(env, 'attesa:' + m.chat);
    return await di(r.meta.changes ? 'Annullato. Sul sito non è cambiato niente.' : 'Non c’era niente da annullare.'), true;
  }
  if (p === 'sito pronto' || p === 'sito in prova') {
    await scrivi(env, 'prova', p === 'sito pronto' ? '' : '1');
    return await di(p === 'sito pronto' ? `Fatto: ho tolto la scritta “sito in prova” e ora i motori di ricerca possono trovarlo.\n${sito}` : 'Fatto: il sito è di nuovo segnato come prova.'), true;
  }
  if (p === 'invita') {
    const c = codice();
    await scrivi(env, 'invito', JSON.stringify({ c, fino: Date.now() + 864e5 }));
    return await di(`Il codice è ${c}\n\nLa persona da far entrare deve scriverlo a questo bot, su Telegram o su WhatsApp. Vale una volta sola, per 24 ore. Potrà fare tutto quello che fai tu.`), true;
  }
  if (p === 'persone') return await persone(env, m, di), true;
  if (p === 'togli dominio') { await cancella(env, 'dominio'); return await di('Fatto: per ora vale l’indirizzo gratuito. Il prossimo dominio che colleghi a Cloudflare diventa quello ufficiale appena lo apri.'), true; }
  // "sì", "no" e "pubblica" scritti valgono come i pulsanti
  const si = /^(?:s[iì]|confermo|conferma|s[iì],? (?:cambia|confermo|va bene)|cambia)$/.test(p), no = p === 'no';
  if ((si || no) && await leggi(env, 'attesa:' + m.chat)) return await bottone({ env, m: { ...m, testo: si ? 'set:si' : 'set:no' }, di, base, sito }), true;
  if (si || /^(?:s[iì],? )?(?:pubblica(?:lo|la)?|salva)$/.test(p)) {
    const b = await viva(env, m.chat);
    if (b?.stato === 'anteprima') return await bottone({ env, m: { ...m, testo: (b.categoria ? 'pub:' : 'cat:') + b.id }, di, base, sito }), true;
    if (si) return true;
  }
  const u = p.match(/^(?:usa|mostra)\s+(?:solo\s+)?(?:i\s+contatti\s+di\s+)?(.+)$/);
  if (u) {
    const l = await rubrica(env), n = /^(?:tutti|entrambi|tutte e due)/.test(u[1]) ? 'tutti' : l.findIndex(x => x.nome.toLowerCase() === u[1].trim());
    if (n === -1) return false;
    return await usa(env, di, sito, n), true;
  }
  const attesa = JSON.parse(await leggi(env, 'attesa:' + m.chat) || 'null');
  // il nome si può scrivere, anche se ci sono i pulsanti
  const nome = attesa?.aspettaNome ? /^[a-zà-ÿ'’ ]{2,20}$/i : attesa?.nomi && !indovina(t) ? /^[a-zà-ÿ'’]{2,20}$/i : null;
  if (nome?.test(t)) return await proponi(env, m, di, { k: attesa.k, v: attesa.v, chi: t.trim().replace(/(^|\s)\S/g, x => x.toUpperCase()) }), true;
  const c = cambio(t);
  if (!c) return false;
  if (c.no) return await di(`Non ho capito il nuovo contatto. Scrivilo così:\n\n${c.no}`), true;
  return await proponi(env, m, di, c), true;
}
// Una o due parole che non dicono cos'è, senza un lavoro aperto: meglio chiedere che iniziarne uno.
const vago = t => t.split(/\s+/).length < 3 && !indovina(t);

/* ---------- contatti: di chi sono e chi si vede ---------- */
const mio = m => (m.nome.trim().split(/\s+/)[0] || 'Io').slice(0, 20);
async function proponi(env, m, di, c) {
  const salva = o => scrivi(env, 'attesa:' + m.chat, JSON.stringify(o));
  const conferma = (ora, di_chi = '') => di(`${COSA[c.k]}${di_chi}\n\nAdesso: ${mostra(c.k, ora)}\nDiventa: ${mostra(c.k, c.v)}\n\nConfermi?`, { bottoni: [{ id: 'set:si', t: 'Sì, cambia' }, { id: 'set:no', t: 'No' }] });
  if (c.k === 'nome' || c.k === 'chi') { await salva(c); return conferma((await impostazioni(env))[c.k]); }
  const l = await rubrica(env);
  if (c.chi === '*') c.chi = mio(m);
  if (!c.chi && !c.v && l.length === 1) c.chi = l[0].nome;
  if (!c.chi) {
    const nomi = [...new Set([...l.map(x => x.nome), ...(c.v ? [mio(m)] : [])])].slice(0, 8);
    await salva({ ...c, nomi });
    return di(`${COSA[c.k]}: ${mostra(c.k, c.v)}\n\nDi chi è?`, { bottoni: [...nomi.map((n, i) => ({ id: 'dichi:' + i, t: n })), ...(c.v ? [{ id: 'dichi:altro', t: 'Un’altra persona' }] : [])], elenco: 'Scegli la persona' });
  }
  await salva(c);
  return conferma(l.find(x => x.nome.toLowerCase() === c.chi.toLowerCase())?.[c.k], ' di ' + c.chi);
}
const scelteUso = l => [...l.map((x, i) => ({ id: 'usa:' + i, t: 'Solo ' + x.nome })).slice(0, 8), ...(l.length > 1 ? [{ id: 'usa:tutti', t: l.length === 2 ? 'Tutti e due' : 'Tutti' }] : [])];
async function usa(env, di, sito, n) {
  const l = await rubrica(env);
  if (n !== 'tutti' && !l[n]) return di('Non trovo più questa persona.');
  l.forEach((x, i) => { x.on = n === 'tutti' || i === n; });
  await salvaRubrica(env, l);
  return di(`Fatto! Sul sito adesso si può scrivere a: ${l.filter(x => x.on).map(x => x.nome).join(' e ')}.\n\n${sito}`);
}
async function contatti(env, di) {
  const l = await rubrica(env);
  if (!l.length) return di('Non c’è ancora nessun contatto. Scrivimi, per esempio:\n\nwhatsapp di Laura 333 1234567');
  await di(l.map(x => `${x.nome} – ${x.on ? 'si vede sul sito' : 'nascosto'}\nWhatsApp: ${mostra('whatsapp', x.whatsapp)}\nTelegram: ${mostra('telegram', x.telegram)}\nEmail: ${mostra('email', x.email)}`).join('\n\n') + '\n\nPer cambiarne uno scrivimi, per esempio:\nwhatsapp di Laura 333 1234567' + (l.length > 1 ? '\n\nChi si deve vedere sul sito?' : ''),
    l.length > 1 ? { bottoni: scelteUso(l), elenco: 'Chi si vede' } : {});
}
async function persone(env, m, di) {
  const l = await tutti(env, `SELECT rowid r,* FROM persone ORDER BY quando`);
  const n = p => `${p.nome} (${p.chat.startsWith('tg:') ? 'Telegram' : 'WhatsApp'})`;
  await di('Possono usare il bot:\n\n' + l.map(p => n(p) + (p.chat === m.chat ? ' – sei tu' : '')).join('\n'),
    { bottoni: l.filter(p => p.chat !== m.chat).slice(0, 9).map(p => ({ id: 'via:' + p.r, t: 'Togli ' + n(p) })), elenco: 'Togli qualcuno' });
}

/* ---------- raccolta di foto e parole ---------- */
const viva = (env, chat) => uno(env, `SELECT * FROM bozze WHERE chat=? AND stato IN('raccolta','anteprima') ORDER BY id DESC LIMIT 1`, chat);

async function raccogli({ env, m, di, k, base }) {
  let b = await viva(env, m.chat), chiave = null;
  if (m.tipo === 'foto') {
    if (m.peso > PESO_MAX) return di('Questa foto è troppo pesante. Mandamela come foto normale, non come file.');
    const buf = await k.scarica(env, m.media);
    if (!buf) return di('Non sono riuscito a scaricare la foto. Me la rimandi?');
    const tipo = tipoFoto(buf);
    if (!tipo || buf.byteLength > PESO_MAX) return di('Questa foto non la so usare. Mandamela come foto normale, non come file.');
    chiave = crypto.randomUUID();
    await env.FOTO.put(chiave, buf, { metadata: { tipo } });
    b = await viva(env, m.chat); // riletta: durante lo scaricamento può essere arrivata un'altra foto
    if (b && Date.now() - b.agg > NUOVA_DOPO) b = null;
  }
  // due foto insieme non devono aprire due lavori: la bozza nasce solo se non ce n'è una recente
  if (!b) {
    await fai(env, `INSERT INTO bozze(chat,agg) SELECT ?1,?2 WHERE NOT EXISTS(SELECT 1 FROM bozze WHERE chat=?1 AND stato IN('raccolta','anteprima') AND agg>?3)`, m.chat, Date.now(), m.tipo === 'foto' ? Date.now() - NUOVA_DOPO : 0);
    b = await viva(env, m.chat);
  }
  if (chiave) {
    const n = (await uno(env, `SELECT COUNT(*) n FROM bozza_foto WHERE bozza=?`, b.id)).n;
    if (n < FOTO_MAX) await fai(env, `INSERT INTO bozza_foto(bozza,chiave) VALUES(?,?)`, b.id, `/foto/${chiave}`);
  }
  if (m.testo && b.stato === 'anteprima') {
    const n = await correggi(env, b, m.testo);
    // il dato aggiunto resta anche nelle parole originali
    await fai(env, `UPDATE bozze SET titolo=?,testo=?,categoria=?,originale=trim(originale||char(10)||?,char(10)||char(32)),amb=max(amb,?),agg=? WHERE id=? AND stato='anteprima'`,
      n.titolo, n.testo, n.categoria, m.testo, ambientata(m.testo), Date.now(), b.id);
    return anteprima(env, di, base, b.id, haPrezzo(m.testo) ? PREZZI : '');
  }
  const giro = crypto.randomUUID();
  await fai(env, `UPDATE bozze SET originale=trim(originale||char(10)||?,char(10)||char(32)),amb=max(amb,?),giro=?,agg=? WHERE id=?`, m.testo, ambientata(m.testo), giro, Date.now(), b.id);
  // aspetta: se nel frattempo arriva altro, risponde solo l'ultimo messaggio
  await pausa(env.ATTESA_MS ?? ATTESA);
  b = await uno(env, `SELECT * FROM bozze WHERE id=? AND giro=? AND stato IN('raccolta','anteprima')`, b.id, giro);
  if (b) await elabora(env, di, base, b);
}
const ambientata = t => (/ambientat|(?:fatt[ao]|creat[ao]) con l.?(?:ai|ia)\b|intelligenza artificiale/i.test(t) ? 1 : 0);
const PREZZI = 'Il prezzo non lo metto sul sito: lo dici tu a chi ti scrive.';

async function elabora(env, di, base, b) {
  if (b.stato === 'anteprima') return anteprima(env, di, base, b.id);
  const n = (await uno(env, `SELECT COUNT(*) n FROM bozza_foto WHERE bozza=?`, b.id)).n;
  if (!n) return di('Va bene. Adesso mandami una foto del lavoro.\n\n(Se non volevi aggiungere un lavoro, scrivi “annulla”.)');
  if (!b.originale) return di('Foto ricevuta! Cos’è? Scrivimi due parole o mandami un vocale: cos’è, di che materiale, quanto è grande.');
  const r = await componi(env, b.originale);
  const ok = await fai(env, `UPDATE bozze SET stato='anteprima',titolo=?,testo=?,categoria=?,agg=? WHERE id=? AND giro=? AND stato='raccolta'`, r.titolo, r.testo, r.categoria, Date.now(), b.id, b.giro);
  if (!ok.meta.changes) return; // è arrivato altro mentre l'AI scriveva: risponde quel giro
  return anteprima(env, di, base, b.id, [haPrezzo(b.originale) && PREZZI, r.domanda && `${r.domanda} Se vuoi, rispondimi e lo aggiungo.`].filter(Boolean).join('\n'));
}

async function anteprima(env, di, base, id, nota = '') {
  const b = await uno(env, `SELECT * FROM bozze WHERE id=?`, id);
  if (!b.categoria) return di('In quale gruppo lo metto?', { bottoni: CATEGORIE.map((c, i) => ({ id: `cat:${id}:${i}`, t: c })), elenco: 'Scegli il gruppo' });
  const f = await fotoBozza(env, b);
  const mie = b.originale && semplice(b.originale).testo !== b.testo;
  await di(`Ecco come si vedrà:\n\n${b.titolo}\n${b.testo}\n\nGruppo: ${b.categoria} · Foto: ${f.length}${b.amb ? '\nCon la nota “foto ambientata”.' : ''}${nota ? '\n\n' + nota : ''}`, {
    foto: f[0] && base + f[0],
    bottoni: [{ id: 'pub:' + id, t: b.prodotto ? 'Salva' : 'Pubblica' }, { id: 'cor:' + id, t: 'Correggi' }, mie ? { id: 'mie:' + id, t: 'Usa le mie parole' } : { id: 'ann:' + id, t: 'Annulla' }] });
}
async function fotoBozza(env, b) {
  const f = (await tutti(env, `SELECT chiave FROM bozza_foto WHERE bozza=? ORDER BY n`, b.id)).map(x => x.chiave);
  return f.length || !b.prodotto ? f : JSON.parse((await uno(env, `SELECT foto FROM prodotti WHERE id=?`, b.prodotto)).foto);
}

/* ---------- primo piano: le tre foto in alto ---------- */
const inVista = env => tutti(env, `SELECT id,titolo,stato FROM prodotti WHERE stato='online' ORDER BY id DESC`);
const POSTI = ['Grande', 'Piccola in alto', 'Piccola in basso'];
async function primi(env, di, sito, inizio = '') {
  const l = await inVista(env), s = await leggiPrimi(env), v = primoPiano(l, s);
  if (!v.length) return di('Non c’è ancora nessun lavoro da mettere in primo piano.');
  return di(`${inizio}In primo piano adesso:\n\n${v.map((p, i) => `${i + 1}. ${POSTI[i]}: ${p.titolo}${s[i] === p.id ? '' : ' (automatico)'}`).join('\n')}\n\n${sito}\n\nQuale vuoi cambiare?`, {
    bottoni: [...v.map((_, i) => ({ id: 'posto:' + i, t: `${i + 1}. ${POSTI[i]}` })), ...(s.some(Boolean) ? [{ id: 'auto', t: 'Scegli tu i più recenti' }] : [])], elenco: 'Cambia foto' });
}
async function mettiPrimo(env, posto, id) {
  const s = await leggiPrimi(env), dove = s.indexOf(id);
  if (dove >= 0) s[dove] = s[posto]; // era già lì: i due posti si scambiano
  s[posto] = id;
  await scrivi(env, 'primi', JSON.stringify(s));
}
async function davanti(env, id) { // diventa la foto grande, le altre scalano
  const s = (await leggiPrimi(env)).filter(x => x !== id);
  await scrivi(env, 'primi', JSON.stringify([id, ...s].slice(0, 3)));
}
const parole = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 1 && !/^(il|lo|la|le|gli|un|una|uno|di|del|della|dei|delle|da|con|per|in|al|ed|poi|ecco|foto|metti|mettere|mettimi|metta|voglio|vorrei|puoi|mostra|primo|piano|evidenza|prima|grande|anche|si)$/.test(w));
function cerca(l, testo) {
  const w = parole(testo);
  if (!w.length) return [];
  const con = f => l.filter(p => { const t = parole(p.titolo); return w.every(x => t.some(y => f(x, y))); });
  const esatti = con((x, y) => x === y), uguale = esatti.filter(p => parole(p.titolo).length === w.length);
  return uguale.length ? uguale : esatti.length ? esatti : con((x, y) => y.startsWith(x.length > 3 ? x.replace(/[aeiou]$/, '') : x));
}
async function primiScritti(env, di, sito, testo) {
  const t = testo.replace(/\b(?:in |il )?primo piano\b|\bin evidenza\b|^vetrina$/g, ' ');
  if (!parole(t).length) return primi(env, di, sito);
  const l = await inVista(env), intero = cerca(l, t);
  if (intero.length === 1) { await davanti(env, intero[0].id); return primi(env, di, sito, 'Fatto! '); }
  const pezzi = t.split(/,|;|\be\b|\bpoi\b/).filter(x => parole(x).length);
  if (!intero.length && pezzi.length > 1) {
    const r = pezzi.slice(0, 3).map(x => cerca(l, x)), no = r.findIndex(x => x.length !== 1);
    if (no >= 0) return di(r[no].length ? `“${pezzi[no].trim()}” può essere più di un lavoro. Dimmi il titolo più preciso, oppure scegli con i pulsanti scrivendo “primo piano”.` : `Non trovo “${pezzi[no].trim()}” tra i lavori disponibili. Scrivi “primo piano” per sceglierlo da un elenco.`);
    const ids = [...new Set(r.map(x => x[0].id))], s = (await leggiPrimi(env)).filter(x => !ids.includes(x));
    await scrivi(env, 'primi', JSON.stringify([...ids, ...s].slice(0, 3)));
    return primi(env, di, sito, 'Fatto! ');
  }
  if (!intero.length) return di('Non trovo questo lavoro tra quelli disponibili. Scrivi “primo piano” per sceglierlo da un elenco.');
  return di('Quale di questi?', { bottoni: intero.slice(0, 10).map(p => ({ id: 'primo:' + p.id, t: p.titolo })), elenco: 'Scegli il lavoro' });
}

/* ---------- prodotti ---------- */
async function lista(env, di, da) {
  const l = await tutti(env, `SELECT id,titolo,stato FROM prodotti WHERE stato!='tolto' ORDER BY id DESC LIMIT 9 OFFSET ?`, da);
  if (!l.length) return di(da ? 'Non ce ne sono altri.' : 'Non c’è ancora nessun lavoro. Mandami una foto per iniziare.');
  const b = l.slice(0, 8).map(p => ({ id: 'p:' + p.id, t: (p.stato === 'venduto' ? '✓ ' : '') + p.titolo }));
  if (l.length > 8) b.push({ id: 'lista:' + (da + 8), t: 'Altri…' });
  b.push({ id: 'primi', t: '★ Primo piano' });
  await di('Quale vuoi cambiare?' + (l.some(p => p.stato === 'venduto') ? '\n(✓ = venduto)' : ''), { bottoni: b, elenco: 'I miei prodotti' });
}

async function bottone({ env, m, di, base, sito }) {
  const [a, id, n] = m.testo.split(':'), num = Number(id);
  if (a === 'lista') return lista(env, di, num || 0);
  if (a === 'contatti') return contatti(env, di);
  if (a === 'aiuto') return di(AIUTO);
  if (a === 'via') {
    const r = await fai(env, `DELETE FROM persone WHERE rowid=? AND chat!=?`, num, m.chat);
    return di(r.meta.changes ? 'Fatto: non può più usare il bot.' : 'Era già stata tolta.');
  }
  if (a === 'primi') return primi(env, di, sito);
  if (a === 'auto') { await cancella(env, 'primi'); return primi(env, di, sito, 'Fatto! Ora si vedono sempre i più recenti. '); }
  if (a === 'posto') { // posto:quale:da dove parte l'elenco
    const l = await inVista(env), da = Number(n) || 0;
    const b = l.slice(da, da + 8).map(p => ({ id: `metti:${num}:${p.id}`, t: p.titolo }));
    if (l.length > da + 8) b.push({ id: `posto:${num}:${da + 8}`, t: 'Altri…' });
    if (da) b.push({ id: `posto:${num}:0`, t: 'Torna all’inizio' });
    return di(`${POSTI[num] || POSTI[0]}: quale lavoro ci metto?`, { bottoni: b, elenco: 'Scegli il lavoro' });
  }
  if (a === 'metti' || a === 'primo') {
    const p = await uno(env, `SELECT id FROM prodotti WHERE id=? AND stato='online'`, a === 'metti' ? Number(n) : num);
    if (!p || (a === 'metti' && !(num >= 0 && num <= 2))) return di('Questo lavoro non è disponibile: venduto o tolto dal sito.');
    await (a === 'metti' ? mettiPrimo(env, num, p.id) : davanti(env, p.id));
    return primi(env, di, sito, 'Fatto! ');
  }
  if (a === 'usa') return usa(env, di, sito, id === 'tutti' ? id : num);
  if (a === 'dichi') {
    const c = JSON.parse(await leggi(env, 'attesa:' + m.chat) || 'null');
    if (!c?.nomi) return di('Questa richiesta è già chiusa.');
    if (id === 'altro') { await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ k: c.k, v: c.v, aspettaNome: true })); return di('Come si chiama? Scrivimi solo il nome.'); }
    return proponi(env, m, di, { k: c.k, v: c.v, chi: c.nomi[num] || mio(m) });
  }
  if (a === 'set') {
    const c = JSON.parse(await leggi(env, 'attesa:' + m.chat) || 'null');
    await cancella(env, 'attesa:' + m.chat);
    if (!c) return di('Questa richiesta è già chiusa.');
    if (id !== 'si') return di('Va bene, resta com’era.');
    if (c.k === 'nome' || c.k === 'chi') { await scrivi(env, c.k, c.v); return di(`Fatto! ${COSA[c.k]}: ${c.v}\n\n${sito}`); }
    if (!c.chi) return proponi(env, m, di, { k: c.k, v: c.v });
    const l = await rubrica(env);
    let x = l.find(y => y.nome.toLowerCase() === c.chi.toLowerCase());
    if (!x) l.push(x = { nome: c.chi, whatsapp: '', telegram: '', email: '', on: !l.some(y => y.on) });
    x[c.k] = c.v;
    await salvaRubrica(env, l);
    if (x.on) return di(`Fatto! ${COSA[c.k]} di ${x.nome}: ${mostra(c.k, c.v)}\n\nControlla che sia giusto: ${sito}`);
    return di(`Salvato! ${COSA[c.k]} di ${x.nome}: ${mostra(c.k, c.v)}\n\nPer ora sul sito si vede solo ${l.filter(y => y.on).map(y => y.nome).join(' e ')}. Chi si deve vedere?`, { bottoni: scelteUso(l), elenco: 'Chi si vede' });
  }
  if (['p', 'vend', 'disp', 'mod', 'togli', 'rimetti'].includes(a)) {
    const p = await uno(env, `SELECT * FROM prodotti WHERE id=?`, num);
    if (!p) return di('Non trovo più questo lavoro.');
    const stato = s => fai(env, `UPDATE prodotti SET stato=? WHERE id=?`, s, num);
    if (a === 'p') return di(`${p.titolo}\n${p.testo}${p.stato === 'venduto' ? '\n\nSegnato come venduto.' : ''}`, { foto: base + JSON.parse(p.foto)[0],
      bottoni: [p.stato === 'venduto' ? { id: 'disp:' + num, t: 'Di nuovo disponibile' } : { id: 'vend:' + num, t: 'Venduto' }, { id: 'mod:' + num, t: 'Modifica' }, { id: 'togli:' + num, t: 'Togli dal sito' }, ...(p.stato === 'online' ? [{ id: 'primo:' + num, t: '★ Primo piano' }] : [])] });
    if (a === 'vend') return await stato('venduto'), di(`“${p.titolo}” è segnato come venduto.`);
    if (a === 'disp') return await stato('online'), di(`“${p.titolo}” è di nuovo disponibile.`);
    if (a === 'togli') return await stato('tolto'), di(`“${p.titolo}” non è più sul sito.`, { bottoni: [{ id: 'rimetti:' + num, t: 'Rimettilo' }] });
    if (a === 'rimetti') return await stato('online'), di(`“${p.titolo}” è di nuovo sul sito.`);
    await fai(env, `UPDATE bozze SET stato='annullata' WHERE chat=? AND stato IN('raccolta','anteprima')`, m.chat);
    await fai(env, `INSERT INTO bozze(chat,stato,titolo,testo,originale,categoria,amb,prodotto,agg) VALUES(?,'anteprima',?,?,?,?,?,?,?)`, m.chat, p.titolo, p.testo, p.originale, p.categoria, p.amb, num, Date.now());
    return di(`Cosa cambio in “${p.titolo}”?\n\nDimmelo a parole, anche con un vocale: “è di cotone, non di lana”. Se mandi foto nuove, prendono il posto di quelle di adesso.\n\nPer lasciare tutto com’è scrivi “annulla”.`);
  }
  const b = await uno(env, `SELECT * FROM bozze WHERE id=? AND chat=? AND stato='anteprima'`, num, m.chat);
  if (!b) return di('Questo lavoro è già stato chiuso. Per cambiarlo scrivi “i miei prodotti”.');
  if (a === 'cat') { await fai(env, `UPDATE bozze SET categoria=? WHERE id=?`, CATEGORIE[Number(n)] || 'Altro', num); return anteprima(env, di, base, num); }
  if (a === 'cor') { await fai(env, `UPDATE bozze SET agg=? WHERE id=?`, Date.now(), num); return di('Dimmi cosa cambiare, scrivendo o con un vocale.\nPer esempio: “è di cotone, non di lana”.\n\nPer cambiare solo il titolo: “titolo: Borsa verde”.'); }
  if (a === 'mie') { const s = semplice(b.originale); await fai(env, `UPDATE bozze SET testo=? WHERE id=?`, s.testo, num); return anteprima(env, di, base, num); }
  if (a === 'ann') { await fai(env, `UPDATE bozze SET stato='annullata' WHERE id=?`, num); return di('Annullato. Sul sito non è cambiato niente.'); }
  if (a === 'pub') {
    const foto = JSON.stringify(await fotoBozza(env, b));
    // premuto due volte: passa solo la prima
    if (!(await fai(env, `UPDATE bozze SET stato='fatta' WHERE id=? AND stato='anteprima'`, num)).meta.changes) return;
    let pid = b.prodotto;
    if (pid) await fai(env, `UPDATE prodotti SET titolo=?,testo=?,originale=?,categoria=?,foto=?,amb=? WHERE id=?`, b.titolo, b.testo, b.originale, b.categoria, foto, b.amb, pid);
    else pid = (await uno(env, `INSERT INTO prodotti(titolo,testo,originale,categoria,foto,amb,creato) VALUES(?,?,?,?,?,?,?) RETURNING id`, b.titolo, b.testo, b.originale, b.categoria, foto, b.amb, Date.now())).id;
    return di(`${b.prodotto ? 'Salvato' : 'Fatto, è sul sito'}! Lo vedi qui:\n${sito}/#p${pid}`, b.prodotto ? {} : { bottoni: [{ id: 'primo:' + pid, t: '★ Primo piano' }] });
  }
}
