// La pagina del sito, scritta dal server con i dati aggiornati.
const e = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export function pagina(i, prodotti, base, contatti, primi) {
  const P = prodotti.map(p => ({ id: p.id, n: p.titolo, d: p.testo, c: p.categoria, f: JSON.parse(p.foto), amb: p.amb, venduto: p.stato === 'venduto' }));
  const vetrina = [...primi.map(id => P.find(p => p.id === id)), ...P.filter(p => p.venduto)].slice(0, 3);
  const dati = JSON.stringify({ P, C: contatti.map(({ nome, whatsapp, telegram, email }) => ({ nome, whatsapp, telegram, email })) }).replace(/</g, '\\u003c');
  const img = p => `<img src="${e(p.f[0])}" alt="${e(p.n)}">`;
  const frase = 'Guarda i lavori e, se uno ti piace, scrivimi. Ti rispondo io.';
  return `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(i.nome)}</title><meta name="description" content="${e(frase)}">${i.prova ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:title" content="${e(i.nome)}"><meta property="og:description" content="${e(frase)}"><meta property="og:url" content="${e(base)}">${vetrina[0] ? `<meta property="og:image" content="${e(base + vetrina[0].f[0])}">` : ''}
<link rel="icon" href="/icona.svg"><link rel="stylesheet" href="/sito.css"></head><body>
<header class="top"><div class="w">
<nav aria-label="Principale"><b>${e(i.nome)}</b><a href="#lavori">I lavori</a><a href="#commissione">Su commissione</a><a href="#ordinare">Come ordinare</a><a href="#chi">${i.chi ? 'Chi sono' : 'Contatti'}</a></nav>
<div class="hero"${vetrina.length ? '' : ' id="solo"'}><div><h1>Fatto a mano con amore, una creazione alla volta</h1><p>${e(frase)}</p>
<div class="bs"><a class="b" href="#lavori">Guarda i lavori</a><a class="b o" href="#commissione">Ordina su commissione</a></div></div>
<div class="pics${vetrina.length ? vetrina.length < 3 ? ' una' : '' : ' vuoto'}">${vetrina.length < 3 ? vetrina.slice(0, 1).map(img).join('') : `${img(vetrina[0])}<div>${img(vetrina[1])}${img(vetrina[2])}</div>`}</div></div>
</div></header><i class="lace" aria-hidden="true"></i>
<main><section id="lavori" class="w"><div class="testa"><h2>I lavori</h2>${P.length ? '<input id="q" type="search" placeholder="Cerca: borsa, lana, rosa…" aria-label="Cerca tra i lavori" autocomplete="off" enterkeyhint="search">' : ''}</div>
<div class="f" id="f" role="group" aria-label="Categorie"></div><div id="g">${P.length ? '' : 'I primi lavori arrivano presto.'}</div><p id="vuoto" role="status"></p></section>
<section id="commissione"><div class="w"><div><h2>Lo vuoi fatto apposta per te?</h2>
<p>Dimmi cosa ti piacerebbe, in che colori e per quando ti serve. Ti rispondo se riesco a farlo, in quanto tempo e a che prezzo.</p></div>
<div><h3 id="cq">Cosa ti piacerebbe?</h3><div class="f" id="k" role="group" aria-labelledby="cq"></div><div id="kc"></div></div></div></section>
<section class="how" id="ordinare"><div class="w"><h2>Come ordinare</h2><ul>
<li><h3>Scegli</h3><p>Apri il lavoro che ti piace e guarda le foto da vicino.</p></li>
<li><h3>Scrivi</h3><p>Il pulsante prepara già il messaggio. Chiedimi prezzo, misure o altri colori.</p></li>
<li><h3>Ci accordiamo</h3><p>Decidiamo insieme come fartelo avere. Se un pezzo non c’è più, chiedimi se posso farne uno simile.</p></li></ul></div></section>
<section class="w" id="chi">${P.length ? img(P.at(-1)) : ''}<div><h2>${i.chi ? 'Chi sono' : 'Scrivimi'}</h2>
<p>${i.chi ? e(i.chi).replace(/\n/g, '<br>') : 'Hai una domanda o un’idea? Mandami un messaggio.'}</p><div id="ciao"></div></div></section></main>
<footer><div class="w"><p>${e(i.nome)}${i.prova ? ' · Sito in prova: testi e disponibilità sono provvisori.' : ''}</p></div></footer>
<dialog id="d" aria-labelledby="dt"><button id="x" aria-label="Chiudi">×</button><div class="d"><div class="gal" id="di" tabindex="0" aria-label="Foto"></div><div><h2 id="dt"></h2><p id="dd"></p><p class="piu" id="dp"></p><p class="note" id="dn">Foto ambientata al computer: il pezzo vero può essere un po’ diverso. Chiedimi una foto dal vivo.</p><div id="dw"></div></div></div></dialog>
<script type="application/json" id="dati">${dati}</script><script src="/sito.js"></script></body></html>`;
}
