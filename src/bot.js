// La conversazione: uguale su Telegram e su WhatsApp.
import { categorie, salvaCategorie, MAX_CATEGORIE, colori, uno, tutti, fai, impostazioni, rubrica, salvaRubrica, leggiPrimi, primoPiano, leggi, scrivi, cancella, codice, tipoFoto } from './dati.js';
import { registro, extra, salvaExtra, MAX_SEZIONI, testi, pulisci, salvaTesto, nascoste } from './testi.js';
import { componi, correggi, capisci, trascrivi, semplice, haPrezzo, indovina } from './ai.js';
import { PARTI, NOMI, completi, adatta, daTesto } from './colori.js';
import { statistiche } from './conta.js';
import { creaLink, elencoAccessi, blocca } from './gestione.js';
import { canale, telegram, uguali } from './canali.js';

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
    if (m.tipo === 'testo' && await libero(x)) return;
    if (m.tipo === 'foto' && m.testo && await fotoSpeciale(x)) return;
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
  bottoni: [{ id: 'lista:0', t: 'I miei prodotti' }, { id: 'sezioni', t: 'Testi e sezioni' }, { id: 'altro', t: 'Altro' }] });
const altro = di => di('Cosa vuoi fare?', { bottoni: [{ id: 'primi', t: '★ Primo piano' }, { id: 'colori', t: 'Colori' }, { id: 'categorie', t: 'Categorie' }, { id: 'contatti', t: 'Contatti' }, { id: 'venduti', t: 'Venduti sul sito' }, { id: 'accessi', t: 'Pagina di gestione' }, { id: 'visite', t: 'Statistiche' }, { id: 'aiuto', t: 'Aiuto' }], elenco: 'Scegli' });

