// Tutti i testi del sito che si possono cambiare dal bot.
import { leggi, scrivi } from './dati.js';

// chiave: [sezione, nome che si legge nel bot, testo di partenza, lunghezza massima]
export const TESTI = {
  nome: ['inizio', 'Nome del sito', 'Creazioni Mamy', 40],
  titolo: ['inizio', 'Titolo grande', 'Fatto a mano con amore, una creazione alla volta', 90],
  frase: ['inizio', 'Frase sotto il titolo', 'Guarda i lavori e, se uno ti piace, scrivimi. Ti rispondo io.', 200],
  lavori: ['inizio', 'Titolo “I lavori”', 'I lavori', 40],
  com_menu: ['commissione', 'Nome nel menu', 'Su commissione', 24],
  com_bottone: ['commissione', 'Pulsante in alto', 'Ordina su commissione', 30],
  com_titolo: ['commissione', 'Titolo', 'Vuoi qualcosa in particolare?', 80],
  com_testo: ['commissione', 'Testo', 'Dimmi cosa ti piacerebbe, in che colori e per quando ti serve. Ti rispondo se riesco a farlo e in quanto tempo.', 500],
  com_domanda: ['commissione', 'Domanda', 'Cosa ti piacerebbe?', 60],
  com_voci: ['commissione', 'Voci da scegliere', 'Una borsa, Uno scaldacollo, Uno scialle, Una coperta, Una ghirlanda, Un cuscino, Un bavaglino, Una tovaglietta', 400],
  com_dati: ['commissione', 'Dati da chiedere', 'Colori, Misure, Per quando', 200],
  ord_titolo: ['ordinare', 'Titolo', 'Come ordinare', 40],
  p1_titolo: ['ordinare', 'Passo 1, titolo', 'Scegli', 40],
  p1_testo: ['ordinare', 'Passo 1, testo', 'Apri il lavoro che ti piace e guarda le foto da vicino.', 300],
  p2_titolo: ['ordinare', 'Passo 2, titolo', 'Scrivi', 40],
  p2_testo: ['ordinare', 'Passo 2, testo', 'Il pulsante prepara già il messaggio. Chiedimi se è disponibile, le misure o altri colori.', 300],
  p3_titolo: ['ordinare', 'Passo 3, titolo', 'Ci accordiamo', 40],
  p3_testo: ['ordinare', 'Passo 3, testo', 'Decidiamo insieme come fartelo avere. Se un pezzo non c’è più, chiedimi se posso farne uno simile.', 300],
  chi_titolo: ['chi', 'Titolo', 'Chi sono', 40],
  chi_nome: ['chi', 'Nome della persona', 'Laura Fusta', 60],
  chi: ['chi', 'Testo di presentazione', 'Hai una domanda o un’idea? Mandami un messaggio.', 900],
  msg_lavoro: ['messaggi', 'Da un lavoro', 'Ciao! Ho visto sul sito "{lavoro}" e mi interessa. È disponibile? Vorrei qualche informazione.', 300],
  msg_venduto: ['messaggi', 'Da un lavoro venduto', 'Ciao! Ho visto sul sito "{lavoro}". So che è venduto: puoi farne uno simile?', 300],
  msg_ciao: ['messaggi', 'Dalla sezione Chi sono', 'Ciao! Ho visto il tuo sito e vorrei chiederti una cosa.', 300],
};
export const SEZIONI = { inizio: 'Inizio pagina', commissione: 'Su commissione', ordinare: 'Come ordinare', chi: 'Chi sono', messaggi: 'Messaggi già pronti' };
export const NASCONDIBILI = ['commissione', 'ordinare', 'chi'];

// Sezioni aggiunte dal bot: [{id, titolo, testo, foto, dopo}]
export const MAX_SEZIONI = 4;
export const extra = async env => JSON.parse(await leggi(env, 'sezioni') || '[]');
export const salvaExtra = (env, l) => scrivi(env, 'sezioni', JSON.stringify(l));

// Tutto quello che si può cambiare adesso: i testi fissi più quelli delle sezioni aggiunte.
export async function registro(env) {
  const x = await extra(env), R = { ...TESTI }, S = { ...SEZIONI };
  for (const s of x) { S[s.id] = s.titolo; R[s.id + '_titolo'] = [s.id, 'Titolo', '', 50]; R[s.id + '_testo'] = [s.id, 'Testo', '', 1200]; }
  return { R, S, extra: x, nascondibili: [...NASCONDIBILI, ...x.map(s => s.id)] };
}
export async function testi(env) {
  const s = JSON.parse(await leggi(env, 'testi') || '{}');
  // nome e chi sono avevano già una riga tutta loro
  for (const k of ['nome', 'chi']) s[k] ??= (await leggi(env, k)) || undefined;
  const T = Object.fromEntries(Object.entries(TESTI).map(([k, v]) => [k, s[k] || v[2]]));
  for (const x of await extra(env)) { T[x.id + '_titolo'] = x.titolo; T[x.id + '_testo'] = x.testo; }
  return T;
}
export function pulisci(k, v, max) {
  v = v.trim().replace(/^[“"«]([\s\S]*)[”"»]$/, '$1').trim().slice(0, max);
  if (/^msg_(lavoro|venduto)$/.test(k) && v && !v.includes('{lavoro}')) v += ' ("{lavoro}")'; // senza, non si saprebbe di quale lavoro si parla
  return v;
}
export async function salvaTesto(env, k, v) {
  const m = k.match(/^(x\d+)_(titolo|testo)$/);
  if (m) { const l = await extra(env), s = l.find(x => x.id === m[1]); if (s) { s[m[2]] = v; await salvaExtra(env, l); } return; }
  const s = JSON.parse(await leggi(env, 'testi') || '{}');
  s[k] = v;
  await scrivi(env, 'testi', JSON.stringify(s));
}
export const nascoste = async env => JSON.parse(await leggi(env, 'nascoste') || '[]');
