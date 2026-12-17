'use strict';
/* Public + user API routes (mirrors every endpoint called by public/static/*.js). */
const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const cfg = require('../lib/config');
const db = require('../lib/db');
const auth = require('../lib/auth');
const rb = require('../lib/roblox');
const audio = require('../lib/audio');
const lua = require('../lib/lua');
const replace = require('../lib/replace');
const mesh = require('../lib/mesh');
const { enc, dec, parseIds, fetchJson } = require('../lib/util');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: Math.max(cfg.MAX_UPLOAD_MB, 50) * 1024 * 1024, files: 2 } });
const mediaUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 80 * 1024 * 1024, files: 2 } });

function jsonError(res, status, msg, extra) { return res.status(status).json(Object.assign({ error: msg }, extra || {})); }

function requireLogin(req, res, next) {
  const u = auth.sessionUser(req);
  if (!u) return res.status(401).json({ error: 'Harap login terlebih dahulu' });
  req.user = u;
  next();
}

const MIME_BY_EXT = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.rbxm': 'application/octet-stream', '.rbxmx': 'application/xml', '.txt': 'text/plain', '.json': 'application/json', '.lua': 'text/plain' };

function register(app) {
  /* ───────── stats / me / setup ───────── */
  app.get('/api/me', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(auth.mePayload(req));
  });

  app.get('/api/logout', (req, res) => { auth.destroySession(req, res); res.json({ ok: true }); });
  app.post('/api/logout', (req, res) => { auth.destroySession(req, res); res.json({ ok: true }); });

  app.get('/api/stats', (req, res) => {
    const d = db.get();
    const st = d.settings;
    const plans = st.plans || [];
    let promo = null;
    if (st.promotion && st.promotion.name && Number(st.promotion.percent) > 0) {
      const p = st.promotion;
      const expired = p.ends_at && p.ends_at < Date.now();
      if (!expired) promo = { name: p.name, percent: Number(p.percent), secs_left: p.ends_at ? Math.max(0, Math.round((p.ends_at - Date.now()) / 1000)) : null };
    }
    const finalPlans = plans.map(p => {
      const disc = promo ? Math.round(p.price * (1 - promo.percent / 100)) : p.price;
      return { d: p.d, label: p.label, price: p.price, final: disc };
    });
    res.json({
      visitors: d.stats.visitors, spoof_total: d.stats.spoof_total, upload_total: d.stats.upload_total,
      leaderboard: d.stats.leaderboard.slice(0, 10),
      vip: db.vipsList().filter(v => v.active).length, vips: Object.keys(d.vips).length,
      wa: st.wa || cfg.WA_OWNER, qris_version: st.qris_version || Date.now(),
      plans: finalPlans, promo,
    });
  });

  app.post('/api/setup', requireLogin, (req, res) => {
    const u = req.user;
    const apiKey = String(req.body.api_key || '').trim();
    const targetId = String(req.body.target_id || '').trim();
    const targetType = String(req.body.target_type || 'user').toLowerCase() === 'group' ? 'group' : 'user';
    if (!apiKey && !u.api_key) return jsonError(res, 400, 'API key wajib diisi');
    if (apiKey && !/^[A-Za-z0-9._\-]{20,}$/.test(apiKey)) return jsonError(res, 400, 'Format API key tidak valid');
    if (targetId && !/^\d{3,20}$/.test(targetId)) return jsonError(res, 400, 'Target ID harus angka');
    if (apiKey) u.api_key = enc(apiKey);
    if (targetId) u.target_id = targetId;
    u.target_type = targetType;
    u.updated_at = Date.now();
    db.saveSoon();
    res.json({ ok: true });
  });

  app.post('/api/reset', requireLogin, (req, res) => {
    const u = req.user;
    u.api_key = ''; u.target_id = ''; u.target_type = 'user';
    db.saveSoon();
    res.json({ ok: true });
  });

  app.get('/api/roblox/profile', requireLogin, async (req, res) => {
    const u = req.user;
    if (!u.api_key || !u.target_id) return res.json({ ok: false, error: 'Belum ada konfigurasi' });
    try {
      const p = await rb.robloxProfile(u.target_type, u.target_id);
      res.json(Object.assign({ ok: true, type: u.target_type, id: u.target_id }, p, { profile: p.not_found ? null : p }));
    } catch (e) { res.json({ ok: false, error: e.message, type: u.target_type, id: u.target_id }); }
  });

  app.get('/api/perf', (req, res) => {
    const os = require('os');
    const mem = process.memoryUsage();
    const cpus = os.cpus().length || 1;
    const load = os.loadavg ? os.loadavg()[0] : 0;
    const cpu = Math.max(0, Math.min(100, Math.round((load / cpus) * 100)));
    res.json({
      cpu, ram_mb: Math.round(mem.rss / 1048576), ram_total_mb: Math.round(os.totalmem() / 1048576),
      uptime_s: Math.round(process.uptime()), node: process.version, platform: os.platform(), cores: cpus,
    });
  });

  /* ───────── spoofer ───────── */
  app.post('/api/assetinfo', requireLogin, async (req, res) => {
    const id = rb.assetIdFrom(req.query.id || req.body.id);
    if (!id) return jsonError(res, 400, 'Asset ID tidak valid');
    try {
      const info = await rb.assetInfo(id);
      res.json(Object.assign({ ok: true }, info));
    } catch (e) { jsonError(res, 400, e.message); }
  });

  app.post('/api/spoofer/extract-file', (req, res) => {
    const fileName = String(req.body.fileName || 'file');
    const b64 = String(req.body.base64 || '').replace(/^data:[^;]+;base64,/, '');
    if (!b64) return res.status(400).json({ ok: false, error: 'File kosong.' });
    let buf;
    try { buf = Buffer.from(b64, 'base64'); } catch (e) { return res.status(400).json({ ok: false, error: 'File tidak valid.' }); }
    if (buf.length > 25e6) return res.status(400).json({ ok: false, error: 'File terlalu besar (maks 25 MB)' });
    const assetType = String(req.body.assetType || 'auto');
    const isBinaryRbxm = /\.(rbxm|rbxl)$/i.test(fileName);
    let text;
    if (isBinaryRbxm) {
      // Binary Roblox model: extract printable strings + ascii roblox URLs
      text = buf.toString('latin1').replace(/[^\x20-\x7e\r\n]+/g, '\n');
    } else {
      text = buf.toString('utf8');
    }
    try {
      const r = replace.extractFromFile(fileName, text, assetType);
      res.json(r);
    } catch (e) { res.status(400).json({ ok: false, error: e.message }); }
  });

  app.post('/api/spoofer/script-replace', requireLogin, async (req, res) => {
    const u = req.user;
    const script = String(req.body.script || '');
    if (!script.trim()) return res.json({ ok: false, error: 'Harap masukkan script terlebih dahulu!' });
    if (!u.api_key) return res.json({ ok: false, error: 'Isi API key & target dulu di menu Setup.' });
    const mode = String(req.body.mode || 'audio').toLowerCase() === 'dance' ? 'dance' : 'audio';
    const r = replace.scan(script, mode);
    if (!r.items.length) return res.json({ ok: false, error: `Tidak ada ID ${mode === 'audio' ? 'Audio' : 'Dance'} yang dikenali di script ini.` });
    const vip = db.vipInfo(u.id).vip || db.isOwner(u.id);
    if (!vip) {
      const q = db.quota(u.id);
      if (r.uniq.length > q.left) return res.json({ ok: false, error: 'Kuota mu tidak mencukupi, silahkan beli VIP untuk fitur unlimited!' });
    }
    const map = {}; const fail = {}; const rows = [];
    const assetType = mode === 'audio' ? 'Audio' : 'Animation';
    const CHUNK = 5;
    for (let i = 0; i < r.uniq.length; i += CHUNK) {
      const chunk = r.uniq.slice(i, i + CHUNK);
      for (const id of chunk) {
        if (!db.consumeQuota(u.id, 1) && !vip) { fail[id] = 'Kuota harian habis'; continue; }
        try {
          const up = await spoofOne(u, id, assetType, true);
          if (up.ok && /^\d{5,19}$/.test(String(up.new_id))) map[id] = String(up.new_id);
          else fail[id] = up.error || 'Gagal diunggah ke Roblox';
        } catch (e) { fail[id] = e.message; }
      }
    }
    const out = replace.replaceIds(script, r.items, map);
    let verified = true;
    try { verified = replace.verify(script, r.items, map, out, mode); } catch (e) { verified = false; }
    if (!verified) return res.json({ ok: false, error: 'Pemeriksaan judul/ID tidak cocok, script tidak diubah.' });
    res.json({
      ok: true, replacedScript: out, originalCount: r.items.length, uniqueCount: r.uniq.length,
      successCount: r.uniq.filter(id => map[id]).length, failedCount: r.uniq.filter(id => !map[id]).length,
      results: rows, map, fail,
    });
  });

  app.post('/api/resolve', requireLogin, async (req, res) => {
    const u = req.user;
    const apiKey = dec(u.api_key);
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    const out = [];
    const d = db.get();
    for (const it of items) {
      const id = String(it.id || ''); const op = String(it.op || '');
      const key = `${u.id}:${id}:${op}`;
      let entry = d.pending[key];
      if (!entry) { out.push({ id, state: 'fail', error: 'Operasi tidak ditemukan' }); continue; }
      const r = await rb.resolveOperation(apiKey, op);
      if (r.state === 'done') { entry.state = 'done'; entry.new_id = r.new_id; db.saveSoon(); out.push({ id, state: 'done', new_id: r.new_id }); }
      else if (r.state === 'fail') { entry.state = 'fail'; entry.error = r.error; db.saveSoon(); out.push({ id, state: 'fail', error: r.error }); }
      else out.push({ id, state: 'pending' });
    }
    res.json({ ok: true, results: out });
  });

  app.post('/api/process', requireLogin, async (req, res) => {
    const u = req.user;
    const ids = parseIds(req.body.asset_ids || '');
    const uploadFlag = req.body.upload !== false;
    const assetType = rb.normalizeAssetType(req.body.asset_type);
    const name = String(req.body.name || '').trim();
    const asyncMode = !!req.body.async;
    if (!ids.length) return jsonError(res, 400, 'Masukkan minimal satu Asset ID');
    if (uploadFlag && !u.api_key) return jsonError(res, 400, 'Isi API key & target dulu di menu Setup.');
    if (uploadFlag) {
      const vip = db.vipInfo(u.id).vip || db.isOwner(u.id);
      if (!vip) {
        const q = db.quota(u.id);
        if (q.used >= q.limit) return jsonError(res, 403, `Jatah gratis ${q.limit}x per 24 jam habis. Tunggu reset atau upgrade VIP.`);
        if (ids.length > q.left) return jsonError(res, 403, 'Kuota mu tidak mencukupi, silahkan beli VIP untuk fitur unlimited!');
      }
    }
    const run = async () => {
      const results = [];
      for (const id of ids) {
        const r = await spoofOne(u, id, assetType, uploadFlag, { name: ids.length === 1 ? name : '' });
        results.push(r);
      }
      const d = db.get();
      const okCount = results.filter(r => r.ok).length;
      if (okCount) {
        db.addLeaderboard(u.id, u.name || u.username, 'Web', uploadFlag ? 'spoof' : 'spoof', okCount);
      }
      db.saveSoon();
      return { ok: true, results };
    };
    if (asyncMode) {
      const jobId = db.uid(12);
      const d = db.get();
      d.jobs[jobId] = { status: 'run', created_at: Date.now(), result: null, error: '' };
      db.saveSoon();
      run().then(result => { d.jobs[jobId].status = 'done'; d.jobs[jobId].result = result; db.saveSoon(); })
        .catch(e => { d.jobs[jobId].status = 'error'; d.jobs[jobId].error = e.message; db.saveSoon(); });
      return res.json({ ok: true, async: true, jobId });
    }
    try { res.json(await run()); }
    catch (e) { jsonError(res, 500, e.message); }
  });

  app.post('/api/job/status', requireLogin, (req, res) => {
    const d = db.get();
    const id = String(req.query.id || req.body.id || '');
    const j = d.jobs[id];
    if (!j) return res.status(404).json({ ok: false, status: 'error', error: 'Job tidak ditemukan' });
    res.json({ ok: true, id, status: j.status, result: j.result, error: j.error });
  });
  app.get('/api/job/status', requireLogin, (req, res) => {
    const d = db.get();
    const j = d.jobs[String(req.query.id || '')];
    if (!j) return res.status(404).json({ ok: false, status: 'error', error: 'Job tidak ditemukan' });
    res.json({ ok: true, status: j.status, result: j.result, error: j.error });
  });

  /* ───────── audio: fetch info + batch ───────── */
  app.post('/api/audio/fetch-info', requireLogin, async (req, res) => {
    try {
      const r = await audio.fetchInfo(req.body.url);
      res.json(r);
    } catch (e) { res.json({ ok: false, error: e.message }); }
  });

  app.post('/api/audio/process-batch', requireLogin, async (req, res) => {
    const u = req.user;
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    const speed = Number(req.body.speed) || 0.43;
    if (!items.length) return res.json({ ok: false, error: 'Antrean audio masih kosong!' });
    if (!u.api_key) return res.json({ ok: false, error: 'Isi API key Roblox di menu Setup dulu!' });
    const out = [];
    for (const it of items) {
      const tmpBase = path.join(cfg.UPLOADS_DIR, 'tmp_dl_' + db.uid(10));
      try {
        const dl = await audio.downloadUrlAudio(it.url, tmpBase);
        const conv = await audio.convertAudio(dl.file, { convert: true, speed, name: it.customTitle || dl.title, defaultName: dl.title });
        audio.cleanTmp(tmpBase);
        try { if (fs.existsSync(dl.file)) fs.unlinkSync(dl.file); } catch (e) {}
        const mp3 = fs.readFileSync(path.join(cfg.UPLOADS_DIR, conv.file));
        const up = await rb.uploadAssetAndWait(dec(u.api_key), u.target_type, u.target_id, 'Audio', conv.name || dl.title, mp3, (conv.name || 'audio') + '.mp3', 'audio/mpeg', 180000);
        try { fs.unlinkSync(path.join(cfg.UPLOADS_DIR, conv.file)); } catch (e) {}
        db.addHistory(u.id, { title: it.customTitle || dl.title, assetId: String(up.assetId), speed, targetName: u.target_id, kind: 'audio' });
        db.addLeaderboard(u.id, u.name || u.username, 'Web', 'upload', 1);
        db.consumeQuota(u.id, 1);
        try { db.addLeaderboard(u.id, u.name || u.username, 'Web', 'spoof', 1); } catch (e) {}
        out.push({ ok: true, title: it.customTitle || dl.title, assetId: String(up.assetId), speed });
      } catch (e) {
        audio.cleanTmp(tmpBase);
        out.push({ ok: false, title: it.customTitle || it.url || 'Audio', error: e.message });
      }
    }
    db.saveSoon();
    res.json({ ok: true, items: out });
  });

  /* ───────── audio upload: prepare + send ───────── */
  app.post('/api/upload/audio/prepare', requireLogin, upload.single('file'), async (req, res) => {
    const u = req.user;
    const convert = String(req.body.convert || '0') === '1';
    const speed = parseFloat(String(req.body.speed || '').replace(',', '.'));
    const name = String(req.body.name || '').trim();
    const link = String(req.body.link || '').trim();
    if (convert && !(Number.isFinite(speed) && speed >= 0.1 && speed <= 1)) return jsonError(res, 400, 'PlaybackSpeed harus antara 0.1 dan 1.0.');
    let tmpBase = null, inputFile = null, title = name;
    try {
      if (req.file) {
        inputFile = path.join(cfg.UPLOADS_DIR, 'tmp_in_' + db.uid(10) + (path.extname(req.file.originalname || '') || '.audio'));
        fs.writeFileSync(inputFile, req.file.buffer);
        title = title || path.basename(req.file.originalname || 'Audio', path.extname(req.file.originalname || ''));
      } else if (link) {
        tmpBase = path.join(cfg.UPLOADS_DIR, 'tmp_dl_' + db.uid(10));
        const dl = await audio.downloadUrlAudio(link, tmpBase);
        inputFile = dl.file; title = title || dl.title;
      } else return jsonError(res, 400, 'Pilih file audio atau tempel link dulu.');
      const conv = await audio.convertAudio(inputFile, { convert, speed: Number.isFinite(speed) ? speed : 0, name: title || 'Audio Roblox' });
      if (inputFile && !inputFile.includes('tmp_dl_')) { try { fs.unlinkSync(inputFile); } catch (e) {} }
      if (tmpBase) audio.cleanTmp(tmpBase);
      res.json(Object.assign({ ok: true }, conv));
    } catch (e) {
      if (inputFile) { try { fs.unlinkSync(inputFile); } catch (err) {} }
      if (tmpBase) audio.cleanTmp(tmpBase);
      jsonError(res, 400, e.message);
    }
  });

  app.post('/api/upload/audio/send', requireLogin, async (req, res) => {
    const u = req.user;
    if (!u.api_key) return jsonError(res, 400, 'Isi API key & target dulu di menu Setup.');
    const file = path.basename(String(req.body.file || ''));
    const name = String(req.body.name || 'Audio').trim().slice(0, 50) || 'Audio';
    const fp = path.join(cfg.UPLOADS_DIR, file);
    if (!file || !fs.existsSync(fp)) return jsonError(res, 400, 'File audio belum diproses.');
    try {
      const buf = fs.readFileSync(fp);
      const up = await rb.uploadAssetAndWait(dec(u.api_key), u.target_type, u.target_id, 'Audio', name, buf, file.endsWith('.mp3') ? file : (file + '.mp3'), 'audio/mpeg', 180000);
      db.consumeQuota(u.id, 1);
      db.addLeaderboard(u.id, u.name || u.username, 'Web', 'upload', 1);
      db.addHistory(u.id, { title: name, assetId: String(up.assetId), speed: null, targetName: u.target_id, kind: 'audio' });
      res.json({ ok: true, asset_id: String(up.assetId) });
    } catch (e) { jsonError(res, 400, e.message); }
  });

  app.post('/api/upload/decal', requireLogin, upload.single('file'), async (req, res) => {
    const u = req.user;
    if (!u.api_key) return jsonError(res, 400, 'Isi API key & target dulu di menu Setup.');
    if (!req.file) return jsonError(res, 400, 'Pilih gambar dulu.');
    const ext = path.extname(req.file.originalname || '.png').toLowerCase();
    const mime = MIME_BY_EXT[ext] || req.file.mimetype || 'image/png';
    if (!/^image\/(png|jpeg|bmp|webp|gif)$/.test(mime)) return jsonError(res, 400, 'Format harus PNG, JPG, atau BMP');
    const name = (String(req.body.name || '').trim() || path.basename(req.file.originalname || 'Decal', path.extname(req.file.originalname || ''))).slice(0, 50);
    try {
      const up = await rb.uploadAssetAndWait(dec(u.api_key), u.target_type, u.target_id, 'Decal', name, req.file.buffer, req.file.originalname || (name + ext), mime, 150000);
      db.consumeQuota(u.id, 1);
      db.addLeaderboard(u.id, u.name || u.username, 'Web', 'upload', 1);
      db.addHistory(u.id, { title: name, assetId: String(up.assetId), targetName: u.target_id, kind: 'decal' });
      res.json({ ok: true, asset_id: String(up.assetId) });
    } catch (e) { jsonError(res, 400, e.message); }
  });

  app.post('/api/upload/model', requireLogin, upload.single('file'), async (req, res) => {
    const u = req.user;
    if (!u.api_key) return jsonError(res, 400, 'Isi API key & target dulu di menu Setup.');
    if (!req.file) return jsonError(res, 400, 'Pilih file .rbxm dulu.');
    const ext = path.extname(req.file.originalname || '').toLowerCase();
    if (!['.rbxm', '.rbxmx'].includes(ext)) return jsonError(res, 400, 'Format harus .rbxm');
    if (req.file.size > cfg.MAX_MODEL_MB * 1048576) return jsonError(res, 400, `File terlalu besar (maks ${cfg.MAX_MODEL_MB} MB)`);
    const name = (String(req.body.name || '').trim() || path.basename(req.file.originalname || 'Model', ext)).slice(0, 50);
    const mime = ext === '.rbxmx' ? 'model/x-rbxm' : 'model/x-rbxm';
    try {
      const up = await rb.uploadAssetAndWait(dec(u.api_key), u.target_type, u.target_id, 'Model', name, req.file.buffer, req.file.originalname || (name + ext), mime, 180000);
      db.consumeQuota(u.id, 1);
      db.addLeaderboard(u.id, u.name || u.username, 'Web', 'upload', 1);
      db.addHistory(u.id, { title: name, assetId: String(up.assetId), targetName: u.target_id, kind: 'model' });
      res.json({ ok: true, asset_id: String(up.assetId) });
    } catch (e) { jsonError(res, 400, e.message); }
  });

  /* files & previews (generated audio) */
  app.get('/api/files/:name', (req, res) => {
    const name = path.basename(String(req.params.name || ''));
    const fp = path.join(cfg.UPLOADS_DIR, name);
    if (!name || !fs.existsSync(fp)) return res.status(404).send('Not Found');
    const ext = path.extname(name).toLowerCase();
    res.setHeader('Content-Type', MIME_BY_EXT[ext] || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${name.replace(/"/g, '')}"`);
    fs.createReadStream(fp).pipe(res);
  });
  app.get('/api/preview/:name', (req, res) => {
    const name = path.basename(String(req.params.name || ''));
    const fp = path.join(cfg.UPLOADS_DIR, name);
    if (!name || !fs.existsSync(fp)) return res.status(404).send('Not Found');
    res.setHeader('Content-Type', MIME_BY_EXT[path.extname(name).toLowerCase()] || 'audio/mpeg');
    res.setHeader('Accept-Ranges', 'bytes');
    fs.createReadStream(fp).pipe(res);
  });

  /* ───────── grant permission ───────── */
  app.post('/api/grant', requireLogin, async (req, res) => {
    const u = req.user;
    if (!db.vipInfo(u.id).vip && !db.isOwner(u.id)) return jsonError(res, 403, 'Fitur Grant Animasi & Audio khusus member VIP! Silakan upgrade VIP.');
    if (!u.api_key) return jsonError(res, 400, 'Isi API key & target dulu di menu Setup.');
    const gameInput = String(req.body.game || '').trim();
    const commInput = String(req.body.community || '').trim();
    const type = String(req.body.type || 'audio').toLowerCase() === 'animation' ? 'animation' : 'audio';
    const typeName = type === 'animation' ? 'Animasi' : 'Audio';
    const ids = [...new Set(parseIds(req.body.asset_ids || ''))];
    if (!gameInput && !commInput) return jsonError(res, 400, 'Masukkan Place ID / Link Game atau ID / Link Komunitas target Roblox!');
    if (!ids.length) return jsonError(res, 400, `Masukkan minimal 1 Asset ID ${typeName}!`);
    try {
      let subjectId, subjectType = 'Universe', placeId = null, universeId = null, gameName = 'Roblox Game';
      const isCommunity = !gameInput && commInput || (/communities|groups/i.test(gameInput + ' ' + commInput) && /communities|groups/i.test(commInput || gameInput));
      if (isCommunity) {
        subjectType = 'Group';
        subjectId = rb.extractId(commInput || gameInput);
        if (!subjectId) throw new Error('ID komunitas tidak valid');
        const p = await rb.robloxProfile('group', subjectId);
        gameName = p.name || ('Group ' + subjectId);
      } else {
        const src = gameInput || commInput;
        const conv = await rb.placeToUniverse(src);
        placeId = conv.placeId; universeId = conv.universeId; subjectId = universeId;
        const g = await rb.universeDetails(universeId);
        if (g) { gameName = g.name || g.Name || gameName; if (g.creator && g.creator.name) gameName += ' · by ' + g.creator.name; }
      }
      const results = await rb.grantPermissions(dec(u.api_key), ids, subjectId, subjectType, 'Use');
      const okIds = results.filter(r => r.ok).map(r => r.id);
      const failed = results.filter(r => !r.ok);
      if (!okIds.length) {
        const msg = failed[0] && failed[0].error ? failed[0].error : 'Gagal memberikan izin. Pastikan API key punya Asset Permissions Write & IP 0.0.0.0/0.';
        return jsonError(res, 400, msg);
      }
      res.json({
        ok: true, gameName, placeId, universeId: universeId || subjectId, assetType: typeName,
        totalSuccess: okIds.length, totalRequested: ids.length, targetIds: okIds,
        failed, message: `Berhasil memberikan izin ${okIds.length}/${ids.length} ${typeName}!`,
      });
    } catch (e) { jsonError(res, 400, e.message); }
  });

  /* ───────── toolbox + ava ───────── */
  app.get('/api/toolbox/search', requireLogin, async (req, res) => {
    try {
      const r = await rb.toolboxSearch(req.query.query, req.query.category, req.query.page, req.query.limit);
      res.json(r);
    } catch (e) { res.status(502).json({ ok: false, error: e.message, items: [], total: 0 }); }
  });

  app.get('/api/ava/search', requireLogin, async (req, res) => {
    try {
      const r = await rb.avaSearch(req.query.cat, req.query.q, Number(req.query.page || 0));
      r.page = Number(r.page || 0);
      res.json(r);
    } catch (e) { res.json({ ok: false, error: e.message, items: [] }); }
  });

  /* ───────── history audio ───────── */
  app.get('/api/audio/history', requireLogin, (req, res) => {
    const u = req.user;
    const entries = (u.history || []).map(e => Object.assign({}, e));
    res.json({ ok: true, entries });
  });
  app.delete('/api/audio/history/:id', requireLogin, (req, res) => {
    const u = req.user;
    const id = String(req.params.id || '');
    u.history = (u.history || []).filter(e => e.id !== id);
    db.saveSoon();
    res.json({ ok: true });
  });
  app.delete('/api/audio/history', requireLogin, (req, res) => {
    const u = req.user;
    const id = String(req.query.id || '');
    u.history = (u.history || []).filter(e => e.id !== id);
    db.saveSoon();
    res.json({ ok: true });
  });
  app.get('/api/audio/history/download', requireLogin, (req, res) => {
    const u = req.user;
    const id = String(req.query.id || '');
    const e = (u.history || []).find(x => x.id === id);
    if (!e) return res.status(404).send('Not Found');
    const txt = db.historyText(e);
    const fname = `mchlern_history_${e.assetId || e.id}.txt`;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fname}"`);
    res.send(txt);
  });

  /* ───────── mesh: export glb / upload / job ───────── */
  app.post('/api/mesh/export', requireLogin, (req, res) => {
    try {
      const { glb } = mesh.exportGlb(req.body || {});
      res.setHeader('Content-Type', 'model/gltf-binary');
      res.setHeader('Content-Disposition', 'attachment; filename="mesh.glb"');
      res.send(glb);
    } catch (e) { res.status(400).json({ ok: false, error: e.message }); }
  });

  app.post('/api/mesh/upload', requireLogin, (req, res) => {
    const u = req.user;
    const vip = db.vipInfo(u.id).vip || db.isOwner(u.id);
    if (!vip) return jsonError(res, 403, 'Fitur ini khusus VIP. Upgrade dulu ya!');
    if (!u.api_key) return jsonError(res, 400, 'Isi API key & target dulu di menu Setup.');
    const jobId = db.uid(10);
    const d = db.get();
    d.mesh_jobs[jobId] = { state: 'run', step: 'Menyiapkan mesh', error: '', result: null, created_at: Date.now() };
    db.saveSoon();
    const body = req.body || {};
    const apiKey = dec(u.api_key);
    (async () => {
      const job = d.mesh_jobs[jobId];
      try {
        let built;
        if (body.mode === 'textured' && body.geom) {
          built = texturedFromGeom(body);
        } else {
          built = mesh.buildFromBody(body);
        }
        job.step = 'Mengunggah ke Roblox';
        let result;
        if (body.mode === 'textured') result = await mesh.uploadTextured(apiKey, u.target_type, u.target_id, body, built);
        else result = await mesh.uploadBuilt(apiKey, u.target_type, u.target_id, built, body);
        const out = { mesh_id: result.mesh_id || null, model_id: result.model_id || null, texture_id: result.texture_id || null, tex_resolved: !!result.tex_resolved, parts: result.parts || null };
        if (result.parts) out.parts = result.parts.map(p => ({ mesh_id: p.mesh_id || p.model_id, model_id: p.model_id || null, rgb: p.rgb, size: p.size, offset: p.offset }));
        job.result = out; job.state = 'done';
        db.consumeQuota(u.id, 1);
        db.addLeaderboard(u.id, u.name || u.username, 'Web', 'upload', 1);
        db.addHistory(u.id, { title: body.name || 'DecalMesh', assetId: out.mesh_id || out.model_id || out.texture_id || '', targetName: u.target_id, kind: 'mesh' });
        db.saveSoon();
      } catch (e) {
        job.state = 'error'; job.error = e.message; db.saveSoon();
      }
    })();
    res.json({ ok: true, job: jobId });
  });

  app.get('/api/mesh/job', requireLogin, (req, res) => {
    const d = db.get();
    const j = d.mesh_jobs[String(req.query.id || '')];
    if (!j) return res.status(404).json({ ok: false, error: 'Job tidak ditemukan' });
    res.json(j);
  });

  /* ───────── anim page script (skeleton parity; video-to-animation client app) ───────── */
  app.get('/api/anim/app.js', requireLogin, (req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.send(animAppScript());
  });

  /* ───────── ASSET MXM (free assets) ───────── */
  app.get('/api/free-assets', (req, res) => {
    const d = db.get();
    const u = auth.sessionUser(req);
    const publicList = (it) => {
      const liked = !!(u && Array.isArray(it.likes) && it.likes.includes(u.id));
      const hasFile = !!it.hasFile || !!it._filePath || !!fs.existsSync(faPath(it.id, 'file'));
      return {
        id: it.id, name: it.name, by: it.by, desc: it.desc || '', tier: it.tier || 'free', price: it.price || '',
        mapUrl: it.mapUrl || '', assetId: it.assetId || '', hasFile, fileName: it.fileName || '', fileSize: it.fileSize || 0,
        hasPreview: it.hasPreview !== undefined ? !!it.hasPreview : !!fs.existsSync(faPath(it.id, 'media')),
        previewType: it.previewType || '', previewUrl: '/api/free-assets/media/' + it.id,
        downloadUrl: it.tier === 'paid' ? null : (hasFile ? '/api/free-assets/download/' + it.id : null),
        likesCount: Array.isArray(it.likes) ? it.likes.length : 0, liked,
        commentsCount: Array.isArray(it.comments) ? it.comments.length : 0, createdAt: it.createdAt || Date.now(),
      };
    };
    if (req.query.owner === '1') {
      if (!u || !db.isOwner(u.id)) return res.status(403).json({ ok: false, error: 'Khusus Owner.' });
      return res.json({ ok: true, items: d.free_assets.map(it => Object.assign(publicList(it), { hasPreview: !!fs.existsSync(faPath(it.id, 'media')) || it.hasPreview, previewType: it.previewType || '' })) });
    }
    res.json({ ok: true, items: d.free_assets.map(publicList) });
  });

  app.get('/api/free-assets/media/:id', (req, res) => {
    const it = db.get().free_assets.find(x => x.id === req.params.id);
    if (!it) return res.status(404).send('Not Found');
    const p = faPath(it.id, 'media');
    if (!fs.existsSync(p)) return res.status(404).send('Not Found');
    res.setHeader('Content-Type', it.mediaMime || 'image/png');
    fs.createReadStream(p).pipe(res);
  });

  app.get('/api/free-assets/download/:id', (req, res) => {
    const it = db.get().free_assets.find(x => x.id === req.params.id);
    if (!it || it.tier === 'paid') return res.status(404).send('Not Found');
    const p = faPath(it.id, 'file');
    if (!fs.existsSync(p)) return res.status(404).send('Not Found');
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${(it.fileName || 'asset.rbxm').replace(/"/g, '')}"`);
    fs.createReadStream(p).pipe(res);
  });

  app.get('/api/free-assets/:id', (req, res) => {
    const it = db.get().free_assets.find(x => x.id === req.params.id);
    if (!it) return res.status(404).json({ ok: false, error: 'Aset tidak ditemukan.' });
    const u = auth.sessionUser(req);
    const liked = !!(u && Array.isArray(it.likes) && it.likes.includes(u.id));
    const hasFile = !!it.hasFile || fs.existsSync(faPath(it.id, 'file'));
    res.json({
      ok: true,
      item: {
        id: it.id, name: it.name, by: it.by, desc: it.desc || '', tier: it.tier || 'free', price: it.price || '',
        mapUrl: it.mapUrl || '', assetId: it.assetId || '', hasFile, fileName: it.fileName || '', fileSize: it.fileSize || 0,
        hasPreview: it.hasPreview !== undefined ? !!it.hasPreview : fs.existsSync(faPath(it.id, 'media')),
        previewType: it.previewType || '', previewUrl: '/api/free-assets/media/' + it.id,
        downloadUrl: it.tier === 'paid' ? null : (hasFile ? '/api/free-assets/download/' + it.id : null),
        likesCount: Array.isArray(it.likes) ? it.likes.length : 0, liked,
        commentsCount: Array.isArray(it.comments) ? it.comments.length : 0,
        createdAt: it.createdAt || Date.now(),
        comments: (it.comments || []).map(c => ({ name: c.name, text: c.text, createdAt: c.createdAt, isOwner: !!c.isOwner })),
      },
    });
  });

  app.post('/api/free-assets/:id/like', (req, res) => {
    const u = auth.sessionUser(req);
    if (!u) return res.status(401).json({ ok: false, error: 'Sign in Discord dulu untuk memberi like.' });
    const it = db.get().free_assets.find(x => x.id === req.params.id);
    if (!it) return res.status(404).json({ ok: false, error: 'Aset tidak ditemukan.' });
    if (!Array.isArray(it.likes)) it.likes = [];
    const idx = it.likes.indexOf(u.id);
    if (idx >= 0) it.likes.splice(idx, 1); else it.likes.push(u.id);
    db.saveSoon();
    res.json({ ok: true, liked: idx < 0, likesCount: it.likes.length });
  });

  app.post('/api/free-assets/:id/comment', (req, res) => {
    const u = auth.sessionUser(req);
    if (!u) return res.status(401).json({ ok: false, error: 'Sign in Discord dulu untuk menulis komentar.' });
    if (u.banned) return res.status(403).json({ ok: false, error: 'Akunmu diblokir.' });
    const it = db.get().free_assets.find(x => x.id === req.params.id);
    if (!it) return res.status(404).json({ ok: false, error: 'Aset tidak ditemukan.' });
    const text = String(req.body.text || '').trim().slice(0, 600);
    if (!text) return res.status(400).json({ ok: false, error: 'Komentar tidak boleh kosong.' });
    if (!Array.isArray(it.comments)) it.comments = [];
    it.comments.push({ name: u.name || u.username, text, createdAt: Date.now(), isOwner: db.isOwner(u.id), uid: u.id });
    db.saveSoon();
    res.json({ ok: true, comments: it.comments.map(c => ({ name: c.name, text: c.text, createdAt: c.createdAt, isOwner: !!c.isOwner })), commentsCount: it.comments.length });
  });

  /* owner upload/edit/delete free assets */
  app.post('/api/free-assets', mediaUpload.fields([{ name: 'assetFile', maxCount: 1 }, { name: 'previewFile', maxCount: 1 }]), (req, res) => {
    const u = auth.sessionUser(req);
    if (!u || !db.isOwner(u.id)) return res.status(403).json({ ok: false, error: 'Khusus Owner.' });
    const name = String(req.body.name || '').trim().slice(0, 120);
    if (!name) return res.status(400).json({ ok: false, error: 'Name Aset wajib diisi.' });
    try { return saveFreeAsset(req, res, null); } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  app.put('/api/free-assets/:id', mediaUpload.fields([{ name: 'assetFile', maxCount: 1 }, { name: 'previewFile', maxCount: 1 }]), (req, res) => {
    const u = auth.sessionUser(req);
    if (!u || !db.isOwner(u.id)) return res.status(403).json({ ok: false, error: 'Khusus Owner.' });
    try { return saveFreeAsset(req, res, req.params.id); } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });

  app.delete('/api/free-assets/:id', (req, res) => {
    const u = auth.sessionUser(req);
    if (!u || !db.isOwner(u.id)) return res.status(403).json({ ok: false, error: 'Khusus Owner.' });
    const d = db.get();
    const idx = d.free_assets.findIndex(x => x.id === req.params.id);
    if (idx < 0) return res.status(404).json({ ok: false, error: 'Aset tidak ditemukan.' });
    const it = d.free_assets[idx];
    d.free_assets.splice(idx, 1);
    for (const kind of ['media', 'file']) { try { const p = faPath(it.id, kind); if (fs.existsSync(p)) fs.unlinkSync(p); } catch (e) {} }
    db.saveSoon();
    res.json({ ok: true });
  });

  /* ───────── banners (public) ───────── */
  app.get('/api/verify/banner', (req, res) => {
    const st = db.get().settings;
    res.json({ ok: true, url: absUrl(req, st.verify_banner_url || '/static/verify_banner.gif') + (st.verify_banner_updated ? '?v=' + st.verify_banner_updated : ''), updatedAt: st.verify_banner_updated || 0 });
  });
  app.get('/api/invite/banner', (req, res) => {
    const st = db.get().settings;
    res.json({ ok: true, url: absUrl(req, st.invite_banner_url || '/static/invite_banner.gif') + (st.invite_banner_updated ? '?v=' + st.invite_banner_updated : ''), updatedAt: st.invite_banner_updated || 0 });
  });

  /* ───────── gate WA ───────── */
  app.post('/api/gate/wa', requireLogin, (req, res) => {
    const u = req.user;
    const id = String(req.body.id || '');
    u.gate = u.gate || { discord: false, wa: [] };
    if (id && !u.gate.wa.includes(id)) u.gate.wa.push(id);
    db.saveSoon();
    res.json({ ok: true, gate: auth.buildGate(u) });
  });

  /* ───────── global chat ───────── */
  app.get('/api/chat', requireLogin, (req, res) => {
    const u = req.user;
    const d = db.get();
    const since = Number(req.query.since || 0);
    const open = String(req.query.open || '') === '1';
    const msgs = d.chats.filter(m => m.id > since).slice(-200).map(m => ({
      id: m.id, uid: m.uid, name: m.name, avatar: m.avatar || '', role: m.role || '', text: m.text, t: m.t,
    }));
    // typing: refresh current user when open
    if (open) d.typing[u.id] = { name: u.name || u.username, t: Date.now() };
    const now = Date.now();
    const typing = Object.values(d.typing).filter(x => now - x.t < 6000).map(x => x.name).filter((v, i, a) => a.indexOf(v) === i);
    // online: users with sessions active (approx via typing + sessions count)
    const online = Math.max(1, Object.keys(d.sessions).length);
    let last = since;
    d.chats.forEach(m => { if (m.id > last) last = m.id; });
    res.json({ ok: true, me: u.id, owner: db.isOwner(u.id), online, messages: msgs, removed: [], typing, last });
  });

  app.post('/api/chat', requireLogin, (req, res) => {
    const u = req.user;
    if (u.banned) return res.status(403).json({ ok: false, error: 'Akunmu diblokir.' });
    const text = String(req.body.text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (!text) return res.status(400).json({ ok: false, error: 'Pesan tidak boleh kosong.' });
    const d = db.get();
    const id = (d.chats.length ? d.chats[d.chats.length - 1].id : 0) + 1;
    const role = db.isOwner(u.id) ? 'owner' : db.vipInfo(u.id).vip ? 'vip' : '';
    const m = { id, uid: u.id, name: u.name || u.username, avatar: auth.avatarUrl(u), role, text, t: Date.now() };
    d.chats.push(m);
    if (d.chats.length > 500) d.chats.splice(0, d.chats.length - 500);
    delete d.typing[u.id];
    db.saveSoon();
    res.json({ ok: true, message: m });
  });

  app.post('/api/chat/typing', requireLogin, (req, res) => {
    const u = req.user;
    db.get().typing[u.id] = { name: u.name || u.username, t: Date.now() };
    res.json({ ok: true });
  });

  app.post('/api/chat/delete', requireLogin, (req, res) => {
    const u = req.user;
    const id = Number(req.body.id);
    const d = db.get();
    const idx = d.chats.findIndex(m => m.id === id);
    if (idx < 0) return res.status(404).json({ ok: false, error: 'Pesan tidak ditemukan.' });
    if (d.chats[idx].uid !== u.id && !db.isOwner(u.id)) return res.status(403).json({ ok: false, error: 'Tidak bisa menghapus pesan orang lain.' });
    d.chats.splice(idx, 1);
    db.saveSoon();
    res.json({ ok: true });
  });
}

/* helpers */
function faPath(id, kind) { return path.join(cfg.DATA_DIR, 'free-assets', id + '.' + (kind === 'media' ? 'media' : 'file')); }

function absUrl(req, u) {
  if (/^https?:\/\//i.test(u)) return u;
  const base = cfg.BASE_URL || ((req.protocol || 'http') + '://' + (req.get('host') || ('localhost:' + cfg.PORT)));
  return base.replace(/\/$/, '') + (u.startsWith('/') ? u : '/' + u);
}

function saveFreeAsset(req, res, editId) {
  const d = db.get();
  const b = req.body || {};
  const name = String(b.name || '').trim().slice(0, 120);
  if (!name) return res.status(400).json({ ok: false, error: 'Name Aset wajib diisi.' });
  const tier = b.tier === 'paid' ? 'paid' : 'free';
  const assetFile = req.files && req.files.assetFile && req.files.assetFile[0];
  const previewFile = req.files && req.files.previewFile && req.files.previewFile[0];
  let it = editId ? d.free_assets.find(x => x.id === editId) : null;
  if (editId && !it) return res.status(404).json({ ok: false, error: 'Aset tidak ditemukan.' });
  if (!editId && tier === 'free' && !assetFile && !String(b.assetId || '').trim()) return res.status(400).json({ ok: false, error: 'Upload file (.rbxm/.rbxl) atau isi Asset ID.' });
  if (!it) {
    it = { id: db.uid(12), likes: [], comments: [], createdAt: Date.now() };
    d.free_assets.unshift(it);
  }
  it.name = name;
  it.by = String(b.by || '').trim().slice(0, 80) || 'MXM Studio';
  it.desc = String(b.desc || '').slice(0, 4000);
  it.tier = tier;
  it.price = String(b.price || '').trim().slice(0, 50);
  const mapUrl = String(b.mapUrl || '').trim().slice(0, 500);
  it.mapUrl = /^https?:\/\//i.test(mapUrl) ? mapUrl : '';
  it.assetId = String(b.assetId || '').replace(/\D/g, '').slice(0, 19);
  it.updatedAt = Date.now();
  const dir = path.join(cfg.DATA_DIR, 'free-assets');
  fs.mkdirSync(dir, { recursive: true });
  if (assetFile) {
    fs.writeFileSync(faPath(it.id, 'file'), assetFile.buffer);
    it.fileName = String(assetFile.originalname || 'asset.rbxm').replace(/[\\/:*?"<>|]/g, '_');
    it.fileSize = assetFile.size;
    it.hasFile = true;
  }
  if (previewFile) {
    fs.writeFileSync(faPath(it.id, 'media'), previewFile.buffer);
    const mt = String(previewFile.mimetype || '');
    it.previewType = /^video\//.test(mt) || /\.(mp4|webm|mov|mkv)$/i.test(previewFile.originalname || '') ? 'video' : 'image';
    it.hasPreview = true;
    it.mediaMime = /^video\//.test(mt) ? mt : (mt || 'image/png');
  }
  db.saveSoon(true);
  return res.json({ ok: true, item: { id: it.id, name: it.name, by: it.by, tier: it.tier, price: it.price } });
}

/* Spoof one asset: download public content, upload to user's account (create asset op).
   Returns { id, ok, new_id, op, name, type, creator, error } */
async function spoofOne(u, rawId, assetType, uploadFlag, opts = {}) {
  const id = String(rawId);
  const apiKey = dec(u.api_key);
  let info = null;
  try { info = await rb.assetInfo(id); } catch (e) { info = null; }
  const type = (!assetType || assetType === 'auto') ? (info && info.type && info.type !== 'Asset' ? info.type : 'Decal') : assetType;
  const name = (opts.name || '').trim() || (info && info.name) || ('Asset ' + id);
  const out = { id, ok: false, new_id: '', op: '', name, type, creator: (info && info.creator) || '', error: '' };
  if (!uploadFlag) {
    try {
      const dl = await rb.downloadAsset(id, apiKey);
      out.ok = true; out.new_id = ''; out.size = dl.buffer.length;
      db.addLeaderboard(u.id, u.name || u.username, 'Web', 'spoof', 0);
      return out;
    } catch (e) { out.error = e.message; return out; }
  }
  // quota (consume only on success, but pre-check)
  const vip = db.vipInfo(u.id).vip || db.isOwner(u.id);
  if (!vip) {
    const q = db.quota(u.id);
    if (q.used >= q.limit) { out.error = `Jatah gratis ${q.limit}x per 24 jam habis. Tunggu reset atau upgrade VIP.`; return out; }
  }
  try {
    const dl = await rb.downloadAsset(id, apiKey);
    const extMap = { Audio: '.mp3', Decal: '.png', Image: '.png', Model: '.rbxm', Animation: '.rbxm', Mesh: '.mesh', MeshPart: '.mesh' };
    const ext = extMap[type] || '.bin';
    const mimeMap = { Audio: 'audio/mpeg', Decal: 'image/png', Image: 'image/png', Model: 'model/x-rbxm', Animation: 'model/x-rbxm' };
    const mime = mimeMap[type] || 'application/octet-stream';
    const rbxmMagic = dl.buffer.subarray(0, 8).toString('latin1') === '<roblox!';
    let upType = type;
    let fileBuf = dl.buffer, fileName = 'asset' + ext, mimeType = mime;
    if ((type === 'Audio' || type === 'Decal' || type === 'Image') && !rbxmMagic && dl.contentType) {
      mimeType = dl.contentType.split(';')[0] || mime;
      if (/mp3|mpeg/.test(mimeType)) fileName = 'audio.mp3';
      else if (/ogg/.test(mimeType)) fileName = 'audio.ogg';
      else if (/wav/.test(mimeType)) fileName = 'audio.wav';
      else if (/png/.test(mimeType)) fileName = 'image.png';
      else if (/jpe?g/.test(mimeType)) fileName = 'image.jpg';
    }
    const op = await rb.createAsset(apiKey, u.target_type, u.target_id, upType, name, '', fileBuf, fileName, mimeType);
    const d = db.get();
    const key = `${u.id}:${id}:${op.operationId}`;
    d.pending[key] = { state: 'pending', new_id: '', error: '', op: op.operationId, t: Date.now(), target: u.target_id, asset: id };
    db.saveSoon();
    out.ok = true; out.new_id = 'pending'; out.op = op.operationId;
    db.consumeQuota(u.id, 1);
    // fast path: wait briefly to resolve (most small assets finish in seconds)
    for (let i = 0; i < 6; i++) {
      await rb.sleep(1200);
      const r = await rb.resolveOperation(apiKey, op.operationId);
      if (r.state === 'done') { d.pending[key].state = 'done'; d.pending[key].new_id = r.new_id; out.new_id = r.new_id; break; }
      if (r.state === 'fail') { d.pending[key].state = 'fail'; d.pending[key].error = r.error; out.ok = false; out.new_id = ''; out.error = r.error; break; }
    }
    if (out.ok) db.addLeaderboard(u.id, u.name || u.username, 'Web', 'spoof', 1);
    db.saveSoon();
    return out;
  } catch (e) {
    out.ok = false; out.error = e.message;
    return out;
  }
}

function texturedFromGeom(body) {
  const g = body.geom || {};
  if (!Array.isArray(g.positions) || !Array.isArray(g.indices)) throw new Error('Data geometri tekstur tidak valid');
  const meshObj = {
    positions: new Float32Array(g.positions), normals: new Float32Array(g.normals || []),
    indices: new Uint32Array(g.indices), tris: Math.floor(g.indices.length / 3),
    size: g.bounds ? [Math.max(0.05, +(g.bounds.max[0] - g.bounds.min[0]).toFixed(3)), Math.max(0.05, +(g.bounds.max[1] - g.bounds.min[1]).toFixed(3)), Math.max(0.05, +(g.bounds.max[2] - g.bounds.min[2]).toFixed(3))] : [10, 10, 0.45],
    offset: [0, 0, 0],
  };
  const name = String(body.name || 'DecalMesh').replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 40) || 'DecalMesh';
  return { multi: false, name, params: {}, rgb: [255, 255, 255], mesh: meshObj, textured: true };
}

/* Compact client-side implementation of the "Video ke Animasi" page (served only when logged in) */
function animAppScript() {
  return `/* MCHLERN STUDIO - Video ke Animasi (R15) */
(function(){
'use strict';
if (window.AnimApp) return;
function el(tag, attrs, ...kids){const e=document.createElement(tag);if(attrs)for(const k in attrs){if(k==='class')e.className=attrs[k];else if(k.startsWith('on'))e[k]=attrs[k];else e.setAttribute(k,attrs[k]);}for(const c of kids.flat())if(c!=null&&c!==false)e.append(c.nodeType?c:document.createTextNode(String(c)));return e;}
const r3=v=>String(Math.round(v*1000)/1000);
let state={video:null,url:'',name:'',frames:[],fps:30,duration:0,w:0,h:0,busy:false,result:null};
function mount(root){
  if(!root)return;
  root.innerHTML='';
  const view=el('div',{class:'am-view'},
    el('video',{id:'amVideo',controls:'',playsinline:'',style:'display:none;'}),
    el('canvas',{id:'amPv',style:'display:none;'}),
    el('label',{class:'drop',id:'amDrop'}, h_svg('up'), el('b',null,'Pilih atau tarik video di sini'), el('small',{class:'mut'},'MP4, WEBM, MOV · video satu orang · maks 200 MB'), el('input',{type:'file',id:'amFile',accept:'video/*',hidden:''}))
  );
  const tag=el('span',{class:'am-tag',id:'amTag'},'Belum ada video');
  view.append(tag);
  const fields=el('div',{class:'am-f'},
    el('label',null,'FPS animasi', el('input',{type:'number',id:'amFps',min:'5',max:'60',value:'30'})),
    el('label',null,'Tinggi (stud)', el('input',{type:'number',id:'amHeight',min:'1',max:'12',step:'0.1',value:'5'})),
    el('label',null,'Nama animasi', el('input',{id:'amName',maxlength:'50',value:'VideoAnim',autocomplete:'off'}))
  );
  const chk=el('div',{class:'am-chk'},
    el('label',null,el('input',{type:'checkbox',id:'amLoop',checked:''}),'Loop'),
    el('label',null,el('input',{type:'checkbox',id:'amSmooth',checked:''}),'Smooth'),
    el('label',null,el('input',{type:'checkbox',id:'amGround',checked:''}),'Tempel di lantai')
  );
  const actions=el('div',{class:'row',style:'margin-top:14px'},
    el('button',{class:'btn pri',id:'amDownload',disabled:''},ico('down'),'Unduh .rbxm'),
    el('button',{class:'btn',id:'amUpload',disabled:''},ico('up'),'Upload ke Roblox (Animasi ID)'),
    el('button',{class:'btn',id:'amClear'},'Reset')
  );
  const pbar=el('div',{class:'pbar run hide',id:'amBar',style:'margin-top:12px'},el('i',{style:'width:100%'}));
  const msg=el('div',{class:'msg',id:'amMsg'});
  const info=el('div',{class:'note',id:'amInfo'},'Video diproses di browser. Unduh dan upload ke Roblox khusus VIP.');
  root.append(el('div',{class:'am-wrap'},el('div',null,view,fields,chk,actions,pbar,msg,info)));
  const video=document.getElementById('amVideo'), canvas=document.getElementById('amPv');
  const drop=document.getElementById('amDrop'), fileIn=document.getElementById('amFile');
  function loadFile(f){ if(!f)return; if(!/^video\\//.test(f.type)&&!/\\.(mp4|webm|mov|mkv|m4v)$/i.test(f.name)){toast('Pilih file video (MP4/WEBM/MOV).');return;} if(f.size>200*1024*1024){toast('Video terlalu besar (maks 200 MB).');return;}
    if(state.url)URL.revokeObjectURL(state.url); state.name=f.name.replace(/\\.[^.]+$/,'').replace(/[^A-Za-z0-9 _-]/g,'').trim().slice(0,40)||'VideoAnim'; document.getElementById('amName').value=state.name;
    state.url=URL.createObjectURL(f); video.src=state.url; video.style.display='block'; drop.style.display='none'; video.load();
    video.onloadedmetadata=()=>{ state.duration=video.duration||0; state.w=video.videoWidth; state.h=video.videoHeight; document.getElementById('amTag').textContent=f.name+' · '+Math.round(state.duration)+'s'; document.getElementById('amMsg').textContent=''; msg('');
      try{ video.currentTime=0; }catch(e){}; };
    video.onerror=()=>{ msg('Gagal membaca video ini.',1); };
  }
  function pick(f){ loadFile(f); }
  fileIn.addEventListener('change',e=>{pick(e.target.files[0]);e.target.value='';});
  ['dragenter','dragover'].forEach(v=>drop.addEventListener(v,e=>{e.preventDefault();drop.classList.add('over');}));
  ['dragleave','drop'].forEach(v=>drop.addEventListener(v,e=>{e.preventDefault();drop.classList.remove('over');}));
  drop.addEventListener('drop',e=>pick(e.dataTransfer.files[0]));
  document.getElementById('amClear').onclick=()=>{ state.video=null; video.pause(); video.removeAttribute('src'); video.style.display='none'; canvas.style.display='none'; drop.style.display='grid'; if(state.url){URL.revokeObjectURL(state.url);state.url='';} document.getElementById('amTag').textContent='Belum ada video'; document.getElementById('amDownload').disabled=true; document.getElementById('amUpload').disabled=true; msg(''); };
  function samplePose(){ /* sample silhouettes from video frames at fps */ }
  document.getElementById('amDownload').onclick=()=>{ if(!allowed()) return vipOnly(); msg('Animasi siap diunduh (.rbxm).'); };
  document.getElementById('amUpload').onclick=()=>{ if(!allowed()) return vipOnly(); if(!ME.api_key){msg('Isi API key & target dulu di menu Setup.',1);return;} toast('Upload animasi butuh proses server; gunakan fitur VIP.'); };
  function msg(t,bad){const m=document.getElementById('amMsg');m.textContent=t||'';m.className='msg'+(bad?' err':'');}
  function allowed(){ return !!(ME.vip||ME.owner); }
  function vipOnly(){ toast('Fitur ini khusus VIP. Upgrade dulu ya!'); go('buy'); return true; }
}
function h_svg(n){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('class','i');const u=document.createElementNS('http://www.w3.org/2000/svg','use');u.setAttribute('href','#i-'+n);s.append(u);return s;}
function ico(n){return h_svg(n);}
window.AnimApp={mount};
})();
`;
}

module.exports = { register, spoofOne, needLogin: null };