const AIUTO = `Puoi chiedermi le cose a parole tue, scrivendo o con un vocale. Per esempio:

Lavori
• mandami una foto e dimmi cos’è
• la coperta con il tigrotto è venduta
• chiama la pochette “Pochette da sera”
• i dischetti struccanti sono di cotone
• togli la copertina cupcake
• cambia la foto delle calze
• metti in primo piano le ghirlande

Sito
• nel chi sono scrivi: ho iniziato a…
• cambia il titolo grande in…
• aggiungi “Un cappellino” alle commissioni
• nascondi la sezione come ordinare
• aggiungi una sezione Mercatini: domenica sono a…
• fai la testata verde salvia
• aggiungi la categoria Bomboniere
• mandami una foto con scritto “foto per il chi sono”

Con i pulsanti: “i miei prodotti”, “testi del sito”, “colori”, “categorie”, “primo piano”, “contatti”, “statistiche”, “venduti”, “pagina di gestione”.

Altro: “invita” fa entrare un’altra persona, “persone” mostra chi può usare il bot, “annulla” lascia stare, “sito pronto” toglie la scritta di prova.

Prima di cambiare un lavoro o un testo ti chiedo sempre conferma.`;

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
  let r = t.match(/^cambi\w*\s+(?:il\s+)?nome(?:\s+del\s+sito)?(?!\s+(?:del|dello|della|dell[’']|dei|degli|delle|di|al|alla|a)[\s’'])(?:\s+in)?\s*:?\s+([\s\S]+)$/i);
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
  const aspetta = p !== 'annulla' && JSON.parse(await leggi(env, 'attesa:' + m.chat) || 'null');
  if (aspetta?.catNuova && Date.now() - aspetta.quando < NUOVA_DOPO) return await proponiCategoria(env, m, di, aspetta.catNuova === true ? { nuova: t } : { da: aspetta.catNuova, a: t }), true;
  if (aspetta?.sezTitolo !== undefined && Date.now() - aspetta.quando < NUOVA_DOPO) return await proponiNuova(env, m, di, aspetta.sezTitolo, t), true;
  if (aspetta?.scrivi && Date.now() - aspetta.quando < NUOVA_DOPO) return await proponiTesto(env, m, di, aspetta.scrivi, t), true;
  if (/^(start\b.*|menu|ciao|buongiorno|buonasera|salve)$/.test(p)) return await menu(di), true;
  if (/^(grazie( mille)?|ok|va bene|perfetto|👍|🙏)$/u.test(p)) return true;
  if (/^(aiuto|help)$/.test(p)) return await di(AIUTO), true;
  if (/^(lista|prodotti|i miei lavori)$|\bmiei prodotti\b/.test(p)) return await lista(env, di, 0), true;
  if (/\bprimo piano\b|\bin evidenza\b|^vetrina$/.test(p)) return await primiScritti(env, di, sito, p), true;
  const quanti = p.match(/^(?:i |lavori |prodotti )*venduti(?: sul sito)?$|^(?:mostra|metti|fai vedere|tieni|lascia|imposta)?\s*(\d+|nessun[oi]?|zero|un[oa]?|due|tre|quattro|cinque)?\s*(?:lavori |prodotti )?venduti (?:per|in|su|a) (?:ogni |una |tutte le )?pagin[ae]$/);
  if (quanti) return await venduti(env, di, sito, quanti[1] ? { nessuno: 0, nessuni: 0, nessun: 0, zero: 0, un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5 }[quanti[1]] ?? Number(quanti[1]) : null), true;
  const nota = p.match(/^(togli|leva|elimina|metti|rimetti|aggiungi)\b(?=.*\b(?:nota|scritta|frase)\b)(?=.*\b(?:ai|ia|intelligenza artificiale)\b)/);
  if (nota) return await notaScritta(env, di, /togli|leva|elimina/.test(nota[1]), p), true;
  if (/^(testi|sezioni|testi del sito|le sezioni|cambia (?:i )?testi|modifica (?:il )?sito)$/.test(p)) return await sezioni(env, di), true;
  if (/^(?:le )?(?:statistiche|visite)(?: del sito)?$|^(?:mostrami|dammi|vedi|voglio vedere|fammi vedere) (?:le )?(?:statistiche|visite)\b|^quant[ei] (?:visite|persone|gente)\b/.test(p)) return await di(await statistiche(env)), true;
  if (/^(colori|i colori|cambia (?:i )?colori)$/.test(p)) return await mostraColori(env, di), true;
  if (/^(categorie|le categorie|gruppi|cambia (?:le )?categorie)$/.test(p)) return await mostraCategorie(env, di), true;
  if (/^(contatti|i miei contatti)$/.test(p)) return await contatti(env, di), true;
  if (p === 'annulla') {
    const aperta = await leggi(env, 'attesa:' + m.chat);
    const r = await fai(env, `UPDATE bozze SET stato='annullata' WHERE chat=? AND stato IN('raccolta','anteprima')`, m.chat);
    await cancella(env, 'attesa:' + m.chat);
    return await di(r.meta.changes || aperta ? 'Annullato. Sul sito non è cambiato niente.' : 'Non c’era niente da annullare.'), true;
  }
  if (p === 'sito pronto' || p === 'sito in prova') {
    await scrivi(env, 'prova', p === 'sito pronto' ? '' : '1');
    return await di(p === 'sito pronto' ? `Fatto: ho tolto la scritta “sito in prova” e ora i motori di ricerca possono trovarlo.\n${sito}` : 'Fatto: il sito è di nuovo segnato come prova.'), true;
  }
  if (/^invita(?: [\p{L}]+){0,2}$/u.test(p)) {
    const c = codice(), link = env.TELEGRAM_TOKEN ? await telegram.invito(env, c) : '';
    await scrivi(env, 'invito', JSON.stringify({ c, fino: Date.now() + 864e5 }));
    if (link) await di(`Inoltra questo messaggio a chi vuoi far entrare:\n\nCiao! Da qui puoi aggiornare il sito. Apri il link con Telegram e premi Avvia:\n${link}`);
    return await di(`${link ? 'In alternativa al link, il' : 'Il'} codice è ${c}\n\nLa persona da far entrare deve scriverlo a questo bot, su Telegram o su WhatsApp. Vale una volta sola, per 24 ore. Potrà fare tutto quello che fai tu.`), true;
  }
  // "link per Laura", "pagina admin", "crea l'accesso per Laura"
  if (p.split(/\s+/).length < 9 && /\badmin\b|\bpagina (?:di )?gestione\b|^gestione$|^(?:(?:manda(?:mi)?|dammi|crea|fai|fammi|voglio|vorrei) )?(?:un |il |l[’'] ?)?(?:link|accesso)(?: nuovo)? (?:per|a) /.test(p)) {
    const chi = p.match(/\b(?:per|a) (\p{L}{2,20})$/u)?.[1];
    return await (chi && chi !== 'gestione' ? linkPagina(env, m, di, sito, chi === 'me' ? '' : chi) : accessi(env, di)), true;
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
  if (c.k === 'nome' || c.k === 'chi') return await proponiTesto(env, m, di, c.k, c.v), true;
  if (c.no && env.AI && t.split(/\s+/).length > 4) return false; // frase lunga: prova a capirla l'AI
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

async function accessi(env, di) {
  const l = await elencoAccessi(env);
  const righe = l.map(a => `${a.nome}: ${a.dispositivi ? `${a.dispositivi} ${a.dispositivi === 1 ? 'dispositivo collegato' : 'dispositivi collegati'}` : 'nessun dispositivo collegato'}${a.email ? ', ha la password' : ''}${a.google ? ', ha Google' : ''}`);
  return di(`La pagina di gestione serve a caricare e modificare i lavori dal browser, senza chat.\n\n${l.length ? righe.join('\n') : 'Non può ancora entrare nessuno.'}\n\nPer far entrare qualcuno scrivi, per esempio, “link per Laura”.`, {
    bottoni: [...(l.length ? [] : [{ id: 'entra:0', t: 'Link per me' }]), ...l.slice(0, 5).flatMap(a => [{ id: 'entra:' + a.id, t: `Link per ${a.nome}` }, { id: 'blocca:' + a.id, t: `Blocca ${a.nome}` }])], elenco: 'Scegli' });
}
async function linkPagina(env, m, di, sito, nome) {
  nome = (nome || (await uno(env, `SELECT nome FROM persone WHERE chat=?`, m.chat)).nome).replace(/^\p{Ll}/u, x => x.toUpperCase());
  await di(`Ciao ${nome}! Da questo link metti i tuoi lavori sul sito. Aprilo sul tuo telefono e premi Entra:\n${await creaLink(env, nome, sito)}`);
  return di(`Inoltra il messaggio qui sopra a ${nome}. Non aprirlo tu: vale una volta sola, per 7 giorni, e chi lo usa può cambiare i lavori sul sito. Se crei un altro link per ${nome}, questo smette di funzionare.`);
}

/* ---------- testi e sezioni del sito ---------- */
async function sezioni(env, di) {
  const { S, extra: x } = await registro(env);
  return di('Quale parte del sito vuoi cambiare?\n\nPuoi anche dirmelo a parole: “nel chi sono scrivi…”.', {
    bottoni: [...Object.entries(S).map(([k, t]) => ({ id: 'sez:' + k, t })), ...(x.length < MAX_SEZIONI ? [{ id: 'snuova', t: '+ Sezione nuova' }] : [])], elenco: 'Scegli la parte' });
}
async function sezione(env, di, s) {
  const { R, S, nascondibili, extra: x } = await registro(env);
  if (!S[s]) return sezioni(env, di);
  const T = await testi(env), via = (await nascoste(env)).includes(s), k = Object.keys(R).filter(y => R[y][0] === s), mia = x.some(y => y.id === s);
  return di(`${S[s]}${via ? ' (nascosta)' : ''}\n\n${k.map(y => `${R[y][1]}:\n${T[y]}`).join('\n\n')}\n\nCosa vuoi cambiare?`, {
    bottoni: [...k.map(y => ({ id: 'txt:' + y, t: R[y][1] })), ...(nascondibili.includes(s) ? [{ id: `vedi:${s}:${via ? 'si' : 'no'}`, t: via ? 'Falla vedere' : 'Nascondi la sezione' }] : []), ...(mia ? [{ id: 'dove:' + s, t: 'Spostala' }, { id: 'sdel:' + s, t: 'Eliminala' }] : [])], elenco: 'Cosa cambio' });
}
async function chiediTesto(env, m, di, k) {
  const T = await testi(env), { R, S } = await registro(env);
  await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ scrivi: k, quando: Date.now() }));
  return di(`${S[R[k][0]]} – ${R[k][1]}\n\nAdesso c’è scritto:\n${T[k]}\n\nMandami il testo nuovo, scritto o con un vocale.${/^com_(voci|dati)$/.test(k) ? ' Separa le voci con una virgola.' : ''}${/^msg_(lavoro|venduto)$/.test(k) ? ' Dove deve comparire il nome del lavoro scrivi {lavoro}.' : ''}\nPer lasciare tutto com’è scrivi “annulla”.`,
    !R[k][2] || T[k] === R[k][2] ? {} : { bottoni: [{ id: 'std:' + k, t: 'Rimetti l’originale' }] });
}
const SI_NO = [{ id: 'set:si', t: 'Sì' }, { id: 'set:no', t: 'No' }];
async function proponiTesto(env, m, di, k, v) {
  const { R, S } = await registro(env);
  v = pulisci(k, v, R[k][3]);
  if (!v) return chiediTesto(env, m, di, k);
  const T = await testi(env);
  if (T[k] === v) { await cancella(env, 'attesa:' + m.chat); return di('C’è già scritto così.'); }
  await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ testo: k, v }));
  return di(`${S[R[k][0]]} – ${R[k][1]}\n\nAdesso:\n${T[k]}\n\nDiventa:\n${v}\n\nConfermi?`, { bottoni: [{ id: 'set:si', t: 'Sì, cambia' }, { id: 'txt:' + k, t: 'Riscrivilo' }, { id: 'set:no', t: 'No' }] });
}
async function proponiSezione(env, m, di, s, nascondi) {
  const { S } = await registro(env);
  await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ sezione: s, nascondi }));
  return di(`${nascondi ? 'Nascondo' : 'Faccio vedere'} la sezione “${S[s]}”?`, { bottoni: SI_NO });
}
// Sezione nuova: prima il titolo, poi il testo, poi la conferma
async function proponiNuova(env, m, di, titolo, testo) {
  titolo = titolo.trim().slice(0, 50); testo = testo.trim().slice(0, 1200);
  if ((await extra(env)).length >= MAX_SEZIONI) return di(`Puoi avere al massimo ${MAX_SEZIONI} sezioni aggiunte. Prima eliminane una da “testi del sito”.`);
  if (!titolo || !testo) {
    await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ sezTitolo: titolo || testo.slice(0, 50), quando: Date.now() }));
    return di(`Titolo: ${titolo || testo.slice(0, 50)}\n\nCosa ci scrivo? Mandami il testo, anche con un vocale.`);
  }
  await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ nuovaSez: { titolo, testo } }));
  return di(`Aggiungo questa sezione?\n\n${titolo}\n${testo}`, { bottoni: SI_NO });
}
async function proponiVia(env, m, di, id) {
  const x = (await extra(env)).find(y => y.id === id);
  if (!x) return di('Si possono eliminare solo le sezioni aggiunte. Le altre si possono nascondere: scrivi “testi del sito”.');
  await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ viaSez: id }));
  return di(`Elimino la sezione “${x.titolo}”? Il testo va perso. Se vuoi tenerlo, puoi solo nasconderla.`, { bottoni: [{ id: 'set:si', t: 'Sì, eliminala' }, { id: `vedi:${id}:no`, t: 'Nascondila' }, { id: 'set:no', t: 'No' }] });
}
const POSIZIONI = { lavori: 'Dopo i lavori', commissione: 'Dopo Su commissione', ordinare: 'Dopo Come ordinare', chi: 'In fondo' };
const dove = async (env, di, id) => di(`Dove metto “${(await extra(env)).find(y => y.id === id)?.titolo || 'la sezione'}”?`, { bottoni: Object.entries(POSIZIONI).map(([k, t]) => ({ id: `sposta:${id}:${k}`, t })), elenco: 'Scegli dove' });
async function sposta(env, di, sito, id, dopo) {
  const l = await extra(env), x = l.find(y => y.id === id);
  if (!x) return di('Si possono spostare solo le sezioni aggiunte.');
  if (!POSIZIONI[dopo]) return dove(env, di, id);
  x.dopo = dopo;
  await salvaExtra(env, l);
  return di(`Fatto! “${x.titolo}” è ${POSIZIONI[dopo].toLowerCase()}.\n\n${sito}/#${id}`);
}

