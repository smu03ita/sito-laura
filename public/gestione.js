{
const $ = i => document.getElementById(i), qui = $('qui');
const el = (t, o = {}, ...f) => { const x = Object.assign(document.createElement(t), o); x.append(...f.filter(y => y !== null && y !== false)); return x; };
const b = (t, su, c = 'b') => el('button', { type: 'button', className: c, textContent: t, onclick: su });
let D = null, filtro = 'online', cerca = '', aperto = null; // aperto: la scheda che si sta scrivendo

let timer;
const avviso = (t, annulla) => {
  clearTimeout(timer);
  $('avviso').replaceChildren(el('span', { textContent: t }), annulla ? b('Annulla', () => { $('avviso').replaceChildren(); annulla(); }, 'l') : '');
  timer = setTimeout(() => $('avviso').replaceChildren(), 6000);
};
async function api(cosa, corpo = {}) {
  let r, o;
  try {
    r = await fetch('/gestione/api/' + cosa, { method: 'POST', body: corpo instanceof Blob ? corpo : JSON.stringify(corpo) });
    o = await r.json();
  } catch { throw new Error('Non c’è connessione. Riprova.'); }
  if (r.status === 401 && D) { D = null; aperto = null; ingresso(); }
  if (!r.ok) throw Object.assign(new Error(o.errore || 'Qualcosa non ha funzionato. Riprova.'), { stato: r.status });
  return o;
}
// Un pulsante che lavora: si blocca, dice cosa fa, e se va male spiega perché.
const lavora = async (bot, dice, fa) => {
  const prima = bot.textContent;
  bot.disabled = true; bot.textContent = dice;
  try { await fa(t => { bot.textContent = t; }); } catch (x) { avviso(x.message); } finally { bot.disabled = false; bot.textContent = prima; }
};
const zitto = () => { clearTimeout(timer); $('avviso').replaceChildren(); };
const mostra = (...f) => { qui.replaceChildren(...f.filter(Boolean)); scrollTo(0, 0); };

/* ---------- entrare ---------- */
// La password resta nel browser: al sito arriva solo una chiave ricavata con molti calcoli, difficile da indovinare.
async function chiave(email, parola) {
  const t = new TextEncoder(), k = await crypto.subtle.importKey('raw', t.encode(parola.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const r = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: t.encode('gestione-sito:' + email.trim().toLowerCase()), iterations: 600000 }, k, 256);
  return [...new Uint8Array(r)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const campo = (id, nome, o = {}, aiuto = '') => el('div', { className: 'campo' }, el('label', { htmlFor: id, textContent: nome }), el(o.righe ? 'textarea' : 'input', { id, ...(o.righe ? { rows: o.righe } : {}), ...o }), aiuto && el('small', { textContent: aiuto }));
const google = (testo, collega) => el('a', { className: 'b o', href: '/gestione/google' + (collega ? '?collega=1' : ''), textContent: testo });

function ingresso(link) {
  $('mio').hidden = true;
  if (link) {
    const vai = b('Entra', () => lavora(vai, 'Un momento…', async () => { await api('link', { t: link }); history.replaceState(null, '', '/gestione'); await inizio(true); }), 'b grande');
    return mostra(el('section', { className: 'stretto' }, el('h1', { textContent: 'Ciao!' }), el('p', { textContent: 'Da qui metti i tuoi lavori sul sito. Premi Entra: questo telefono resterà collegato e non dovrai rifarlo.' }), vai,
      /Android/i.test(navigator.userAgent) ? el('a', { className: 'b o', style: 'margin-top:14px', href: 'creazionimamy://entra?t=' + link, textContent: 'Apri nell’app Creazioni Mamy' }) : null));
  }
  const vai = el('button', { className: 'b grande', textContent: 'Entra' });
  const f = el('form', { onsubmit: ev => { ev.preventDefault(); lavora(vai, 'Un momento…', async () => { const m = $('email').value; await api('entra', { email: m, chiave: await chiave(m, $('parola').value) }); await inizio(); }); } },
    campo('email', 'Email', { type: 'email', required: true, autocomplete: 'username' }), campo('parola', 'Password', { type: 'password', required: true, autocomplete: 'current-password' }), vai);
  mostra(el('section', { className: 'stretto' }, el('h1', { textContent: 'Entra' }), f,
    document.body.dataset.google ? el('div', { className: 'oppure' }, el('p', { textContent: 'oppure' }), google('Entra con Google')) : null,
    el('p', { className: 'piccolo', textContent: 'È la prima volta, o non riesci a entrare? Apri il link personale che ti hanno mandato. Se non funziona più, fattene mandare uno nuovo.' })));
}

/* ---------- elenco ---------- */
const STATI = { online: 'Sul sito', venduto: 'Venduti', tolto: 'Tolti' };
const sta = p => p.stato === 'nascosto' ? 'venduto' : p.stato; // venduto, ma non si vede sul sito
function elenco() {
  aperto = null; $('mio').hidden = false;
  const lista = el('div', { className: 'lista' });
  const riempi = () => {
    const piano = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), w = piano(cerca).split(/\s+/).filter(Boolean);
    const l = D.P.filter(p => sta(p) === filtro && w.every(x => piano(`${p.titolo} ${p.testo} ${p.categoria}`).includes(x)));
    lista.replaceChildren(...l.map(p => el('button', { type: 'button', className: 'riga', onclick: () => scheda(p) }, el('img', { src: p.foto[0], alt: '', loading: 'lazy' }), el('span', {}, el('b', { textContent: p.titolo }), el('small', { textContent: p.categoria + (p.alto ? ' · in primo piano' : p.stato === 'nascosto' ? ' · nascosto dal sito' : '') })), el('i', { textContent: 'Modifica' }))));
    if (!l.length) lista.append(el('p', { className: 'vuoto', textContent: cerca ? 'Non ho trovato niente con queste parole.' : filtro === 'online' ? 'Non c’è ancora nessun lavoro sul sito.' : filtro === 'venduto' ? 'Quando segni un lavoro come venduto lo trovi qui.' : 'I lavori che togli dal sito restano qui, e puoi rimetterli.' }));
  };
  const gruppi = el('div', { className: 'gruppi', role: 'group', ariaLabel: 'Quali lavori' }, ...Object.entries(STATI).map(([k, n]) => { const x = b(`${n} (${D.P.filter(p => sta(p) === k).length})`, () => { filtro = k; elenco(); }, ''); x.setAttribute('aria-pressed', k === filtro); return x; }));
  mostra(el('div', { className: 'testa' }, el('h1', { textContent: `Ciao ${D.io.nome}` }), el('a', { href: '/', target: '_blank', rel: 'noopener', textContent: 'Guarda il sito' })),
    b('+ Aggiungi un lavoro', () => scheda(null), 'b grande'),
    el('h2', { textContent: 'I tuoi lavori' }), gruppi,
    el('input', { type: 'search', placeholder: 'Cerca un lavoro', ariaLabel: 'Cerca un lavoro', value: cerca, oninput: ev => { cerca = ev.target.value; riempi(); } }), lista);
  riempi();
}

/* ---------- scheda ---------- */
// Le foto si rimpiccioliscono qui, prima di caricarle: meno attesa e meno spazio.
async function prepara(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = el('canvas', { width: Math.round(im.naturalWidth * k), height: Math.round(im.naturalHeight * k) }), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
    if (!blob) throw 0;
    return { blob, src: URL.createObjectURL(blob) };
  } catch { throw new Error('Questa foto non si riesce ad aprire. Provane un’altra.'); } finally { URL.revokeObjectURL(url); }
}
const cambiata = () => aperto && JSON.stringify([aperto.titolo, aperto.testo, aperto.categoria, aperto.amb, aperto.foto.map(f => f.src)]) !== aperto.prima;
function scheda(p, storia = true) {
  zitto();
  $('mio').hidden = true;
  const s = aperto = { id: p?.id, titolo: p?.titolo || '', testo: p?.testo || '', categoria: p?.categoria || '', amb: !!p?.amb, foto: (p?.foto || []).map(src => ({ src })) };
  s.prima = JSON.stringify([s.titolo, s.testo, s.categoria, s.amb, s.foto.map(f => f.src)]);
  if (storia) history.pushState({ scheda: 1 }, '');
  const foto = el('div', { className: 'foto' });
  const scegli = el('input', { type: 'file', accept: 'image/*', multiple: true, id: 'file', className: 'via', onchange: async ev => {
    const l = [...ev.target.files]; ev.target.value = '';
    if (s.foto.length + l.length > D.max) avviso(`Al massimo ${D.max} foto: tengo le prime.`);
    for (const f of l.slice(0, D.max - s.foto.length)) try { s.foto.push(await prepara(f)); disegna(); } catch (x) { avviso(x.message); }
  } });
  const disegna = () => foto.replaceChildren(...s.foto.map((f, i) => el('figure', {}, el('img', { src: f.src, alt: `Foto ${i + 1}` }),
    el('figcaption', {}, i ? b('Metti prima', () => { s.foto.unshift(...s.foto.splice(i, 1)); disegna(); }, 'l') : el('span', { textContent: 'Prima foto' }), b('Togli', () => { s.foto.splice(i, 1); disegna(); }, 'l')))),
    s.foto.length < D.max ? el('label', { htmlFor: 'file', className: 'piu' }, el('b', { textContent: '+' }), s.foto.length ? 'Altra foto' : 'Scegli o scatta una foto') : '');
  disegna();
  const nome = campo('titolo', 'Nome', { value: s.titolo, maxLength: 70, placeholder: 'Es. Borsa verde a treccia', oninput: ev => { s.titolo = ev.target.value; } });
  const testo = campo('testo', 'Descrizione', { value: s.testo, righe: 4, maxLength: 700, placeholder: 'Cos’è, di che materiale, quanto è grande', oninput: ev => { s.testo = ev.target.value; } }, 'Il prezzo non va scritto: lo dici tu a chi ti scrive.');
  const gruppo = el('select', { id: 'gruppo', onchange: ev => { s.categoria = ev.target.value; } }, el('option', { value: '', textContent: 'Scegli…' }), ...D.categorie.map(c => el('option', { value: c, textContent: c })));
  gruppo.value = s.categoria;
  const proposta = el('div', { className: 'proposta', hidden: true });
  const aiuta = b('Sistema il testo', () => lavora(aiuta, 'Ci penso…', async () => {
    const r = await api('testo', { titolo: s.titolo, testo: s.testo });
    if (r.titolo === s.titolo && r.testo === s.testo) return avviso('Il testo va già bene così.');
    proposta.hidden = false;
    proposta.replaceChildren(el('small', { textContent: 'Ti propongo così:' }), el('b', { textContent: r.titolo }), el('p', { textContent: r.testo }), r.domanda && el('small', { textContent: r.domanda }),
      el('div', { className: 'due' }, b('Usa questo', () => {
        s.titolo = $('titolo').value = r.titolo; s.testo = $('testo').value = r.testo;
        if (!s.categoria && r.categoria) s.categoria = gruppo.value = r.categoria;
        proposta.hidden = true;
      }), b('Tieni il mio', () => { proposta.hidden = true; }, 'b o')));
  }), 'b o');
  const amb = el('label', { className: 'spunta' }, el('input', { type: 'checkbox', checked: s.amb, onchange: ev => { s.amb = ev.target.checked; } }), 'La foto è ambientata con l’intelligenza artificiale');
  const cambia = async (bot, stato, detto) => lavora(bot, 'Un momento…', async () => {
    const vecchio = p.stato, titolo = p.titolo, manda = async x => { await api('stato', { id: p.id, stato: x }); await ricarica(); };
    await manda(stato); chiudi(); avviso(`“${titolo}” ${detto}.`, () => manda(vecchio).then(elenco, x => avviso(x.message)));
  });
  const azioni = p ? el('section', { className: 'azioni' }, el('h2', { textContent: 'Cos’altro vuoi fare?' }), el('div', { className: 'due' }, ...(p.stato === 'online'
    ? [['Segna come venduto', 'venduto', 'è segnato come venduto'], ['Togli dal sito', 'tolto', 'non è più sul sito']]
    : p.stato === 'venduto' ? [['Nascondi dal sito', 'nascosto', 'resta tra i venduti, ma non si vede più'], ['È di nuovo disponibile', 'online', 'è di nuovo disponibile'], ['Togli dal sito', 'tolto', 'non è più sul sito']]
      : p.stato === 'nascosto' ? [['Mostra tra i venduti', 'venduto', 'si vede di nuovo, con il timbro'], ['È di nuovo disponibile', 'online', 'è di nuovo disponibile'], ['Togli dal sito', 'tolto', 'è tra i tolti']]
        : [['Rimetti sul sito', 'online', 'è di nuovo sul sito']]).map(([t, st, detto]) => { const x = b(t, () => cambia(x, st, detto), 'b o'); return x; }),
    ...(p.stato === 'online' && !p.alto ? [(() => { const x = b('Metti in primo piano', () => lavora(x, 'Un momento…', async () => { await api('alto', { id: p.id }); await ricarica(); chiudi(); avviso(`“${p.titolo}” è tra le foto in alto.`); }), 'b o'); return x; })()] : []))) : null;
  mostra(b('‹ Torna ai lavori', () => history.back(), 'l indietro'), el('h1', { textContent: p ? 'Modifica il lavoro' : 'Un lavoro nuovo' }),
    el('form', { onsubmit: ev => { ev.preventDefault(); anteprima(s); } }, el('h2', { textContent: 'Foto' }), foto, scegli, nome, testo, aiuta, proposta,
      el('div', { className: 'campo' }, el('label', { htmlFor: 'gruppo', textContent: 'Gruppo' }), gruppo), amb,
      el('button', { className: 'b grande', textContent: 'Guarda come viene' })), azioni);
}
function anteprima(s) {
  const manca = !s.foto.length ? 'Manca la foto.' : !s.titolo.trim() ? 'Manca il nome del lavoro.' : !s.testo.trim() ? 'Manca la descrizione.' : !s.categoria ? 'Scegli il gruppo.' : '';
  if (manca) return avviso(manca);
  zitto();
  const d = el('dialog', { ariaLabel: 'Anteprima', onclose: () => d.remove() });
  const vai = b(s.id ? 'Salva' : 'Pubblica', () => lavora(vai, 'Un momento…', async dico => {
    const nuove = s.foto.filter(f => f.blob && !f.via);
    for (const [i, f] of nuove.entries()) { dico(nuove.length > 1 ? `Carico la foto ${i + 1} di ${nuove.length}…` : 'Carico la foto…'); f.via = (await api('foto', f.blob)).foto; }
    const r = await api('salva', { id: s.id, titolo: s.titolo, testo: s.testo, categoria: s.categoria, amb: s.amb, foto: s.foto.map(f => f.via || f.src) });
    await ricarica(); d.close(); if (!s.id) filtro = 'online'; chiudi();
    avviso((s.id ? 'Salvato!' : 'Fatto, è sul sito!') + (r.prezzo ? ' Ho tolto il prezzo: lo dici tu a chi ti scrive.' : ''));
  }), 'b grande');
  d.append(el('img', { src: s.foto[0].src, alt: '' }), el('div', {}, s.amb && el('small', { textContent: 'Prodotto vero, ambientato con l’intelligenza artificiale.' }), el('h2', { textContent: s.titolo }), el('p', { textContent: s.testo }), el('small', { textContent: `${s.categoria} · ${s.foto.length} foto` }), vai, b('Torna a modificare', () => d.close(), 'l')));
  document.body.append(d); d.showModal();
}
// Dopo aver salvato si torna all'elenco senza chiedere niente.
const chiudi = () => { if (aperto) aperto.prima = null; aperto = null; if (history.state?.scheda) history.back(); else elenco(); };
addEventListener('popstate', () => {
  if (!D) return;
  if (cambiata() && !confirm('Vuoi uscire senza salvare?')) return history.pushState({ scheda: 1 }, '');
  elenco();
});
addEventListener('beforeunload', ev => { if (cambiata()) ev.preventDefault(); });

/* ---------- il mio accesso ---------- */
function accesso() {
  zitto();
  $('mio').hidden = true; history.pushState({ scheda: 1 }, '');
  const vai = el('button', { className: 'b', textContent: D.io.email ? 'Cambia' : 'Salva' });
  const f = el('form', { onsubmit: ev => { ev.preventDefault(); const m = $('email').value, w = $('parola').value; if (w.length < 10) return avviso('La password deve avere almeno 10 caratteri.');
    lavora(vai, 'Un momento…', async () => { await api('account', { email: m, chiave: await chiave(m, w) }); await ricarica(); history.back(); avviso('Fatto! Ora puoi entrare anche con email e password.'); }); } },
    campo('email', 'Email', { type: 'email', required: true, autocomplete: 'username', value: D.io.email }), campo('parola', D.io.email ? 'Password nuova' : 'Password', { type: 'password', required: true, minLength: 10, autocomplete: 'new-password' }, 'Almeno 10 caratteri: vanno bene anche tre o quattro parole.'), vai);
  const esci = (t, tutti) => { const x = b(t, () => lavora(x, 'Un momento…', async () => { await api('esci', { tutti }); D = null; history.replaceState(null, '', '/gestione'); ingresso(); }), 'b o'); return x; };
  const via = b('Scollega Google', () => lavora(via, 'Un momento…', async () => { await api('scollega'); await ricarica(); history.back(); avviso('Google è scollegato.'); }), 'b o');
  mostra(b('‹ Torna ai lavori', () => history.back(), 'l indietro'), el('h1', { textContent: 'Il mio accesso' }),
    el('p', { textContent: 'Questo dispositivo resta collegato. Qui scegli come entrare anche da un altro.' }),
    el('h2', { textContent: 'Email e password' }), f,
    ...(D.conGoogle ? [el('h2', { textContent: 'Google' }), el('p', { textContent: D.io.google ? `Collegato: ${D.io.google}` : 'Collega il tuo account Google per entrare senza password.' }), D.io.google ? via : google('Collega Google', true)] : []),
    el('h2', { textContent: 'Uscire' }), el('div', { className: 'due' }, esci('Esci da qui'), esci('Esci da tutti i dispositivi', true)));
}
$('mio').onclick = accesso;

/* ---------- partenza ---------- */
const ricarica = async () => { D = await api('dati'); };
const GOOGLE = { no: 'L’accesso con Google non è riuscito. Riprova.', ignoto: 'Questo account Google non è collegato. Entra prima con il tuo link, poi collegalo da “Il mio accesso”.', altro: 'Questo account Google è già collegato a un’altra persona.', ok: 'Google è collegato.' };
async function inizio(prima) {
  try { await ricarica(); } catch (x) { if (x.stato === 401) return ingresso(); return mostra(el('p', { textContent: x.message }), b('Riprova', () => inizio())); }
  elenco();
  if (prima && !D.io.email) avviso('Sei dentro! In alto a destra puoi scegliere come entrare da altri dispositivi.');
}
const h = location.hash, link = h.match(/^#entra=([0-9a-f]{64})$/)?.[1], g = h.match(/^#google=(\w+)$/)?.[1];
if (link) ingresso(link); else inizio().then(() => { if (GOOGLE[g]) { history.replaceState(null, '', '/gestione'); avviso(GOOGLE[g]); } });
}
