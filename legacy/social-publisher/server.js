// Social Publisher — publica foto/vídeo no Facebook (Páginas), Instagram, TikTok e X.
// Sem dependências externas. Requer Node.js 20+.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// ---------- Configuração (.env simples) ----------
const ROOT = __dirname;
try {
  for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#') && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch { /* .env opcional */ }

const PORT = Number(process.env.PORT || 3000);
const BASE = (process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const META_ID = process.env.META_APP_ID, META_SECRET = process.env.META_APP_SECRET;
const TT_KEY = process.env.TIKTOK_CLIENT_KEY, TT_SECRET = process.env.TIKTOK_CLIENT_SECRET;
const GRAPH = 'https://graph.facebook.com/v23.0';
const GRAPH_VIDEO = 'https://graph-video.facebook.com/v23.0';
const TT_API = 'https://open.tiktokapis.com';

const DATA_DIR = path.join(ROOT, 'data'), UPLOAD_DIR = path.join(ROOT, 'uploads');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const STORE = path.join(DATA_DIR, 'accounts.json');

// ---------- Armazenamento de contas ----------
const loadAccounts = () => { try { return JSON.parse(fs.readFileSync(STORE, 'utf8')); } catch { return []; } };
const saveAccounts = (a) => fs.writeFileSync(STORE, JSON.stringify(a, null, 2));
function upsertAccount(acc) {
  const all = loadAccounts().filter((a) => a.id !== acc.id);
  all.push(acc);
  saveAccounts(all);
}
const publicAccount = (a) => ({ id: a.id, platform: a.platform, name: a.name, sub: a.sub || '' });

// ---------- Utilidades ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm' };
const IMG = new Set(['.jpg', '.jpeg', '.png']), VID = new Set(['.mp4', '.mov', '.webm']);

function send(res, code, body, headers = {}) {
  const isObj = typeof body === 'object' && !Buffer.isBuffer(body);
  res.writeHead(code, { 'Content-Type': isObj ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8', ...headers });
  res.end(isObj ? JSON.stringify(body) : body);
}
const readJson = (req) => new Promise((resolve, reject) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')); }
    catch { reject(Object.assign(new Error('JSON inválido no corpo da requisição'), { status: 400 })); }
  });
  req.on('error', reject);
});
async function jfetch(url, opts) {
  const r = await fetch(url, opts);
  const text = await r.text();
  let j; try { j = JSON.parse(text); } catch { j = { raw: text }; }
  if (!r.ok || j.error) {
    const e = j.error;
    const msg = (e && (e.message || e.code)) || j.error_description || j.raw || `HTTP ${r.status}`;
    throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  return j;
}
const form = (obj) => new URLSearchParams(obj);

// ---------- OAuth: Meta (Facebook + Instagram) ----------
const states = new Map(); // state -> expira
function newState(extra) {
  const s = crypto.randomBytes(16).toString('hex');
  states.set(s, { exp: Date.now() + 10 * 60e3, extra });
  return s;
}
const checkState = (s) => { const v = states.get(s); states.delete(s); return v && v.exp > Date.now() ? v : null; };

// ---------- OAuth 2.0 PKCE: X (Twitter) ----------
const X_ID = process.env.X_CLIENT_ID, X_SECRET = process.env.X_CLIENT_SECRET; // secret opcional (cliente público)
const X_API = 'https://api.x.com';
const xAuthHeader = () => (X_SECRET ? { Authorization: 'Basic ' + Buffer.from(`${X_ID}:${X_SECRET}`).toString('base64') } : {});
function xLoginUrl() {
  const verifier = crypto.randomBytes(32).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  return `https://x.com/i/oauth2/authorize?${form({ response_type: 'code', client_id: X_ID,
    redirect_uri: `${BASE}/auth/x/callback`, scope: 'tweet.read tweet.write users.read media.write offline.access',
    state: newState(verifier), code_challenge: challenge, code_challenge_method: 'S256' })}`;
}
async function xCallback(code, verifier) {
  const t = await jfetch(`${X_API}/2/oauth2/token`, { method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...xAuthHeader() },
    body: form({ code, grant_type: 'authorization_code', client_id: X_ID, redirect_uri: `${BASE}/auth/x/callback`, code_verifier: verifier }) });
  const me = await jfetch(`${X_API}/2/users/me`, { headers: { Authorization: `Bearer ${t.access_token}` } });
  upsertAccount({ id: `x:${me.data.id}`, platform: 'x', name: `@${me.data.username}`, sub: 'X (Twitter)',
    token: t.access_token, refresh: t.refresh_token, expiresAt: Date.now() + t.expires_in * 1000 });
}
async function xToken(acc) {
  if (acc.expiresAt > Date.now() + 60e3) return acc.token;
  const t = await jfetch(`${X_API}/2/oauth2/token`, { method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...xAuthHeader() },
    body: form({ grant_type: 'refresh_token', refresh_token: acc.refresh, client_id: X_ID }) });
  Object.assign(acc, { token: t.access_token, refresh: t.refresh_token || acc.refresh, expiresAt: Date.now() + t.expires_in * 1000 });
  upsertAccount(acc);
  return acc.token;
}
async function publishX(acc, media, caption) {
  const token = await xToken(acc);
  const A = { Authorization: `Bearer ${token}` };
  let mediaId;
  if (media.kind === 'image') {
    const fd = new FormData();
    fd.append('media', new Blob([fs.readFileSync(media.file)], { type: media.mime }), media.name);
    fd.append('media_category', 'tweet_image');
    fd.append('media_type', media.mime);
    const r = await jfetch(`${X_API}/2/media/upload`, { method: 'POST', headers: A, body: fd });
    mediaId = (r.data || r).id;
  } else {
    const buf = fs.readFileSync(media.file);
    const init = await jfetch(`${X_API}/2/media/upload/initialize`, { method: 'POST', headers: { ...A, 'Content-Type': 'application/json' },
      body: JSON.stringify({ media_type: media.mime, total_bytes: buf.length, media_category: 'tweet_video' }) });
    mediaId = (init.data || init).id;
    const CH = 4 * 1024 * 1024;
    for (let i = 0, off = 0; off < buf.length; i++, off += CH) {
      const fd = new FormData();
      fd.append('segment_index', String(i));
      fd.append('media', new Blob([buf.subarray(off, off + CH)]), 'chunk');
      await jfetch(`${X_API}/2/media/upload/${mediaId}/append`, { method: 'POST', headers: A, body: fd });
    }
    let fin = (await jfetch(`${X_API}/2/media/upload/${mediaId}/finalize`, { method: 'POST', headers: A })).data || {};
    for (let i = 0; i < 60 && fin.processing_info && ['pending', 'in_progress'].includes(fin.processing_info.state); i++) {
      await sleep((fin.processing_info.check_after_secs || 3) * 1000);
      const s = await jfetch(`${X_API}/2/media/upload?${form({ command: 'STATUS', media_id: mediaId })}`, { headers: A });
      fin = s.data || s;
    }
    if (fin.processing_info && fin.processing_info.state === 'failed') throw new Error('X recusou o vídeo: ' + JSON.stringify(fin.processing_info.error || {}));
  }
  const tw = await jfetch(`${X_API}/2/tweets`, { method: 'POST', headers: { ...A, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: caption, media: { media_ids: [String(mediaId)] } }) });
  return `Post publicado no X (id ${tw.data.id})`;
}

