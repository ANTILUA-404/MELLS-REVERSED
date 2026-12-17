'use strict';
const KEYWORDS = new Set(['and','break','do','else','elseif','end','false','for','function','goto','if','in','local','nil','not','or','repeat','return','then','true','until','while']);
const WORDS = t => t.t === 'id' || t.t === 'kw' || t.t === 'num' || t.t === 'str';
const OP_SPACED = new Set(['+', '-', '*', '/', '//', '%', '^', '==', '~=', '<=', '>=', '<', '>', '=', '..', '+=', '-=', '*=', '/=', '%=', '^=', '..=', '->']);

function tokenizeLua(src) {
  const toks = [];
  let i = 0; const n = src.length;
  const isAlpha = c => /[A-Za-z_]/.test(c) || c.charCodeAt(0) > 127;
  const isAlnum = c => /[A-Za-z0-9_]/.test(c) || c.charCodeAt(0) > 127;
  const longEq = pos => { const m = /^\[(=*)\[/.exec(src.slice(pos, pos + 40)); return m ? m[1].length : -1; };
  const longEnd = (eq, pos) => {
    const close = ']' + '='.repeat(eq) + ']';
    const j = src.indexOf(close, pos);
    return j < 0 ? n : j + close.length;
  };
  while (i < n) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '\n') { toks.push({ t: 'nl', v: '\n' }); i++; continue; }
    if (c === '-' && src[i + 1] === '-') {
      const eq = longEq(i + 2);
      if (eq >= 0) { const end = longEnd(eq, i + 4 + eq); toks.push({ t: 'comment', v: src.slice(i, end), multi: true }); i = end; }
      else { let j = src.indexOf('\n', i); if (j < 0) j = n; toks.push({ t: 'comment', v: src.slice(i, j), multi: false }); i = j; }
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < n && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') j++; j++; }
      j = Math.min(n, j + 1);
      toks.push({ t: 'str', v: src.slice(i, j) }); i = j; continue;
    }
    const eq = longEq(i);
    if (eq >= 0) { const end = longEnd(eq, i + 2 + eq); toks.push({ t: 'str', v: src.slice(i, end) }); i = end; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      const m = /^(?:0[xX][0-9a-fA-F_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?|\.\d[\d_]*(?:[eE][+-]?\d+)?)/.exec(src.slice(i));
      const v = m ? m[0] : c;
      toks.push({ t: 'num', v }); i += v.length; continue;
    }
    if (isAlpha(c)) {
      let j = i + 1;
      while (j < n && isAlnum(src[j])) j++;
      const v = src.slice(i, j);
      toks.push({ t: KEYWORDS.has(v) ? 'kw' : 'id', v }); i = j; continue;
    }
    const three = src.slice(i, i + 3), two = src.slice(i, i + 2);
    if (three === '...') { toks.push({ t: 'op', v: three }); i += 3; continue; }
    if (['..', '==', '~=', '<=', '>=', '//', '<<', '>>', '+=', '-=', '*=', '/=', '%=', '^=', '->'].includes(two)) { toks.push({ t: 'op', v: two }); i += 2; continue; }
    toks.push({ t: 'op', v: c }); i++;
  }
  return toks;
}

/* Pretty-print Lua/Luau. String/comment/number contents are never modified. */
function beautify(src) {
  src = String(src || '').replace(/\r\n?/g, '\n');
  const toks = tokenizeLua(src);
  const lines = [];
  let depth = 0, paren = 0, tableDepth = 0, line = '', prev = null;
  let funcDef = false, funcParenDepth = -1, blockHead = false;
  const ind = () => '\t'.repeat(Math.max(0, depth));
  const flush = () => { const t = line.trim(); if (t) lines.push(ind() + t); line = ''; };
  const space = () => { if (line && !/[ (.[{]$/.test(line)) line += ' '; };
  const headStart = () => { const t = line.trim(); return t === '' || /^(?:local\s+)?(?:function|if|for|while|repeat)\b/.test(t); };
  const needSpace = (a, b) => {
    if (!a || !b) return false;
    if (WORDS(a) && WORDS(b)) return true;
    if (OP_SPACED.has(a.v) && (a.t === 'op' || a.t === 'kw')) return true;
    if (OP_SPACED.has(b.v) && (b.t === 'op' || b.t === 'kw')) return true;
    if (a.t === 'kw' && ['and','or','not'].includes(a.v)) return true;
    if (b.t === 'kw' && ['and','or'].includes(b.v)) return true;
    if (a.t === 'op' && a.v === ',') return true;
    if (a.t === 'kw' && ['local','if','elseif','while','until','for','then','do','else','in','function','repeat','not','return','and','or'].includes(a.v) &&
      !(b.t === 'op' && ['(',')','[',']','.',',',':',';','{','}'].includes(b.v))) return true;
    return false;
  };
  for (let k = 0; k < toks.length; k++) {
    const tk = toks[k], next = toks[k + 1];
    if (tk.t === 'nl') {
      if (paren === 0 && tableDepth === 0 && line.trim()) {
        const wasFunc = funcDef;
        flush(); if (wasFunc && blockHead) { depth++; blockHead = false; } funcDef = false;
      }
      continue;
    }
    if (tk.t === 'comment') {
      if (tk.multi) { if (line.trim()) flush(); lines.push(ind() + tk.v); }
      else { if (line && !line.endsWith(' ')) line += ' '; line += tk.v; }
      continue;
    }
    const v = tk.v;
    if (tk.t === 'kw' && ['elseif', 'else', 'end', 'until'].includes(v) && paren === 0 && tableDepth === 0) {
      if (line.trim()) flush();
      if (v === 'end' || v === 'until' || v === 'else' || v === 'elseif') depth = Math.max(0, depth - 1);
      if (v === 'else') { line = 'else'; flush(); depth++; prev = null; continue; }
      if (v === 'elseif') { line = 'elseif'; prev = tk; blockHead = false; continue; }
      if (v === 'until') { line = 'until'; prev = tk; continue; }
      line = 'end'; prev = tk;
      const cont = next && ((next.t === 'op' && [')', ']', ',', ';', '.', ':'].includes(next.v)) || (next.t === 'kw' && ['end', 'else', 'elseif', 'until'].includes(next.v)));
      if (!cont) flush();
      continue;
    }
    if (tk.t === 'kw' && ['if', 'for', 'while'].includes(v) && paren === 0 && tableDepth === 0) {
      if (line.trim() && !(prev && prev.t === 'op' && [',', '=', '(', '{'].includes(prev.v))) flush();
      blockHead = true; funcDef = false;
      line += (needSpace(prev, tk) ? ' ' : '') + v; prev = tk; continue;
    }
    if (tk.t === 'kw' && v === 'function' && paren === 0 && tableDepth === 0) {
      const cont = prev && ((prev.t === 'kw' && prev.v === 'local') || (prev.t === 'op' && [',', '=', '(', '{'].includes(prev.v)));
      if (line.trim() && !cont) flush();
      if (needSpace(prev, tk)) space();
      line += 'function'; prev = tk; funcDef = true; funcParenDepth = -1; blockHead = !cont;
      // function name may have dots/colons; the signature '(' opens at next '('
      continue;
    }
    if (tk.t === 'kw' && v === 'repeat' && paren === 0 && tableDepth === 0) {
      if (line.trim()) flush();
      line = 'repeat'; flush(); depth++; prev = null; continue;
    }
    if (tk.t === 'kw' && ['then', 'do'].includes(v) && paren === 0 && tableDepth === 0) {
      space(); line += v; flush(); depth++; blockHead = false;
      prev = tk; continue;
    }
    if (tk.t === 'op' && v === '{') {
      const empty = next && next.t === 'op' && next.v === '}';
      if (needSpace(prev, tk) && paren === 0) space();
      line += '{'; tableDepth++;
      if (!empty && paren === 0) { flush(); depth++; }
      prev = tk; continue;
    }
    if (tk.t === 'op' && v === '}') {
      tableDepth = Math.max(0, tableDepth - 1);
      if (paren === 0 && line.trim()) flush();
      if (paren === 0 && depth > 0) depth--;
      line += '}'; prev = tk;
      const cont = next && ((next.t === 'op' && [',', ';', ')', ']', '}', '.'].includes(next.v)) || (next.t === 'kw' && ['and', 'or', 'then', 'do', 'end'].includes(next.v)));
      if (!cont && paren === 0) flush();
      continue;
    }
    if (tk.t === 'op' && v === '(') {
      if (funcDef && funcParenDepth < 0) funcParenDepth = paren;
      if (prev && prev.t === 'kw' && ['if','elseif','while','until','return','and','or','not'].includes(prev.v)) space();
      line += '('; paren++; prev = tk; continue;
    }
    if (tk.t === 'op' && v === ')') {
      paren = Math.max(0, paren - 1);
      line += ')'; prev = tk;
      if (funcDef && funcParenDepth === paren && blockHead) {
        // end of definition signature: close header line and enter body
        if (next && next.t === 'op' && next.v === '.') { /* continue */ }
        else { funcDef = false; funcParenDepth = -1; flush(); depth++; blockHead = false; }
      }
      continue;
    }
    if (tk.t === 'op' && v === '[') { line += '['; paren++; prev = tk; continue; }
    if (tk.t === 'op' && v === ']') { paren = Math.max(0, paren - 1); line += ']'; prev = tk; continue; }
    if (tk.t === 'op' && v === ',') {
      line += ',';
      if (paren === 0) line += ' ';
      prev = tk; continue;
    }
    if (tk.t === 'op' && (v === '.' || v === ':')) { line += v; prev = tk; continue; }
    if (tk.t === 'op' && v === ';') { line += ';'; if (paren === 0 && tableDepth === 0) flush(); prev = null; continue; }
    const unary = tk.t === 'op' && ['-', '#', '~'].includes(v) && (!prev || (prev.t === 'op' && ![')', ']', '}'].includes(prev.v)) || (prev.t === 'kw' && !['nil', 'true', 'false', 'end'].includes(prev.v)));
    if (unary) {
      if (prev && (prev.t === 'kw' || (prev.t === 'op' && prev.v !== '(' && prev.v !== '[' && prev.v !== '{'))) space();
      line += v;
    } else {
      if (needSpace(prev, tk)) space();
      line += v;
    }
    if (tk.t === 'kw' && v === 'not') line += ' ';
    prev = tk;
  }
  if (line.trim()) flush();
  return lines.join('\n').replace(/[ \t]+\n/g, '\n').trim() + '\n';
}

/* Obfuscator: hex + XOR keystream, decoded and run at runtime via loadstring/load. */
function obfuscate(src, preset) {
  src = String(src || '');
  const seed = ((Date.now() ^ (src.length * 2654435761)) >>> 0) || 0x9e3779b9;
  let x = seed || 0x9e3779b9;
  const key = [];
  for (let i = 0; i < 47; i++) { x ^= (x << 13) >>> 0; x >>>= 0; x ^= x >>> 17; x ^= (x << 5) >>> 0; x >>>= 0; key.push(1 + (x % 255)); }
  const keyHex = key.map(k => k.toString(16).padStart(2, '0')).join('');
  let hex = '';
  for (let i = 0; i < src.length; i++) {
    const c = src.charCodeAt(i) & 0xff;
    const e = c ^ key[(i * 7 + 3) % key.length] ^ ((i * 13 + seed) & 0xff);
    hex += e.toString(16).padStart(2, '0');
  }
  return `--[[ MCHLERN STUDIO | Luau Script Obfuscator (${preset || 'aggressive'}) | MCHLERN Protection Engine ]]
local K="${keyHex}"
local S=${seed}
local X="${hex}"
local function bx(a,b)
  local r,p=0,1
  while a>0 or b>0 do
    local aa=a%2
    local bb=b%2
    if aa~=bb then r=r+p end
    a=(a-aa)/2
    b=(b-bb)/2
    p=p*2
  end
  return r
end
local function D(h)
  local out={}
  local n=#K/2
  local len=#h/2
  for j=1,len do
    local b=tonumber(string.sub(h,j*2-1,j*2),16)
    local ki=((((j-1)*7+3)%n)+1)
    local k=tonumber(string.sub(K,ki*2-1,ki*2),16)
    local t=bx(b,k)
    t=bx(t,(((j-1)*13+S)%256))
    out[j]=string.char(t)
  end
  return table.concat(out)
end
local ok,res=pcall(D,X)
if not ok then error("MCHLERN Protection: "..tostring(res)) end
local fn=loadstring or load
if not fn then error("MCHLERN Protection: loader tidak tersedia") end
local chunk,err=fn(res,"=mchlern")
if not chunk then error(err) end
return chunk()
`;
}

module.exports = { beautify, obfuscate, tokenizeLua };
