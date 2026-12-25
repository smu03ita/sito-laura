// Trascrive i vocali e sistema i testi. Se l'AI non risponde si va avanti con le parole originali.
import { categorie } from './dati.js';
import { NOMI } from './colori.js';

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
// Il nome di adesso della categoria: prima quelle aggiunte, se il testo le nomina, poi le parole chiave.
function gruppo(t, cat) {
  const nuova = cat.find(c => !c.da && c.n.toLowerCase().split(/\s+/).some(w => w.length > 3 && t.toLowerCase().includes(w.replace(/[aeiou]$/, ''))));
  const base = indovina(t);
  return (nuova || cat.find(c => c.da === base))?.n || '';
}

const maiuscola = s => s.charAt(0).toUpperCase() + s.slice(1);
const PREZZO = /(?:(?:costa|prezzo|viene|a)\s*:?\s*)?(?:€\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s*(?:€|euro\b))/gi;
export const haPrezzo = t => new RegExp(PREZZO.source, 'i').test(t);
export const togliPrezzo = t => t.replace(PREZZO, '').replace(/\s+([,.;])/g, '$1').replace(/[,;]+([.;])/g, '$1').replace(/[ \t]{2,}/g, ' ').replace(/^[\s,;.]+|[\s,;]+$/g, '');

export function semplice(originale) {
  const testo = maiuscola(togliPrezzo(originale.trim()));
  let t = testo.split(/[\n.,;:!?]/)[0].trim();
  if (t.length > 48) t = t.slice(0, 48).replace(/\s+\S*$/, '');
  return { titolo: t || 'Lavoro fatto a mano', testo, categoria: indovina(originale), domanda: '' };
}

const regole = cat => `Aiuti una signora che fa lavori a mano (borse, scaldacollo, ghirlande, coperte, cuscini, bavaglini, ricami) a scrivere le schede del suo sito.
Regole:
- Scrivi in italiano semplice, come parla lei. Correggi errori, abbreviazioni e punteggiatura.
- Usa SOLO quello che dice lei. Non inventare materiali, misure, colori o tecniche. Niente frasi da pubblicità.
- Non scrivere mai prezzi.
- "titolo": da 2 a 6 parole, senza punto finale. "testo": da 1 a 3 frasi.
- "categoria": una tra ${cat.map(c => c.n).join(', ')}. Se non si capisce lascia "".
- "domanda": una sola domanda breve su un dato utile che manca (materiale o misure), oppure "".
Rispondi solo con un oggetto JSON con le chiavi titolo, testo, categoria, domanda.`;

async function chiedi(env, utente, cat) {
  if (!env.AI) return null;
  try {
    const r = await env.AI.run(env.MODELLO_TESTO, {
      messages: [{ role: 'system', content: regole(cat) }, { role: 'user', content: utente }], max_tokens: 500, temperature: 0.15,
    });
    let o = r?.response ?? r?.choices?.[0]?.message?.content;
    if (typeof o === 'string') o = JSON.parse(o.slice(o.indexOf('{'), o.lastIndexOf('}') + 1));
    const s = (k, n) => (typeof o?.[k] === 'string' ? o[k].trim().slice(0, n) : '');
    const titolo = togliPrezzo(s('titolo', 70)).replace(/\.$/, ''), testo = togliPrezzo(s('testo', 700));
    if (!titolo || !testo) return null;
    return { titolo, testo, categoria: cat.some(c => c.n === o.categoria) ? o.categoria : '', domanda: s('domanda', 140) };
  } catch (e) { console.log('AI testo:', e.message); return null; }
}

export async function componi(env, originale) {
  const cat = await categorie(env), r = await chiedi(env, `Parole della signora:\n"""${originale}"""`, cat);
  if (!r) return { ...semplice(originale), categoria: gruppo(originale, cat) };
  r.categoria ||= gruppo(originale, cat);
  return r;
}

