'use strict';
const crypto = require('crypto');
const { fetchJson, safeDecode } = require('./util');

const APIS = 'https://apis.roblox.com';
const ASSET_DELIVERY = 'https://assetdelivery.roblox.com';
const ECONOMY = 'https://economy.roblox.com';
const THUMBS = 'https://thumbnails.roblox.com';
const USERS = 'https://users.roblox.com';
const GROUPS = 'https://groups.roblox.com';
const GAMES = 'https://games.roblox.com';
const AVATAR = 'https://avatar.roblox.com';
const CATALOG = 'https://catalog.roblox.com';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const H = { 'User-Agent': UA, Accept: 'application/json' };

function assetIdFrom(input) {
  const s = String(input || '');
  const m = s.match(/(\d{5,19})/);
  return m ? m[1] : '';
}

/* ─── Asset info (public) ─── */
async function assetInfo(id) {
  id = assetIdFrom(id);
  if (!id) throw new Error('Asset ID tidak valid');
  // 1) economy details gives Name + AssetTypeId
  const e = await fetchJson(`${ECONOMY}/v2/assets/${id}/details`, { headers: H }, 12000);
  if (e.ok && e.data && !e.data.errors) {
    const d = e.data;
    return {
      id: String(id), name: d.Name || ('Asset ' + id), type: assetTypeName(d.AssetTypeId),
      creator: (d.Creator && d.Creator.Name) || 'Roblox', creator_id: d.Creator ? d.Creator.Id : 0,
      description: d.Description || '', created: d.Created || null, updated: d.Updated || null,
    };
  }
  // 2) toolbox details
  const t = await fetchJson(`${APIS}/toolbox-service/v1/items/details?assetIds=${id}`, { headers: H }, 12000);
  if (t.ok && t.data && Array.isArray(t.data.data) && t.data.data[0] && t.data.data[0].asset) {
    const a = t.data.data[0].asset;
    return { id: String(id), name: a.name || ('Asset ' + id), type: assetTypeName(a.typeId), creator: (a.creator && a.creator.name) || 'Roblox', description: a.description || '' };
  }
  throw new Error('Asset tidak ditemukan');
}

const ASSET_TYPES = {
  1: 'Image', 2: 'TShirt', 3: 'Audio', 4: 'Mesh', 5: 'Lua', 6: 'HTML', 7: 'Text', 8: 'Hat', 9: 'Place',
  10: 'Model', 11: 'Shirt', 12: 'Pants', 13: 'Decal', 16: 'Avatar', 17: 'Head', 18: 'Face', 19: 'Gear',
  21: 'Badge', 24: 'Animation', 34: 'GamePass', 38: 'Plugin', 40: 'MeshPart', 42: 'Package', 43: 'Audio', 44: 'Audio',
  50: 'Video', 61: 'EmoteAnimation', 62: 'Video', 79: 'Plugin', 86: 'Mesh', 87: 'Mesh',
};
function assetTypeName(t) { return ASSET_TYPES[Number(t)] || 'Asset'; }

const TYPE_ALIASES = {
  audio: 'Audio', sound: 'Audio', lagu: 'Audio', music: 'Audio',
  animation: 'Animation', anim: 'Animation', animasi: 'Animation', dance: 'Animation', emote: 'Animation',
  decal: 'Decal', image: 'Decal', gambar: 'Decal', 'gambar / decal': 'Decal',
  model: 'Model', mesh: 'Mesh', meshes: 'Mesh', meshpart: 'MeshPart', plugin: 'Plugin', video: 'Video',
};
function normalizeAssetType(t) {
  const s = String(t || '').trim().toLowerCase();
  if (!s || s === 'auto' || s === 'otomatis (deteksi)') return 'auto';
  return TYPE_ALIASES[s] || (ASSET_TYPES[Number(s)] || (s.charAt(0).toUpperCase() + s.slice(1)));
}

