import { prepara, tutti, impostazioni, rubrica, leggiPrimi, colori, primoPiano, leggi, scrivi, fai } from './dati.js';
import { gestisci } from './bot.js';
import { telegram, whatsapp, uguali, segreto } from './canali.js';
import { collega } from './collega.js';
import { completi, css } from './colori.js';
import { testi, nascoste, extra } from './testi.js';
import { conta, pulisciConteggi } from './conta.js';
import { gestione, pulisciAccessi } from './gestione.js';
import { pagina } from './pagina.js';

const ok = () => new Response('ok');
export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url), via = u.pathname;
    try {
      if (via.startsWith('/foto/')) {
        const { value, metadata } = await env.FOTO.getWithMetadata(via.slice(6), { type: 'stream', cacheTtl: 86400 });
        return value ? new Response(value, { headers: { 'content-type': metadata?.tipo || 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } }) : new Response('Non trovata', { status: 404 });
      }
      if (via === '/telegram' && req.method === 'POST') {
        if (!(await telegram.valido(req, env))) return new Response('no', { status: 401 });
        const l = telegram.leggi(await req.json());
        await prepara(env);
        ctx.waitUntil(Promise.all(l.map(m => gestisci(env, m, u.origin))));
        return ok();
      }
      if (via === '/whatsapp') {
        if (req.method === 'GET') return env.WHATSAPP_APP_SECRET && u.searchParams.get('hub.mode') === 'subscribe' && uguali(u.searchParams.get('hub.verify_token') || '', await segreto(env.WHATSAPP_APP_SECRET))
          ? new Response(u.searchParams.get('hub.challenge') || '') : new Response('no', { status: 403 });
        const corpo = await req.text();
        if (!(await whatsapp.valido(req, env, corpo))) return new Response('no', { status: 401 });
        const l = whatsapp.leggi(JSON.parse(corpo), env);
        await prepara(env);
        ctx.waitUntil(Promise.all(l.map(m => gestisci(env, m, u.origin))));
        return ok();
      }
      if (via === '/conta' && req.method === 'POST') { await prepara(env); return await conta(req, env, u); }
      if (via === '/gestione' || via.startsWith('/gestione/')) { await prepara(env); return await gestione(req, env, u); }
      if (via === '/collega') return await collega(env, u);
      if (via === '/colori.css') { const q = u.searchParams; return new Response(css(q.get('t'), q.get('p'), q.get('s')), { headers: { 'content-type': 'text/css; charset=utf-8', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } }); }
      if (via === '/robots.txt') return new Response(`User-agent: *\nAllow: /\nSitemap: ${u.origin}/sitemap.xml\n`);
      if (via === '/sitemap.xml') return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${u.origin}/</loc></url></urlset>`, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
      if (via !== '/') return Response.redirect(u.origin + '/', 302);
      await prepara(env);
      const [i, r, primi, T, chiuse, ritratto, tinte, sez, p] = await Promise.all([impostazioni(env), rubrica(env), leggiPrimi(env), testi(env), nascoste(env), leggi(env, 'ritratto'), colori(env), extra(env), tutti(env, `SELECT id,titolo,testo,categoria,foto,amb,stato FROM prodotti WHERE stato IN('online','venduto') ORDER BY id DESC LIMIT 600`)]);
      // Il primo dominio vero che funziona diventa l'indirizzo ufficiale; quello gratuito ci rimanda.
      const gratis = /(\.workers\.dev|^localhost|^127\.0\.0\.1)$/.test(u.hostname);
      if (!gratis && !i.dominio) await scrivi(env, 'dominio', u.hostname);
      if (gratis && i.dominio) return Response.redirect(`https://${i.dominio}/${u.search}`, 302);
      // con e senza www è lo stesso sito: vale solo quello ufficiale
      if (i.dominio && u.hostname !== i.dominio && u.hostname.replace(/^www\./, '') === i.dominio.replace(/^www\./, '')) return Response.redirect(`https://${i.dominio}/${u.search}`, 301);
      // anteprima dei colori: /?colori=testata-pulsanti-pagina, senza salvare niente
      const prova = (u.searchParams.get('colori') || '').match(/^([0-9a-f]{6})-([0-9a-f]{6})-([0-9a-f]{6})$/i);
      return new Response(pagina(i, p, u.origin, r.filter(c => c.on), primoPiano(p, primi).map(x => x.id), T, chiuse, ritratto, prova ? completi({ testata: prova[1], pulsanti: prova[2], pagina: prova[3] }) : completi(tinte), sez), { headers: {
        'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin',
        'content-security-policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" } });
    } catch (e) {
      console.log('Errore:', e.stack);
      return new Response('Il sito non risponde. Riprova tra poco.', { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
  },
  // pulizia notturna: messaggi già visti e foto di bozze abbandonate
  async scheduled(_, env) {
    await prepara(env);
    const ieri = Date.now() - 2 * 864e5;
    await fai(env, `DELETE FROM visti WHERE quando<?`, ieri);
    await pulisciConteggi(env);
    await pulisciAccessi(env);
    const v = await tutti(env, `SELECT f.n,f.chiave FROM bozza_foto f JOIN bozze b ON b.id=f.bozza WHERE b.stato='annullata' AND b.agg<? LIMIT 20`, ieri);
    for (const f of v) { await env.FOTO.delete(f.chiave.slice(6)); await fai(env, `DELETE FROM bozza_foto WHERE n=?`, f.n); }
  },
};
