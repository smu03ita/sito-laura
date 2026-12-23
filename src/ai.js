// Trascrive i vocali e sistema i testi. Se l'AI non risponde si va avanti con le parole originali.
import { CATEGORIE } from './dati.js';

const PAROLE = [
  ['Ghirlande', /ghirland|corona|fuoriporta/i],
  ['Scaldacollo e scialli', /scald[ao]\s?col|scial|sciarp|cappucc|mantell|poncho|stola/i],
  ['Bambini', /bavagl|bambin|neonat|bebè|coprispall[ae] per beb/i],
  ['Coperte', /copert[ae]\b|copertin|plaid/i],
  ['Borse', /bors|pochette|zain|tracoll|shopper|clutch/i],
  ['Natale', /natal|babbo|befana|vigilia|presep/i],
  ['Casa', /cuscin|runner|centrotavol|centro tavola|tovagl|lavett|presin|dischett|struccant/i],
  ['Ricami', /ricam|punto croce|centrin/i],
];
export const indovina = t => PAROLE.find(([, r]) => r.test(t))?.[0] || '';

const maiuscola = s => s.charAt(0).toUpperCase() + s.slice(1);
const PREZZO = /(?:(?:costa|prezzo|viene|a)\s*:?\s*)?(?:€\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s*(?:€|euro\b))/gi;
export const haPrezzo = t => new RegExp(PREZZO.source, 'i').test(t);
export const togliPrezzo = t => t.replace(PREZZO, '').replace(/\s+([,.;])/g, '$1').replace(/[ \t]{2,}/g, ' ').replace(/^[\s,;.]+|[\s,;]+$/g, '');

export function semplice(originale) {
  const testo = maiuscola(togliPrezzo(originale.trim()));
  let t = testo.split(/[\n.,;:!?]/)[0].trim();
  if (t.length > 48) t = t.slice(0, 48).replace(/\s+\S*$/, '');
  return { titolo: t || 'Lavoro fatto a mano', testo, categoria: indovina(originale), domanda: '' };
}

const REGOLE = `Aiuti una signora che fa lavori a mano (borse, scaldacollo, ghirlande, coperte, cuscini, bavaglini, ricami) a scrivere le schede del suo sito.
Regole:
- Scrivi in italiano semplice, come parla lei. Correggi errori, abbreviazioni e punteggiatura.
- Usa SOLO quello che dice lei. Non inventare materiali, misure, colori o tecniche. Niente frasi da pubblicità.
- Non scrivere mai prezzi.
- "titolo": da 2 a 6 parole, senza punto finale. "testo": da 1 a 3 frasi.
- "categoria": una tra ${CATEGORIE.join(', ')}. Se non si capisce lascia "".
- "domanda": una sola domanda breve su un dato utile che manca (materiale o misure), oppure "".
Rispondi solo con un oggetto JSON con le chiavi titolo, testo, categoria, domanda.`;

async function chiedi(env, utente) {
  if (!env.AI) return null;
  try {
    const r = await env.AI.run(env.MODELLO_TESTO, {
      messages: [{ role: 'system', content: REGOLE }, { role: 'user', content: utente }], max_tokens: 500, temperature: 0.15,
    });
    let o = r?.response ?? r?.choices?.[0]?.message?.content;
    if (typeof o === 'string') o = JSON.parse(o.slice(o.indexOf('{'), o.lastIndexOf('}') + 1));
    const s = (k, n) => (typeof o?.[k] === 'string' ? o[k].trim().slice(0, n) : '');
    const titolo = togliPrezzo(s('titolo', 70)).replace(/\.$/, ''), testo = togliPrezzo(s('testo', 700));
    if (!titolo || !testo) return null;
    return { titolo, testo, categoria: CATEGORIE.includes(o.categoria) ? o.categoria : '', domanda: s('domanda', 140) };
  } catch (e) { console.log('AI testo:', e.message); return null; }
}

export async function componi(env, originale) {
  const r = await chiedi(env, `Parole della signora:\n"""${originale}"""`);
  if (!r) return semplice(originale);
  r.categoria ||= indovina(originale);
  return r;
}

export async function correggi(env, b, richiesta, soloAI = false) {
  const t = richiesta.match(/^\s*titolo\s*:\s*(.+)$/i);
  if (t) return { titolo: togliPrezzo(t[1]).slice(0, 70), testo: b.testo, categoria: b.categoria, domanda: '' };
  const r = await chiedi(env, `Scheda attuale:\nTitolo: ${b.titolo}\nTesto: ${b.testo}\nCategoria: ${b.categoria}\n\nLa signora ha visto la scheda e ora dice:\n"""${richiesta}"""\n\nApplica la correzione o aggiungi il dato, lascia uguale il resto.`);
  if (r) { r.categoria ||= b.categoria; return r; }
  if (soloAI) return null;
  // senza AI: le nuove parole prendono il posto della descrizione, il titolo resta
  return { titolo: b.titolo, testo: semplice(richiesta).testo, categoria: b.categoria || indovina(richiesta), domanda: '' };
}

