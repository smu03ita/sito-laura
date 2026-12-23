// La pagina del sito, scritta dal server con i dati aggiornati.
const e = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const righe = s => e(s).replace(/\n/g, '<br>');
const elenco = s => s.split(/[,;\n]+/).map(x => x.trim()).filter(Boolean).slice(0, 14);

// Cambia insieme a sito.css e sito.js, così i telefoni non mescolano file vecchi e nuovi. Se è da aggiornare, `npm test` dice il valore giusto.
export const VERSIONE = 'c899cbb2';
// Il nome come logo: una parola per riga, con le lettere un po' mosse (vedi .logo nel CSS). Chi usa un lettore di schermo sente il nome intero.
export const logo = nome => `<b class="logo" role="img" aria-label="${e(nome)}">${nome.split(/\s+/).filter(Boolean).map(p => `<span>${[...p].map(l => `<i>${e(l)}</i>`).join('')}</span>`).join('')}</b>`;
export function pagina(i, prodotti, base, contatti, primi, T, via, ritratto, tinte, extra) {
  const P = prodotti.map(p => ({ id: p.id, n: p.titolo, d: p.testo, c: p.categoria, f: JSON.parse(p.foto), amb: p.amb, venduto: p.stato === 'venduto' }));
  const vetrina = [...primi.map(id => P.find(p => p.id === id)), ...P.filter(p => p.venduto)].slice(0, 3);
  const dati = JSON.stringify({ P, V: Number(i.venduti ?? 2), C: contatti.map(({ nome, whatsapp, telegram, email }) => ({ nome, whatsapp, telegram, email })), T: { voci: elenco(T.com_voci), dati: elenco(T.com_dati), lavoro: T.msg_lavoro, venduto: T.msg_venduto, ciao: T.msg_ciao, commissione: !via.includes('commissione') } }).replace(/</g, '\\u003c');
  const img = p => `<img src="${e(p.f[0])}" alt="${e(p.n)}">`;
  const frase = T.frase, si = k => !via.includes(k);
  const mie = extra.filter(x => si(x.id));
  const dopo = k => mie.filter(x => x.dopo === k).map(x => `<section class="extra w" id="${x.id}"><h2>${e(x.titolo)}</h2><p>${righe(x.testo)}</p>${x.foto ? `<img src="${e(x.foto)}" alt="${e(x.titolo)}">` : ''}</section>`).join('\n');
  return `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(T.nome)}</title><meta name="description" content="${e(frase)}">${i.prova ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:title" content="${e(T.nome)}"><meta property="og:description" content="${e(frase)}"><link rel="canonical" href="${e(base)}/"><meta property="og:url" content="${e(base)}">${T.nome === 'Creazioni Mamy' ? `<meta property="og:image" content="${e(base)}/anteprima.jpg?v=1"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">` : vetrina[0] ? `<meta property="og:image" content="${e(base + vetrina[0].f[0])}">` : ''}
<link rel="icon" href="/icona.svg"><link rel="apple-touch-icon" href="/icona-app.png"><link rel="stylesheet" href="/colori.css?v=3&amp;t=${tinte.testata}&amp;p=${tinte.pulsanti}&amp;s=${tinte.pagina}"><link rel="stylesheet" href="/sito.css?v=${VERSIONE}"></head><body>
<header class="top"><div class="w">
<nav aria-label="Principale">${logo(T.nome)}<div id="voci"><a href="#lavori">${e(T.lavori)}</a>${si('commissione') ? `<a href="#commissione">${e(T.com_menu)}</a>` : ''}${si('ordinare') ? `<a href="#ordinare">${e(T.ord_titolo)}</a>` : ''}${mie.map(x => `<a href="#${x.id}">${e(x.titolo)}</a>`).join('')}${si('chi') ? `<a href="#chi">${e(T.chi_titolo)}</a>` : ''}</div></nav><div id="fisso" hidden><button id="m" aria-expanded="false" aria-controls="elenco">Menu</button><div id="elenco"></div></div>
<div class="hero"${vetrina.length ? '' : ' id="solo"'}><div><h1>${e(T.titolo)}</h1><p>${e(frase)}</p>
<div class="bs"><a class="b" href="#lavori">Guarda i lavori</a>${si('commissione') ? `<a class="b o" href="#commissione">${e(T.com_bottone)}</a>` : ''}</div></div>
<div class="pics${vetrina.length ? vetrina.length < 3 ? ' una' : '' : ' vuoto'}">${vetrina.length < 3 ? vetrina.slice(0, 1).map(img).join('') : `${img(vetrina[0])}<div>${img(vetrina[1])}${img(vetrina[2])}</div>`}</div></div>
</div></header><i class="lace" aria-hidden="true"></i>
<main><section id="lavori" class="w"><div class="testa"><h2>${e(T.lavori)}</h2>${P.length ? '<input id="q" type="search" placeholder="Cerca: borsa, lana, rosa…" aria-label="Cerca tra i lavori" autocomplete="off" enterkeyhint="search">' : ''}</div>
<div class="f" id="f" role="group" aria-label="Categorie"></div><div id="g">${P.length ? '' : 'I primi lavori arrivano presto.'}</div><p id="vuoto" role="status"></p><nav id="pag" class="pag" aria-label="Pagine dei lavori"></nav></section>
${dopo('lavori')}${si('commissione') ? `<section id="commissione"><div class="w"><div><h2>${e(T.com_titolo)}</h2>
<p>${righe(T.com_testo)}</p></div>
<div><h3 id="cq">${e(T.com_domanda)}</h3><div class="f" id="k" role="group" aria-labelledby="cq"></div><div id="kc"></div></div></div></section>` : ''}
${dopo('commissione')}${si('ordinare') ? `<section class="how" id="ordinare"><div class="w"><h2>${e(T.ord_titolo)}</h2><ul>
${[1, 2, 3].map(n => `<li><h3>${e(T[`p${n}_titolo`])}</h3><p>${righe(T[`p${n}_testo`])}</p></li>`).join('\n')}</ul></div></section>` : ''}
${dopo('ordinare')}${si('chi') ? `<section class="w" id="chi">${ritratto ? `<img src="${e(ritratto)}" alt="${e(T.chi_nome)}">` : ''}<div><h2>${e(T.chi_titolo)}</h2>
<h3>${e(T.chi_nome)}</h3><p>${righe(T.chi)}</p><div id="ciao"></div></div></section>` : ''}${dopo('chi')}</main>
<footer><div class="w"><p>${e(T.nome)}${i.prova ? ' · Sito in prova: testi e disponibilità sono provvisori.' : ''}</p></div></footer>
<dialog id="d" aria-labelledby="dt"><button id="x" aria-label="Chiudi">×</button><div class="d"><div class="gal" id="di" tabindex="0" aria-label="Foto"></div><p class="note" id="dn">Prodotto vero, ambientato con l’intelligenza artificiale.</p><div><h2 id="dt"></h2><p id="dd"></p><p class="piu" id="dp"></p><div id="dw"></div></div></div></dialog>
<script type="application/json" id="dati">${dati}</script><script src="/sito.js?v=${VERSIONE}"></script></body></html>`;
}
