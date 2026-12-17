'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const cfg = require('./config');
const { uid } = require('./db');

function ffmpegBin() {
  if (cfg.FFMPEG_BIN) return cfg.FFMPEG_BIN;
  try {
    const p = require('ffmpeg-static');
    if (p && fs.existsSync(p)) return p;
  } catch (e) {}
  return 'ffmpeg';
}
function ytdlpBin() {
  if (cfg.YTDLP_BIN) return cfg.YTDLP_BIN;
  // try PATH first (yt-dlp.exe), then python -m yt_dlp
  return 'yt-dlp';
}

function run(bin, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { windowsHide: true, cwd: cfg.UPLOADS_DIR });
    let out = '', err = '';
    p.stdout.on('data', d => { out += d.toString(); if (opts.onOut) opts.onOut(d.toString()); });
    p.stderr.on('data', d => { err += d.toString(); });
    const t = setTimeout(() => { try { p.kill(); } catch (e) {} reject(new Error('Timeout menjalankan ' + path.basename(bin))); }, opts.timeout || 120000);
    p.on('error', e => { clearTimeout(t); reject(e); });
    p.on('close', code => {
      clearTimeout(t);
      if (code === 0 || opts.allowFail) resolve({ code, stdout: out, stderr: err });
      else reject(new Error((err || out || ('exit ' + code)).toString().trim().split(/\r?\n/).slice(-3).join(' ')));
    });
  });
}
function runYtDlp(args, opts = {}) {
  const bin = ytdlpBin();
  if (bin === 'yt-dlp') {
    // On Windows a bare 'yt-dlp' may fail if not in PATH; fall back to python -m yt_dlp
    return run(bin, args, opts).catch(e => {
      if (e && (e.code === 'ENOENT' || /ENOENT/.test(e.message))) return run('python', ['-m', 'yt_dlp', ...args], opts);
      throw e;
    });
  }
  return run(bin, args, opts);
}

const fmtT = s => { s = Math.round(Number(s) || 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0'); };

function isUrl(t) { return /^https?:\/\//i.test(String(t || '').trim()); }

async function fetchInfo(url) {
  url = String(url || '').trim();
  if (!isUrl(url)) throw new Error('Link tidak valid (harus http/https)');
  const args = ['--dump-single-json', '--no-playlist', '--no-warnings', '--skip-download', '--no-check-certificates', '-J', url];
  const r = await runYtDlp(args, { timeout: 45000 }).catch(async e => {
    // retry without -J (some yt-dlp builds differ)
    return runYtDlp(['-J', '--no-playlist', '--no-warnings', '--skip-download', url], { timeout: 45000 }).catch(() => { throw e; });
  });
  let j = null;
  try { j = JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))) } catch (e) { j = null; }
  if (!j || !j.title && !j.id) throw new Error('Gagal mengambil info audio dari link');
  const dur = Number(j.duration) || 0;
  return {
    ok: true, url,
    title: j.title || ('Audio ' + (j.id || '')),
    thumbnail: j.thumbnail || (Array.isArray(j.thumbnails) && j.thumbnails.length ? j.thumbnails[j.thumbnails.length - 1].url : '') || '',
    duration: dur, durationFormatted: dur ? fmtT(dur) : '-',
    uploader: j.uploader || j.channel || '', webpage_url: j.webpage_url || url,
  };
}

async function probeDuration(file) {
  try {
    const r = await run(ffmpegBin(), ['-hide_banner', '-i', file], { allowFail: true, timeout: 15000 });
    const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(r.stderr || '');
    if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  } catch (e) {}
  return 0;
}