/* ---------- colori ---------- */
const nomeColore = h => Object.keys(NOMI).find(k => NOMI[k] === h) || (h === 'ffffff' ? 'Bianco' : '#' + h);
async function mostraColori(env, di) {
  const c = completi(await colori(env));
  return di(`I colori di adesso:\n\n${Object.entries(PARTI).map(([k, v]) => `${v[0]}: ${nomeColore(c[k])}`).join('\n')}\n\nQuale vuoi cambiare?`, { bottoni: Object.entries(PARTI).map(([k, v]) => ({ id: 'parte:' + k, t: k === 'testata' ? 'Testata e fondo' : k === 'pulsanti' ? 'Pulsanti' : 'Sfondo' })) });
}
async function proponiColore(env, m, di, sito, parte, h) {
  const ora = completi(await colori(env)), v = adatta(parte, h), nuovi = { ...ora, [parte]: v };
  if (ora[parte] === v) return di('È già di questo colore.');
  await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ colori: nuovi }));
  return di(`${PARTI[parte][0]}: da ${nomeColore(ora[parte])} a ${nomeColore(v)}.${v !== h ? '\nL’ho ritoccato un po’ perché le scritte si leggano bene.' : ''}\n\nGuarda come verrebbe, il sito non è ancora cambiato:\n${sito}/?colori=${Object.values(nuovi).join('-')}\n\nTi piace?`, { bottoni: [{ id: 'set:si', t: 'Sì, cambia' }, { id: 'parte:' + parte, t: 'Un altro colore' }, { id: 'set:no', t: 'No' }] });
}