/* ─── Asset download (public first, then Open Cloud) ─── */
async function downloadAsset(id, apiKey) {
  id = assetIdFrom(id);
  const urls = [];
  if (apiKey) {
    urls.push({ url: `${APIS}/asset-delivery-api/v1/assetId/${id}`, headers: { 'x-api-key': apiKey } });
  }
  urls.push({ url: `${ASSET_DELIVERY}/v1/assetId/${id}`, headers: {} });
  let lastErr = 'Gagal mengunduh asset';
  for (const u of urls) {
    let r;
    try { r = await fetchJson(u.url, { headers: Object.assign({}, H, u.headers) }, 20000); } catch (e) { lastErr = e.message; continue; }
    let loc = r.data && (r.data.location || r.data.Location);
    if (!loc && r.status >= 300 && r.status < 400) loc = r.headers.get('location');
    if (loc) {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 30000);
        const fr = await fetch(loc, { headers: Object.assign({}, H, apiKey ? { 'x-api-key': apiKey } : {}), signal: ctrl.signal });
        clearTimeout(t);
        if (fr.ok) {
          const buf = Buffer.from(await fr.arrayBuffer());
          if (buf.length) return { buffer: buf, contentType: fr.headers.get('content-type') || 'application/octet-stream' };
        }
        lastErr = 'HTTP ' + fr.status + ' saat mengunduh isi asset';
      } catch (e) { lastErr = e.message; }
    } else {
      const msg = (r.data && r.data.errors && r.data.errors[0] && r.data.errors[0].message) || (r.data && r.data.message);
      if (msg) lastErr = msg;
    }
  }
  throw new Error(lastErr + ` (Asset ${id} kemungkinan private; isi API key yang punya akses di Setup)`);
}

