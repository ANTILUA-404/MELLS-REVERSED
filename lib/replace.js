'use strict';
/* JS port of static/replace.js — used by /api/spoofer/script-replace and /api/spoofer/extract-file. */

const AUDIO_KEY = /^(?:sound|audio|music|song|track|bgm)_?(?:asset_?)?ids?$/i;
const DANCE_KEY = /^(?:anim|animation|dance|emote)s?_?(?:asset_?)?ids?$/i;
const AUDIO_TAG = /^(?:audio|sound|music|song|lagu)$/i;
const DANCE_TAG = /^(?:dance|emote|animation|anim|animasi)$/i;
const PLAIN_KEY = /^(?:asset_?)?id$/i;
const TYPE_KEY = /^(?:asset_?)?(?:type|category|kind|tipe)$/i;
const NAME_KEY = /^(?:(?:song|sound|audio|music|track|dance|emote|anim|animation|display)_?)?(?:name|title)$|^(?:judul|nama)$/i;
const STR_ID = /^\s*(?:rbxassetid:\/\/|(?:https?:\/\/)?(?:www\.)?roblox\.com\/(?:asset\/?\?(?:[^"']*&)?id=|library\/))?(\d{5,19})\s*$/i;

function tokenize(src) {
  const out = src.split('');
  const strs = [];
  const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
  const longOpen = i => { const m = /^\[(=*)\[/.exec(src.slice(i, i + 12)); return m ? m[1] : null; };
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '-' && src[i + 1] === '-') {
      const eq = longOpen(i + 2);
      let end;
      if (eq !== null) { const j = src.indexOf(']' + eq + ']', i + 4); end = j < 0 ? src.length : j + eq.length + 2; }
      else { const j = src.indexOf('\n', i); end = j < 0 ? src.length : j; }
      blank(i, end);
      i = end;
    } else if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < src.length && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      j = Math.min(j, src.length);
      strs.push({ s: i, e: Math.min(j + 1, src.length), cs: i + 1, ce: j });
      blank(i + 1, j);
      i = j + 1;
    } else if (c === '[' && longOpen(i) !== null) {
      const eq = longOpen(i), cs = i + eq.length + 2;
      let j = src.indexOf(']' + eq + ']', cs);
      if (j < 0) j = src.length;
      strs.push({ s: i, e: Math.min(j + eq.length + 2, src.length), cs, ce: j });
      blank(i, Math.min(j + eq.length + 2, src.length));
      i = j + eq.length + 2;
    } else i++;
  }
  return { code: out.join(''), strs };
}

function analyze(src) {
  const { code, strs } = tokenize(src);
  const tables = [];
  const owner = new Int32Array(src.length + 1).fill(-1);
  const stack = [];
  for (let i = 0; i < code.length; i++) {
    if (code[i] === '{') { tables.push({ open: i, parent: stack.length ? stack[stack.length - 1] : -1 }); owner[i] = tables[tables.length - 1].parent; stack.push(tables.length - 1); continue; }
    if (code[i] === '}') stack.pop();
    owner[i] = stack.length ? stack[stack.length - 1] : -1;
  }
  const keyBefore = pos => {
    const from = Math.max(0, pos - 160);
    let t = code.slice(from, pos);
    t = t.replace(/(["']) *\1\s*\.\.\s*$/, '');
    t = t.replace(/(?:tostring|tonumber|Content\.from\w+)\s*\(\s*$/, '');
    let m = /([A-Za-z_]\w*)\s*=\s*$/.exec(t);
    if (m) return m[1];
    m = /\[\s*(["'])( *)\1\s*\]\s*=\s*$/.exec(t);
    if (m) { const a = from + m.index + m[0].indexOf(m[1]) + 1; return src.slice(a, a + m[2].length); }
    return null;
  };
  const byTable = new Map();
  for (const s of strs) {
    s.val = src.slice(s.cs, s.ce);
    s.key = keyBefore(s.s);
    s.table = owner[s.s];
    if (!byTable.has(s.table)) byTable.set(s.table, []);
    byTable.get(s.table).push(s);
  }
  const ids = [];
  for (const s of strs) {
    const m = STR_ID.exec(s.val);
    if (m) { const a = s.cs + s.val.lastIndexOf(m[1]); ids.push({ s: a, e: a + m[1].length, id: m[1], table: s.table, key: s.key, at: s.s }); }
  }
  const re = /(?<![\w.])\d{5,19}(?![\w.])/g;
  let m;
  while ((m = re.exec(code))) ids.push({ s: m.index, e: m.index + m[0].length, id: m[0], table: owner[m.index], key: keyBefore(m.index), at: m.index });
  ids.sort((a, b) => a.s - b.s);
  return { tables, byTable, ids, keyBefore };
}

function scan(src, mode) {
  const A = analyze(src);
  const KEY = mode === 'audio' ? AUDIO_KEY : DANCE_KEY;
  const OPP_KEY = mode === 'audio' ? DANCE_KEY : AUDIO_KEY;
  const TAG = mode === 'audio' ? AUDIO_TAG : DANCE_TAG;
  const OPP_TAG = mode === 'audio' ? DANCE_TAG : AUDIO_TAG;
  const items = [];
  const usedTuple = new Set();
  const nameIn = t => {
    const s = (A.byTable.get(t) || []).find(x => x.key && NAME_KEY.test(x.key));
    return s ? s.val : '';
  };
  const ancestorKeyMatch = (tableIdx, re) => {
    let cur = tableIdx;
    while (cur >= 0) {
      const t = A.tables[cur];
      const tk = A.keyBefore(t.open);
      if (tk && re.test(tk)) return t;
      cur = t.parent;
    }
    return null;
  };
  for (const x of A.ids) {
    let title = null, tag = '';
    if (x.key && KEY.test(x.key)) title = x.table >= 0 ? nameIn(x.table) : '';
    else if (x.key && PLAIN_KEY.test(x.key) && x.table >= 0) {
      const s = (A.byTable.get(x.table) || []).find(y => y.key && TYPE_KEY.test(y.key) && TAG.test(y.val.trim()));
      if (s) { title = nameIn(x.table); tag = s.val.trim(); }
    } else if (!x.key && x.table >= 0) {
      const list = (A.byTable.get(x.table) || []).filter(y => !y.key && !STR_ID.test(y.val));
      const hasOppTag = list.slice(1).some(y => OPP_TAG.test(y.val.trim()));
      const matchTag = list.slice(1).find(y => TAG.test(y.val.trim()));
      const matchedAnc = ancestorKeyMatch(x.table, KEY);
      const oppAnc = ancestorKeyMatch(x.table, OPP_KEY);
      if (matchTag && !usedTuple.has(x.table)) {
        title = list[0].val; tag = matchTag.val.trim();
        usedTuple.add(x.table);
      } else if (!hasOppTag && list.length >= 1 && !usedTuple.has(x.table) && (!oppAnc || matchedAnc)) {
        title = list[0].val;
        tag = list[1] ? list[1].val.trim() : '';
        usedTuple.add(x.table);
      } else if (matchedAnc && !hasOppTag) {
        title = list.length >= 1 ? list[0].val : (matchedAnc.parent >= 0 ? nameIn(matchedAnc.parent) : '');
      }
    }
    if (title !== null) items.push({ s: x.s, e: x.e, id: x.id, title, tag });
  }
  return { items, uniq: [...new Set(items.map(x => x.id))], others: A.ids.length - items.length };
}

function replaceIds(src, items, map) {
  let out = '', at = 0;
  for (const x of items) { out += src.slice(at, x.s) + (map[x.id] || x.id); at = x.e; }
  return out + src.slice(at);
}

function verify(src, items, map, out, mode) {
  const r = scan(out, mode);
  if (r.items.length !== items.length) return false;
  for (let i = 0; i < items.length; i++) {
    if (r.items[i].title !== items[i].title || r.items[i].tag !== items[i].tag) return false;
    if (r.items[i].id !== (map[items[i].id] || items[i].id)) return false;
  }
  let back = '', at = 0;
  r.items.forEach((x, i) => { back += out.slice(at, x.s) + items[i].id; at = x.e; });
  return back + out.slice(at) === src;
}

/* Extract asset IDs from any file text (TXT, CSV, JSON, Lua, RBXM/RBXMX/XML, RBXL, MD) */
function extractFromFile(fileName, text, assetType) {
  const mode = String(assetType || 'auto').toLowerCase();
  text = String(text || '');
  let ids = [];
  if (mode === 'audio' || mode === 'dance' || mode === 'animation') {
    const r = scan(text, mode === 'audio' ? 'audio' : 'dance');
    ids = r.items.map(x => x.id);
  } else if (mode === 'decal') {
    // rbxassetid string literals that sit near texture/image/decal-ish keys
    const set = new Set();
    const A = analyze(text);
    for (const s of A.strs) {
      const m = STR_ID.exec(s.val);
      if (!m) continue;
      const key = (s.key || '').toLowerCase();
      if (!key || /texture|image|decal|icon|picture|content|url|id/.test(key)) set.add(m[1]);
    }
    ids = [...set];
  } else if (mode === 'model' || mode === 'mesh') {
    const set = new Set();
    const A = analyze(text);
    for (const x of A.ids) set.add(x.id);
    ids = [...set];
  } else {
    const A = analyze(text);
    const set = new Set(A.ids.map(x => x.id));
    // also URL-style ids inside any string (roblox.com/games/..., asset?id=...)
    const reUrl = /(?:[?&]id=|\/library\/|\/game[s]?\/|\/asset\/)(\d{5,19})/g;
    let m; while ((m = reUrl.exec(text))) set.add(m[1]);
    ids = [...set];
  }
  // dedupe preserving order
  return { ok: true, ids: [...new Set(ids.filter(Boolean))] };
}

module.exports = { scan, replaceIds, verify, extractFromFile, analyze, tokenize };
