// La conversazione: uguale su Telegram e su WhatsApp.
import { CATEGORIE, uno, tutti, fai, impostazioni, leggi, scrivi, cancella, codice, tipoFoto } from './dati.js';
import { componi, correggi, trascrivi, semplice, haPrezzo } from './ai.js';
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
  if (primo) return di('Per prima cosa imposta i contatti. Scrivimi, uno alla volta:\n\ncambia whatsapp 333 1234567\ncambia telegram @nomeutente\ncambia email nome@esempio.it');
  return menu(di);
}

const menu = di => di('Per mettere un lavoro sul sito mandami le foto e dimmi cos’è, scrivendo o con un vocale.\n\nPer il resto premi qui sotto.', {
  bottoni: [{ id: 'lista:0', t: 'I miei prodotti' }, { id: 'contatti', t: 'Contatti' }, { id: 'aiuto', t: 'Aiuto' }] });

const AIUTO = `Cosa puoi scrivermi:

i miei prodotti
contatti
cambia whatsapp 333 1234567
cambia telegram @nomeutente
cambia email nome@esempio.it
togli telegram (o whatsapp, email)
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
  // anche solo il contatto, senza altre parole
  if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(t)) return { k: 'email', v: t.toLowerCase() };
  if (/^\+?[\d\s./-]{9,20}$/.test(t) && numero(t)) return { k: 'whatsapp', v: numero(t) };
  if (/^(?:il mio |la mia |mio |mia )?(?:whats?app|telegram|e-?mail|mail|numero|cellulare|telefono)\b[\s:è]*(?:\+?[\d\s./-]{9,20}|@\w{5,32}|\S+@\S+)$/i.test(t)) t = 'metti ' + t;
  let r = t.match(/^cambi\w*\s+(?:il\s+)?nome(?:\s+del\s+sito)?(?:\s+in)?\s*:?\s+([\s\S]+)$/i);
  if (r) return { k: 'nome', v: r[1].trim().slice(0, 40) };
  r = t.match(/^cambi\w*\s+(?:il\s+)?chi\s+sono(?:\s+in)?\s*:?\s+([\s\S]+)$/i);
  if (r) return { k: 'chi', v: r[1].trim().slice(0, 900) };
  r = t.match(/^(?:togli|cancella|elimina)\s+(?:il\s+|la\s+|l[’'])?(?:contatto\s+)?(whatsapp|telegram|e-?mail)\.?$/i);
  if (r) return { k: r[1].toLowerCase().replace('e-mail', 'email'), v: '' };
  if (!/^(?:cambi|modific|impost|mett|aggiorn|nuov)/i.test(t)) return null;
  const forte = /^cambi/i.test(t);
  if (/\be-?mail\b|\bmail\b/i.test(t)) {
    const e = t.match(/[^\s@<>"'?&]+@[^\s@<>"'?&]+\.[a-z]{2,}/i);
    return e ? { k: 'email', v: e[0].toLowerCase() } : forte ? { k: 'email', no: 'cambia email nome@esempio.it' } : null;
  }
  if (/telegram/i.test(t)) {
    const u = t.match(/(?:@|t\.me\/)([a-z]\w{4,31})\b/i) || t.match(/telegram\s+(?:in\s+|con\s+)?([a-z]\w{4,31})\s*$/i);
    return u ? { k: 'telegram', v: u[1] } : forte ? { k: 'telegram', no: 'cambia telegram @nomeutente' } : null;
  }
  if (/whats?app|numero|cellulare|telefono/i.test(t)) {
    const n = numero(t.match(/\+?\d[\d\s./-]{7,}/)?.[0] || '');
    return n ? { k: 'whatsapp', v: n } : forte ? { k: 'whatsapp', no: 'cambia whatsapp 333 1234567' } : null;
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
  const c = cambio(t);
  if (!c) return false;
  if (c.no) return await di(`Non ho capito il nuovo contatto. Scrivilo così:\n\n${c.no}`), true;
  const ora = (await impostazioni(env))[c.k];
  await scrivi(env, 'attesa:' + m.chat, JSON.stringify(c));
  await di(`${COSA[c.k]}\n\nAdesso: ${mostra(c.k, ora)}\nDiventa: ${mostra(c.k, c.v)}\n\nConfermi?`, { bottoni: [{ id: 'set:si', t: 'Sì, cambia' }, { id: 'set:no', t: 'No' }] });
  return true;
}
async function contatti(env, di) {
  const i = await impostazioni(env);
  await di(`I contatti che si vedono sul sito:\n\nWhatsApp: ${mostra('whatsapp', i.whatsapp)}\nTelegram: ${mostra('telegram', i.telegram)}\nEmail: ${mostra('email', i.email)}\n\nPer cambiarne uno scrivimi, per esempio:\ncambia whatsapp 333 1234567`);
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

/* ---------- prodotti ---------- */
async function lista(env, di, da) {
  const l = await tutti(env, `SELECT id,titolo,stato FROM prodotti WHERE stato!='tolto' ORDER BY id DESC LIMIT 9 OFFSET ?`, da);
  if (!l.length) return di(da ? 'Non ce ne sono altri.' : 'Non c’è ancora nessun lavoro. Mandami una foto per iniziare.');
  const b = l.slice(0, 8).map(p => ({ id: 'p:' + p.id, t: (p.stato === 'venduto' ? '✓ ' : '') + p.titolo }));
  if (l.length > 8) b.push({ id: 'lista:' + (da + 8), t: 'Altri…' });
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
  if (a === 'set') {
    const c = JSON.parse(await leggi(env, 'attesa:' + m.chat) || 'null');
    await cancella(env, 'attesa:' + m.chat);
    if (!c) return di('Questa richiesta è già chiusa.');
    if (id !== 'si') return di('Va bene, resta com’era.');
    await scrivi(env, c.k, c.v);
    return di(`Fatto! ${COSA[c.k]}: ${mostra(c.k, c.v)}\n\nControlla che sia giusto: ${sito}`);
  }
  if (['p', 'vend', 'disp', 'mod', 'togli', 'rimetti'].includes(a)) {
    const p = await uno(env, `SELECT * FROM prodotti WHERE id=?`, num);
    if (!p) return di('Non trovo più questo lavoro.');
    const stato = s => fai(env, `UPDATE prodotti SET stato=? WHERE id=?`, s, num);
    if (a === 'p') return di(`${p.titolo}\n${p.testo}${p.stato === 'venduto' ? '\n\nSegnato come venduto.' : ''}`, { foto: base + JSON.parse(p.foto)[0],
      bottoni: [p.stato === 'venduto' ? { id: 'disp:' + num, t: 'Di nuovo disponibile' } : { id: 'vend:' + num, t: 'Venduto' }, { id: 'mod:' + num, t: 'Modifica' }, { id: 'togli:' + num, t: 'Togli dal sito' }] });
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
    return di(`${b.prodotto ? 'Salvato' : 'Fatto, è sul sito'}! Lo vedi qui:\n${sito}/#p${pid}`);
  }
}
