'use strict';
const cfg = require('./config');
const db = require('./db');
const { setCookie, parseCookies, clientIp, fetchJson } = require('./util');

const DISCORD_API = 'https://discord.com/api/v10';

function avatarUrl(u) {
  if (!u || !u.avatar) return '';
  if (String(u.avatar).startsWith('http')) return u.avatar;
  const ext = String(u.avatar).startsWith('a_') ? 'gif' : 'png';
  return `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${ext}?size=128`;
}

function sessionUser(req) {
  const d = db.get();
  const c = parseCookies(req);
  const token = c.mell_session;
  if (!token) return null;
  const uid = d.sessions[token];
  if (!uid) return null;
  const u = d.users[uid];
  if (!u) return null;
  u.sess_token = token;
  return u;
}

function createSession(res, uid) {
  const d = db.get();
  const token = require('crypto').randomBytes(24).toString('hex');
  d.sessions[token] = String(uid);
  db.saveSoon();
  setCookie(res, 'mell_session', token, { maxAge: 30 * 86400, secure: cfg.BASE_URL.startsWith('https://') });
  return token;
}

function destroySession(req, res) {
  const d = db.get();
  const c = parseCookies(req);
  if (c.mell_session) { delete d.sessions[c.mell_session]; db.saveSoon(); }
  setCookie(res, 'mell_session', '', { maxAge: 0 });
}

function mePayload(req) {
  const d = db.get();
  const u = sessionUser(req);
  const st = d.settings;
  const maint = st.maintenance || {};
  if (!u) {
    return {
      logged_in: false,
      maintenance: maint.on ? { on: true, msg: maint.msg } : { on: false },
    };
  }
  const owner = db.isOwner(u.id);
  const vip = db.vipInfo(u.id);
  const q = db.quota(u.id);
  const tools = {
    ffmpeg: true, ytdlp: true, max_mb: cfg.MAX_UPLOAD_MB, max_model_mb: cfg.MAX_MODEL_MB,
  };
  return {
    logged_in: true,
    id: u.id, name: u.name || u.username, username: u.username, avatar: avatarUrl(u),
    owner, vip: vip.vip, vip_days: vip.vip_days, vip_secs: vip.vip_secs,
    limit: q.limit, used: q.used, reset_in: q.reset_in,
    api_key: !!u.api_key, target_id: u.target_id || '', target_type: u.target_type || 'user',
    banned: !!u.banned, ban_reason: u.ban_reason || '',
    maintenance: maint.on ? { on: true, msg: maint.msg } : { on: false },
    tools,
    gate: buildGate(u),
  };
}

function buildGate(u) {
  // Gate = must be in Discord guild + follow 2 WhatsApp channels (matches skin.js gate UI).
  const st = db.get().settings;
  const waChannels = [
    { id: 'wa1', name: 'Info Update MCHLERN', url: st.wa_channel_1 || 'https://whatsapp.com/channel/0029Vb0MCHLERN0001' },
    { id: 'wa2', name: 'Promo & Asset Baru', url: st.wa_channel_2 || 'https://whatsapp.com/channel/0029Vb0MCHLERN0002' },
  ];
  let waDone = [];
  if (u.gate && Array.isArray(u.gate.wa)) waDone = u.gate.wa;
  const wa = waChannels.map(c => ({ id: c.id, name: c.name, url: c.url, done: waDone.includes(c.id) }));
  const discordDone = !!(u.gate && u.gate.discord);
  return {
    // GATE_ENFORCE=1 requires Discord guild + both WA channels (original gate screen)
    ok: cfg.GATE_ENFORCE === '1' ? (discordDone && wa.every(c => c.done)) : true,
    discord: { done: discordDone, invite: cfg.DISCORD_INVITE || '' },
    wa,
  };
}

function discordAuthorizeUrl(req, res) {
  const state = require('crypto').randomBytes(16).toString('hex');
  setCookie(res, 'mell_oauth_state', state, { maxAge: 600, secure: cfg.BASE_URL.startsWith('https://') });
  const redirect = cfg.DISCORD_REDIRECT_URI || ((cfg.BASE_URL || 'http://localhost:' + cfg.PORT) + '/auth/callback');
  const p = new URLSearchParams({
    client_id: cfg.DISCORD_CLIENT_ID,
    response_type: 'code',
    scope: 'identify guilds.members.read',
    redirect_uri: redirect,
    state,
    prompt: 'none',
  });
  return 'https://discord.com/oauth2/authorize?' + p.toString();
}