/* ---------- categorie ---------- */
async function mostraCategorie(env, di) {
  const l = await categorie(env), n = Object.fromEntries((await tutti(env, `SELECT categoria c,COUNT(*) n FROM prodotti WHERE stato IN('online','venduto') GROUP BY categoria`)).map(x => [x.c, x.n]));
  return di(`Le categorie:\n\n${l.map(c => `${c.n}: ${n[c.n] || 0}`).join('\n')}\n\nQuale vuoi cambiare?`, { bottoni: [...l.map((c, i) => ({ id: 'cate:' + i, t: c.n })).filter(b => b.t !== 'Altro'), ...(l.length < MAX_CATEGORIE ? [{ id: 'catn', t: '+ Categoria nuova' }] : [])], elenco: 'Scegli' });
}
async function unaCategoria(env, di, i) {
  const c = (await categorie(env))[i];
  return c ? di(`Categoria “${c.n}”`, { bottoni: [{ id: 'catr:' + i, t: 'Cambia nome' }, { id: 'catv:' + i, t: 'Eliminala' }, { id: 'categorie', t: 'Indietro' }] }) : mostraCategorie(env, di);
}
async function proponiCategoria(env, m, di, { nuova, da, a, via }) {
  const l = await categorie(env), trova = x => l.find(c => c.n.toLowerCase() === (x || '').trim().toLowerCase())?.n;
  const bello = x => { x = (x || '').trim().replace(/^["“«]|["”»]$/g, '').slice(0, 24); return x.charAt(0).toUpperCase() + x.slice(1); };
  const no = t => cancella(env, 'attesa:' + m.chat).then(() => di(t));
  if (nuova !== undefined) {
    nuova = bello(nuova);
    if (!nuova) return di('Come si chiama la categoria nuova? Scrivimi “aggiungi la categoria” e il nome.');
    if (trova(nuova)) return no(`La categoria “${nuova}” c’è già.`);
    if (l.length >= MAX_CATEGORIE) return no(`Puoi avere al massimo ${MAX_CATEGORIE} categorie. Prima eliminane una: scrivi “categorie”.`);
    await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ cat: { nuova } }));
    return di(`Aggiungo la categoria “${nuova}”?`, { bottoni: SI_NO });
  }
  const c = trova(da ?? via);
  if (!c) return mostraCategorie(env, di);
  if (c === 'Altro') return no('“Altro” serve per i lavori senza categoria: non si può cambiare.');
  if (via) { await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ cat: { via: c } })); return di(`Elimino la categoria “${c}”? I suoi lavori restano sul sito, in “Altro”.`, { bottoni: SI_NO }); }
  a = bello(a);
  if (!a) { await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ catNuova: c, quando: Date.now() })); return di(`Come vuoi chiamare “${c}”? Scrivimi il nome nuovo.`); }
  if (trova(a) && trova(a) !== c) return no(`La categoria “${a}” c’è già.`);
  await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ cat: { da: c, a } }));
  return di(`La categoria “${c}” diventa “${a}”?`, { bottoni: SI_NO });
}

/* ---------- frasi libere ---------- */
async function apriModifica(env, chat, p, x = {}) {
  await fai(env, `UPDATE bozze SET stato='annullata' WHERE chat=? AND stato IN('raccolta','anteprima')`, chat);
  return uno(env, `INSERT INTO bozze(chat,stato,titolo,testo,originale,categoria,amb,prodotto,agg) VALUES(?,'anteprima',?,?,?,?,?,?,?) RETURNING *`,
    chat, x.titolo || p.titolo, x.testo || p.testo, p.originale, x.categoria || p.categoria, p.amb, p.id, Date.now());
}
const nonCapito = di => di('Non ho capito bene cosa vuoi fare. Prova a dirlo in un altro modo, oppure premi qui sotto.\n\nPer aggiungere un lavoro mandami la foto.', {
  bottoni: [{ id: 'lista:0', t: 'I miei prodotti' }, { id: 'sezioni', t: 'Testi e sezioni' }, { id: 'altro', t: 'Altro' }] });

