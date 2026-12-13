'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const net = require('node:net');

const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer().listen(0, () => { const { port } = s.address(); s.close(() => resolve(port)); });
  s.on('error', reject);
});

let proc, base;

before(async () => {
  const port = await freePort();
  base = `http://localhost:${port}`;
  // Sobe o servidor de verdade (node server.js), sem credenciais de redes sociais.
  const env = { ...process.env, PORT: String(port), PUBLIC_BASE_URL: '' };
  for (const k of ['META_APP_ID', 'META_APP_SECRET', 'TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET', 'X_CLIENT_ID', 'X_CLIENT_SECRET']) env[k] = '';
  proc = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('servidor não subiu em 5s')), 5000);
    proc.stdout.on('data', (d) => { if (String(d).includes('rodando em')) { clearTimeout(t); resolve(); } });
    proc.on('exit', (code) => { clearTimeout(t); reject(new Error(`servidor saiu com código ${code}`)); });
  });
});

after(() => { if (proc) proc.kill(); });

test('GET /api/config responde com o estado da configuração', async () => {
  const r = await fetch(`${base}/api/config`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /application\/json/);
  assert.deepEqual(await r.json(), {
    metaConfigured: false, tiktokConfigured: false, xConfigured: false, base, publicHttps: false,
  });
});

test('POST /api/publish com JSON inválido devolve 400', async () => {
  const r = await fetch(`${base}/api/publish`, { method: 'POST', body: 'não é json' });
  assert.equal(r.status, 400);
});
