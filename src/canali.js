// I due "traduttori": trasformano Telegram e WhatsApp nello stesso formato, e viceversa.
// Messaggio in arrivo: {id, chat, nome, tipo: testo|foto|voce|bottone|altro, testo, media}
const codifica = new TextEncoder();
const esa = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export function uguali(a, b) {
  a = codifica.encode(String(a)); b = codifica.encode(String(b));
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ (b[i] ?? 0);
  return d === 0;
}
// Parola d'ordine ricavata dalla chiave: così non c'è un secondo segreto da impostare.
export const segreto = async chiave => esa(await crypto.subtle.digest('SHA-256', codifica.encode('sito-bot:' + chiave))).slice(0, 48);
const taglia = (s, n) => { const c = [...s]; return c.length > n ? c.slice(0, n - 1).join('') + '…' : s; };

async function posta(url, corpo, h = {}) {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(corpo) });
    if (!r.ok) console.log('Invio non riuscito:', r.status, (await r.text()).slice(0, 400));
    return r.ok;
  } catch (e) { console.log('Invio non riuscito:', e.message); return false; }
}

export const telegram = {
  attivo: env => !!env.TELEGRAM_TOKEN,
  valido: async (req, env) => !!env.TELEGRAM_TOKEN && uguali(req.headers.get('x-telegram-bot-api-secret-token') || '', await segreto(env.TELEGRAM_TOKEN)),
  leggi(u) {
    const q = u.callback_query, m = q?.message || u.message;
    if (!m || m.chat?.type !== 'private') return [];
    const c = { id: 'tg' + u.update_id, chat: 'tg:' + m.chat.id, nome: (q?.from || m.from)?.first_name || '' };
    if (q) return [{ ...c, tipo: 'bottone', testo: q.data || '', tocco: q.id }];
    const testo = m.text ?? m.caption ?? '';
    if (m.photo) return [{ ...c, tipo: 'foto', testo, media: (m.photo.filter(p => (p.file_size || 0) < 1.9e6).at(-1) || m.photo[0]).file_id }];
    if (m.document?.mime_type?.startsWith('image/')) return [{ ...c, tipo: 'foto', testo, media: m.document.file_id, peso: m.document.file_size }];
    if (m.voice || m.audio) return [{ ...c, tipo: 'voce', testo, media: (m.voice || m.audio).file_id, peso: (m.voice || m.audio).file_size }];
    return [{ ...c, tipo: m.text ? 'testo' : 'altro', testo }];
  },
  // link che apre il bot e manda da solo il codice; vuoto se Telegram non risponde
  invito: async (env, c) => {
    try { const n = (await (await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/getMe`)).json()).result?.username; return n ? `https://t.me/${n}?start=${c}` : ''; } catch { return ''; }
  },
  tocco: (env, m) => posta(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/answerCallbackQuery`, { callback_query_id: m.tocco }),
  async scarica(env, id) {
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/getFile?file_id=${encodeURIComponent(id)}`);
    const f = (await r.json()).result?.file_path;
    if (!f) return null;
    const d = await fetch(`https://api.telegram.org/file/bot${env.TELEGRAM_TOKEN}/${f}`);
    return d.ok ? d.arrayBuffer() : null;
  },
  async manda(env, chat, { testo, foto, bottoni }) {
    const api = `https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/`, c = { chat_id: chat };
    if (bottoni?.length) c.reply_markup = { inline_keyboard: bottoni.map(b => [{ text: b.t, callback_data: b.id }]) };
    if (foto && await posta(api + 'sendPhoto', { ...c, photo: foto, caption: taglia(testo, 1000) })) return true;
    return posta(api + 'sendMessage', { ...c, text: taglia(testo, 4000), link_preview_options: { is_disabled: true } });
  },
};

export const whatsapp = {
  attivo: env => !!(env.WHATSAPP_TOKEN && env.WHATSAPP_NUMERO_ID),
  async valido(req, env, corpo) {
    if (!env.WHATSAPP_APP_SECRET) return false;
    const k = await crypto.subtle.importKey('raw', codifica.encode(env.WHATSAPP_APP_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return uguali(req.headers.get('x-hub-signature-256') || '', 'sha256=' + esa(await crypto.subtle.sign('HMAC', k, codifica.encode(corpo))));
  },
  leggi(u, env) {
    const out = [];
    for (const e of u.entry || []) for (const { value: v } of e.changes || []) {
      if (v?.metadata?.phone_number_id !== env.WHATSAPP_NUMERO_ID) continue;
      for (const m of v.messages || []) {
        const da = m.from || m.from_user_id;
        if (!da) continue;
        const c = { id: 'wa' + m.id, chat: 'wa:' + da, nome: v.contacts?.[0]?.profile?.name || '' };
        const f = m.type === 'image' ? m.image : m.type === 'document' && m.document?.mime_type?.startsWith('image/') ? m.document : null;
        const b = m.interactive?.button_reply || m.interactive?.list_reply;
        if (b) out.push({ ...c, tipo: 'bottone', testo: b.id });
        else if (f) out.push({ ...c, tipo: 'foto', testo: f.caption || '', media: f.id });
        else if (m.type === 'audio') out.push({ ...c, tipo: 'voce', testo: '', media: m.audio.id });
        else if (m.type === 'text') out.push({ ...c, tipo: 'testo', testo: m.text.body });
        else if (m.type !== 'reaction') out.push({ ...c, tipo: 'altro', testo: '' });
      }
    }
    return out;
  },
  async scarica(env, id) {
    const h = { authorization: `Bearer ${env.WHATSAPP_TOKEN}`, 'user-agent': 'sito-bot' };
    const i = await (await fetch(`https://graph.facebook.com/${env.META_VERSIONE}/${id}`, { headers: h })).json();
    if (!i.url) { console.log('Media WhatsApp:', JSON.stringify(i).slice(0, 300)); return null; }
    const d = await fetch(i.url, { headers: h });
    return d.ok ? d.arrayBuffer() : null;
  },
  async manda(env, chat, { testo, foto, bottoni = [], elenco = 'Scegli' }) {
    const invia = o => posta(`https://graph.facebook.com/${env.META_VERSIONE}/${env.WHATSAPP_NUMERO_ID}/messages`,
      { messaging_product: 'whatsapp', recipient_type: 'individual', [/^\d+$/.test(chat) ? 'to' : 'recipient']: chat, ...o }, { authorization: `Bearer ${env.WHATSAPP_TOKEN}` });
    if (!bottoni.length) return foto
      ? invia({ type: 'image', image: { link: foto, caption: taglia(testo, 1000) } })
      : invia({ type: 'text', text: { body: taglia(testo, 4000) } });
    if (bottoni.length <= 3) return invia({ type: 'interactive', interactive: {
      type: 'button', ...(foto && { header: { type: 'image', image: { link: foto } } }), body: { text: taglia(testo, 1000) },
      action: { buttons: bottoni.map(b => ({ type: 'reply', reply: { id: b.id, title: taglia(b.t, 20) } })) } } });
    if (foto) await invia({ type: 'image', image: { link: foto } });
    return invia({ type: 'interactive', interactive: { type: 'list', body: { text: taglia(testo, 1000) },
      action: { button: taglia(elenco, 20), sections: [{ rows: bottoni.slice(0, 10).map(b => ({ id: b.id, title: taglia(b.t, 24) })) }] } } });
  },
};
export const canale = chat => (chat.startsWith('tg:') ? telegram : whatsapp);