// true se il messaggio è stato gestito; false se è la descrizione di un lavoro
async function libero(x) {
  const { env, m, di } = x, b = await viva(env, m.chat);
  const foto = b ? (await uno(env, `SELECT COUNT(*) n FROM bozza_foto WHERE bozza=?`, b.id)).n : 0;
  // con un lavoro aperto da poco, le parole parlano di quello
  if (b && Date.now() - b.agg < NUOVA_DOPO && (b.stato === 'anteprima' || foto)) return false;
  const lavori = await tutti(env, `SELECT id,titolo,stato FROM prodotti ORDER BY id DESC LIMIT 200`), T = await testi(env), { R, S, nascondibili } = await registro(env);
  // se avevamo chiesto "di quale lavoro parli?", la risposta completa la frase di prima
  const prima = JSON.parse(await leggi(env, 'attesa:' + m.chat) || 'null')?.frase;
  const frase = prima ? `${prima}. Intendo: ${m.testo}` : m.testo;
  const r = await capisci(env, frase, lavori, Object.keys(R).map(k => ({ k, nome: `${S[R[k][0]]}, ${R[k][1]}`, v: T[k] })), {
    sezioni: nascondibili.map(k => ({ k, nome: S[k] })), cat: await categorie(env), colori: Object.entries(completi(await colori(env))).map(([k, v]) => `${k} #${v}`).join(', ') });
  if (prima) await cancella(env, 'attesa:' + m.chat);
  if (r?.altre) await di('Una cosa alla volta: comincio dalla prima, poi dimmi il resto.');
  if (!r) { // senza AI: niente bozze aperte per sbaglio da una richiesta di modifica
    if (!vago(m.testo) && !/^(?:s[iì],?\s+)?(?:cambi|modific|togli|nascond|elimin|cancell|mett|rinomin|chiam|aggiorn|sostitu|mostra)/i.test(m.testo)) return false;
    return await nonCapito(di), true;
  }
  if (r.azione === 'nuovo_lavoro') return false;
  if (b) await fai(env, `UPDATE bozze SET stato='annullata' WHERE id=?`, b.id);
  if (r.azione === 'testo_sito' && R[r.voce] && !r.valore.trim()) return await sezione(env, di, R[r.voce][0]), true; // vuole cambiarlo ma non dice come
  if (r.azione === 'testo_sito' && R[r.voce]) return await proponiTesto(env, m, di, r.voce, r.valore), true;
  if ((r.azione === 'nascondi' || r.azione === 'mostra') && nascondibili.includes(r.voce)) return await proponiSezione(env, m, di, r.voce, r.azione === 'nascondi'), true;
  if (r.azione === 'nuova_sezione') return await proponiNuova(env, m, di, r.titolo, r.valore), true;
  if (r.azione === 'togli' && !r.ids.length && S[r.voce]) return await (r.voce.startsWith('x') ? proponiVia(env, m, di, r.voce) : proponiSezione(env, m, di, r.voce, true)), true;
  if (r.azione === 'elimina_sezione') return await proponiVia(env, m, di, r.voce), true;
  if (r.azione === 'sposta_sezione') return await sposta(env, di, x.sito, r.voce, r.valore), true;
  if (r.azione === 'colore') { const h = daTesto(r.valore); return await (h && PARTI[r.voce] ? proponiColore(env, m, di, x.sito, r.voce, h) : mostraColori(env, di)), true; }
  if (r.azione === 'categoria_nuova') return await proponiCategoria(env, m, di, { nuova: r.valore }), true;
  if (r.azione === 'categoria_rinomina') return await proponiCategoria(env, m, di, { da: r.voce, a: r.valore }), true;
  if (r.azione === 'categoria_elimina') return await proponiCategoria(env, m, di, { via: r.voce }), true;
  if (r.azione === 'foto_ritratto') return await di('Mandami la foto e scrivi nella didascalia “foto per il chi sono”.'), true;
  if (r.azione === 'primo_piano' && r.ids.length) {
    const ok = r.ids.filter(id => lavori.find(p => p.id === id)?.stato === 'online').slice(0, 3);
    if (!ok.length) return await di('Questo lavoro non è disponibile: venduto o tolto dal sito.'), true;
    const s = (await leggiPrimi(env)).filter(id => !ok.includes(id));
    await scrivi(env, 'primi', JSON.stringify([...ok, ...s].slice(0, 3)));
    return await primi(env, di, x.sito, 'Fatto! '), true;
  }
  if (!['modifica_lavoro', 'venduto', 'disponibile', 'togli', 'rimetti', 'foto_lavoro'].includes(r.azione)) return await nonCapito(di), true;
  if (!r.ids.length) return await di('Non trovo questo lavoro sul sito. Sceglilo dall’elenco.', { bottoni: [{ id: 'lista:0', t: 'I miei prodotti' }] }), true;
  if (r.ids.length > 1) {
    await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ frase }));
    return await di('Di quale lavoro parli?', { bottoni: r.ids.slice(0, 10).map(id => ({ id: `quale:${id}:${r.azione}`, t: lavori.find(p => p.id === id).titolo })), elenco: 'Scegli il lavoro' }), true;
  }
  return await suLavoro(x, r.azione, r.ids[0], frase), true;
}
async function suLavoro({ env, m, di, base, sito }, azione, id, frase) {
  const p = await uno(env, `SELECT * FROM prodotti WHERE id=?`, id);
  if (!p) return di('Non trovo più questo lavoro.');
  if (azione === 'foto_lavoro') return bottone({ env, m: { ...m, testo: 'mod:' + id }, di, base, sito });
  if (azione === 'modifica_lavoro') {
    const n = frase && await correggi(env, p, frase, true);
    if (!n || (n.titolo === p.titolo && n.testo === p.testo && n.categoria === p.categoria)) return bottone({ env, m: { ...m, testo: 'mod:' + id }, di, base, sito });
    const b = await apriModifica(env, m.chat, p, n);
    return anteprima(env, di, base, b.id, haPrezzo(frase) ? PREZZI : '');
  }
  const [tasto, domanda] = { venduto: ['vend', 'Lo segno come venduto?'], disponibile: ['disp', 'Lo rimetto disponibile?'], togli: ['togli', 'Lo tolgo dal sito?'], rimetti: ['rimetti', 'Lo rimetto sul sito?'] }[azione] || [];
  if (!tasto) return nonCapito(di);
  return di(`${p.titolo}\n\n${domanda}`, { foto: base + JSON.parse(p.foto)[0], bottoni: [{ id: `${tasto}:${id}`, t: 'Sì' }, { id: 'niente', t: 'No' }] });
}
// Foto con una didascalia che non parla di un lavoro nuovo
async function fotoSpeciale({ env, m, di, k, base }) {
  const ritratto = /\bchi sono\b|\bfoto (?:di laura|mia|profilo|di profilo)\b|\bmia foto\b|\britratto\b/i.test(m.testo);
  const cambia = /\b(?:nuov[ae] foto|foto nuov[ae]|cambia|sostituisci|al posto|altra foto|aggiorna)\b/i.test(m.testo);
  const sez = /\bsezione\b/i.test(m.testo) && (await extra(env)).find(y => m.testo.toLowerCase().includes(y.titolo.toLowerCase()));
  if (!ritratto && !cambia && !sez) return false;
  let id = 0;
  if (!ritratto && !sez) {
    const l = await tutti(env, `SELECT id,titolo,stato FROM prodotti ORDER BY id DESC LIMIT 200`);
    const r = await capisci(env, m.testo, l, []);
    if (r?.ids.length !== 1) return false;
    id = r.ids[0];
  }
  const buf = m.peso > PESO_MAX ? null : await k.scarica(env, m.media), tipo = buf && tipoFoto(buf);
  if (!tipo || buf.byteLength > PESO_MAX) return await di('Questa foto non la so usare. Mandamela come foto normale, non come file.'), true;
  const c = crypto.randomUUID();
  await env.FOTO.put(c, buf, { metadata: { tipo } });
  if (sez) {
    await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ fotoSez: sez.id, foto: '/foto/' + c }));
    return await di(`La metto nella sezione “${sez.titolo}”?`, { foto: `${base}/foto/${c}`, bottoni: SI_NO }), true;
  }
  if (ritratto) {
    await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ ritratto: '/foto/' + c }));
    return await di('La metto nella sezione “Chi sono”, al posto di quella di adesso?', { foto: `${base}/foto/${c}`, bottoni: [{ id: 'set:si', t: 'Sì, cambia' }, { id: 'set:no', t: 'No' }] }), true;
  }
  const b = await apriModifica(env, m.chat, await uno(env, `SELECT * FROM prodotti WHERE id=?`, id));
  await fai(env, `INSERT INTO bozza_foto(bozza,chiave) VALUES(?,?)`, b.id, `/foto/${c}`);
  return await anteprima(env, di, base, b.id, 'La foto nuova prende il posto di quelle di adesso.'), true;
}

