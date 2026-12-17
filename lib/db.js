'use strict';
const fs = require('fs');
const path = require('path');
const cfg = require('./config');

const uid = (n = 12) => {
  const chars = 'abcdef0123456789';
  let s = '';
  const b = require('crypto').randomBytes(n);
  for (let i = 0; i < n; i++) s += chars[b[i] % 16];
  return s;
};

const DEFAULTS = {
  users: {},             // discord_id -> user obj
  sessions: {},          // token -> discord_id
  vips: {},              // discord_id -> { discord_id, tag, discord_name, vip_until, added_at }
  settings: {
    wa: cfg.WA_OWNER,
    promotion: null,      // { name, percent, ends_at }
    maintenance: { on: false, msg: 'Website sedang maintenance. Silakan kembali lagi nanti.' },
    plans: [
      { d: 1, label: '1 Hari', price: 10000, final: 10000 },
      { d: 3, label: '3 Hari', price: 25000, final: 25000 },
      { d: 7, label: '7 Hari', price: 40000, final: 40000 },
      { d: 30, label: '30 Hari', price: 90000, final: 90000 },
    ],
    reminder: { text: 'Hai! Gunakan channel yang sesuai ya. Ketik `/tutorial` untuk panduan.', enabled: true, updated_at: 0 },
    verify_banner_url: '/static/verify_banner.gif',
    verify_banner_updated: 0,
    invite_banner_url: '/static/invite_banner.gif',
    invite_banner_updated: 0,
    qris_version: 1797478161462,
    bot_invite_url: '',
    dc_chats: [],
    bot_guilds: [],
  },
  stats: { visitors: 0, spoof_total: 0, upload_total: 0, leaderboard: [] },
  jobs: {},              // jobId -> process async job
  pending: {},           // `${discord_id}:${assetId}:${op}` -> { state, new_id, error, t }
  files: {},             // fileId -> { discord_id, path, name, mime, t }
  audio_history: {},     // discord_id -> [ { id, title, assetId, createdAt, targetName, fileName } ]
  free_assets: [],       // ASSET MXM items
  chats: [],             // global chat messages
  typing: {},            // discord_id -> { name, t }
  mesh_jobs: {},
  resets: {},            // discord_id -> last daily reset ts
};

let db = null;
let saveTimer = null;

function now() { return Date.now(); }

function load() {
  fs.mkdirSync(cfg.DATA_DIR, { recursive: true });
  fs.mkdirSync(cfg.UPLOADS_DIR, { recursive: true });
  if (fs.existsSync(cfg.DB_FILE)) {
    try {
      db = JSON.parse(fs.readFileSync(cfg.DB_FILE, 'utf8'));
    } catch (e) {
      console.error('[db] corrupt db.json, starting fresh:', e.message);
      db = null;
    }
  }
  if (!db) db = {};
  for (const k of Object.keys(DEFAULTS)) {
    if (db[k] === undefined) db[k] = JSON.parse(JSON.stringify(DEFAULTS[k]));
    else if (DEFAULTS[k] && typeof DEFAULTS[k] === 'object' && !Array.isArray(DEFAULTS[k])) {
      for (const kk of Object.keys(DEFAULTS[k])) if (db[k][kk] === undefined) db[k][kk] = JSON.parse(JSON.stringify(DEFAULTS[k][kk]));
    }
  }
  seedIfEmpty();
  return db;
}

