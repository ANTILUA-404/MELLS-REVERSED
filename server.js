'use strict';
const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const cfg = require('./lib/config');
const db = require('./lib/db');
const auth = require('./lib/auth');
const rb = require('./lib/roblox');
const audio = require('./lib/audio');
const lua = require('./lib/lua');
const replace = require('./lib/replace');
const apiRoutes = require('./routes/api');
const adminRoutes = require('./routes/admin');
const { enc, dec, parseIds } = require('./lib/util');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);

db.load();

// Body parsing
app.use(express.json({ limit: '35mb' }));
app.use(express.urlencoded({ extended: true, limit: '35mb' }));

// Visitor counter (count only page loads, not assets/api)
app.use((req, res, next) => {
  if (req.method === 'GET' && (req.path === '/' || req.path === '/index.html')) {
    const d = db.get();
    const c = require('./lib/util').parseCookies(req);
    if (!c.mell_visitor) {
      d.stats.visitors++;
      db.saveSoon();
      try { require('./lib/util').setCookie(res, 'mell_visitor', '1', { maxAge: 86400 }); } catch (e) {}
    }
  }
  next();
});

// Static files
app.use('/static', express.static(path.join(cfg.PUBLIC_DIR, 'static'), {
  setHeaders(res, file) {
    res.setHeader('Cache-Control', 'no-cache');
    if (file.endsWith('.js')) res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    if (file.endsWith('.css')) res.setHeader('Content-Type', 'text/css; charset=utf-8');
    if (file.endsWith('.svg')) res.setHeader('Content-Type', 'image/svg+xml');
    if (file.endsWith('.gif')) res.setHeader('Content-Type', 'image/gif');
  },
}));

// API routes
apiRoutes.register(app);
adminRoutes.register(app);

// Auth gateway: real Discord OAuth2 when configured; dev login otherwise
app.get('/auth/discord', (req, res) => {
  if (cfg.DISCORD_CLIENT_ID && cfg.DISCORD_CLIENT_SECRET) {
    return res.redirect(auth.discordAuthorizeUrl(req, res));
  }
  // Dev login: sign in as owner if OWNER_DISCORD_IDS set, otherwise a demo user
  const id = req.query.id || (cfg.OWNER_IDS[0] || '100000000000000001');
  const name = req.query.name || (cfg.OWNER_IDS[0] ? 'Owner' : 'DemoUser');
  return auth.devLogin(req, res);
});
app.get('/auth/callback', async (req, res) => {
  try { await auth.discordLogin(req, res); }
  catch (e) { console.error('[auth] callback:', e.message); res.redirect('/?err=1'); }
});
app.get('/auth/logout', (req, res) => { auth.destroySession(req, res); res.redirect('/'); });

// SPA fallback for the main page (only GET, not /api or /auth)
app.get(['/', '/index.html'], (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(cfg.PUBLIC_DIR, 'index.html'));
});

// JSON 404 for unknown API routes
app.use('/api', (req, res) => res.status(404).json({ ok: false, error: 'Not Found' }));

// Error handler
app.use((err, req, res, next) => {
  console.error('[err]', req.method, req.path, err && err.stack || err);
  if (res.headersSent) return next(err);
  if (err instanceof multer.MulterError) return res.status(400).json({ ok: false, error: 'Upload gagal: ' + err.message });
  res.status(500).json({ ok: false, error: (err && err.message) || 'Terjadi kesalahan server' });
});

const server = app.listen(cfg.PORT, cfg.HOST, () => {
  console.log(`[mells-reversed] listening on http://localhost:${cfg.PORT}`);
  console.log(`[mells-reversed] Discord OAuth: ${cfg.DISCORD_CLIENT_ID ? 'enabled' : 'DEV LOGIN (set DISCORD_CLIENT_ID/SECRET for real Discord)'}`);
  console.log(`[mells-reversed] Owner IDs: ${cfg.OWNER_IDS.length ? cfg.OWNER_IDS.join(', ') : '(none - set OWNER_DISCORD_IDS)'}`);
});

process.on('SIGINT', () => { try { db.saveSoon(true); } catch (e) {} process.exit(0); });
process.on('SIGTERM', () => { try { db.saveSoon(true); } catch (e) {} process.exit(0); });

module.exports = app;
