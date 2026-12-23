{
const $ = i => document.getElementById(i), { P, C, T, V } = JSON.parse($('dati').textContent);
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
  const scorso = dove.scrollLeft; // sul telefono scorrono di lato: dopo un tocco restano dov'erano
  dove.replaceChildren(...voci.map(v => { const b = el('button', { textContent: v, onclick: () => { su(v); [...dove.children].find(x => x.textContent === v)?.focus({ preventScroll: true }); } }); b.setAttribute('aria-pressed', v === ora); return b; }));
  dove.scrollLeft = scorso;
};

// Statistiche anonime: solo totali, senza cookie. Se non funzionano, il sito va avanti lo stesso.
const conta = (...v) => { try { navigator.sendBeacon('/conta', JSON.stringify(v)); } catch {} };
{
  let da = ''; try { da = document.referrer ? new URL(document.referrer).hostname : ''; } catch {}
  const fonte = !da || da === location.hostname ? 'diretto' : ['google', 'facebook', 'instagram', 'whatsapp'].find(x => da.includes(x)) || 'altro';
  conta('visita', innerWidth < 700 ? 'telefono' : 'computer', 'da:' + fonte);
  let inizio = document.hidden ? 0 : Date.now();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { inizio = Date.now(); return; }
    const s = Math.min(600, Math.round((Date.now() - inizio) / 1000));
    if (inizio && s) conta(s);
    inizio = 0;
  });
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href]'); if (!a) return;
    const h = a.getAttribute('href');
    if (h.startsWith('#')) return void conta('va:' + h.slice(1));
    const dove = a.closest('#dw') ? aperto : a.closest('#kc') ? 'commissione' : a.closest('#ciao') ? 'chi' : '';
    if (dove) conta('scrive:' + dove);
  });
}

let cat = 'Tutti', pag = 1;
const PER_PAGINA = 20;
// "Scialli" trova "scialle", "perche" trova "perché": via accenti e vocale finale.
const piano = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const parole = s => piano(s).split(/[^a-z0-9]+/).filter(Boolean);
const trova = (p, gruppo) => {
  const dove = parole(`${p.n} ${p.d} ${gruppo ? p.c : ''}`);
  return parole($('q')?.value || '').every(w => { const r = w.length > 3 ? w.replace(/[aeiou]$/, '') : w; return dove.some(d => d.startsWith(r)); });
};
// I venduti: al massimo V in ogni pagina, in mezzo ai disponibili; gli altri tutti in fondo, come storico.
const ordina = l => {
  const liberi = l.filter(p => !p.venduto), venduti = l.filter(p => p.venduto), r = [];
  while (liberi.length) {
    const v = venduti.splice(0, V), fetta = liberi.splice(0, PER_PAGINA - v.length), n = fetta.length + v.length;
    v.forEach((p, i) => fetta.splice(Math.floor((i + 1) * n / (v.length + 1)), 0, p));
    r.push(...fetta);
  }
  return [...r, ...venduti];
};
const griglia = () => {
  scelte($('f'), ['Tutti', ...[...new Set(P.map(p => p.c))].sort((a, b) => (a === 'Altro') - (b === 'Altro'))], cat, v => { cat = v; pag = 1; griglia(); });
  const cerca = gruppo => P.filter(p => (cat === 'Tutti' || p.c === cat) && trova(p, gruppo));
  let visti = cerca(false);
  if (!visti.length) visti = cerca(true); // solo se serve guarda anche il nome del gruppo
  $('vuoto').replaceChildren(...(visti.length ? [] : T.commissione ? ['Non ho trovato niente. Prova con un’altra parola, oppure ', el('a', { href: '#commissione', textContent: 'chiedimelo su commissione' }), '.'] : ['Non ho trovato niente. Prova con un’altra parola.']));
  visti = ordina(visti);
  const tot = Math.ceil(visti.length / PER_PAGINA);
  pag = Math.min(pag, Math.max(tot, 1));
  // Cambiando pagina si riparte subito dall'alto. Senza scorrimento lento: sul telefono si interrompe mentre arrivano le foto nuove.
  const vai = n => {
    pag = n; griglia();
    const t = $('lavori').querySelector('h2'), su = () => $('lavori').scrollIntoView({ behavior: 'instant' });
    t.tabIndex = -1; t.focus({ preventScroll: true }); su(); requestAnimationFrame(su);
  };
  const passo = (t, n, nome) => el('button', { textContent: t, disabled: n < 1 || n > tot, onclick: () => vai(n), ariaLabel: nome });
  $('pag').replaceChildren(...(tot < 2 ? [] : [passo('‹', pag - 1, 'Pagina precedente'), ...Array.from({ length: tot }, (_, i) => i + 1).filter(n => tot < 8 || n === 1 || n === tot || Math.abs(n - pag) < 2).flatMap((n, i, l) => {
    const b = passo(String(n), n, `Pagina ${n}`); if (n === pag) b.setAttribute('aria-current', 'page');
    return i && n - l[i - 1] > 1 ? [el('span', { textContent: '…' }), b] : [b];
  }), passo('›', pag + 1, 'Pagina successiva')]));
  let timbri = 0; // a destra e a sinistra a turno, con un'inclinazione che dipende dal lavoro
  $('g').replaceChildren(...visti.slice((pag - 1) * PER_PAGINA, pag * PER_PAGINA).map((p, i) => {
    const s = el('span', { className: 'i' }, el('img', { src: p.f[0], alt: '', loading: i > 5 ? 'lazy' : 'eager' }));
    if (p.venduto) s.append(el('span', { className: `t ${timbri++ % 2 ? 'sx' : 'dx'} g${p.id % 4}`, textContent: 'Venduto' }));
    return el('button', { className: 'c', onclick: () => apri(p) }, s, el('h3', { textContent: p.n }), el('small', { textContent: p.venduto ? 'Chiedimene uno simile' : 'Chiedi informazioni' }));
  }));
};
let aperto = 0;
const apri = p => {
  aperto = p.id; conta('apre:' + p.id);
  $('di').replaceChildren(...p.f.map((f, i) => el('img', { src: f, alt: i ? `${p.n}, foto ${i + 1}` : p.n })));
  $('dt').textContent = p.n; $('dd').textContent = p.d; $('dn').hidden = !p.amb;
  $('dp').hidden = p.f.length < 2; $('dp').textContent = `${p.f.length} foto: scorri di lato per vederle tutte.`;
  contatti($('dw'), (p.venduto ? T.venduto : T.lavoro).replaceAll('{lavoro}', () => p.n), p.venduto && 'Ne vuoi uno simile?');
  if (!$('d').open) $('d').showModal();
  $('di').scrollLeft = 0; history.replaceState(null, '', '#p' + p.id);
};
$('x').onclick = () => $('d').close();
$('d').onclick = e => { if (e.target === $('d')) $('d').close(); };
$('d').onclose = () => history.replaceState(null, '', location.pathname);