function seedIfEmpty() {
  // Seed static assets (QRIS, banners, logo) + public ASSET MXM gallery once.
  const staticDir = path.join(cfg.PUBLIC_DIR, 'static');
  const seedStatic = path.join(cfg.SEED_DIR, 'static');
  if (fs.existsSync(seedStatic)) {
    for (const f of fs.readdirSync(seedStatic)) {
      const dst = path.join(staticDir, f);
      if (!fs.existsSync(dst)) {
        try { fs.copyFileSync(path.join(seedStatic, f), dst); } catch (e) {}
      }
    }
  }
  const faFile = path.join(cfg.SEED_DIR, 'free-assets.json');
  if (!db.free_assets.length && fs.existsSync(faFile)) {
    try {
      const items = JSON.parse(fs.readFileSync(faFile, 'utf8')).items || [];
      db.free_assets = items.map(it => ({
        id: it.id, name: it.name, by: it.by, desc: it.desc || '', tier: it.tier || 'free',
        price: it.price || '', mapUrl: it.mapUrl || '', assetId: it.assetId || '',
        fileName: it.fileName || '', fileSize: it.fileSize || 0,
        previewType: it.previewType || '', createdAt: it.createdAt || Date.now(),
        likes: [], comments: [],
      }));
      const mediaDir = path.join(cfg.DATA_DIR, 'free-assets');
      fs.mkdirSync(mediaDir, { recursive: true });
      for (const it of items) {
        const src = path.join(cfg.SEED_DIR, 'media-' + it.id);
        if (fs.existsSync(src)) fs.copyFileSync(src, path.join(mediaDir, it.id + '.media'));
        if (it.hasFile && it.tier !== 'paid') {
          const dlSrc = path.join(cfg.SEED_DIR, 'files', it.id);
          if (fs.existsSync(dlSrc)) fs.copyFileSync(dlSrc, path.join(mediaDir, it.id + '.file'));
        }
      }
      // fetch real download once if seed dir lacks it
      saveSoon(true);
    } catch (e) { console.warn('[seed] free assets:', e.message); }
  }
  if (!fs.existsSync(path.join(cfg.UPLOADS_DIR, '.keep'))) fs.writeFileSync(path.join(cfg.UPLOADS_DIR, '.keep'), '');
}

function saveSoon(immediate) {
  if (saveTimer && !immediate) return;
  const doSave = () => {
    try {
      const tmp = cfg.DB_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(db, (k, v) => (k === '_timer' ? undefined : v)));
      fs.renameSync(tmp, cfg.DB_FILE);
    } catch (e) { console.error('[db] save failed:', e.message); }
  };
  if (immediate) { if (saveTimer) clearTimeout(saveTimer); saveTimer = null; doSave(); return; }
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; doSave(); }, 150);
}

function get() { if (!db) load(); return db; }

/* ─── Users ─── */
function newUser(profile) {
  return {
    id: String(profile.id),
    name: profile.username || profile.name || ('User' + profile.id),
    username: profile.username || profile.name || ('User' + profile.id),
    global_name: profile.global_name || '',
    avatar: profile.avatar || '',
    api_key: '', target_id: '', target_type: 'user',
    used: 0, limit: cfg.FREE_LIMIT, reset_at: 0,
    banned: false, ban_reason: '',
    created_at: now(),
    gate: { discord: false, wa: [] },
    history: [],
  };
}

function getUser(id, createIfMissing) {
  const d = get();
  id = String(id);
  if (!d.users[id] && createIfMissing) d.users[id] = newUser({ id });
  return d.users[id] || null;
}

function isOwner(id) { return cfg.OWNER_IDS.includes(String(id)); }

/* ─── VIP ─── */
function vipInfo(id) {
  const d = get();
  id = String(id);
  const v = d.vips[id];
  if (!v) return { vip: false, vip_days: null, vip_secs: null, vip_until: null };
  const until = Number(v.vip_until) || 0;
  const leftMs = until - now();
  if (leftMs <= 0) return { vip: false, vip_days: 0, vip_secs: 0, vip_until: until, expired: true };
  const days = v.days_left !== undefined && v.days_left !== null ? Number(v.days_left) : Math.ceil(leftMs / 86400000);
  return { vip: true, vip_days: days >= 9999 || until >= 9e15 ? null : days, vip_secs: Math.ceil(leftMs / 1000), vip_until: until, permanent: days >= 9999 };
}

function addVip(discordId, days, extra = {}) {
  const d = get();
  discordId = String(discordId);
  const cur = d.vips[discordId];
  const base = cur && cur.vip_until > now() && cur.days_left < 9999 ? cur.vip_until : now();
  const permanent = Number(days) >= 9999 || (cur && cur.days_left >= 9999);
  const until = permanent ? 9e15 : base + Number(days) * 86400000;
  d.vips[discordId] = {
    discord_id: discordId,
    tag: extra.tag || (cur && cur.tag) || ('User ' + discordId.slice(-4)),
    discord_name: extra.discord_name || (cur && cur.discord_name) || '',
    vip_until: until,
    days_left: permanent ? 9999 : Number(days) + (cur && cur.vip_until > now() && cur.days_left < 9999 ? Math.max(0, Math.ceil((cur.vip_until - now()) / 86400000)) : 0),
    added_at: (cur && cur.added_at) || now(),
    updated_at: now(),
  };
  saveSoon();
  return d.vips[discordId];
}