function metaLoginUrl() {
  const scope = ['pages_show_list', 'pages_manage_posts', 'pages_read_engagement', 'business_management',
    'instagram_basic', 'instagram_content_publish'].join(',');
  return `https://www.facebook.com/v23.0/dialog/oauth?${form({
    client_id: META_ID, redirect_uri: `${BASE}/auth/meta/callback`, state: newState(), scope, response_type: 'code' })}`;
}

async function metaCallback(code) {
  const redirect_uri = `${BASE}/auth/meta/callback`;
  const short = await jfetch(`${GRAPH}/oauth/access_token?${form({ client_id: META_ID, client_secret: META_SECRET, redirect_uri, code })}`);
  const long = await jfetch(`${GRAPH}/oauth/access_token?${form({ grant_type: 'fb_exchange_token',
    client_id: META_ID, client_secret: META_SECRET, fb_exchange_token: short.access_token })}`);
  // Tokens de Página obtidos a partir de um token de usuário de longa duração não expiram.
  const pages = await jfetch(`${GRAPH}/me/accounts?${form({
    fields: 'id,name,access_token,instagram_business_account{id,username}', limit: '100', access_token: long.access_token })}`);
  let n = 0;
  for (const p of pages.data || []) {
    upsertAccount({ id: `fb:${p.id}`, platform: 'facebook', name: p.name, sub: 'Página do Facebook', pageId: p.id, token: p.access_token });
    n++;
    if (p.instagram_business_account) {
      const ig = p.instagram_business_account;
      upsertAccount({ id: `ig:${ig.id}`, platform: 'instagram', name: `@${ig.username}`, sub: `via Página ${p.name}`, igId: ig.id, token: p.access_token });
      n++;
    }
  }
  return n;
}