/* ---------- raccolta di foto e parole ---------- */
const viva = (env, chat) => uno(env, `SELECT * FROM bozze WHERE chat=? AND stato IN('raccolta','anteprima') ORDER BY id DESC LIMIT 1`, chat);

async function raccogli({ env, m, di, k, base }) {
  if (m.tipo === 'foto') await cancella(env, 'attesa:' + m.chat); // una foto chiude le domande in sospeso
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
  if (!b.categoria) return di('In quale gruppo lo metto?', { bottoni: (await categorie(env)).map((c, i) => ({ id: `cat:${id}:${i}`, t: c.n })), elenco: 'Scegli il gruppo' });
  const f = await fotoBozza(env, b);
  const mie = b.originale && semplice(b.originale).testo !== b.testo;
  await di(`Ecco come si vedrà:\n\n${b.titolo}\n${b.testo}\n\nGruppo: ${b.categoria} · Foto: ${f.length}${b.amb ? '\nCon la nota sull’intelligenza artificiale sotto la foto.' : ''}${nota ? '\n\n' + nota : ''}`, {
    foto: f[0] && base + f[0],
    bottoni: [{ id: 'pub:' + id, t: b.prodotto ? 'Salva' : 'Pubblica' }, { id: 'cor:' + id, t: 'Correggi' }, mie ? { id: 'mie:' + id, t: 'Usa le mie parole' } : { id: 'ann:' + id, t: 'Annulla' }] });
}
async function fotoBozza(env, b) {
  const f = (await tutti(env, `SELECT chiave FROM bozza_foto WHERE bozza=? ORDER BY n`, b.id)).map(x => x.chiave);
  return f.length || !b.prodotto ? f : JSON.parse((await uno(env, `SELECT foto FROM prodotti WHERE id=?`, b.prodotto)).foto);
}

/* ---------- primo piano: le tre foto in alto ---------- */
const èVenduto = p => p.stato === 'venduto' || p.stato === 'nascosto';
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

// quanti lavori venduti si vedono in mezzo agli altri, in ogni pagina
const n0 = t => (/^venduti:\d+$/.test(t) ? Number(t.split(':')[1]) : null);
async function venduti(env, di, sito, n) {
  if (n !== null && n > 5) return di('Al massimo 5 per pagina, altrimenti si vedono poco quelli disponibili.');
  if (n !== null) await scrivi(env, 'venduti', String(n));
  const ora = Number((await impostazioni(env)).venduti), tot = (await uno(env, `SELECT COUNT(*) n FROM prodotti WHERE stato='venduto'`)).n;
  return di(`${n !== null ? 'Fatto! ' : ''}Lavori segnati come venduti: ${tot}.\n${ora ? `In ogni pagina se ne vedono al massimo ${ora}, in mezzo a quelli disponibili. Gli altri sono in fondo.` : 'Sono tutti in fondo, dopo quelli disponibili.'}\n\n${sito}\n\nQuanti per pagina?`, { bottoni: [0, 1, 2, 3].map(x => ({ id: 'venduti:' + x, t: x ? `${x} per pagina` : 'Tutti in fondo' })), elenco: 'Quanti' });
}

// "togli la nota AI dal runner e dalla copertina": propone i lavori trovati, si cambia toccando il pulsante
async function notaScritta(env, di, togli, testo) {
  const l = await tutti(env, `SELECT id,titolo,amb FROM prodotti WHERE stato!='tolto' AND amb=? ORDER BY id DESC`, togli ? 1 : 0);
  const t = testo.replace(/\b(?:togli|leva|elimina|metti|rimetti|aggiungi|la|nota|scritta|frase|sull|dell|con|ai|ia|intelligenza|artificiale|dal|dallo|dalla|dalle|dai|dagli|alla|allo|alle|agli|al)\b/g, ' ');
  const pezzi = t.split(/,|;|\be\b/).filter(x => parole(x).length), tutto = cerca(l, t);
  const v = pezzi.length ? [...new Map((tutto.length ? tutto : pezzi.flatMap(x => cerca(l, x))).map(p => [p.id, p])).values()] : l;
  if (!v.length) return di(`Non trovo questo lavoro tra quelli ${togli ? 'con' : 'senza'} la nota. Scrivi “i miei prodotti” e scegli da lì.`);
  return di(`Tocca il lavoro a cui ${togli ? 'togliere' : 'mettere'} la nota sull’intelligenza artificiale.${v.length > 10 ? ' Questi sono i 10 più recenti.' : ''}`, { bottoni: v.slice(0, 10).map(p => ({ id: 'nota:' + p.id, t: p.titolo })), elenco: 'Scegli il lavoro' });
}

