'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const env = process.env;

function loadEnv() {
  const f = path.join(ROOT, '.env');
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!m || line.trim().startsWith('#')) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!(m[1] in process.env)) process.env[m[1]] = v;
  }
}
loadEnv();

const DATA_DIR = env.DATA_DIR ? path.resolve(env.DATA_DIR) : path.join(ROOT, 'data');
const PUBLIC_DIR = path.join(ROOT, 'public');
const SEED_DIR = path.join(ROOT, 'seed');

const cfg = {
  ROOT, PUBLIC_DIR, DATA_DIR, SEED_DIR,
  UPLOADS_DIR: path.join(DATA_DIR, 'uploads'),
  DB_FILE: path.join(DATA_DIR, 'db.json'),
  PORT: Number(env.PORT) || 3000,
  HOST: env.HOST || '0.0.0.0',
  BASE_URL: (env.BASE_URL || '').replace(/\/$/, ''),
  // Owner access: set OWNER_DISCORD_IDS=123,456 in .env
  OWNER_IDS: (env.OWNER_DISCORD_IDS || '').split(',').map(s => s.trim()).filter(Boolean),
  // Discord OAuth2 (optional; without it login falls back to dev login)
  DISCORD_CLIENT_ID: env.DISCORD_CLIENT_ID || '',
  DISCORD_CLIENT_SECRET: env.DISCORD_CLIENT_SECRET || '',
  DISCORD_REDIRECT_URI: env.DISCORD_REDIRECT_URI || '',
  DISCORD_INVITE: env.DISCORD_INVITE || 'https://discord.gg/mchlern',
  DISCORD_BOT_TOKEN: env.DISCORD_BOT_TOKEN || '',
  SESSION_SECRET: env.SESSION_SECRET || 'mell-reversed-dev-secret-change-me',
  ENC_SECRET: env.ENC_SECRET || 'mell-reversed-enc-key-change-me',
  WA_OWNER: env.WA_OWNER || '6283834915524',
  WA_SECONDS: env.WA_SECONDARY || '62082197014242',
  WA_MELLS: env.WA_MELLS || '6282174905591',
  FREE_LIMIT: Number(env.FREE_LIMIT) || 10,
  RESET_MS: 24 * 3600 * 1000,
  TURNSTILE_SITEKEY: env.TURNSTILE_SITEKEY || '0x4AAAAAAGZP2Ve2g-C7uUFG',
  TURNSTILE_ENFORCE: env.TURNSTILE_ENFORCE === '1',
  YTDLP_BIN: env.YTDLP_BIN || '',
  FFMPEG_BIN: env.FFMPEG_BIN || '',
  MAX_UPLOAD_MB: Number(env.MAX_UPLOAD_MB) || 50,
  MAX_MODEL_MB: Number(env.MAX_MODEL_MB) || 20,
  BOT_SERVERS: (env.BOT_SERVERS || '').split(',').map(s => s.trim()).filter(Boolean),
  BOT_MAIN_GUILD: env.BOT_MAIN_GUILD || '1582426812808429550',
  ANNOUNCE_CHANNEL: env.ANNOUNCE_CHANNEL || '',
  UPDATE_CHANNEL: env.UPDATE_CHANNEL || '1582426812808429601',
  STICKY_CHANNELS: ['1582426812808429550'],
  FREE_ASSET_CHANNEL: env.FREE_ASSET_CHANNEL || '',
};

module.exports = cfg;
