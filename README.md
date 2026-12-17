# MCHLERN STUDIO — Asset Workspace (1:1 clone + rebuild)

Rebuild penuh dari **https://mellstoolskit.my.id/** — frontend statis identik (HTML/CSS/JS asli) + backend Node.js yang mengimplementasikan semua endpoint `/api/*`, `/auth/*`, upload Roblox Open Cloud, konversi audio (FFmpeg), toolbox, AVA ID, Grant Permission, Decal to Mesh, ASSET MXM, chat global, panel owner, bot Discord, dan Lua obfuscator/beautifier.

## Menjalankan

```bash
npm install
copy .env.example .env    # isi minimal OWNER_DISCORD_IDS
npm start                 # http://localhost:3000
```

Tanpa `DISCORD_CLIENT_ID/SECRET`, tombol **Sign in** memakai *dev login*: `GET /auth/discord` langsung masuk sebagai `OWNER_DISCORD_IDS[0]`. Untuk login Discord asli isi `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_REDIRECT_URI=https://domainmu/auth/callback` (daftarkan di Discord Developer Portal).

## Fitur

| Area | Endpoint | Status |
|---|---|---|
| Session & quota | `/api/me`, `/api/setup`, `/api/reset`, `/api/stats`, `/api/roblox/profile`, `/api/perf` | ✅ |
| Spoof asset | `/api/process`, `/api/resolve`, `/api/assetinfo`, `/api/spoofer/extract-file`, `/api/spoofer/script-replace`, `/api/job/status` | ✅ |
| Upload audio | `/api/upload/audio/prepare`, `/api/upload/audio/send`, `/api/audio/fetch-info`, `/api/audio/process-batch`, `/api/files/*`, `/api/preview/*`, `/api/audio/history` (+DELETE + download TXT) | ✅ |
| Upload decal/model | `/api/upload/decal`, `/api/upload/model` | ✅ |
| Grant permission | `/api/grant` (Place/Universe/Group, batch 50, Asset Permissions API) | ✅ |
| Toolbox & AVA ID | `/api/toolbox/search`, `/api/ava/search` (proxy live Roblox API) | ✅ |
| Decal to Mesh | `/api/mesh/export` (GLB), `/api/mesh/upload`, `/api/mesh/job` (model/mesh/textured/multi-part) | ✅ |
| Video ke Animasi | `/api/anim/app.js` (client app, VIP gating) | ✅ |
| ASSET MXM | `/api/free-assets` (GET/POST/PUT/DELETE, like, comment, media, download) | ✅ |
| Chat global | `/api/chat`, `/api/chat/delete`, `/api/chat/typing` | ✅ |
| Owner panel | `/api/vips*`, `/api/admin/vip-prices`, `/api/admin/qris/upload`, `/api/admin/verify-banner`, `/api/admin/invite-banner`, `/api/reminder_settings`, `/api/broadcast-announcement`, `/api/broadcast-log`, `/api/admin/bot-servers*`, `/api/admin/dc-chat*`, `/api/lua/obfuscate`, `/api/lua/beautify` | ✅ |
| Gate | `/api/gate/wa`, `/api/me.gate`, `GATE_ENFORCE=1` untuk gerbang wajib | ✅ |
| Bot bridge | `POST /api/bot/dc-message` (isi `BOT_INGEST_TOKEN`) | ✅ |

## Struktur

```
server.js            Express entry
lib/config.js        env + paths
lib/db.js            JSON store (data/db.json) + seed ASSET MXM/static
lib/auth.js          Discord OAuth2, session, gate, bot helpers
lib/roblox.js        Open Cloud + public Roblox API
lib/audio.js         yt-dlp + ffmpeg (ffmpeg-static)
lib/lua.js           beautifier + obfuscator
lib/replace.js       scanner/verifier script Lua
lib/mesh.js          server-side Decal→Mesh (GLB) upload
routes/api.js        endpoint user/admin-free
routes/admin.js      endpoint owner + Discord bot
public/index.html    halaman asli (salinan 1:1)
public/static/*      seluruh JS/CSS/aset asli
seed/                data awal ASSET MXM, QRIS, banner, logo
```

## Catatan operasional

- `data/` dibuat otomatis; `db.json` menyimpan user, session, VIP, kuota, history, chat, setting, job.
- API key Roblox tiap user disimpan terenkripsi AES-256-GCM (`ENC_SECRET`).
- `ffmpeg` disediakan `ffmpeg-static`; `yt-dlp` dideteksi dari PATH (`pip install yt-dlp`) atau `YTDLP_BIN`.
- `.env` lengkap ada di `.env.example`.
- Asset Roblox private membutuhkan API key user yang punya akses (dipakai di `AssetDelivery` Open Cloud).
- Discord bot opsional: set `DISCORD_BOT_TOKEN` + `ANNOUNCE_CHANNEL` / `FREE_ASSET_CHANNEL` / `STICKY_CHANNELS` (lihat `.env.example`).
- `npm test` menjalankan smoke test end-to-end tanpa memanggil Roblox Open Cloud.

MIT License.