function removeVip(discordId) {
  const d = get();
  delete d.vips[String(discordId)];
  saveSoon();
}

function vipsList() {
  const d = get();
  const out = [];
  for (const id of Object.keys(d.vips)) {
    const v = d.vips[id];
    const info = vipInfo(id);
    out.push({
      discord_id: id, tag: v.tag, discord_name: v.discord_name,
      vip_until: v.vip_until ? new Date(v.vip_until).toISOString() : null,
      until: v.vip_until ? new Date(Math.min(v.vip_until, 8.64e15)).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-',
      days_left: info.vip ? (info.vip_days == null ? 9999 : info.vip_days) : 0,
      active: info.vip, added_at: v.added_at,
    });
  }
  return out.sort((a, b) => b.added_at - a.added_at);
}

/* ─── Quota ─── */
function quota(id) {
  const d = get();
  const u = getUser(id, true);
  if (!u.reset_at || now() >= u.reset_at) {
    u.used = 0;
    u.reset_at = now() + cfg.RESET_MS;
  }
  u.limit = u.limit || cfg.FREE_LIMIT;
  const info = vipInfo(id);
  return {
    limit: u.limit, used: u.used,
    reset_at: u.reset_at, reset_in: Math.max(0, Math.ceil((u.reset_at - now()) / 1000)),
    left: info.vip ? 999999 : Math.max(0, u.limit - u.used),
  };
}

function consumeQuota(id, n = 1) {
  const d = get();
  const u = getUser(id, true);
  quota(id);
  const info = vipInfo(id);
  if (info.vip || isOwner(id)) return true;
  if (u.used + n > u.limit) return false;
  u.used += n;
  saveSoon();
  return true;
}

/* ─── Stats ─── */
function addLeaderboard(id, name, source, kind, n = 1) {
  const d = get();
  d.stats.spoof_total += kind === 'spoof' ? n : 0;
  d.stats.upload_total += kind === 'upload' ? n : 0;
  let row = d.stats.leaderboard.find(x => String(x.id) === String(id));
  if (!row) { row = { id: String(id), name: name || 'User', source: source || 'Web', spoof: 0, upload: 0, total: 0 }; d.stats.leaderboard.push(row); }
  row.name = name || row.name; row.source = source || row.source;
  if (kind === 'spoof') row.spoof += n; else row.upload += n;
  row.total = row.spoof + row.upload;
  d.stats.leaderboard.sort((a, b) => b.total - a.total);
  if (d.stats.leaderboard.length > 50) d.stats.leaderboard.length = 50;
  saveSoon();
}

function addHistory(id, entry) {
  const d = get();
  const u = getUser(id, true);
  if (!Array.isArray(u.history)) u.history = [];
  const e = Object.assign({ id: uid(8), createdAt: now() }, entry);
  u.history.unshift(e);
  if (u.history.length > 100) u.history.length = 100;
  saveSoon();
  return e;
}

function historyText(e) {
  const lines = [];
  lines.push('=== MCHLERN STUDIO AUDIO BYPASS RESULTS ===');
  lines.push('');
  lines.push(`${e.index || 1}. Judul: ${e.title || e.name || e.fileName || 'Audio'}`);
  lines.push(`   ID: ${e.assetId || e.asset_id || 'GAGAL'}`);
  lines.push(`   PlaybackSpeed: ${e.speed || 1}`);
  if (e.targetName) lines.push(`   Target: ${e.targetName}`);
  if (e.createdAt) lines.push(`   Tanggal: ${new Date(e.createdAt).toLocaleString('id-ID')}`);
  lines.push('');
  return lines.join('\n');
}

module.exports = {
  load, get, saveSoon, uid, newUser, getUser, isOwner, vipInfo, addVip, removeVip, vipsList,
  quota, consumeQuota, addLeaderboard, addHistory, historyText, DEFAULTS,
};