export async function correggi(env, b, richiesta, soloAI = false) {
  const t = richiesta.match(/^\s*titolo\s*:\s*(.+)$/i);
  if (t) return { titolo: togliPrezzo(t[1]).slice(0, 70), testo: b.testo, categoria: b.categoria, domanda: '' };
  const cat = await categorie(env);
  const r = await chiedi(env, `Scheda attuale:\nTitolo: ${b.titolo}\nTesto: ${b.testo}\nCategoria: ${b.categoria}\n\nLa signora ha visto la scheda e ora dice:\n"""${richiesta}"""\n\nApplica la correzione o aggiungi il dato, lascia uguale il resto.`, cat);
  if (r) { r.categoria ||= b.categoria; return r; }
  if (soloAI) return null;
  // senza AI: le nuove parole prendono il posto della descrizione, il titolo resta
  return { titolo: b.titolo, testo: semplice(richiesta).testo, categoria: b.categoria || gruppo(richiesta, cat), domanda: '' };
}

// Cosa vuole fare chi scrive? Restituisce null se l'AI non risponde.
const AZIONI = ['nuovo_lavoro', 'modifica_lavoro', 'venduto', 'disponibile', 'togli', 'rimetti', 'foto_lavoro', 'primo_piano', 'testo_sito', 'nascondi', 'mostra', 'foto_ritratto', 'nuova_sezione', 'elimina_sezione', 'sposta_sezione', 'colore', 'categoria_nuova', 'categoria_rinomina', 'categoria_elimina', 'altro'];
export async function capisci(env, frase, lavori, voci, { sezioni = [], cat = [], colori = '' } = {}) {
  if (!env.AI) return null;
  const sistema = `Sei l'assistente di un sito vetrina di lavori fatti a mano. Chi ti scrive gestisce il sito. Capisci che cosa vuole fare e rispondi SOLO con un oggetto JSON:
{"azione": "...", "ids": [], "voce": "", "valore": "", "titolo": "", "altre": false}

Azioni:
- nuovo_lavoro: descrive un lavoro da aggiungere che NON è nell'elenco.
- modifica_lavoro: vuole cambiare nome, descrizione, materiale, misura o gruppo di un lavoro dell'elenco.
- venduto / disponibile: un lavoro è stato venduto, o è di nuovo disponibile.
- togli / rimetti: vuole togliere un lavoro dal sito, o rimetterlo.
- foto_lavoro: vuole cambiare la foto di un lavoro.
- primo_piano: vuole dei lavori in alto, in evidenza, all'inizio, per primi.
- testo_sito: vuole cambiare un testo del sito. "voce" è la chiave, "valore" è il testo NUOVO COMPLETO.
- nascondi / mostra: vuole nascondere o far rivedere una sezione. "voce" è la chiave della sezione.
- nuova_sezione: vuole AGGIUNGERE una sezione, un pezzo di pagina, un avviso o un annuncio che oggi non c'è. "titolo" è un titolo breve, "valore" è il testo.
- elimina_sezione: vuole eliminare per sempre una sezione aggiunta (chiave che comincia con x).
- sposta_sezione: vuole spostare una sezione aggiunta. "voce" è la sezione, "valore" è la chiave della sezione DOPO la quale va messa (lavori, commissione, ordinare, chi).
- colore: vuole cambiare un colore. "voce" è testata (parte alta e fondo), pulsanti (pulsanti, scritte colorate, fascia commissioni) o pagina (sfondo). "valore" è il colore in esadecimale #rrggbb. Se non dice quale parte usa testata. Scegli tra questi quando ci somiglia: ${Object.entries(NOMI).map(([k, v]) => `${k} #${v}`).join(', ')}. Altrimenti scegli una tinta morbida, mai fluorescente.
- categoria_nuova: vuole aggiungere una categoria (gruppo di lavori). "valore" è il nome.
- categoria_rinomina: "voce" è il nome attuale della categoria, "valore" quello nuovo.
- categoria_elimina: "voce" è il nome della categoria.
- foto_ritratto: vuole cambiare la foto della persona nella sezione Chi sono.
- altro: saluti, domande, o cose che non rientrano sopra.

Regole:
- I messaggi possono avere errori, abbreviazioni, parole in dialetto o essere trascritti male da un vocale: capisci il senso.
- Se chiede più cose diverse, rispondi per la PRIMA e metti "altre": true.
- "ids": i numeri dei lavori dell'elenco. Se più lavori possono corrispondere e non è chiaro quale, mettili tutti. Se nessuno corrisponde lascia []. Per primo_piano metti SOLO i lavori nominati, nell'ordine in cui li nomina: non aggiungerne di simili.
- Per testo_sito parti dal testo attuale e cambia solo quello che chiede. Se detta un testo nuovo, usa le sue parole e correggi solo gli errori. Se dice che vuole cambiarlo ma non dice come, lascia "valore" vuoto. Non inventare.
- "Prenotazioni", "ordini su misura" e "commissioni" sono la sezione Su commissione (chiavi com_). "Bio" e "presentazione" sono la chiave chi.
- Se le voci sono un elenco separato da virgole, restituisci l'elenco intero aggiornato.`;
  try {
    const r = await env.AI.run(env.MODELLO_TESTO, { messages: [{ role: 'system', content: sistema }, { role: 'user', content: `LAVORI (numero, titolo, stato):\n${lavori.map(p => `${p.id}. ${p.titolo}${p.stato === 'online' ? '' : ` [${p.stato}]`}`).join('\n')}\n\nSEZIONI (chiave, nome):\nlavori | I lavori\n${sezioni.map(x => `${x.k} | ${x.nome}`).join('\n')}\n\nCATEGORIE: ${cat.map(c => c.n).join(', ')}\nCOLORI DI ADESSO: ${colori}\n\nTESTI DEL SITO (chiave, cos'è, testo attuale):\n${voci.map(v => `${v.k} | ${v.nome} | ${v.v}`).join('\n')}\n\nMESSAGGIO:\n"""${frase}"""` }], max_tokens: 700, temperature: 0 });
    let o = r?.response ?? r?.choices?.[0]?.message?.content;
    if (typeof o === 'string') o = JSON.parse(o.slice(o.indexOf('{'), o.lastIndexOf('}') + 1));
    if (!AZIONI.includes(o?.azione)) return null;
    const noti = new Set(lavori.map(p => p.id));
    let ids = [...new Set((Array.isArray(o.ids) ? o.ids : []).map(Number))].filter(x => noti.has(x));
    // controllo sui numeri: se un lavoro scelto non ha niente in comune con la frase e altri sì, si torna a chiedere
    const inizi = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 3).map(w => w.slice(0, 5));
    const w = new Set(inizi(frase)), simili = lavori.filter(p => inizi(p.titolo).some(x => w.has(x))).map(p => p.id);
    if (simili.length && ids.some(x => !simili.includes(x))) ids = [...new Set([...ids.filter(x => simili.includes(x)), ...simili])];
    return { azione: o.azione, ids, voce: String(o.voce || ''), titolo: typeof o.titolo === 'string' ? o.titolo : '', altre: o.altre === true, valore: typeof o.valore === 'string' ? o.valore : Array.isArray(o.valore) ? o.valore.join(', ') : '' };
  } catch (e) { console.log('AI capire:', e.message); return null; }
}

export async function trascrivi(env, buf) {
  if (!env.AI) return '';
  try {
    const r = await env.AI.run(env.MODELLO_VOCE, { audio: Buffer.from(buf).toString('base64'), language: 'it', initial_prompt: 'Parlo di lavori fatti a mano: borse, pochette, coperte, copertine, scaldacollo, scialli, ghirlande, cuscini, bavaglini, uncinetto, lana, ricami.' });
    return (r?.text || '').trim();
  } catch (e) { console.log('AI voce:', e.message); return ''; }
}
