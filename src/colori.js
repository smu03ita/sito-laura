// I tre colori del sito che si cambiano dal bot. I testi sopra restano sempre leggibili.
export const PARTI = { testata: ['Testata e fondo pagina', 'f2bd2c'], pulsanti: ['Pulsanti e commissioni', 'b01e4e'], pagina: ['Sfondo della pagina', 'ffffff'] };
export const NOMI = { Senape: 'f2bd2c', Lampone: 'b01e4e', 'Verde salvia': 'a9bd9b', 'Verde bosco': '2f5d46', Celeste: 'a8d0e6', 'Blu notte': '22355b', Rosa: 'f3b6c6', Lilla: 'c9b3e0', Terracotta: 'b4532f' };
const rgb = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = c => c.map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
const luce = h => { const [r, g, b] = rgb(h).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
export const contrasto = (a, b) => { const [x, y] = [luce(a), luce(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const verso = (h, meta, basta) => { for (let i = 0; i < 40 && !basta(h); i++) h = hex(rgb(h).map((x, k) => x + (rgb(meta)[k] - x) * .08)); return h; };
const SCURO = '2a1219';
export const valido = h => /^[0-9a-f]{6}$/i.test(h || '');
// Un colore troppo chiaro per i pulsanti si scurisce, uno troppo scuro per lo sfondo si schiarisce.
export function adatta(parte, h) {
  h = h.toLowerCase();
  if (parte === 'pulsanti') return verso(h, '000000', x => contrasto(x, 'ffffff') >= 5);
  if (parte === 'pagina') return verso(h, 'ffffff', x => contrasto(x, SCURO) >= 13);
  return h;
}
export const completi = c => Object.fromEntries(Object.entries(PARTI).map(([k, v]) => [k, adatta(k, valido(c?.[k]) ? c[k] : v[1])]));
export function css(t, p, s) {
  const c = completi({ testata: t, pulsanti: p, pagina: s });
  // di notte la testata si scurisce, così il testo chiaro si legge
  const notte = c.testata === PARTI.testata[1] ? '7a5406' : verso(c.testata, '000000', x => contrasto(x, 'fbeef0') >= 6);
  // seconda parola del logo: il colore dei pulsanti se si legge sulla testata, se no quello del testo
  const logo = contrasto(c.testata, c.pulsanti) >= 2.8 ? '#' + c.pulsanti : 'var(--su-field)', logoNotte = contrasto(notte, PARTI.testata[1]) >= 3 ? '#' + PARTI.testata[1] : 'var(--su-field)';
  return `:root{--logo:light-dark(${logo},${logoNotte});--field:light-dark(#${c.testata},#${notte});--su-field:light-dark(#${contrasto(c.testata, SCURO) >= 4.5 ? SCURO : 'ffffff'},#fbeef0);--rose:#${c.pulsanti};--bg:light-dark(#${c.pagina},#1d1417)}`;
}
export function daTesto(s) {
  s = (s || '').trim().replace(/^#/, '');
  if (valido(s)) return s.toLowerCase();
  const n = Object.keys(NOMI).find(k => k.toLowerCase() === s.toLowerCase());
  return n ? NOMI[n] : null;
}
