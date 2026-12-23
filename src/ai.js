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

export async function correggi(env, b, richiesta) {
  const t = richiesta.match(/^\s*titolo\s*:\s*(.+)$/i);
  if (t) return { titolo: togliPrezzo(t[1]).slice(0, 70), testo: b.testo, categoria: b.categoria, domanda: '' };
  const r = await chiedi(env, `Scheda attuale:\nTitolo: ${b.titolo}\nTesto: ${b.testo}\nCategoria: ${b.categoria}\n\nLa signora ha visto la scheda e ora dice:\n"""${richiesta}"""\n\nApplica la correzione o aggiungi il dato, lascia uguale il resto.`);
  if (r) { r.categoria ||= b.categoria; return r; }
  // senza AI: le nuove parole prendono il posto della descrizione, il titolo resta
  return { titolo: b.titolo, testo: semplice(richiesta).testo, categoria: b.categoria || indovina(richiesta), domanda: '' };
}

export async function trascrivi(env, buf) {
  if (!env.AI) return '';
  try {
    const r = await env.AI.run(env.MODELLO_VOCE, { audio: Buffer.from(buf).toString('base64'), language: 'it' });
    return (r?.text || '').trim();
  } catch (e) { console.log('AI voce:', e.message); return ''; }
}