async function dUser(token) {
  const r = await fetchJson(`${DISCORD_API}/users/@me`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error('Discord user fetch failed');
  return r.data;
}

async function dGuilds(token) {
  const r = await fetchJson(`${DISCORD_API}/users/@me/guilds`, { headers: { Authorization: `Bearer ${token}` } });
  return r.ok && Array.isArray(r.data) ? r.data : [];
}

async function botGet(path) {
  if (!cfg.DISCORD_BOT_TOKEN) return null;
  const r = await fetchJson(`${DISCORD_API}${path}`, { headers: { Authorization: `Bot ${cfg.DISCORD_BOT_TOKEN}` } });
  if (!r.ok) return null;
  return r.data;
}

async function botPost(path, body) {
  if (!cfg.DISCORD_BOT_TOKEN) return { ok: false, error: 'DISCORD_BOT_TOKEN belum diset di .env' };
  const r = await fetchJson(`${DISCORD_API}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bot ${cfg.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  }, 20000);
  return r.ok ? { ok: true, data: r.data } : { ok: false, error: (r.data && r.data.message) || ('Discord HTTP ' + r.status) };
}

async function botPatch(path, body) {
  if (!cfg.DISCORD_BOT_TOKEN) return { ok: false, error: 'DISCORD_BOT_TOKEN belum diset di .env' };
  const r = await fetchJson(`${DISCORD_API}${path}`, {
    method: 'PATCH',
    headers: { Authorization: `Bot ${cfg.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  }, 20000);
  return r.ok ? { ok: true, data: r.data } : { ok: false, error: (r.data && r.data.message) || ('Discord HTTP ' + r.status) };
}

async function botDelete(path) {
  if (!cfg.DISCORD_BOT_TOKEN) return { ok: false, error: 'DISCORD_BOT_TOKEN belum diset di .env' };
  const r = await fetchJson(`${DISCORD_API}${path}`, { method: 'DELETE', headers: { Authorization: `Bot ${cfg.DISCORD_BOT_TOKEN}` } }, 15000);
  return r.ok ? { ok: true, data: r.data } : { ok: false, error: (r.data && r.data.message) || ('Discord HTTP ' + r.status) };
}

async function botSendMultipart(path, formData) {
  if (!cfg.DISCORD_BOT_TOKEN) return { ok: false, error: 'DISCORD_BOT_TOKEN belum diset di .env' };
  const r = await fetchJson(`${DISCORD_API}${path}`, { method: 'POST', headers: { Authorization: `Bot ${cfg.DISCORD_BOT_TOKEN}` }, body: formData }, 30000);
  return r.ok ? { ok: true, data: r.data } : { ok: false, error: (r.data && r.data.message) || ('Discord HTTP ' + r.status) };
}

async function botGetRaw(path) {
  if (!cfg.DISCORD_BOT_TOKEN) return null;
  try {
    const r = await fetch(`${DISCORD_API}${path}`, { headers: { Authorization: `Bot ${cfg.DISCORD_BOT_TOKEN}` } });
    if (!r.ok) return null;
    return { buffer: Buffer.from(await r.arrayBuffer()), contentType: r.headers.get('content-type') || 'application/octet-stream' };
  } catch (e) { return null; }
}

async function lookupDiscordUser(id) {
  const r = await fetchJson(`${DISCORD_API}/users/${id}`, { headers: { Authorization: `Bot ${cfg.DISCORD_BOT_TOKEN}` } });
  if (r.ok && r.data) {
    return { id: r.data.id, username: r.data.username, global_name: r.data.global_name || '', tag: r.data.global_name || r.data.username };
  }
  // fallback: check in users table
  const u = db.getUser(id);
  if (u) return { id: u.id, username: u.username, global_name: u.global_name || '', tag: u.name };
  return null;
}

async function checkGuildMember(token) {
  if (!cfg.DISCORD_CLIENT_ID) return false;
  try {
    // Requires guild id of main guild; if not configured, check any of the user's guilds matches BOT_MAIN_GUILD
    const gs = await dGuilds(token);
    if (cfg.BOT_MAIN_GUILD && gs.some(g => g.id === cfg.BOT_MAIN_GUILD)) return true;
    return gs.length > 0 && !cfg.BOT_MAIN_GUILD;
  } catch (e) { return false; }
}

async function discordLogin(req, res) {
  const code = String(req.query.code || '');
  const state = String(req.query.state || '');
  const c = parseCookies(req);
  if (!code) return res.redirect('/?err=1');
  const redirect = cfg.DISCORD_REDIRECT_URI || ((cfg.BASE_URL || 'http://localhost:' + cfg.PORT) + '/auth/callback');
  const r = await fetchJson(`${DISCORD_API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: cfg.DISCORD_CLIENT_ID, client_secret: cfg.DISCORD_CLIENT_SECRET,
      grant_type: 'authorization_code', code, redirect_uri: redirect,
    }).toString(),
  }, 20000);
  if (!r.ok || !r.data || !r.data.access_token) return res.redirect('/?err=1');
  const token = r.data.access_token;
  let du;
  try { du = await dUser(token); } catch (e) { return res.redirect('/?err=1'); }
  const u = db.getUser(du.id, true);
  u.username = du.username; u.name = du.global_name || du.username; u.global_name = du.global_name || '';
  u.avatar = du.avatar || '';
  u.gate = u.gate || { discord: false, wa: [] };
  u.gate.discord = await checkGuildMember(token);
  db.saveSoon();
  createSession(res, u.id);
  res.redirect('/');
}

/* Dev login (only when Discord OAuth not configured) */
function devLogin(req, res) {
  const id = String(req.query.id || req.body && req.body.id || '100000000000000001');
  const name = String(req.query.name || req.body && req.body.name || ('Owner' + id.slice(-3)));
  const u = db.getUser(id, true);
  u.username = name; u.name = name;
  u.gate = { discord: true, wa: ['wa1', 'wa2'] };
  db.saveSoon();
  createSession(res, u.id);
  return res.redirect('/');
}

module.exports = {
  avatarUrl, sessionUser, createSession, destroySession, mePayload, buildGate, discordAuthorizeUrl,
  discordLogin, devLogin, lookupDiscordUser, botGet, botPost, botPatch, botDelete, botSendMultipart, botGetRaw,
};