// ---------- OAuth: TikTok ----------
function tiktokLoginUrl() {
  return `https://www.tiktok.com/v2/auth/authorize/?${form({
    client_key: TT_KEY, scope: 'user.info.basic,video.publish', response_type: 'code',
    redirect_uri: `${BASE}/auth/tiktok/callback`, state: newState() })}`;
}
async function tiktokCallback(code) {
  const t = await jfetch(`${TT_API}/v2/oauth/token/`, { method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form({ client_key: TT_KEY, client_secret: TT_SECRET, code, grant_type: 'authorization_code', redirect_uri: `${BASE}/auth/tiktok/callback` }) });
  if (!t.access_token) throw new Error(t.error_description || 'TikTok não devolveu token');
  let name = 'Conta TikTok';
  try {
    const u = await jfetch(`${TT_API}/v2/user/info/?fields=open_id,display_name`, { headers: { Authorization: `Bearer ${t.access_token}` } });
    name = (u.data && u.data.user && u.data.user.display_name) || name;
  } catch { /* opcional */ }
  upsertAccount({ id: `tt:${t.open_id}`, platform: 'tiktok', name, sub: 'TikTok', openId: t.open_id,
    token: t.access_token, refresh: t.refresh_token, expiresAt: Date.now() + t.expires_in * 1000 });
}
async function tiktokToken(acc) {
  if (acc.expiresAt > Date.now() + 60e3) return acc.token;
  const t = await jfetch(`${TT_API}/v2/oauth/token/`, { method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form({ client_key: TT_KEY, client_secret: TT_SECRET, grant_type: 'refresh_token', refresh_token: acc.refresh }) });
  if (!t.access_token) throw new Error('Falha ao renovar token do TikTok — reconecte a conta.');
  Object.assign(acc, { token: t.access_token, refresh: t.refresh_token || acc.refresh, expiresAt: Date.now() + t.expires_in * 1000 });
  upsertAccount(acc);
  return acc.token;
}

// ---------- Publicação ----------
// Cada conta é publicada por uma chamada própria e independente — nada é "espelhado" do Facebook para o Instagram.
async function publishFacebook(acc, media, caption) {
  const fd = new FormData();
  fd.append('access_token', acc.token);
  fd.append('source', new Blob([fs.readFileSync(media.file)], { type: media.mime }), media.name);
  if (media.kind === 'video') {
    fd.append('description', caption);
    const r = await jfetch(`${GRAPH_VIDEO}/${acc.pageId}/videos`, { method: 'POST', body: fd });
    return `Vídeo enviado (id ${r.id})`;
  }
  fd.append('caption', caption);
  fd.append('published', 'true');
  const r = await jfetch(`${GRAPH}/${acc.pageId}/photos`, { method: 'POST', body: fd });
  return `Foto publicada (id ${r.post_id || r.id})`;
}

async function publishInstagram(acc, media, caption) {
  if (!/^https:\/\//.test(BASE)) throw new Error('O Instagram precisa baixar a mídia de uma URL pública HTTPS. Configure PUBLIC_BASE_URL (ex.: túnel cloudflared/ngrok ou hospedagem online).');
  const body = { caption, access_token: acc.token };
  if (media.kind === 'video') { body.media_type = 'REELS'; body.video_url = media.url; }
  else {
    if (media.ext === '.png') throw new Error('O Instagram aceita apenas JPEG para fotos. Converta o PNG para JPG.');
    body.image_url = media.url;
  }
  const c = await jfetch(`${GRAPH}/${acc.igId}/media`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form(body) });
  for (let i = 0; i < 90; i++) { // até ~7,5 min
    const s = await jfetch(`${GRAPH}/${c.id}?${form({ fields: 'status_code,status', access_token: acc.token })}`);
    if (s.status_code === 'FINISHED') break;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`Instagram recusou a mídia: ${s.status || s.status_code}`);
    await sleep(5000);
  }
  const p = await jfetch(`${GRAPH}/${acc.igId}/media_publish`, { method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ creation_id: c.id, access_token: acc.token }) });
  return `Publicado no Instagram (id ${p.id})`;
}