/* ---------- prodotti ---------- */
async function lista(env, di, da) {
  const l = await tutti(env, `SELECT id,titolo,stato FROM prodotti WHERE stato!='tolto' ORDER BY id DESC LIMIT 9 OFFSET ?`, da);
  if (!l.length) return di(da ? 'Non ce ne sono altri.' : 'Non c’è ancora nessun lavoro. Mandami una foto per iniziare.');
  const b = l.slice(0, 8).map(p => ({ id: 'p:' + p.id, t: (èVenduto(p) ? '✓ ' : '') + p.titolo }));
  if (l.length > 8) b.push({ id: 'lista:' + (da + 8), t: 'Altri…' });
  b.push({ id: 'primi', t: '★ Primo piano' });
  await di('Quale vuoi cambiare?' + (l.some(èVenduto) ? '\n(✓ = venduto)' : ''), { bottoni: b, elenco: 'I miei prodotti' });
}

async function bottone({ env, m, di, base, sito }) {
  const [a, id, n] = m.testo.split(':'), num = Number(id);
  if (a === 'lista') return lista(env, di, num || 0);
  if (a === 'contatti') return contatti(env, di);
  if (a === 'accessi') return accessi(env, di);
  if (a === 'entra') return linkPagina(env, m, di, sito, num ? (await uno(env, `SELECT nome FROM accessi WHERE id=?`, num))?.nome : '');
  if (a === 'blocca') { await blocca(env, num); return di('Fatto: non può più entrare nella pagina di gestione, da nessun dispositivo. Per farla rientrare crea un link nuovo.'); }
  if (a === 'venduti') return venduti(env, di, sito, n0(m.testo));
  if (a === 'visite') return di(await statistiche(env));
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
  if (a === 'niente') return di('Va bene, resta com’era.');
  if (a === 'altro') return altro(di);
  if (a === 'sezioni') return sezioni(env, di);
  if (a === 'sez') return sezione(env, di, id);
  if (a === 'colori') return mostraColori(env, di);
  if (a === 'parte' && PARTI[id]) return di(`${PARTI[id][0]}: che colore?\n\nPuoi anche dirmelo a parole: “verde acqua chiaro”.`, { bottoni: [...Object.keys(NOMI).map((t, i) => ({ id: `tinta:${id}:${i}`, t })), { id: `tinta:${id}:base`, t: 'Com’era all’inizio' }], elenco: 'Scegli il colore' });
  if (a === 'tinta' && PARTI[id]) return proponiColore(env, m, di, sito, id, n === 'base' ? PARTI[id][1] : Object.values(NOMI)[Number(n)]);
  if (a === 'categorie') return mostraCategorie(env, di);
  if (a === 'cate') return unaCategoria(env, di, num);
  if (a === 'catr') { const c = (await categorie(env))[num]; if (!c || c.n === 'Altro') return mostraCategorie(env, di); await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ catNuova: c.n, quando: Date.now() })); return di(`Come vuoi chiamare “${c.n}”? Scrivimi il nome nuovo.`); }
  if (a === 'catv') { const c = (await categorie(env))[num]; return c ? proponiCategoria(env, m, di, { via: c.n }) : mostraCategorie(env, di); }
  if (a === 'catn') { await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ catNuova: true, quando: Date.now() })); return di('Come si chiama la categoria nuova? Scrivimi il nome.'); }
  if (a === 'snuova') { await scrivi(env, 'attesa:' + m.chat, JSON.stringify({ sezTitolo: '', quando: Date.now() })); return di('Che titolo ha la sezione nuova? Per esempio: Mercatini.\n\nPer lasciare stare scrivi “annulla”.'); }
  if (a === 'dove') return dove(env, di, id);
  if (a === 'sposta') return sposta(env, di, sito, id, n);
  if (a === 'sdel') return proponiVia(env, m, di, id);
  if (['txt', 'std', 'vedi'].includes(a)) {
    const { R, nascondibili } = await registro(env);
    if (a === 'vedi') return nascondibili.includes(id) ? proponiSezione(env, m, di, id, n === 'no') : sezioni(env, di);
    if (!R[id]) return sezioni(env, di);
    return a === 'txt' ? chiediTesto(env, m, di, id) : proponiTesto(env, m, di, id, R[id][2]);
  }
  if (a === 'quale') { // quale:lavoro:azione, dopo una frase che poteva indicarne più di uno
    const c = JSON.parse(await leggi(env, 'attesa:' + m.chat) || 'null');
    await cancella(env, 'attesa:' + m.chat);
    return suLavoro({ env, m, di, base, sito }, n, num, c?.frase || '');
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
    if (c.testo) {
      const { R } = await registro(env);
      await salvaTesto(env, c.testo, c.v);
      const sez = R[c.testo]?.[0];
      return di(`Fatto! ${R[c.testo]?.[1] || 'Il testo'} è cambiato.\n\n${sito}${sez === 'inizio' ? '' : '/#' + (sez === 'messaggi' ? 'lavori' : sez)}`);
    }
    if (c.colori) { await scrivi(env, 'colori', JSON.stringify(c.colori)); return di(`Fatto! I colori sono cambiati.\n\n${sito}`); }
    if (c.nuovaSez) {
      const l = await extra(env);
      if (l.length >= MAX_SEZIONI) return di(`Puoi avere al massimo ${MAX_SEZIONI} sezioni aggiunte. Prima eliminane una.`);
      const x = { id: 'x' + (Math.max(0, ...l.map(s => Number(s.id.slice(1)))) + 1), titolo: c.nuovaSez.titolo, testo: c.nuovaSez.testo, foto: '', dopo: 'ordinare' };
      await salvaExtra(env, [...l, x]);
      return di(`Fatto! La sezione “${x.titolo}” è sul sito, dopo “Come ordinare”.\n\n${sito}/#${x.id}\n\nPer aggiungere una foto mandamela con scritto “foto per la sezione ${x.titolo}”.`, { bottoni: [{ id: 'dove:' + x.id, t: 'Spostala' }] });
    }
    if (c.viaSez) { await salvaExtra(env, (await extra(env)).filter(x => x.id !== c.viaSez)); return di(`Fatto! La sezione non c’è più.\n\n${sito}`); }
    if (c.fotoSez) { const l = await extra(env), x = l.find(y => y.id === c.fotoSez); if (!x) return di('Non trovo più questa sezione.'); x.foto = c.foto; await salvaExtra(env, l); return di(`Fatto! La foto è nella sezione “${x.titolo}”.\n\n${sito}/#${x.id}`); }
    if (c.cat) {
      const l = await categorie(env), { nuova, da, a, via } = c.cat;
      if (nuova) await salvaCategorie(env, [...l.filter(x => x.n !== 'Altro'), { n: nuova }, ...l.filter(x => x.n === 'Altro')].slice(0, MAX_CATEGORIE));
      if (da) { l.find(x => x.n === da).n = a; await salvaCategorie(env, l); }
      if (via) await salvaCategorie(env, l.filter(x => x.n !== via));
      if (da || via) for (const t of ['prodotti', 'bozze']) await fai(env, `UPDATE ${t} SET categoria=? WHERE categoria=?`, a || 'Altro', da || via);
      return di(nuova ? `Fatto! C’è la categoria “${nuova}”. Sul sito si vede quando ha almeno un lavoro: per spostarcene uno scrivimi, per esempio, “metti la coperta con il tigrotto in ${nuova}”.` : da ? `Fatto! “${da}” adesso si chiama “${a}”.\n\n${sito}` : `Fatto! La categoria “${via}” non c’è più, i suoi lavori sono in “Altro”.\n\n${sito}`);
    }
    if (c.sezione) {
      const v = (await nascoste(env)).filter(x => x !== c.sezione);
      await scrivi(env, 'nascoste', JSON.stringify(c.nascondi ? [...v, c.sezione] : v));
      const { S } = await registro(env);
      return di(`Fatto! “${S[c.sezione]}” adesso ${c.nascondi ? 'è nascosta. I testi restano salvati.' : 'si vede.'}\n\n${sito}`);
    }
    if (c.ritratto) { await scrivi(env, 'ritratto', c.ritratto); return di(`Fatto! La foto è nella sezione “Chi sono”.\n\n${sito}/#chi`); }
    if (!c.chi) return proponi(env, m, di, { k: c.k, v: c.v });
    const l = await rubrica(env);
    let x = l.find(y => y.nome.toLowerCase() === c.chi.toLowerCase());
    if (!x) l.push(x = { nome: c.chi, whatsapp: '', telegram: '', email: '', on: !l.some(y => y.on) });
    x[c.k] = c.v;
    await salvaRubrica(env, l);
    if (x.on) return di(`Fatto! ${COSA[c.k]} di ${x.nome}: ${mostra(c.k, c.v)}\n\nControlla che sia giusto: ${sito}`);
    return di(`Salvato! ${COSA[c.k]} di ${x.nome}: ${mostra(c.k, c.v)}\n\nPer ora sul sito si vede solo ${l.filter(y => y.on).map(y => y.nome).join(' e ')}. Chi si deve vedere?`, { bottoni: scelteUso(l), elenco: 'Chi si vede' });
  }
  if (['p', 'nota', 'vend', 'nasc', 'disp', 'mod', 'togli', 'rimetti'].includes(a)) {
    const p = await uno(env, `SELECT * FROM prodotti WHERE id=?`, num);
    if (!p) return di('Non trovo più questo lavoro.');
    const stato = s => fai(env, `UPDATE prodotti SET stato=? WHERE id=?`, s, num);
    if (a === 'p') return di(`${p.titolo}\n${p.testo}${p.stato === 'venduto' ? '\n\nSegnato come venduto.' : p.stato === 'nascosto' ? '\n\nVenduto, nascosto dal sito.' : ''}`, { foto: base + JSON.parse(p.foto)[0],
      bottoni: [...(èVenduto(p) ? [p.stato === 'venduto' ? { id: 'nasc:' + num, t: 'Nascondi dal sito' } : { id: 'vend:' + num, t: 'Mostra tra i venduti' }] : []), èVenduto(p) ? { id: 'disp:' + num, t: 'Di nuovo disponibile' } : { id: 'vend:' + num, t: 'Venduto' }, { id: 'mod:' + num, t: 'Modifica' }, { id: 'togli:' + num, t: 'Togli dal sito' }, ...(p.stato === 'online' ? [{ id: 'primo:' + num, t: '★ Primo piano' }] : []), { id: 'nota:' + num, t: p.amb ? 'Togli la nota AI' : 'Metti la nota AI' }] });
    if (a === 'nota') { await fai(env, `UPDATE prodotti SET amb=? WHERE id=?`, p.amb ? 0 : 1, num); return di(`Fatto! Sotto la foto di “${p.titolo}” ${p.amb ? 'non c’è più' : 'adesso c’è'} la nota sull’intelligenza artificiale.`); }
    if (a === 'vend') return await stato('venduto'), di(`“${p.titolo}” è segnato come venduto.`);
    if (a === 'nasc') return await stato('nascosto'), di(`“${p.titolo}” resta tra i venduti, ma non si vede più sul sito.`);
    if (a === 'disp') return await stato('online'), di(`“${p.titolo}” è di nuovo disponibile.`);
    if (a === 'togli') return await stato('tolto'), di(`“${p.titolo}” non è più sul sito.`, { bottoni: [{ id: 'rimetti:' + num, t: 'Rimettilo' }] });
    if (a === 'rimetti') return await stato('online'), di(`“${p.titolo}” è di nuovo sul sito.`);
    await apriModifica(env, m.chat, p);
    return di(`Cosa cambio in “${p.titolo}”?\n\nDimmelo a parole, anche con un vocale: “è di cotone, non di lana”. Se mandi foto nuove, prendono il posto di quelle di adesso.\n\nPer lasciare tutto com’è scrivi “annulla”.`);
  }
  const b = await uno(env, `SELECT * FROM bozze WHERE id=? AND chat=? AND stato='anteprima'`, num, m.chat);
  if (!b) return di('Questo lavoro è già stato chiuso. Per cambiarlo scrivi “i miei prodotti”.');
  if (a === 'cat') { await fai(env, `UPDATE bozze SET categoria=? WHERE id=?`, (await categorie(env))[Number(n)]?.n || 'Altro', num); return anteprima(env, di, base, num); }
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
