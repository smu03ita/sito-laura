// Statistiche anonime: solo totali per giorno. Niente cookie, indirizzi IP o dati di chi visita.
import { fai, tutti } from './dati.js';

const VALIDI = /^(?:visita|telefono|computer|da:(?:diretto|google|facebook|instagram|whatsapp|altro)|apre:\d{1,7}|scrive:(?:\d{1,7}|commissione|chi)|va:(?:lavori|commissione|ordinare|chi|x[a-z0-9]{1,12}))$/;
const giorno = (fa = 0) => new Date(Date.now() - fa * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });

export async function conta(req, env, u) {
  if (req.headers.get('origin') !== u.origin) return new Response(null, { status: 403 });
  const t = await req.text();
  if (t.length > 500) return new Response(null, { status: 413 });
  let l; try { l = JSON.parse(t); } catch { l = null; }
  if (!Array.isArray(l)) return new Response(null, { status: 400 });
  const buoni = l.slice(0, 5).flatMap(x => typeof x === 'number' ? (x >= 1 && x <= 600 ? [['tempo', Math.round(x)]] : []) : typeof x === 'string' && VALIDI.test(x) ? [[x, 1]] : []);
  if (buoni.length) await env.DB.batch(buoni.map(([c, n]) => env.DB.prepare(`INSERT INTO conteggi VALUES(?,?,?) ON CONFLICT(giorno,cosa) DO UPDATE SET n=n+excluded.n`).bind(giorno(), c, n)));
  return new Response(null, { status: 204 });
}

export const pulisciConteggi = env => fai(env, `DELETE FROM conteggi WHERE giorno<?`, giorno(400));

const durata = s => (s < 60 ? `${s} secondi` : `${Math.floor(s / 60)} min${s % 60 ? ` e ${s % 60} s` : ''}`);
export async function statistiche(env) {
  const da = giorno(29), sette = giorno(6), oggi = giorno();
  const r = await tutti(env, `SELECT cosa, SUM(n) n, SUM(CASE WHEN giorno>=? THEN n ELSE 0 END) s, SUM(CASE WHEN giorno=? THEN n ELSE 0 END) o FROM conteggi WHERE giorno>=? GROUP BY cosa ORDER BY n DESC`, sette, oggi, da);
  const v = Object.fromEntries(r.map(x => [x.cosa, x])), visite = v.visita?.n || 0;
  if (!visite) return 'Non ci sono ancora visite da contare. Riprova quando qualcuno avrà aperto il sito.';
  const nomi = Object.fromEntries((await tutti(env, `SELECT id,titolo FROM prodotti`)).map(p => [p.id, p.titolo]));
  const di = k => r.filter(x => x.cosa.startsWith(k)).map(x => [x.cosa.slice(k.length), x.n]);
  const lavori = l => l.map(([i, n]) => `• ${nomi[i] || (i === 'commissione' ? 'Su commissione' : i === 'chi' ? 'Chi sono' : 'Un lavoro tolto')}: ${n}`).join('\n');
  const scrive = di('scrive:'), apre = di('apre:'), DA = { diretto: 'link diretto', google: 'Google', facebook: 'Facebook', instagram: 'Instagram', whatsapp: 'WhatsApp', altro: 'altri siti' };
  return [
    `Visite\nOggi: ${v.visita.o}\nUltimi 7 giorni: ${v.visita.s}\nUltimi 30 giorni: ${visite}`,
    `Negli ultimi 30 giorni\nTempo medio: ${durata(Math.round((v.tempo?.n || 0) / visite))}\nDal telefono: ${Math.round((v.telefono?.n || 0) / visite * 100)}%\nArrivano da: ${di('da:').map(([k, n]) => `${DA[k]} ${n}`).join(', ')}`,
    apre.length ? `Lavori più aperti\n${lavori(apre.slice(0, 5))}` : 'Nessuno ha ancora aperto un lavoro.',
    scrive.length ? `Hanno premuto il pulsante per scrivere: ${scrive.reduce((a, x) => a + x[1], 0)}\n${lavori(scrive.slice(0, 5))}` : 'Nessuno ha ancora premuto il pulsante per scrivere.',
  ].join('\n\n');
}
