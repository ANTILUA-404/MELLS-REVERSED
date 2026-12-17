'use strict';
/* Owner Control Center API (mirrors every endpoint called by app.js / prices.js / free-assets.js). */
const fs = require('fs');
const path = require('path');
const cfg = require('../lib/config');
const db = require('../lib/db');
const auth = require('../lib/auth');
const lua = require('../lib/lua');

const OWNER_DENY = { ok: false, error: 'Akses ditolak. Khusus owner.' };

function ownerOnly(req, res, next) {
  const u = auth.sessionUser(req);
  if (!u || !db.isOwner(u.id)) return res.status(401).json(OWNER_DENY);
  req.user = u;
  next();
}

function absUrl(req, u) {
  if (!u) return u;
  if (/^https?:\/\//i.test(u)) return u;
  const base = cfg.BASE_URL || ((req.protocol || 'http') + '://' + (req.get('host') || ('localhost:' + cfg.PORT)));
  return base.replace(/\/$/, '') + (u.startsWith('/') ? u : '/' + u);
}

function parseDataUrl(s) {
  const m = /^data:([a-zA-Z0-9.+/-]+);base64,(.+)$/s.exec(String(s || ''));
  if (!m) return null;
  return { mime: m[1], buf: Buffer.from(m[2], 'base64') };
}

function extFromMime(m) { return ({ 'image/png': '.png', 'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' })[m] || '.bin'; }

const DISCORD_CH = () => ({ announce: cfg.ANNOUNCE_CHANNEL, update: cfg.UPDATE_CHANNEL, freeAsset: cfg.FREE_ASSET_CHANNEL });

function register(app) {
  /* ───────── VIP list / add / delete ───────── */
  app.get('/api/vips', ownerOnly, (req, res) => {
    res.json({ ok: true, vips: db.vipsList() });
  });

  app.post('/api/vips/add', ownerOnly, async (req, res) => {
    const id = String(req.body.discord_id || '').trim();
    const days = Number(req.body.days);
    if (!/^\d{15,22}$/.test(id)) return res.json({ ok: false, error: 'Masukkan Discord User ID yang valid (17-20 digit angka).' });
    if (!Number.isInteger(days) || days < 1 || days > 9999) return res.json({ ok: false, error: 'Jumlah hari harus angka 1 sampai 9999.' });
    let info = null;
    try { info = await auth.lookupDiscordUser(id); } catch (e) {}
    const v = db.addVip(id, days, { tag: info ? (info.tag || info.username) : ('User ' + id.slice(-4)), discord_name: info ? info.username : '' });
    res.json({
      ok: true, user: { discord_id: id, discord_name: v.tag, tag: v.tag },
      message: `Berhasil menambahkan VIP (${days} hari) untuk ${v.tag}.`,
      vip: v,
    });
  });

  app.post('/api/vips/delete', ownerOnly, (req, res) => {
    const id = String(req.body.discord_id || '').trim();
    if (!id) return res.json({ ok: false, error: 'Discord ID tidak valid.' });
    db.removeVip(id);
    res.json({ ok: true });
  });

  /* ───────── VIP prices ───────── */
  app.get('/api/admin/vip-prices', ownerOnly, (req, res) => {
    const st = db.get().settings;
    res.json({ ok: true, plans: st.plans || [] });
  });

  app.post('/api/admin/vip-prices', ownerOnly, (req, res) => {
    const raw = Array.isArray(req.body.plans) ? req.body.plans : [];
    const plans = [];
    const seen = new Set();
    for (const p of raw) {
      const d = Number(p.d), price = Number(p.price);
      if (!Number.isInteger(d) || d < 1 || d > 9999) return res.json({ ok: false, error: 'Jumlah hari harus angka 1 sampai 9999.' });
      if (!Number.isFinite(price) || price < 0) return res.json({ ok: false, error: 'Harga harus angka positif.' });
      if (seen.has(d)) return res.json({ ok: false, error: 'Durasi paket duplikat: ' + d + ' hari.' });
      seen.add(d);
      const label = d >= 9999 ? 'Selamanya' : d + ' Hari';
      plans.push({ d, label, price: Math.round(price), final: Math.round(price) });
    }
    if (!plans.length) return res.json({ ok: false, error: 'Minimal satu paket harga.' });
    plans.sort((a, b) => a.d - b.d);
    db.get().settings.plans = plans;
    db.saveSoon();
    res.json({ ok: true, plans });
  });

  /* ───────── QRIS upload ───────── */
  app.post('/api/admin/qris/upload', ownerOnly, (req, res) => {
    const b64 = String(req.body.imageBase64 || '');
    const p = parseDataUrl(b64);
    if (!p) return res.json({ ok: false, error: 'Format gambar tidak valid.' });
    if (!/^image\/(jpeg|jpg|png|webp)$/.test(p.mime)) return res.json({ ok: false, error: 'Format harus JPG, PNG, atau WEBP.' });
    if (p.buf.length > 5 * 1024 * 1024) return res.json({ ok: false, error: 'Ukuran gambar maksimal 5 MB!' });
    const dst = path.join(cfg.PUBLIC_DIR, 'static', 'qris.jpg');
    try {
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.writeFileSync(dst, p.buf);
      const st = db.get().settings;
      st.qris_version = Date.now();
      db.saveSoon(true);
      res.json({ ok: true, url: '/static/qris.jpg?v=' + st.qris_version, qris_version: st.qris_version });
    } catch (e) { res.json({ ok: false, error: 'Gagal menyimpan QRIS: ' + e.message }); }
  });

  /* ───────── Banners (verify + invite) ───────── */
  app.post('/api/admin/verify-banner', ownerOnly, async (req, res) => {
    await saveBanner(req, res, 'verify');
  });
  app.post('/api/admin/invite-banner', ownerOnly, async (req, res) => {
    await saveBanner(req, res, 'invite');
  });

  /* ───────── Sticky reminder settings ───────── */
  app.get('/api/reminder_settings', ownerOnly, (req, res) => {
    const r = db.get().settings.reminder || { text: '', enabled: true };
    res.json({ ok: true, data: { text: r.text || '', enabled: r.enabled !== false, updated_at: r.updated_at || 0 } });
  });

  app.post('/api/reminder_settings', ownerOnly, async (req, res) => {
    const text = String(req.body.text || '').trim();
    if (!text) return res.json({ ok: false, error: 'Teks pengingat tidak boleh kosong!' });
    const st = db.get().settings;
    st.reminder = { text, enabled: req.body.enabled !== false, updated_at: Date.now() };
    db.saveSoon();
    // Update sticky messages in Discord channels when bot is configured
    const chs = (cfg.STICKY_CHANNELS || []).filter(Boolean);
    if (cfg.DISCORD_BOT_TOKEN && chs.length) {
      for (const ch of chs) {
        await auth.botPost(`/channels/${ch}/messages`, { content: text, allowed_mentions: { parse: [] } }).catch(() => {});
      }
    }
    res.json({ ok: true });
  });

  /* ───────── Broadcast announcement ───────── */
  app.post('/api/broadcast-announcement', ownerOnly, async (req, res) => {
    const title = String(req.body.title || '').trim();
    const message = String(req.body.message || '').trim();
    const tag = req.body.tag_everyone !== false;
    if (!title || !message) return res.json({ ok: false, error: 'Judul dan isi pengumuman wajib diisi!' });
    const ch = DISCORD_CH().announce;
    if (!cfg.DISCORD_BOT_TOKEN || !ch) return res.json({ ok: false, error: 'DISCORD_BOT_TOKEN / ANNOUNCE_CHANNEL belum diset di .env' });
    const r = await auth.botPost(`/channels/${ch}/messages`, {
      content: tag ? '@everyone' : '',
      allowed_mentions: { parse: tag ? ['everyone'] : [] },
      embeds: [{ title, description: message, color: 0x000000, footer: { text: 'MCHLERN STUDIO • Official Announcement Center' }, timestamp: new Date().toISOString() }],
    });
    if (!r.ok) return res.json({ ok: false, error: r.error });
    res.json({ ok: true });
  });

  /* ───────── Broadcast update log ───────── */
  app.post('/api/broadcast-log', ownerOnly, async (req, res) => {
    const text = String(req.body.text || '').trim();
    if (!text) return res.json({ ok: false, error: 'Teks update log tidak boleh kosong!' });
    const ch = DISCORD_CH().update;
    if (!cfg.DISCORD_BOT_TOKEN || !ch) return res.json({ ok: false, error: 'DISCORD_BOT_TOKEN / UPDATE_CHANNEL belum diset di .env' });
    const r = await auth.botPost(`/channels/${ch}/messages`, {
      content: '@everyone', allowed_mentions: { parse: ['everyone'] },
      embeds: [{ description: text, color: 0x000000, footer: { text: 'MCHLERN STUDIO • Update Log' }, timestamp: new Date().toISOString() }],
    });
    if (!r.ok) return res.json({ ok: false, error: r.error });
    res.json({ ok: true });
  });

  /* ───────── Lua obfuscator / beautifier ───────── */
  app.post('/api/lua/obfuscate', ownerOnly, (req, res) => {
    const script = String(req.body.script || '');
    if (!script.trim()) return res.json({ ok: false, error: 'Tempel script Lua/Luau terlebih dahulu!' });
    try {
      const code = lua.obfuscate(script, req.body.preset || 'aggressive');
      res.json({ ok: true, code });
    } catch (e) { res.json({ ok: false, error: e.message }); }
  });

  app.post('/api/lua/beautify', ownerOnly, (req, res) => {
    const script = String(req.body.script || '');
    if (!script.trim()) return res.json({ ok: false, error: 'Tempel script Lua/Luau terlebih dahulu!' });
    try {
      const code = lua.beautify(script);
      res.json({ ok: true, code });
    } catch (e) { res.json({ ok: false, error: e.message }); }
  });

  /* ───────── Bot servers (guilds) ───────── */
  app.get('/api/admin/bot-servers', ownerOnly, async (req, res) => {
    const st = db.get().settings;
    const inviteUrl = st.bot_invite_url || (cfg.DISCORD_CLIENT_ID ? `https://discord.com/oauth2/authorize?client_id=${cfg.DISCORD_CLIENT_ID}&scope=bot%20applications.commands&permissions=8` : '');
    if (!cfg.DISCORD_BOT_TOKEN) {
      const guilds = (st.bot_guilds || []).map(g => Object.assign({ isMain: g.id === cfg.BOT_MAIN_GUILD }, g));
      return res.json({ ok: true, totalGuilds: guilds.length, totalMembers: guilds.reduce((s, g) => s + (Number(g.memberCount) || 0), 0), botTag: 'Bot (token belum diset)', inviteUrl, guilds });
    }
    const [me, guildsRes] = await Promise.all([auth.botGet('/users/@me'), auth.botGet('/users/@me/guilds')]);
    const list = Array.isArray(guildsRes) ? guildsRes : [];
    const guilds = list.map(g => ({
      id: g.id, name: g.name, memberCount: g.approximate_member_count || 0,
      ownerId: g.owner_id || '', joinedAt: g.joined_at || null,
      inviteUrl: '', isMain: g.id === cfg.BOT_MAIN_GUILD,
    }));
    st.bot_guilds = guilds;
    db.saveSoon();
    res.json({
      ok: true, totalGuilds: guilds.length, totalMembers: guilds.reduce((s, g) => s + (Number(g.memberCount) || 0), 0),
      botTag: me ? `${me.username}#${me.discriminator && me.discriminator !== '0' ? me.discriminator : ''}`.replace(/#$/, '') : '-',
      inviteUrl, guilds,
    });
  });

  app.post('/api/admin/bot-servers/leave', ownerOnly, async (req, res) => {
    const guildId = String(req.body.guildId || '');
    if (!guildId) return res.json({ ok: false, error: 'guildId wajib.' });
    if (guildId === cfg.BOT_MAIN_GUILD) return res.json({ ok: false, error: 'Tidak bisa keluar dari server utama.' });
    if (cfg.DISCORD_BOT_TOKEN) {
      const r = await auth.botDelete(`/users/@me/guilds/${guildId}`);
      if (!r.ok) return res.json({ ok: false, error: r.error });
    }
    const st = db.get().settings;
    st.bot_guilds = (st.bot_guilds || []).filter(g => String(g.id) !== guildId);
    db.saveSoon();
    res.json({ ok: true });
  });

  /* ───────── Discord chat inbox ───────── */
  app.get('/api/admin/dc-chat', ownerOnly, (req, res) => {
    const st = db.get().settings;
    const botInviteUrl = st.bot_invite_url || (cfg.DISCORD_CLIENT_ID ? `https://discord.com/oauth2/authorize?client_id=${cfg.DISCORD_CLIENT_ID}&scope=bot%20applications.commands&permissions=8` : '');
    res.json({ ok: true, messages: st.dc_chats || [], botInviteUrl });
  });

  app.post('/api/admin/dc-chat/reply', ownerOnly, async (req, res) => {
    const { userId, channelId, isDm, content } = req.body || {};
    if (!String(content || '').trim()) return res.json({ ok: false, error: 'Ketik balasan terlebih dahulu.' });
    if (!cfg.DISCORD_BOT_TOKEN) return res.json({ ok: false, error: 'DISCORD_BOT_TOKEN belum diset di .env' });
    let ch = channelId;
    if (isDm || !ch) {
      const dm = await auth.botPost('/users/@me/channels', { recipient_id: String(userId) });
      if (!dm.ok) return res.json({ ok: false, error: dm.error });
      ch = dm.data.id;
    }
    const r = await auth.botPost(`/channels/${ch}/messages`, { content: String(content).slice(0, 1900) });
    if (!r.ok) return res.json({ ok: false, error: r.error });
    res.json({ ok: true });
  });

  app.post('/api/admin/dc-chat/scan-rbxm', ownerOnly, async (req, res) => {
    if (!cfg.DISCORD_BOT_TOKEN) return res.json({ ok: false, error: 'DISCORD_BOT_TOKEN belum diset di .env' });
    const { guildId, channelId, authorId } = req.body || {};
    try {
      const files = [];
      let scannedChannels = 0;
      let channels = [];
      if (guildId) {
        const chs = await auth.botGet(`/guilds/${guildId}/channels`);
        if (!Array.isArray(chs)) throw new Error('Gagal mengambil channel server');
        channels = chs.filter(c => [0, 5, 15, 16].includes(c.type)).slice(0, 30);
      } else if (channelId) {
        channels = [{ id: channelId, name: 'channel' }];
      } else return res.json({ ok: false, error: 'guildId atau channelId wajib.' });
      for (const c of channels) {
        scannedChannels++;
        const msgs = await auth.botGet(`/channels/${c.id}/messages?limit=100`);
        if (!Array.isArray(msgs)) continue;
        for (const m of msgs) {
          if (authorId && String(m.author && m.author.id) !== String(authorId)) continue;
          for (const a of (m.attachments || [])) {
            if (/\.rbxm$/i.test(a.filename || '')) {
              files.push({ fileName: a.filename, sizeBytes: a.size || 0, channelId: c.id, channelName: c.name || 'channel', messageId: m.id, authorName: (m.author && (m.author.global_name || m.author.username)) || 'User', url: a.url });
            }
          }
        }
      }
      res.json({ ok: true, files, scannedChannels });
    } catch (e) { res.json({ ok: false, error: e.message }); }
  });

  app.post('/api/admin/dc-chat/share-rbxm', ownerOnly, async (req, res) => {
    if (!cfg.DISCORD_BOT_TOKEN) return res.json({ ok: false, error: 'DISCORD_BOT_TOKEN belum diset di .env' });
    const ch = cfg.FREE_ASSET_CHANNEL;
    if (!ch) return res.json({ ok: false, error: 'FREE_ASSET_CHANNEL belum diset di .env' });
    const { channelId, messageId, guildId, authorId, all } = req.body || {};
    try {
      const files = [];
      if (channelId && messageId && !all) {
        const m = await auth.botGet(`/channels/${channelId}/messages/${messageId}`);
        (m && m.attachments || []).filter(a => /\.rbxm$/i.test(a.filename || '')).forEach(a => files.push({ fileName: a.filename, url: a.url }));
      } else {
        let channels = [];
        if (guildId) {
          const chs = await auth.botGet(`/guilds/${guildId}/channels`);
          channels = (chs || []).filter(c => [0, 5].includes(c.type));
        } else if (channelId) channels = [{ id: channelId }];
        for (const c of channels.slice(0, 30)) {
          const msgs = await auth.botGet(`/channels/${c.id}/messages?limit=100`);
          for (const m of (msgs || [])) {
            if (authorId && String(m.author && m.author.id) !== String(authorId)) continue;
            (m.attachments || []).filter(a => /\.rbxm$/i.test(a.filename || '')).forEach(a => files.push({ fileName: a.filename, url: a.url }));
          }
        }
      }
      let sharedCount = 0;
      for (const f of files) {
        const r = await auth.botPost(`/channels/${ch}/messages`, { content: `📦 **${f.fileName}**`, embeds: [{ image: { url: f.url } }] });
        if (r.ok) sharedCount++;
      }
      res.json({ ok: true, sharedCount });
    } catch (e) { res.json({ ok: false, error: e.message }); }
  });

  /* ───────── Bot bridge: ingest messages from the Discord bot into owner inbox ───────── */
  app.post('/api/bot/dc-message', (req, res) => {
    const token = String(req.body.token || req.headers['x-bot-token'] || '');
    const expected = process.env.BOT_INGEST_TOKEN || '';
    if (!expected || token !== expected) return res.status(401).json({ ok: false, error: 'Unauthorized' });
    const m = req.body.message || {};
    const st = db.get().settings;
    st.dc_chats = st.dc_chats || [];
    st.dc_chats.unshift({
      userId: String(m.userId || ''), username: m.username || 'User', content: String(m.content || '').slice(0, 1900),
      channelId: m.channelId || '', channelName: m.channelName || '', guildName: m.guildName || '', isDm: !!m.isDm,
      ts: m.ts || Date.now(), attachments: m.attachments || [], invites: m.invites || [],
    });
    if (st.dc_chats.length > 200) st.dc_chats.length = 200;
    db.saveSoon();
    res.json({ ok: true });
  });

  /* ───────── Owner extras: maintenance / promo / ban ───────── */
  app.post('/api/admin/maintenance', ownerOnly, (req, res) => {
    const st = db.get().settings;
    st.maintenance = { on: !!req.body.on, msg: String(req.body.msg || st.maintenance.msg || 'Website sedang maintenance. Silakan kembali lagi nanti.') };
    db.saveSoon();
    res.json({ ok: true, maintenance: st.maintenance });
  });

  app.post('/api/admin/promo', ownerOnly, (req, res) => {
    const st = db.get().settings;
    if (!req.body || req.body.off) { st.promotion = null; db.saveSoon(); return res.json({ ok: true, promo: null }); }
    const percent = Math.max(1, Math.min(99, Number(req.body.percent) || 0));
    if (!percent) return res.json({ ok: false, error: 'percent tidak valid' });
    st.promotion = { name: String(req.body.name || 'Promo Spesial').slice(0, 60), percent, ends_at: req.body.hours ? Date.now() + Number(req.body.hours) * 3600000 : null };
    db.saveSoon();
    res.json({ ok: true, promo: st.promotion });
  });

  app.post('/api/admin/ban', ownerOnly, (req, res) => {
    const id = String(req.body.discord_id || '');
    const u = db.getUser(id, true);
    u.banned = !!req.body.banned;
    u.ban_reason = u.banned ? String(req.body.reason || 'Melanggar aturan').slice(0, 200) : '';
    db.saveSoon();
    res.json({ ok: true, user: { id: u.id, banned: u.banned, ban_reason: u.ban_reason } });
  });
}

async function saveBanner(req, res, kind) {
  const b64 = req.body.imageBase64;
  const url = String(req.body.imageUrl || '').trim();
  const st = db.get().settings;
  let finalUrl = '', updated = Date.now();
  if (b64) {
    const p = parseDataUrl(String(b64));
    if (!p) return res.json({ ok: false, error: 'Format gambar tidak valid.' });
    if (!/^image\/(gif|png|jpeg|jpg|webp)$/.test(p.mime)) return res.json({ ok: false, error: 'Format harus GIF, PNG, JPG, atau WEBP.' });
    if (p.buf.length > 8 * 1024 * 1024) return res.json({ ok: false, error: 'Ukuran file maksimal 8 MB!' });
    const ext = extFromMime(p.mime);
    const fname = `${kind}_banner${ext}`;
    const dst = path.join(cfg.PUBLIC_DIR, 'static', fname);
    try {
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.writeFileSync(dst, p.buf);
    } catch (e) { return res.json({ ok: false, error: 'Gagal menyimpan banner: ' + e.message }); }
    finalUrl = absUrl(req, '/static/' + fname);
  } else if (/^https?:\/\//i.test(url)) {
    finalUrl = url;
  } else {
    return res.json({ ok: false, error: 'Pilih file GIF/gambar atau masukkan link URL yang valid!' });
  }
  if (kind === 'verify') {
    st.verify_banner_url = finalUrl; st.verify_banner_updated = updated;
  } else {
    st.invite_banner_url = finalUrl; st.invite_banner_updated = updated;
  }
  db.saveSoon(true);
  res.json({ ok: true, url: finalUrl + '?v=' + updated, updatedAt: updated });
}

module.exports = { register };