/* ─── Open Cloud: create asset ─── */
async function createAsset(apiKey, targetType, targetId, assetType, displayName, description, fileBuffer, fileName, mime) {
  if (!apiKey) throw new Error('API key belum diisi di Setup');
  if (!targetId) throw new Error('Target ID belum diisi di Setup');
  const creator = String(targetType).toLowerCase() === 'group' ? { groupId: String(targetId) } : { userId: String(targetId) };
  const request = { assetType, displayName: String(displayName || 'Asset').slice(0, 50), description: description || '', creationContext: { creator } };
  const fd = new FormData();
  fd.append('request', JSON.stringify(request));
  fd.append('fileContent', new Blob([fileBuffer], { type: mime || 'application/octet-stream' }), fileName || 'asset');
  const r = await fetchJson(`${APIS}/assets/v1/assets`, { method: 'POST', headers: { 'x-api-key': apiKey }, body: fd }, 60000);
  if (!r.ok) {
    const msg = (r.data && (r.data.message || (r.data.error && r.data.error.message))) || r.text || ('HTTP ' + r.status);
    throw new Error(errMsgFromRoblox(r.status, msg));
  }
  const opPath = r.data && (r.data.path || r.data.operationId);
  if (!opPath) throw new Error('Roblox tidak mengembalikan operation ID');
  const opId = String(opPath).replace(/^operations\//, '');
  return { operationId: opId, path: String(opPath) };
}

async function getOperation(apiKey, operationId) {
  const id = String(operationId).replace(/^operations\//, '');
  const r = await fetchJson(`${APIS}/assets/v1/operations/${encodeURIComponent(id)}`, { headers: { 'x-api-key': apiKey, Accept: 'application/json' } }, 20000);
  if (!r.ok) {
    const msg = (r.data && (r.data.message || (r.data.error && r.data.error.message))) || ('HTTP ' + r.status);
    throw new Error(errMsgFromRoblox(r.status, msg));
  }
  return r.data || {};
}

function errMsgFromRoblox(status, msg) {
  msg = String(msg || '');
  if (status === 401) return 'API key tidak valid atau sudah kadaluarsa (401)';
  if (status === 403) return 'API key tidak punya izin Assets Read & Write atau target salah (403): ' + msg.slice(0, 160);
  if (status === 400 && /ip/i.test(msg)) return 'IP server tidak diizinkan di Accepted IP Addresses API key: ' + msg.slice(0, 160);
  if (status === 429) return 'Terlalu banyak request ke Roblox (429), coba lagi sebentar: ' + msg.slice(0, 120);
  return msg.slice(0, 300) || ('Roblox HTTP ' + status);
}

/* Create asset and wait for result (returns assetId or pending info) */
async function uploadAsset(apiKey, targetType, targetId, assetType, name, buffer, fileName, mime, opts = {}) {
  const op = await createAsset(apiKey, targetType, targetId, assetType, name, opts.description || '', buffer, fileName, mime);
  return { status: 'pending', operation_id: op.operationId, path: op.path };
}

/* Resolve pending operation → { state: 'done'|'fail'|'pending', new_id, error } */
async function resolveOperation(apiKey, operationId) {
  try {
    const o = await getOperation(apiKey, operationId);
    if (!o.done) return { state: 'pending' };
    if (o.error) return { state: 'fail', error: (o.error.message || 'Gagal diproses Roblox').slice(0, 200) };
    const resp = o.response || {};
    const assetId = resp.assetId || (resp.path && String(resp.path).match(/(\d+)/) && String(resp.path).match(/(\d+)/)[1]);
    if (assetId) return { state: 'done', new_id: String(assetId) };
    const mod = resp.moderationResult;
    if (mod && mod.moderationState && mod.moderationState !== 'Approved') return { state: 'fail', error: 'Moderasi: ' + mod.moderationState };
    return { state: 'pending' };
  } catch (e) {
    return { state: 'pending', error: e.message };
  }
}

/* Upload + wait synchronously (for direct upload endpoints) */
async function uploadAssetAndWait(apiKey, targetType, targetId, assetType, name, buffer, fileName, mime, timeoutMs = 120000) {
  const op = await createAsset(apiKey, targetType, targetId, assetType, name, '', buffer, fileName, mime);
  const t0 = Date.now();
  let wait = 1500;
  while (Date.now() - t0 < timeoutMs) {
    const r = await resolveOperation(apiKey, op.operationId);
    if (r.state === 'done') return { assetId: r.new_id, operationId: op.operationId };
    if (r.state === 'fail') throw new Error(r.error || 'Gagal diproses Roblox');
    await sleep(wait);
    wait = Math.min(wait + 500, 4000);
  }
  throw new Error('Masih diproses Roblox (timeout). Cek Creator Hub → Creations beberapa saat lagi.');
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ─── Grant asset permissions (Universe Use) ─── */
async function grantPermissions(apiKey, assetIds, subjectId, subjectType = 'Universe', action = 'Use') {
  if (!apiKey) throw new Error('API key belum diisi di Setup');
  const results = [];
  for (let i = 0; i < assetIds.length; i += 50) {
    const chunk = assetIds.slice(i, i + 50);
    const body = {
      requests: chunk.map(id => ({ assetId: String(id), subjectType, subjectId: String(subjectId), action })),
    };
    const r = await fetchJson(`${APIS}/asset-permissions-api/v1/assets/permissions`, {
      method: 'PATCH',
      headers: { 'x-api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    }, 30000);
    if (!r.ok) {
      const msg = (r.data && (r.data.message || (r.data.error && r.data.error.message))) || r.text || ('HTTP ' + r.status);
      // Fallback: try deprecated assetIds shape
      const body2 = { assetIds: chunk.map(String), subjectType, subjectId: String(subjectId), action };
      const r2 = await fetchJson(`${APIS}/asset-permissions-api/v1/assets/permissions`, {
        method: 'PATCH', headers: { 'x-api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body2),
      }, 30000);
      if (!r2.ok) throw new Error(errMsgFromRoblox(r.status, msg));
      chunk.forEach(id => results.push({ id: String(id), ok: true }));
      continue;
    }
    const d = r.data || {};
    const okIds = new Set();
    (d.requests || []).forEach(x => { if (!x.error) okIds.add(String(x.assetId || x.id)); });
    (d.successes || []).forEach(x => okIds.add(String(x.assetId || x.id || x)));
    if (!okIds.size && !(d.errors && d.errors.length) && !d.failed) chunk.forEach(id => okIds.add(String(id)));
    chunk.forEach(id => results.push({ id: String(id), ok: okIds.has(String(id)), error: okIds.has(String(id)) ? '' : (d.message || 'Tidak diizinkan Roblox') }));
  }
  return results;
}

/* ─── Place / Universe / Community ─── */
function extractId(input) {
  const s = String(input || '').trim();
  const m = s.match(/(\d{4,})/);
  return m ? m[1] : '';
}
async function placeToUniverse(placeOrUniverse) {
  const id = extractId(placeOrUniverse);
  if (!id) throw new Error('Place ID tidak valid');
  const r = await fetchJson(`${APIS}/universes/v1/places/${id}/universe`, { headers: H }, 12000);
  if (r.ok && r.data && r.data.universeId) return { placeId: id, universeId: String(r.data.universeId) };
  // maybe already universe id
  const g = await fetchJson(`${GAMES}/v1/games?universeIds=${id}`, { headers: H }, 12000);
  if (g.ok && g.data && g.data.data && g.data.data[0]) return { placeId: String(g.data.data[0].rootPlaceId || id), universeId: id };
  throw new Error('Place ID / Universe tidak ditemukan di Roblox');
}
async function universeDetails(universeId) {
  const g = await fetchJson(`${GAMES}/v1/games?universeIds=${universeId}`, { headers: H }, 12000);
  if (g.ok && g.data && g.data.data && g.data.data[0]) return g.data.data[0];
  return null;
}

/* ─── Roblox profile for Setup preview ─── */
async function robloxProfile(type, id) {
  id = extractId(id);
  type = String(type || 'user').toLowerCase();
  if (!id) return { not_found: true, type };
  if (type === 'group') {
    const r = await fetchJson(`${GROUPS}/v1/groups/${id}`, { headers: H }, 10000);
    if (r.ok && r.data && r.data.name) {
      let image = '';
      try {
        const t = await fetchJson(`${THUMBS}/v1/groups/icons?groupIds=${id}&size=150x150&format=Png&isCircular=false`, { headers: H }, 8000);
        image = (t.data && t.data.data && t.data.data[0] && t.data.data[0].imageUrl) || '';
      } catch (e) {}
      return { type: 'group', id, name: r.data.name, sub: (r.data.memberCount ? r.data.memberCount.toLocaleString('id-ID') + ' member' : '') + (r.data.hasVerifiedBadge ? ' · Verified' : ''), image };
    }
    return { type: 'group', id, not_found: true };
  }
  const r = await fetchJson(`${USERS}/v1/users/${id}`, { headers: H }, 10000);
  if (r.ok && r.data && r.data.name) {
    let image = '';
    try {
      const t = await fetchJson(`${THUMBS}/v1/users/avatar-headshot?userIds=${id}&size=150x150&format=Png&isCircular=false`, { headers: H }, 8000);
      image = (t.data && t.data.data && t.data.data[0] && t.data.data[0].imageUrl) || '';
    } catch (e) {}
    return { type: 'user', id, name: r.data.displayName || r.data.name, sub: '@' + r.data.name + (r.data.hasVerifiedBadge ? ' · Verified' : ''), image };
  }
  return { type: 'user', id, not_found: true };
}

/* ─── Toolbox search ─── */
const TB_CAT = { 10: '10', 4: '4', 13: '13', 3: '3' };
async function toolboxSearch(query, category, page, limit) {
  query = String(query || '').trim() || 'car';
  category = Number(category) || 10;
  page = Math.max(0, Number(page) || 0);
  limit = Math.min(60, Math.max(1, Number(limit) || 18));
  const all = [];
  let totalResults = 0;
  let cursor = '';
  // API pages are chunks of 10; request until we fill the requested chunk
  const need = page * limit + limit;
  for (let guard = 0; guard < 12 && all.length < need; guard++) {
    const u = `${APIS}/toolbox-service/v1/marketplace/${category}?limit=30&keyword=${encodeURIComponent(query)}&page=${page}` +
      (cursor ? `&cursor=${encodeURIComponent(cursor)}` : '') + (all.length ? `&page=${page}&cursor=${encodeURIComponent(cursor)}` : '');
    // Simpler: v1 marketplace accepts only limit/keyword/page; we merge by requesting page index
    break;
  }
  // Use direct page request (limit 10 per page in Roblox toolbox v1; combine multiple offsets via v2 search)
  let ids = [];
  let cursorNext = '';
  // Fetch enough v1 pages: v1 has `page` param for numeric pagination in chunks of 10.
  const startIdx = page * limit;
  const basePage = Math.floor(startIdx / 10);
  const offsetInBase = startIdx % 10;
  let firstTotal = 0;
  const fetchedIds = [];
  for (let p = basePage, n = 0; n < Math.ceil((offsetInBase + limit) / 10) && n < 8; p++, n++) {
    const r = await fetchJson(`${APIS}/toolbox-service/v1/marketplace/${category}?limit=10&keyword=${encodeURIComponent(query)}&page=${p}`, { headers: H }, 15000);
    if (!r.ok || !r.data) break;
    if (n === 0) firstTotal = r.data.totalResults || 0;
    const arr = (r.data.data || []).map(x => x.id).filter(Boolean);
    if (!arr.length) break;
    fetchedIds.push(...arr);
  }
  ids = fetchedIds.slice(offsetInBase, offsetInBase + limit);
  totalResults = firstTotal || ids.length;
  if (!ids.length) return { total: 0, items: [] };
  const [details, icons] = await Promise.all([
    fetchJson(`${APIS}/toolbox-service/v1/items/details?assetIds=${ids.join(',')}`, { headers: H }, 15000).catch(() => ({ ok: false })),
    fetchJson(`${THUMBS}/v1/assets?assetIds=${ids.join(',')}&size=420x420&format=Png&isCircular=false`, { headers: H }, 15000).catch(() => ({ ok: false })),
  ]);
  const dMap = new Map();
  if (details.ok && details.data && Array.isArray(details.data.data)) {
    details.data.data.forEach(x => { if (x && x.asset) dMap.set(String(x.asset.id), x); });
  }
  const iMap = new Map();
  if (icons.ok && icons.data && Array.isArray(icons.data.data)) {
    icons.data.data.forEach(x => { if (x && x.targetId) iMap.set(String(x.targetId), x.imageUrl || ''); });
  }
  const items = ids.map(id => {
    const d = dMap.get(String(id));
    const a = d && d.asset ? d.asset : {};
    const votes = d && d.voting ? d.voting : null;
    let votesTxt = '👍 98%';
    if (votes) {
      const up = votes.upVotes || 0, down = votes.downVotes || 0;
      const pct = up + down > 0 ? Math.round(up / (up + down) * 100) : 98;
      votesTxt = '👍 ' + pct + '%';
    }
    return {
      id: Number(id),
      name: a.name || ('Asset ' + id),
      creator: (a.creator && (a.creator.name || a.creator.creatorName)) || (d && d.creator && d.creator.name) || 'Roblox',
      verified: !!(a.creator && (a.creator.hasVerifiedBadge || a.creator.isVerified)) || !!(d && d.creator && d.creator.hasVerifiedBadge),
      votes: votesTxt,
      thumbnail: iMap.get(String(id)) || '',
    };
  });
  return { total: totalResults, items };
}

/* ─── AVA ID search ─── */
const AVA_QUERIES = {
  cewe: ['cewe', 'girl', 'sweet', 'cute', 'princess', 'baddie', 'aesthetic', 'kawaii', 'chibi', 'softgirl', 'y2k', 'doll', 'angel', 'cutegirl', 'pinkgirl'],
  cowo: ['cowo', 'boy', 'cool', 'pro', 'gamer', 'handsome', 'aestheticboy', 'tiktok', 'emo', 'skater', 'coolboy', 'legend', 'robloxboy', 'sigma'],
};
async function avaSearch(cat, q, page) {
  cat = cat === 'cowo' ? 'cowo' : 'cewe';
  page = Math.max(0, Number(page) || 0);
  q = String(q || '').trim();
  const kw = q || AVA_QUERIES[cat][page % AVA_QUERIES[cat].length];
  const r = await fetchJson(`${USERS}/v1/users/search?keyword=${encodeURIComponent(kw)}&limit=25&page=${page}`, { headers: H }, 15000);
  let users = (r.ok && r.data && Array.isArray(r.data.data)) ? r.data.data : [];
  if (!users.length && !q) {
    const r2 = await fetchJson(`${USERS}/v1/users/search?keyword=${encodeURIComponent(cat === 'cowo' ? 'cool' : 'cute')}&limit=25&page=0`, { headers: H }, 15000);
    users = (r2.ok && r2.data && Array.isArray(r2.data.data)) ? r2.data.data : [];
  }
  // filter out obvious empty usernames
  const ids = users.map(u => u.id).filter(Boolean).slice(0, 24);
  if (!ids.length) return { ok: true, category: cat, query: kw, page, total: 0, items: [] };
  const t = await fetchJson(`${THUMBS}/v1/users/avatar-headshot?userIds=${ids.join(',')}&size=420x420&format=Png&isCircular=false`, { headers: H }, 15000).catch(() => ({ ok: false }));
  const imgMap = new Map();
  if (t.ok && t.data && Array.isArray(t.data.data)) t.data.data.forEach(x => imgMap.set(String(x.targetId), x.imageUrl || ''));
  const items = users.slice(0, ids.length).map(u => ({
    id: u.id, username: u.name, displayName: u.displayName || u.name,
    verified: !!u.hasVerifiedBadge, itemCount: null, estRobux: 0,
    thumbnail: imgMap.get(String(u.id)) || '',
  }));
  return { ok: true, category: cat, query: kw, page, total: items.length >= 12 ? 4000 : items.length, items };
}

module.exports = {
  assetIdFrom, assetInfo, assetTypeName, normalizeAssetType, downloadAsset, createAsset, getOperation,
  uploadAsset, resolveOperation, uploadAssetAndWait, grantPermissions, extractId, placeToUniverse,
  universeDetails, robloxProfile, toolboxSearch, avaSearch, sleep, fetchJson,
};
