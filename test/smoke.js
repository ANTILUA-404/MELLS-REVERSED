'use strict';
/* End-to-end smoke test. Runs the server in a child process on a random port with an isolated DATA_DIR
   and exercises every local (non-Roblox-Open-Cloud) feature: auth, quota, ASSET MXM, chat, owner panel,
   Lua beautify/obfuscate, script scan/extract, audio processing (ffmpeg), decal/mesh GLB export,
   toolbox/ava proxies, static files. */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');
const PORT = 3900 + Math.floor(Math.random() * 500);
const BASE = 'http://127.0.0.1:' + PORT;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'mells-test-'));

const env = Object.assign({}, process.env, {
  PORT: String(PORT), HOST: '127.0.0.1', DATA_DIR: DATA,
  OWNER_DISCORD_IDS: '100000000000000001', DISCORD_CLIENT_ID: '', DISCORD_CLIENT_SECRET: '',
  BASE_URL: BASE,
});

const server = spawn(process.execPath, ['server.js'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
let logs = '';
server.stdout.on('data', d => { logs += d; });
server.stderr.on('data', d => { logs += d; });

let cookie = '';
async function req(method, url, body, opts = {}) {
  const headers = Object.assign({}, opts.headers || {});
  if (cookie) headers.Cookie = cookie;
  let payload = body;
  if (body !== undefined && !(body instanceof FormData) && typeof body !== 'string' && !Buffer.isBuffer(body)) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const r = await fetch(BASE + url, { method, headers, body: payload, redirect: opts.redirect || 'manual' });
  const sc = r.headers.getSetCookie ? r.headers.getSetCookie() : [];
  if (sc.length) {
    for (const c of sc) {
      const kv = c.split(';')[0];
      if (kv.startsWith('mell_session=')) cookie = kv;
    }
  }
  const ct = r.headers.get('content-type') || '';
  const isJson = /json/.test(ct);
  const data = isJson ? await r.json().catch(() => null) : await r.arrayBuffer();
  return { status: r.status, data, headers: r.headers, isJson };
}

const results = [];
async function test(name, fn) {
  const t0 = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t0 }); console.log(`  ✓ ${name} (${Date.now() - t0}ms)`); }
  catch (e) { results.push({ name, ok: false, err: e.message }); console.log(`  ✗ ${name}: ${e.message}`); }
}

async function waitUp() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(BASE + '/api/me'); if (r.ok) return; } catch (e) {}
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error('Server did not start:\n' + logs);
}