async function downloadUrlAudio(url, outBase) {
  // returns { file, title, duration, thumbnail }
  const info = await fetchInfo(url).catch(() => null);
  const outTpl = outBase + '.%(ext)s';
  const args = ['--no-playlist', '--no-warnings', '--no-check-certificates', '-f', 'bestaudio/best', '-o', outTpl, url];
  await runYtDlp(args, { timeout: 180000 });
  // find produced file (audio.* or audio.*.*)
  const dir = path.dirname(outBase), base = path.basename(outBase) + '.';
  const files = fs.readdirSync(dir).filter(f => f.startsWith(base) && !/\.part$|\.ytdl$/.test(f));
  if (!files.length) throw new Error('Gagal mengunduh audio dari link');
  const best = files.map(f => ({ f, size: fs.statSync(path.join(dir, f)).size })).sort((a, b) => b.size - a.size)[0].f;
  const file = path.join(dir, best);
  let dur = info ? info.duration : 0;
  if (!dur) dur = await probeDuration(file);
  return { file, title: info ? info.title : 'Audio', duration: dur, thumbnail: info ? info.thumbnail : '', url };
}

function atempoChain(factor) {
  // factor = speedup (>1 speeds up). atempo max 2.0 per filter.
  const parts = [];
  let f = factor;
  while (f > 2.0) { parts.push('atempo=2.0'); f /= 2.0; }
  if (f !== 1) parts.push('atempo=' + Math.max(0.5, Math.min(2.0, f)).toFixed(4));
  return parts.join(',');
}

/* Process: speed up audio by 1/speed so PlaybackSpeed = speed restores original tempo.
   Returns { file, speed, factor, dur_src, dur_out, size, too_long, max_sec, name } */
async function convertAudio(inputFile, opts = {}) {
  const speed = Number(opts.speed) || 0;
  const convert = !!opts.convert;
  const name = String(opts.name || '').trim();
  const durSrc = await probeDuration(inputFile);
  if (!durSrc) {
    // Fallback: check size>0
    if (!fs.existsSync(inputFile) || fs.statSync(inputFile).size < 100) throw new Error('File audio tidak valid atau kosong');
  }
  const outId = uid(10);
  const outName = outId + '.mp3';
  const outPath = path.join(cfg.UPLOADS_DIR, outName);
  let factor = 1;
  if (convert && speed >= 0.1 && speed <= 1) factor = 1 / speed;
  const args = ['-y', '-hide_banner', '-loglevel', 'error', '-i', inputFile];
  // Speed up + raise pitch (matches UI text "Audio dipercepat (1/v)× (nada ikut naik)"):
  // asetrate multiplies playback rate (pitch up), aresample normalizes back to 44.1 kHz.
  if (factor !== 1) args.push('-filter:a', `asetrate=${Math.round(44100 * factor)},aresample=44100`);
  args.push('-vn', '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', outPath);
  try {
    await run(ffmpegBin(), args, { timeout: 300000 });
  } catch (e) {
    // fallback: tempo-only (pitch preserved) if asetrate unsupported for extreme factor
    if (factor !== 1) {
      try { await run(ffmpegBin(), ['-y', '-hide_banner', '-loglevel', 'error', '-i', inputFile, '-filter:a', atempoChain(factor), '-vn', '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', outPath], { timeout: 300000 }); }
      catch (e2) { throw new Error('FFmpeg gagal: ' + e.message); }
    } else throw new Error('FFmpeg gagal: ' + e.message);
  }
  const durOut = await probeDuration(outPath);
  const size = fs.statSync(outPath).size;
  const maxSec = 420; // Roblox audio max 7 minutes
  return {
    file: outName, speed: convert && speed ? speed : 0, factor: Math.round(factor * 100) / 100,
    dur_src: durSrc, dur_out: durOut || (factor !== 1 ? durSrc / factor : durSrc), size, max_sec: maxSec, too_long: (durOut || durSrc) > maxSec,
    name: name || (opts.defaultName || 'Audio Roblox'),
  };
}

function cleanTmp(basePath) {
  try {
    const dir = path.dirname(basePath), base = path.basename(basePath) + '.';
    for (const f of fs.readdirSync(dir)) if (f.startsWith(base)) try { fs.unlinkSync(path.join(dir, f)) } catch (e) {}
  } catch (e) {}
}

module.exports = { fetchInfo, downloadUrlAudio, convertAudio, probeDuration, fmtT, isUrl, run, runYtDlp, cleanTmp, ffmpegBin, ytdlpBin };