async function tiktokCreatorInfo(acc) {
  const token = await tiktokToken(acc);
  const r = await jfetch(`${TT_API}/v2/post/publish/creator_info/query/`, { method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8' }, body: '{}' });
  return r.data;
}

async function publishTikTok(acc, media, caption, privacy) {
  const token = await tiktokToken(acc);
  const H = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8' };
  let publishId;
  if (media.kind === 'video') {
    const size = fs.statSync(media.file).size;
    const MIN = 5 * 1024 * 1024, CH = 10 * 1024 * 1024;
    const chunk = size < MIN ? size : CH;
    const total = Math.max(1, Math.floor(size / chunk)); // o último bloco absorve o resto
    const init = await jfetch(`${TT_API}/v2/post/publish/video/init/`, { method: 'POST', headers: H, body: JSON.stringify({
      post_info: { title: caption.slice(0, 2200), privacy_level: privacy },
      source_info: { source: 'FILE_UPLOAD', video_size: size, chunk_size: chunk, total_chunk_count: total } }) });
    publishId = init.data.publish_id;
    const fh = fs.openSync(media.file, 'r');
    try {
      for (let i = 0; i < total; i++) {
        const start = i * chunk, end = i === total - 1 ? size - 1 : start + chunk - 1;
        const buf = Buffer.alloc(end - start + 1);
        fs.readSync(fh, buf, 0, buf.length, start);
        const up = await fetch(init.data.upload_url, { method: 'PUT', body: buf, headers: {
          'Content-Type': media.mime, 'Content-Length': String(buf.length), 'Content-Range': `bytes ${start}-${end}/${size}` } });
        if (!up.ok) throw new Error(`Falha no envio do bloco ${i + 1}/${total} (HTTP ${up.status})`);
      }
    } finally { fs.closeSync(fh); }
  } else {
    const init = await jfetch(`${TT_API}/v2/post/publish/content/init/`, { method: 'POST', headers: H, body: JSON.stringify({
      post_info: { title: caption.slice(0, 90), description: caption.slice(0, 4000), privacy_level: privacy },
      source_info: { source: 'PULL_FROM_URL', photo_cover_index: 0, photo_images: [media.url] },
      post_mode: 'DIRECT_POST', media_type: 'PHOTO' }) });
    publishId = init.data.publish_id;
  }
  for (let i = 0; i < 60; i++) {
    await sleep(4000);
    const s = await jfetch(`${TT_API}/v2/post/publish/status/fetch/`, { method: 'POST', headers: H, body: JSON.stringify({ publish_id: publishId }) });
    const st = s.data.status;
    if (st === 'PUBLISH_COMPLETE') return 'Publicado no TikTok';
    if (st === 'FAILED') throw new Error(`TikTok recusou: ${s.data.fail_reason || 'motivo desconhecido'}`);
  }
  return 'Enviado ao TikTok; ainda processando (confira no app).';
}

// ---------- Servidor HTTP ----------
function mediaInfo(id) {
  const f = fs.readdirSync(UPLOAD_DIR).find((n) => n.startsWith(id + '.'));
  if (!f) return null;
  const ext = path.extname(f).toLowerCase();
  return { file: path.join(UPLOAD_DIR, f), name: f, ext, mime: MIME[ext], kind: VID.has(ext) ? 'video' : 'image', url: `${BASE}/media/${f}` };
}

async function route(req, res) {
  const u = new URL(req.url, BASE);
  const p = u.pathname;

  if (req.method === 'GET' && (p === '/' || p === '/index.html'))
    return send(res, 200, fs.readFileSync(path.join(ROOT, 'public', 'index.html')), { 'Content-Type': MIME['.html'] });

  if (req.method === 'GET' && p.startsWith('/media/')) { // público: o Instagram/TikTok baixam daqui
    const name = path.basename(p);
    const file = path.join(UPLOAD_DIR, name);
    if (!fs.existsSync(file)) return send(res, 404, 'não encontrado');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(name).toLowerCase()] || 'application/octet-stream', 'Content-Length': fs.statSync(file).size });
    return fs.createReadStream(file).pipe(res);
  }

  if (p === '/api/config') return send(res, 200, { metaConfigured: !!(META_ID && META_SECRET), tiktokConfigured: !!(TT_KEY && TT_SECRET), xConfigured: !!X_ID,
    base: BASE, publicHttps: BASE.startsWith('https://') });
  if (p === '/api/accounts' && req.method === 'GET') return send(res, 200, loadAccounts().map(publicAccount));
  if (p.startsWith('/api/accounts/') && req.method === 'DELETE') {
    const id = decodeURIComponent(p.slice('/api/accounts/'.length));
    saveAccounts(loadAccounts().filter((a) => a.id !== id));
    return send(res, 200, { ok: true });
  }

  if (p === '/auth/meta') return META_ID ? (res.writeHead(302, { Location: metaLoginUrl() }), res.end()) : send(res, 400, 'Configure META_APP_ID/META_APP_SECRET no .env');
  if (p === '/auth/tiktok') return TT_KEY ? (res.writeHead(302, { Location: tiktokLoginUrl() }), res.end()) : send(res, 400, 'Configure TIKTOK_CLIENT_KEY/TIKTOK_CLIENT_SECRET no .env');
  if (p === '/auth/x') return X_ID ? (res.writeHead(302, { Location: xLoginUrl() }), res.end()) : send(res, 400, 'Configure X_CLIENT_ID no .env');
  if (p === '/auth/meta/callback' || p === '/auth/tiktok/callback' || p === '/auth/x/callback') {
    try {
      if (u.searchParams.get('error')) throw new Error(u.searchParams.get('error_description') || u.searchParams.get('error'));
      const st = checkState(u.searchParams.get('state'));
      if (!st) throw new Error('state inválido ou expirado — tente conectar de novo');
      const code = u.searchParams.get('code');
      if (p.includes('meta')) await metaCallback(code); else if (p.includes('tiktok')) await tiktokCallback(code); else await xCallback(code, st.extra);
      res.writeHead(302, { Location: '/?connected=1' }); return res.end();
    } catch (e) {
      return send(res, 400, `Falha ao conectar: ${e.message}`);
    }
  }

  if (p === '/api/upload' && req.method === 'POST') { // corpo bruto do arquivo
    const orig = u.searchParams.get('name') || 'arquivo';
    const ext = path.extname(orig).toLowerCase();
    if (!IMG.has(ext) && !VID.has(ext)) return send(res, 400, { error: 'Formato não suportado (use JPG, PNG, MP4, MOV ou WEBM).' });
    const id = crypto.randomBytes(12).toString('hex');
    const dest = path.join(UPLOAD_DIR, id + ext);
    try {
      await new Promise((ok, bad) => { const w = fs.createWriteStream(dest); req.pipe(w); w.on('finish', ok); w.on('error', bad); req.on('error', bad); });
    } catch (e) { fs.rmSync(dest, { force: true }); throw e; }
    if (fs.statSync(dest).size === 0) { fs.rmSync(dest, { force: true }); return send(res, 400, { error: 'Arquivo vazio.' }); }
    return send(res, 200, { id, kind: VID.has(ext) ? 'video' : 'image' });
  }

  if (p === '/api/tiktok/options' && req.method === 'GET') {
    const acc = loadAccounts().find((a) => a.id === u.searchParams.get('id'));
    if (!acc) return send(res, 404, { error: 'conta não encontrada' });
    try { const d = await tiktokCreatorInfo(acc); return send(res, 200, { privacy: d.privacy_level_options || ['SELF_ONLY'] }); }
    catch (e) { return send(res, 200, { privacy: ['SELF_ONLY'], warning: e.message }); }
  }

  if (p === '/api/publish' && req.method === 'POST') {
    const { mediaId, caption = '', accountIds = [], tiktokPrivacy = 'SELF_ONLY' } = await readJson(req);
    const media = mediaInfo(String(mediaId || '').replace(/[^a-f0-9]/g, ''));
    if (!media) return send(res, 400, { error: 'Envie um arquivo primeiro.' });
    const accounts = loadAccounts();
    // Todas as contas em paralelo, cada uma com sucesso/erro isolado.
    const results = await Promise.all(accountIds.map(async (id) => {
      const acc = accounts.find((a) => a.id === id);
      if (!acc) return { id, ok: false, message: 'Conta não encontrada' };
      try {
        const message = acc.platform === 'facebook' ? await publishFacebook(acc, media, caption)
          : acc.platform === 'instagram' ? await publishInstagram(acc, media, caption)
          : acc.platform === 'x' ? await publishX(acc, media, caption)
          : await publishTikTok(acc, media, caption, tiktokPrivacy);
        return { id, name: acc.name, platform: acc.platform, ok: true, message };
      } catch (e) { return { id, name: acc.name, platform: acc.platform, ok: false, message: e.message }; }
    }));
    return send(res, 200, { results });
  }

  send(res, 404, 'não encontrado');
}

const server = http.createServer((req, res) => {
  route(req, res).catch((e) => {
    const status = e.status || 500;
    if (status >= 500) console.error(e);
    if (!res.headersSent) send(res, status, { error: e.message }); else res.end();
  });
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Social Publisher rodando em http://localhost:${PORT}`);
    console.log(`URL pública configurada: ${BASE}`);
  });
}

module.exports = { server };