(async () => {
  try { await waitUp(); } catch (e) { console.error(e.message); server.kill(); process.exit(1); }
  console.log('BASE', BASE);

  await test('page / serves original index.html', async () => {
    const r = await req('GET', '/');
    assert.strictEqual(r.status, 200);
    const html = Buffer.from(r.data).toString('utf8');
    assert(html.includes('MCHLERN STUDIO — Asset Workspace'));
    assert(html.includes('/static/app.js?v=69'));
  });

  await test('static assets exist', async () => {
    for (const f of ['/static/app.js?v=69', '/static/style.css?v=13', '/static/skin.js?v=9', '/static/skin.css?v=8', '/static/logo.png?v=8', '/static/qris.jpg', '/static/replace.js?v=3', '/static/mesh-engine.js?v=7', '/static/free-assets.js?v=7', '/static/anim.js?v=4', '/static/tabbar.js?v=1', '/static/tema.js?v=1', '/static/motion.min.js?v=15.0.2']) {
      const r = await req('GET', f);
      assert.strictEqual(r.status, 200, f);
    }
  });

  await test('logged-out API contract', async () => {
    let r = await req('GET', '/api/me'); assert.strictEqual(r.data.logged_in, false);
    r = await req('GET', '/api/stats'); assert(r.data.plans.length >= 1); assert(typeof r.data.visitors === 'number');
    r = await req('POST', '/api/process', {}); assert.strictEqual(r.status, 401); assert(/login/i.test(r.data.error));
    r = await req('POST', '/api/grant', {}); assert.strictEqual(r.status, 401); assert(r.data.error && r.data.error.length > 0);
    r = await req('POST', '/api/upload/audio/prepare', {}); assert.strictEqual(r.status, 401);
    r = await req('GET', '/api/vips'); assert.strictEqual(r.status, 401); assert(/owner/i.test(r.data.error));
    r = await req('POST', '/api/lua/beautify', { script: 'print(1)' }); assert.strictEqual(r.status, 401);
    r = await req('POST', '/api/spoofer/script-replace', {}); assert.strictEqual(r.status, 401);
    r = await req('GET', '/api/chat'); assert.strictEqual(r.status, 401);
    r = await req('GET', '/api/verify/banner'); assert.strictEqual(r.data.ok, true);
    r = await req('GET', '/api/invite/banner'); assert.strictEqual(r.data.ok, true);
    r = await req('GET', '/api/anim/app.js'); assert.strictEqual(r.status, 401);
    r = await req('GET', '/api/free-assets'); assert.strictEqual(r.data.ok, true); assert(r.data.items.length >= 3);
  });

  await test('ASSET MXM seeded data + media + download', async () => {
    const list = (await req('GET', '/api/free-assets')).data.items;
    assert(list.some(x => x.id === '8dd716384e70' && x.hasFile && x.hasPreview));
    const d = await req('GET', '/api/free-assets/8dd716384e70');
    assert.strictEqual(d.data.item.name, 'GACHA TREASURE');
    const m = await req('GET', '/api/free-assets/media/8dd716384e70'); assert.strictEqual(m.status, 200); assert(m.data.byteLength > 1000);
    const f = await req('GET', '/api/free-assets/download/8dd716384e70'); assert.strictEqual(f.status, 200); assert(f.data.byteLength > 1000);
  });

  await test('login (dev) sets session + me has all fields', async () => {
    const r = await req('GET', '/auth/discord');
    assert.strictEqual(r.status, 302);
    assert.strictEqual(r.headers.get('location'), '/');
    assert(cookie.startsWith('mell_session='));
    const me = (await req('GET', '/api/me')).data;
    assert.strictEqual(me.logged_in, true);
    assert.strictEqual(me.owner, true);
    assert.strictEqual(typeof me.limit, 'number');
    assert.strictEqual(me.gate.ok, true);
    assert(me.tools.ffmpeg && me.tools.ytdlp);
  });

  await test('owner-only APIs reachable for owner', async () => {
    let r = await req('GET', '/api/vips'); assert(r.data.ok && Array.isArray(r.data.vips));
    r = await req('POST', '/api/vips/add', { discord_id: '12345678901234567', days: 30 }); assert(r.data.ok, JSON.stringify(r.data));
    r = await req('GET', '/api/vips'); assert(r.data.vips.some(v => v.discord_id === '12345678901234567' && v.days_left >= 29), JSON.stringify(r.data));
    r = await req('POST', '/api/vips/delete', { discord_id: '12345678901234567' }); assert(r.data.ok);
    r = await req('GET', '/api/admin/vip-prices'); assert(r.data.ok && r.data.plans.length === 4);
    r = await req('POST', '/api/admin/vip-prices', { plans: [{ d: 1, price: 10000 }, { d: 30, price: 85000 }] }); assert(r.data.ok && r.data.plans.length === 2);
    r = await req('GET', '/api/reminder_settings'); assert(r.data.ok);
    r = await req('POST', '/api/reminder_settings', { text: 'Halo semua **member**', enabled: true }); assert(r.data.ok);
    r = await req('GET', '/api/reminder_settings'); assert.strictEqual(r.data.data.text, 'Halo semua **member**');
    r = await req('GET', '/api/admin/bot-servers'); assert(r.data.ok && Array.isArray(r.data.guilds));
    r = await req('GET', '/api/admin/dc-chat'); assert(r.data.ok && Array.isArray(r.data.messages));
  });

  await test('Lua beautify + obfuscate', async () => {
    let r = await req('POST', '/api/lua/beautify', { script: "local function a(x) if x>0 then return x*2 else return -x end end print(a(5))" });
    assert(r.data.ok); assert(r.data.code.includes('local function a(x)') && r.data.code.split('\n').length >= 5, r.data.code);
    r = await req('POST', '/api/lua/obfuscate', { script: "print('hi')", preset: 'aggressive' });
    assert(r.data.ok && r.data.code.startsWith('--[[ MCHLERN STUDIO'));
    assert(!r.data.code.includes("print('hi')"));
  });

  await test('script-replace scanner (lib/replace.js)', async () => {
    const rep = require('../lib/replace');
    const src = `local s = Instance.new('Sound')\ns.SoundId = 'rbxassetid://18435214221'\nlocal d = { 'Lagu A', '111111111', 'Audio' }\nlocal x = 999999999`;
    const r = rep.scan(src, 'audio');
    assert.strictEqual(r.items.length, 2, JSON.stringify(r.items));
    const out = rep.replaceIds(src, r.items, { '18435214221': '22222222222', '111111111': '33333333333' });
    assert(rep.verify(src, r.items, { '18435214221': '22222222222', '111111111': '33333333333' }, out, 'audio'));
    assert(out.includes('22222222222') && out.includes('999999999'));
    const f = rep.extractFromFile('test.txt', 'rbxassetid://123456789\nhttps://roblox.com/games/987654321/foo\nabc 55555555', 'auto');
    assert(f.ids.includes('123456789') && f.ids.includes('987654321') && f.ids.includes('55555555'));
  });

  await test('extract-file endpoint (TXT + Lua)', async () => {
    const b64 = Buffer.from('sound.SoundId = "rbxassetid://1234567890"\n-- 99999999999\nlocal s = "rbxassetid://1111111111"\ns.PlaybackSpeed = 99999999999').toString('base64');
    const r = await req('POST', '/api/spoofer/extract-file', { fileName: 'a.lua', base64: b64, assetType: 'audio' });
    assert(r.data.ok && r.data.ids.includes('1234567890') && !r.data.ids.includes('99999999999'), JSON.stringify(r.data));
    const r2 = await req('POST', '/api/spoofer/extract-file', { fileName: 'a.txt', base64: Buffer.from('12345678\n12345678\n87654321').toString('base64'), assetType: 'auto' });
    assert(r2.data.ok && r2.data.ids.length === 2, JSON.stringify(r2.data));
  });

  await test('audio prepare (ffmpeg speed + preview) + history + delete', async () => {
    const { execFileSync } = require('child_process');
    const ff = require('ffmpeg-static');
    const wav = path.join(DATA, 'tone.wav');
    execFileSync(ff, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', wav]);
    const fd = new FormData();
    fd.append('convert', '1'); fd.append('speed', '0.5'); fd.append('name', 'Tone Test');
    fd.append('file', new Blob([fs.readFileSync(wav)], { type: 'audio/wav' }), 'tone.wav');
    const r = await req('POST', '/api/upload/audio/prepare', fd);
    assert.strictEqual(r.status, 200, JSON.stringify(r.data));
    assert(r.data.ok && r.data.file.endsWith('.mp3'));
    assert(r.data.dur_src >= 1.9 && r.data.dur_out > 0.75 && r.data.dur_out < 1.35, JSON.stringify(r.data));
    assert.strictEqual(r.data.factor, 2);
    assert.strictEqual(r.data.speed, 0.5);
    const p = await req('GET', '/api/preview/' + r.data.file); assert.strictEqual(p.status, 200); assert(p.data.byteLength > 1000);
    const f = await req('GET', '/api/files/' + r.data.file); assert.strictEqual(f.status, 200);
  });

  await test('audio prepare rejects invalid speed', async () => {
    const fd = new FormData();
    fd.append('convert', '1'); fd.append('speed', '5'); fd.append('name', 'Bad');
    const r = await req('POST', '/api/upload/audio/prepare', fd);
    assert.strictEqual(r.status, 400);
  });

  await test('mesh export GLB (single + multi) valid glTF header', async () => {
    const body = {
      name: 'TestMesh', rgb: [200, 100, 255], params: { sx: 10, sy: 10, sz: 0.2, bevel: 0, bevelSeg: 2, flat: false },
      polys: [{ outer: [[0, 0], [10, 0], [10, 10], [0, 10]], holes: [] }],
    };
    const r = await req('POST', '/api/mesh/export', body);
    assert.strictEqual(r.status, 200, JSON.stringify(r.data));
    const buf = Buffer.from(r.data);
    assert.strictEqual(buf.readUInt32LE(0), 0x46546c67, 'glb magic');
    assert.strictEqual(buf.readUInt32LE(4), 2);
    assert.strictEqual(buf.readUInt32LE(8), buf.length);
    const r2 = await req('POST', '/api/mesh/export', Object.assign({}, body, { parts: [{ rgb: [255, 0, 0], polys: body.polys }, { rgb: [0, 255, 0], polys: [{ outer: [[2, 2], [8, 2], [8, 8], [2, 8]], holes: [] }] }] }));
    assert.strictEqual(r2.status, 200);
  });

  await test('chat global: send, poll, typing, delete', async () => {
    let r = await req('GET', '/api/chat?since=0'); assert(r.data.ok && r.data.me === '100000000000000001');
    r = await req('POST', '/api/chat', { text: 'Halo dunia' }); assert(r.data.ok && r.data.message.role === 'owner');
    const id = r.data.message.id;
    r = await req('POST', '/api/chat/typing', {}); assert(r.data.ok);
    r = await req('GET', '/api/chat?since=0&open=1'); assert(r.data.messages.some(m => m.text === 'Halo dunia')); assert(r.data.typing.length >= 1);
    r = await req('POST', '/api/chat/delete', { id }); assert(r.data.ok);
    r = await req('GET', '/api/chat?since=0'); assert(!r.data.messages.some(m => m.id === id));
  });

  await test('ASSET MXM owner CRUD + like + comment', async () => {
    const fd = new FormData();
    fd.append('name', 'Test Asset'); fd.append('by', 'Tester'); fd.append('desc', 'desc'); fd.append('tier', 'free');
    fd.append('assetId', '1234567890');
    fd.append('previewFile', new Blob([Buffer.from('89504e470d0a1a0a', 'hex')], { type: 'image/png' }), 'p.png');
    let r = await req('POST', '/api/free-assets', fd);
    assert(r.data.ok, JSON.stringify(r.data));
    const id = r.data.item.id;
    r = await req('POST', `/api/free-assets/${id}/like`, {}); assert(r.data.ok && r.data.liked && r.data.likesCount === 1);
    r = await req('POST', `/api/free-assets/${id}/like`, {}); assert(r.data.ok && !r.data.liked);
    r = await req('POST', `/api/free-assets/${id}/comment`, { text: 'Mantap!' }); assert(r.data.ok && r.data.commentsCount === 1);
    r = await req('GET', `/api/free-assets/${id}`); assert(r.data.item.comments[0].isOwner === true);
    r = await req('DELETE', `/api/free-assets/${id}`); assert(r.data.ok);
    r = await req('GET', `/api/free-assets/${id}`); assert.strictEqual(r.status, 404);
  });

  await test('setup validation + reset', async () => {
    let r = await req('POST', '/api/setup', { api_key: 'short', target_id: '123' }); assert.strictEqual(r.status, 400);
    r = await req('POST', '/api/setup', { api_key: 'A'.repeat(40), target_id: '123456', target_type: 'user' }); assert(r.data.ok);
    let me = (await req('GET', '/api/me')).data; assert.strictEqual(me.api_key, true); assert.strictEqual(me.target_id, '123456');
    r = await req('POST', '/api/reset', {}); assert(r.data.ok);
    me = (await req('GET', '/api/me')).data; assert.strictEqual(me.api_key, false);
  });

  await test('roblox profile proxy (public Roblox API)', async () => {
    const r = await req('GET', '/api/roblox/profile');
    assert.strictEqual(r.status, 200);
    assert(r.data.ok === true || r.data.ok === false);
  });

  await test('toolbox search live proxy', async () => {
    const r = await req('GET', '/api/toolbox/search?query=car&category=10&page=0&limit=6');
    assert.strictEqual(r.status, 200);
    assert(Array.isArray(r.data.items) && r.data.items.length > 0, JSON.stringify(r.data).slice(0, 200));
    assert(r.data.items[0].id && r.data.items[0].name);
  });

  await test('ava search live proxy', async () => {
    const r = await req('GET', '/api/ava/search?cat=cewe&q=&page=0');
    assert.strictEqual(r.status, 200);
    assert(Array.isArray(r.data.items) && r.data.items.length > 0, JSON.stringify(r.data).slice(0, 200));
    assert(r.data.items[0].id && r.data.items[0].username);
  });

  await test('anim app.js served for logged-in user', async () => {
    const r = await req('GET', '/api/anim/app.js');
    assert.strictEqual(r.status, 200);
    const js = Buffer.from(r.data).toString();
    assert(js.includes('AnimApp'));
  });

  await test('unknown API returns JSON 404', async () => {
    const r = await req('GET', '/api/nope');
    assert.strictEqual(r.status, 404); assert.strictEqual(r.data.ok, false);
  });

  await test('non-owner cannot use owner APIs', async () => {
    const saved = cookie; cookie = '';
    const r0 = await req('GET', '/auth/discord?id=100000000000000002&name=Guest');
    assert.strictEqual(r0.status, 302);
    let me = (await req('GET', '/api/me')).data;
    assert.strictEqual(me.logged_in, true); assert.strictEqual(me.owner, false);
    let r = await req('GET', '/api/vips'); assert.strictEqual(r.status, 401);
    r = await req('POST', '/api/chat', { text: 'Guest chat' }); assert(r.data.ok && r.data.message.role === '');
    cookie = saved;
  });

  const failed = results.filter(r => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} tests passed`);
  server.kill();
  try { fs.rmSync(DATA, { recursive: true, force: true }); } catch (e) {}
  if (failed.length) { console.log('FAILED:', failed.map(f => f.name + ' → ' + f.err).join('\n')); process.exit(1); }
  process.exit(0);
})().catch(e => { console.error(e); server.kill(); process.exit(1); });