const VOCI = [...T.voci, 'Altro'];
let k = VOCI[0];
const commissione = () => {
  scelte($('k'), VOCI, k, v => { k = v; commissione(); });
  const altro = k === 'Altro';
  contatti($('kc'), `Ciao! Vorrei ordinare ${altro ? 'un lavoro' : k[0].toLowerCase() + k.slice(1)} su commissione.\n${[...(altro ? ['Cosa'] : []), ...T.dati].map(d => d + ': ').join('\n')}`);
};
// Foto in alto: calcola le misure perché le tre stiano insieme intere, qualunque forma abbiano.
const alto = document.querySelector('.pics:not(.una):not(.vuoto)');
if (alto) {
  const foto = [...alto.querySelectorAll('img')], spazio = 12;
  const misura = () => {
    if (!foto.every(f => f.naturalWidth)) return;
    const [r1, r2, r3] = foto.map(f => f.naturalWidth / f.naturalHeight), k = 1 / (1 / r2 + 1 / r3);
    const h = Math.min(560, (alto.clientWidth - spazio + spazio * k) / (r1 + k)), destra = (h - spazio) * k;
    alto.style.height = `${h}px`;
    alto.style.gridTemplateColumns = `${r1 * h}px ${destra}px`;
    alto.style.justifyContent = 'center';
    alto.querySelector('div').style.gridTemplateRows = `${destra / r2}px ${destra / r3}px`;
  };
  foto.forEach(f => { f.onload = misura; });
  new ResizeObserver(misura).observe(alto);
}
if (P.length) { griglia(); $('q').oninput = () => { if ($('q').value) cat = 'Tutti'; pag = 1; griglia(); }; }
if ($('k')) commissione();
// Le foto che si caricano durante lo scorrimento allungano la pagina: finché succede, si resta sulla sezione scelta.
let meta = null, fine = 0;
const lascia = () => { meta = null; };
document.addEventListener('click', e => { const h = e.target.closest?.('a[href^="#"]')?.getAttribute('href'); if (h?.length > 1) { meta = document.getElementById(h.slice(1)); fine = Date.now() + 4000; } });
for (const t of ['wheel', 'touchmove', 'keydown']) addEventListener(t, lascia, { passive: true });
new ResizeObserver(() => { if (meta && Date.now() < fine) meta.scrollIntoView({ behavior: 'smooth' }); }).observe($('g'));
// Telefono: le voci sono sempre in vista in alto; scorrendo resta un tasto Menu che apre lo stesso elenco.
$('elenco').append(...[...$('voci').children].map(a => a.cloneNode(true)));
const menu = su => { $('elenco').classList.toggle('su', su); $('m').setAttribute('aria-expanded', su); $('m').textContent = su ? 'Chiudi' : 'Menu'; };
$('m').onclick = () => menu(!$('elenco').classList.contains('su'));
document.addEventListener('click', e => { if (e.target !== $('m')) menu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('elenco').classList.contains('su')) { menu(false); $('m').focus(); } });
new IntersectionObserver(([v]) => { $('fisso').hidden = v.isIntersecting; if (v.isIntersecting) menu(false); }).observe($('voci'));
if ($('ciao')) contatti($('ciao'), T.ciao);
const daLink = () => { const p = P.find(p => '#p' + p.id === location.hash); if (p) apri(p); };
addEventListener('hashchange', daLink); daLink();
}
