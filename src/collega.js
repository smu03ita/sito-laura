// Collega i bot aprendo un link: /collega?c=CODICE. Le chiavi si leggono solo dai "Secret" di Cloudflare.
import { segreto, telegram, whatsapp, uguali } from './canali.js';

const j = async (u, o) => { try { return await (await fetch(u, o)).json(); } catch (e) { return { error: { message: e.message } }; } };
const pagina = (t, stato = 200) => new Response(`<!DOCTYPE html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Collegamento bot</title><link rel="stylesheet" href="/sito.css"><div class="w" style="padding-block:40px"><h1>Collegamento bot</h1>${t}</div></html>`,
  { status: stato, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
const e = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const p = s => `<p style="margin-top:18px">${s}</p>`;

export async function collega(env, u) {
  if (!env.CODICE || !uguali(u.searchParams.get('c') || '', env.CODICE)) return new Response('Non trovata', { status: 404 });
  const righe = [];
  if (!telegram.attivo(env)) righe.push(p('Telegram: manca la chiave TELEGRAM_TOKEN su Cloudflare. Se l’hai appena aggiunta, aspetta un minuto e ricarica.'));
  else {
    const api = `https://api.telegram.org/bot${env.TELEGRAM_TOKEN.trim()}/`, io = await j(api + 'getMe');
    if (!io.ok) righe.push(p('Telegram non riconosce la chiave. Ricopiala da @BotFather senza spazi e ricarica.'));
    else {
      // Il nome che si legge in cima alla chat (non il @nomeutente). Telegram limita i cambi: lo chiede solo se è diverso.
      if (env.NOME_BOT && io.result.first_name !== env.NOME_BOT) {
        const r = await j(api + 'setMyName', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: env.NOME_BOT }) });
        righe.push(p(r.ok ? `Il bot ora si chiama “${e(env.NOME_BOT)}”.` : 'Telegram non ha cambiato il nome del bot: ' + e(r.description)));
      }
      const h = await j(api + 'setWebhook', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: u.origin + '/telegram', secret_token: await segreto(env.TELEGRAM_TOKEN), allowed_updates: ['message', 'callback_query'] }) });
      righe.push(h.ok ? p(`Telegram è collegato. Ora premi qui e poi “Avvia”:`) + p(`<a class="b" href="https://t.me/${e(io.result.username)}?start=${e(env.CODICE)}">Apri il bot</a>`) : p('Telegram non accetta il collegamento: ' + e(h.description)));
    }
  }
  if (whatsapp.attivo(env)) righe.push(p(await collegaWhatsapp(env, u)));
  return pagina(righe.join(''));
}

async function collegaWhatsapp(env, u) {
  const manca = ['WHATSAPP_APP_ID', 'WHATSAPP_ACCOUNT_ID', 'WHATSAPP_APP_SECRET'].filter(k => !env[k]);
  if (manca.length) return 'WhatsApp: su Cloudflare manca ' + manca.join(', ') + '.';
  const G = `https://graph.facebook.com/${env.META_VERSIONE}/`, auth = { authorization: 'Bearer ' + env.WHATSAPP_TOKEN };
  const n = await j(`${G}${env.WHATSAPP_NUMERO_ID}?fields=display_phone_number`, { headers: auth });
  if (n.error) return 'WhatsApp: Meta non accetta token o numero. ' + e(n.error.message);
  let s = await j(`${G}${env.WHATSAPP_APP_ID}/subscriptions`, { method: 'POST', body: new URLSearchParams({ object: 'whatsapp_business_account', callback_url: u.origin + '/whatsapp',
    verify_token: await segreto(env.WHATSAPP_APP_SECRET), fields: 'messages', access_token: `${env.WHATSAPP_APP_ID}|${env.WHATSAPP_APP_SECRET}` }) });
  if (!s.success) return 'WhatsApp: Meta non accetta il collegamento. ' + e(s.error?.message);
  s = await j(`${G}${env.WHATSAPP_ACCOUNT_ID}/subscribed_apps`, { method: 'POST', headers: auth });
  if (!s.success) return 'WhatsApp: il token non può gestire questo account. ' + e(s.error?.message);
  return `WhatsApp è collegato al numero ${e(n.display_phone_number)}. Scrivi “invita” al bot su Telegram e manda il codice a questo numero da WhatsApp.`;
}
