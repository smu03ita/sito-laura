{
const $ = i => document.getElementById(i), { P, C } = JSON.parse($('dati').textContent);
const el = (t, o = {}, ...f) => { const x = Object.assign(document.createElement(t), o); x.append(...f); return x; };

// Per ogni persona il primo contatto impostato è il pulsante grande, gli altri sono collegamenti sotto.
const MODI = {
  whatsapp: ['WhatsApp', (v, t) => `https://wa.me/${v}?text=${encodeURIComponent(t)}`],
  telegram: ['Telegram', (v, t) => `https://t.me/${v}?text=${encodeURIComponent(t)}`],
  email: ['email', (v, t) => `mailto:${v}?subject=${encodeURIComponent('Dal sito')}&body=${encodeURIComponent(t)}`],
};
const PERSONE = C.map(c => ({ nome: c.nome, vie: Object.keys(MODI).filter(k => c[k]).map(k => [k, c[k]]) })).filter(c => c.vie.length);
const contatti = (dove, testo, frase) => {
  const link = ([k, v], o) => el('a', { href: MODI[k][1](v, testo), target: k === 'email' ? '' : '_blank', rel: 'noopener', ...o });
  const piu = PERSONE.length > 1;
  dove.replaceChildren(...PERSONE.map(({ nome, vie }, i) => {
    const k = vie[0][0], via = k === 'email' ? 'con una email' : `su ${MODI[k][0]}`;
    const r = el('div', { className: 'chi' }, link(vie[0], { className: i ? 'b o' : 'b', textContent: piu ? `Scrivi a ${nome} ${via}` : frase || (k === 'email' ? 'Scrivimi una email' : `Scrivimi ${via}`) }));
    if (vie[1]) r.append(el('div', { className: 'altri' }, 'Oppure: ', ...vie.slice(1).map(v => link(v, { textContent: v[0] === 'email' ? 'Email' : MODI[v[0]][0] }))));
    return r;
  }));
  if (!PERSONE.length) dove.append(el('p', { textContent: 'I contatti arrivano presto.' }));
};
const scelte = (dove, voci, ora, su) => {
  dove.replaceChildren(...voci.map(v => { const b = el('button', { textContent: v, onclick: () => { su(v); [...dove.children].find(x => x.textContent === v)?.focus(); } }); b.setAttribute('aria-pressed', v === ora); return b; }));
};

let cat = 'Tutti';
// "Scialli" trova "scialle", "perche" trova "perché": via accenti e vocale finale.
const piano = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const parole = s => piano(s).split(/[^a-z0-9]+/).filter(Boolean);
const trova = (p, gruppo) => {
  const dove = parole(`${p.n} ${p.d} ${gruppo ? p.c : ''}`);
  return parole($('q')?.value || '').every(w => { const r = w.length > 3 ? w.replace(/[aeiou]$/, '') : w; return dove.some(d => d.startsWith(r)); });
};
const griglia = () => {
  scelte($('f'), ['Tutti', ...new Set(P.map(p => p.c))], cat, v => { cat = v; griglia(); });
  const cerca = gruppo => P.filter(p => (cat === 'Tutti' || p.c === cat) && trova(p, gruppo));
  let visti = cerca(false);
  if (!visti.length) visti = cerca(true); // solo se serve guarda anche il nome del gruppo
  $('vuoto').replaceChildren(...(visti.length ? [] : ['Non ho trovato niente. Prova con un’altra parola, oppure ', el('a', { href: '#commissione', textContent: 'chiedimelo su commissione' }), '.']));
  $('g').replaceChildren(...visti.map((p, i) => {
    const s = el('span', { className: 'i' }, el('img', { src: p.f[0], alt: '', loading: i > 5 ? 'lazy' : 'eager' }));
    if (p.venduto) s.append(el('span', { className: 't', textContent: 'Venduto' }));
    return el('button', { className: 'c', onclick: () => apri(p) }, s, el('h3', { textContent: p.n }), el('small', { textContent: p.venduto ? 'Chiedimene uno simile' : 'Chiedi il prezzo' }));
  }));
};
const apri = p => {
  $('di').replaceChildren(...p.f.map((f, i) => el('img', { src: f, alt: i ? `${p.n}, foto ${i + 1}` : p.n })));
  $('dt').textContent = p.n; $('dd').textContent = p.d; $('dn').hidden = !p.amb;
  $('dp').hidden = p.f.length < 2; $('dp').textContent = `${p.f.length} foto: scorri di lato per vederle tutte.`;
  contatti($('dw'), p.venduto ? `Ciao! Ho visto sul sito "${p.n}". So che è venduto: puoi farne uno simile?` : `Ciao! Ho visto sul sito "${p.n}" e mi interessa. È disponibile? Quanto costa?`, p.venduto && 'Ne vuoi uno simile?');
  if (!$('d').open) $('d').showModal();
  $('di').scrollLeft = 0; history.replaceState(null, '', '#p' + p.id);
};
$('x').onclick = () => $('d').close();
$('d').onclick = e => { if (e.target === $('d')) $('d').close(); };
$('d').onclose = () => history.replaceState(null, '', location.pathname);

const K = { 'Una borsa': 'una borsa', 'Uno scaldacollo': 'uno scaldacollo', 'Uno scialle': 'uno scialle', 'Un bavaglino': 'un bavaglino', 'Una tovaglietta': 'una tovaglietta', Altro: '' };
let k = 'Una borsa';
const commissione = () => {
  scelte($('k'), Object.keys(K), k, v => { k = v; commissione(); });
  contatti($('kc'), `Ciao! Vorrei ordinare ${K[k] || 'un lavoro'} su commissione.\n${K[k] ? '' : 'Cosa: \n'}Colori: \nMisure: \nPer quando: `);
};
if (P.length) { griglia(); $('q').oninput = () => { if ($('q').value) cat = 'Tutti'; griglia(); }; }
commissione();
contatti($('ciao'), 'Ciao! Ho visto il tuo sito e vorrei chiederti una cosa.');
const daLink = () => { const p = P.find(p => '#p' + p.id === location.hash); if (p) apri(p); };
addEventListener('hashchange', daLink); daLink();
}