// Cosa vuole fare chi scrive? Restituisce null se l'AI non risponde.
const AZIONI = ['nuovo_lavoro', 'modifica_lavoro', 'venduto', 'disponibile', 'togli', 'rimetti', 'foto_lavoro', 'primo_piano', 'testo_sito', 'nascondi', 'mostra', 'foto_ritratto', 'altro'];
export async function capisci(env, frase, lavori, voci) {
  if (!env.AI) return null;
  const sistema = `Sei l'assistente di un sito vetrina di lavori fatti a mano. Chi ti scrive gestisce il sito. Capisci che cosa vuole fare e rispondi SOLO con un oggetto JSON:
{"azione": "...", "ids": [], "voce": "", "valore": ""}

Azioni:
- nuovo_lavoro: descrive un lavoro da aggiungere che NON è nell'elenco.
- modifica_lavoro: vuole cambiare nome, descrizione, materiale, misura o gruppo di un lavoro dell'elenco.
- venduto / disponibile: un lavoro è stato venduto, o è di nuovo disponibile.
- togli / rimetti: vuole togliere un lavoro dal sito, o rimetterlo.
- foto_lavoro: vuole cambiare la foto di un lavoro.
- primo_piano: vuole dei lavori in alto, in evidenza, all'inizio, per primi.
- testo_sito: vuole cambiare un testo del sito. "voce" è la chiave, "valore" è il testo NUOVO COMPLETO.
- nascondi / mostra: vuole nascondere o far rivedere una sezione. "voce" è una tra: commissione, ordinare, chi.
- foto_ritratto: vuole cambiare la foto della persona nella sezione Chi sono.
- altro: saluti, domande, o cose che non rientrano sopra.

Regole:
- "ids": i numeri dei lavori dell'elenco. Se più lavori possono corrispondere e non è chiaro quale, mettili tutti. Se nessuno corrisponde lascia []. Per primo_piano metti SOLO i lavori nominati, nell'ordine in cui li nomina: non aggiungerne di simili.
- Per testo_sito parti dal testo attuale e cambia solo quello che chiede. Se detta un testo nuovo, usa le sue parole e correggi solo gli errori. Se dice che vuole cambiarlo ma non dice come, lascia "valore" vuoto. Non inventare.
- "Prenotazioni", "ordini su misura" e "commissioni" sono la sezione Su commissione (chiavi com_). "Bio" e "presentazione" sono la chiave chi.
- Se le voci sono un elenco separato da virgole, restituisci l'elenco intero aggiornato.`;
  try {
    const r = await env.AI.run(env.MODELLO_TESTO, { messages: [{ role: 'system', content: sistema }, { role: 'user', content: `LAVORI (numero, titolo, stato):\n${lavori.map(p => `${p.id}. ${p.titolo}${p.stato === 'online' ? '' : ` [${p.stato}]`}`).join('\n')}\n\nTESTI DEL SITO (chiave, cos'è, testo attuale):\n${voci.map(v => `${v.k} | ${v.nome} | ${v.v}`).join('\n')}\n\nMESSAGGIO:\n"""${frase}"""` }], max_tokens: 700, temperature: 0 });
    let o = r?.response ?? r?.choices?.[0]?.message?.content;
    if (typeof o === 'string') o = JSON.parse(o.slice(o.indexOf('{'), o.lastIndexOf('}') + 1));
    if (!AZIONI.includes(o?.azione)) return null;
    const noti = new Set(lavori.map(p => p.id));
    return { azione: o.azione, ids: [...new Set((Array.isArray(o.ids) ? o.ids : []).map(Number))].filter(x => noti.has(x)), voce: String(o.voce || ''), valore: typeof o.valore === 'string' ? o.valore : Array.isArray(o.valore) ? o.valore.join(', ') : '' };
  } catch (e) { console.log('AI capire:', e.message); return null; }
}

export async function trascrivi(env, buf) {
  if (!env.AI) return '';
  try {
    const r = await env.AI.run(env.MODELLO_VOCE, { audio: Buffer.from(buf).toString('base64'), language: 'it' });
    return (r?.text || '').trim();
  } catch (e) { console.log('AI voce:', e.message); return ''; }
}
