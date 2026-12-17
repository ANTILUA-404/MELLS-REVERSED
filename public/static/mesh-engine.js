/* MCHLERN STUDIO - engine Decal to Mesh. Dipakai browser (preview) DAN server (mesh_routes.js). Tanpa library. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MeshEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MAX_TRIS = 20000, MAX_POINTS = 4000, MAX_RINGS = 600;
  const SMOOTH_COS = Math.cos(35 * Math.PI / 180);
  class MeshError extends Error {}
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ── 1. gambar -> medan 0..1 ───────────────────────────────── */
  /* jarak warna dari latar setelah gambar ditempel di atas warna latar itu (dipakai PNG transparan) */
  function flatField(rgba, n, th, bg) {
    const f = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const k = i * 4, a = rgba[k + 3] / 255;
      const d = Math.hypot((rgba[k] - bg[0]) * a, (rgba[k + 1] - bg[1]) * a, (rgba[k + 2] - bg[2]) * a);
      f[i] = (d - th * 120) / 60 + 0.5;
    }
    return f;
  }
  /* banyaknya batas dalam/luar (ukuran detail) + luas bagian dalam */
  function detailOf(f, W, H) {
    let edges = 0, inside = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, v = f[i] >= 0.5;
      if (v) inside++;
      if (x + 1 < W && (f[i + 1] >= 0.5) !== v) edges++;
      if (y + 1 < H && (f[i + W] >= 0.5) !== v) edges++;
    }
    return { edges, inside };
  }
  function makeField(rgba, W, H, o) {
    const n = W * H, th = clamp(o.threshold == null ? 0.5 : o.threshold, 0.02, 0.98);
    let f = new Float32Array(n);
    let mode = o.mode || 'auto', picked = false;
    if (mode === 'auto') {
      let t = 0;
      for (let i = 0; i < n; i++) if (rgba[i * 4 + 3] < 128) t++;
      mode = t / n > 0.02 ? 'alpha' : 'bg';
      /* PNG transparan yang isinya padat: mode transparansi hanya memberi siluet. Coba juga anggap garis/isi
         berwarna hitam atau putih sebagai latar (seperti JPEG hasil WhatsApp), pilih yang detailnya jauh lebih banyak
         asal bentuknya tidak hilang. */
      if (mode === 'alpha') {
        const base = new Float32Array(n);
        for (let i = 0; i < n; i++) base[i] = rgba[i * 4 + 3] / 255 + 0.5 - th;
        const b0 = detailOf(base, W, H);
        let best = { f: base, d: b0, mode: 'alpha' };
        for (const [name, bg] of [['alpha+gelap', [0, 0, 0]], ['alpha+terang', [255, 255, 255]]]) {
          const c = flatField(rgba, n, th, bg), d = detailOf(c, W, H);
          if (d.inside >= b0.inside * 0.45 && d.edges > b0.edges * 1.4 && d.edges > best.d.edges) best = { f: c, d, mode: name };
        }
        f = best.f; mode = best.mode; picked = true;
      }
    }
    if (picked) { /* medan sudah dibuat di atas */ } else if (mode === 'alpha') {
      for (let i = 0; i < n; i++) f[i] = rgba[i * 4 + 3] / 255 + 0.5 - th;
    } else if (mode === 'dark') {
      for (let i = 0; i < n; i++) {
        const k = i * 4, a = rgba[k + 3] / 255;
        const l = (0.299 * rgba[k] + 0.587 * rgba[k + 1] + 0.114 * rgba[k + 2]) / 255 * a + (1 - a);
        f[i] = (th - l) * 4 + 0.5;
      }
    } else {
      const ch = [[], [], []];
      const add = i => { for (let c = 0; c < 3; c++) ch[c].push(rgba[i * 4 + c]); };
      for (let x = 0; x < W; x++) { add(x); add((H - 1) * W + x); }
      for (let y = 0; y < H; y++) { add(y * W); add(y * W + W - 1); }
      const bg = ch.map(c => c.sort((a, b) => a - b)[c.length >> 1]);
      for (let i = 0; i < n; i++) {
        const k = i * 4, d = Math.hypot(rgba[k] - bg[0], rgba[k + 1] - bg[1], rgba[k + 2] - bg[2]);
        f[i] = (d - th * 120) / 60 + 0.5;
      }
    }
    let inside = 0;
    for (let i = 0; i < n; i++) {
      let v = clamp(f[i], 0, 1);
      if (o.invert) v = 1 - v;
      f[i] = v;
      if (v >= 0.5) inside++;
    }
    return { field: f, ratio: inside / n, mode };
  }

  /* ── 2. kontur: marching squares berarah (bagian dalam selalu di kiri) ── */
  function contours(f, W, H) {
    const w = W + 2, h = H + 2, F = new Float32Array(w * h);
    for (let y = 0; y < H; y++) F.set(f.subarray(y * W, y * W + W), (y + 1) * w + 1);
    const next = new Map(), pos = new Map();
    const lerp = (a, b) => a === b ? 0.5 : clamp((0.5 - a) / (b - a), 0.001, 0.999);
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const i = y * w + x, a = F[i], b = F[i + 1], c = F[i + w + 1], d = F[i + w];
      const k = (a >= 0.5 ? 1 : 0) | (b >= 0.5 ? 2 : 0) | (c >= 0.5 ? 4 : 0) | (d >= 0.5 ? 8 : 0);
      if (k === 0 || k === 15) continue;
      const T = 2 * i, B = 2 * (i + w), L = 2 * i + 1, R = 2 * (i + 1) + 1;
      const seg = (p, q) => {
        next.set(p, q);
        for (const e of [p, q]) if (!pos.has(e)) {
          pos.set(e, e === T ? [x + lerp(a, b), -y] : e === B ? [x + lerp(d, c), -(y + 1)]
            : e === L ? [x, -(y + lerp(a, d))] : [x + 1, -(y + lerp(b, c))]);
        }
      };
      const mid = (a + b + c + d) / 4 >= 0.5;
      switch (k) {
        case 1: seg(L, T); break; case 14: seg(T, L); break;
        case 2: seg(T, R); break; case 13: seg(R, T); break;
        case 3: seg(L, R); break; case 12: seg(R, L); break;
        case 4: seg(R, B); break; case 11: seg(B, R); break;
        case 6: seg(T, B); break; case 9: seg(B, T); break;
        case 8: seg(B, L); break; case 7: seg(L, B); break;
        case 5: if (mid) { seg(R, T); seg(L, B); } else { seg(L, T); seg(R, B); } break;
        case 10: if (mid) { seg(T, L); seg(B, R); } else { seg(T, R); seg(B, L); } break;
      }
    }
    const rings = [];
    for (const s of Array.from(next.keys())) {
      if (!next.has(s)) continue;
      const r = [];
      let e = s;
      while (next.has(e)) { r.push(pos.get(e)); const q = next.get(e); next.delete(e); e = q; }
      if (r.length >= 4) rings.push(r);
    }
    return rings;
  }

  const area = r => {
    let s = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] - r[i][0]) * (r[i][1] + r[j][1]);
    return s / 2;
  };
  function inRing(p, r) {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[i], b = r[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function smoothRing(r, it) {
    for (let k = 0; k < it && r.length > 8; k++) {
      const n = r.length;
      r = r.map((p, i) => { const a = r[(i + n - 1) % n], b = r[(i + 1) % n]; return [(a[0] + p[0] + b[0]) / 3, (a[1] + p[1] + b[1]) / 3]; });
    }
    return r;
  }
  function dpRing(r, tol) {
    const n = r.length;
    let far = 0, fd = -1;
    for (let i = 1; i < n; i++) { const d = Math.hypot(r[i][0] - r[0][0], r[i][1] - r[0][1]); if (d > fd) { fd = d; far = i; } }
    const keep = new Uint8Array(n); keep[0] = keep[far] = 1;
    const st = [[0, far], [far, n]];
    while (st.length) {
      const [a, b] = st.pop(), A = r[a], B = r[b % n], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy);
      let m = -1, md = tol;
      for (let i = a + 1; i < b; i++) {
        const px = r[i][0] - A[0], py = r[i][1] - A[1];
        let d;
        if (L < 1e-9) d = Math.hypot(px, py);
        else { const t = clamp((px * dx + py * dy) / (L * L), 0, 1); d = Math.hypot(px - t * dx, py - t * dy); }
        if (d > md) { md = d; m = i; }
      }
      if (m > 0) { keep[m] = 1; st.push([a, m], [m, b]); }
    }
    return r.filter((_, i) => keep[i]);
  }

  /* gambar RGBA -> [{outer, holes}] dalam piksel (Y ke atas) */
  function trace(rgba, W, H, o) {
    const { field, ratio, mode } = makeField(rgba, W, H, o);
    if (ratio < 0.002 || (ratio > 0.97 && mode !== 'alpha' && !o.allowFull))
      throw new MeshError('Bentuk tidak bisa dipisahkan dari latar. Coba ubah mode deteksi, geser ambang, atau pakai PNG transparan.');
    return { mode, polys: polysOf(field, W, H, o) };
  }
  function polysOf(field, W, H, o) {
    /* grow: lebarkan bentuk sedikit (dipakai per warna supaya tidak ada celah di antara bagian) */
    const g = o.grow ? field.map(v => v + o.grow) : field;
    let rings = contours(g, W, H).map(r => ({ r, a: area(r) }));
    let total = 0;
    rings.forEach(x => { if (x.a > 0) total += x.a; });
    const min = Math.max(4, total * (o.minArea == null ? 0.0005 : o.minArea));
    rings = rings.filter(x => x.a < 0 ? Math.abs(x.a) >= 0.8 : Math.abs(x.a) >= min);
    const outers = rings.filter(x => x.a > 0).sort((a, b) => a.a - b.a).map(x => ({ src: x.r, area: x.a, outer: x.r, holes: [] }));
    if (!outers.length) throw new MeshError('Bentuk di gambar terlalu kecil atau tipis.');
    if (!o.fillHoles) for (const x of rings) if (x.a < 0) {
      const ha = Math.abs(x.a);
      const own = outers.find(q => q.area > ha && inRing(x.r[0], q.src));
      if (own) own.holes.push(x.r);
    }
    outers.sort((a, b) => Math.abs(area(b.src)) - Math.abs(area(a.src)));
    const it = clamp(Math.round(o.smooth == null ? 1 : o.smooth), 0, 12);
    return outers.slice(0, MAX_RINGS).map(q => ({
      outer: smoothRing(q.outer, it),
      holes: q.holes.map(z => {
        const ha = Math.abs(area(z));
        const hit = ha < 50 ? 0 : (ha < 200 ? Math.min(it, 1) : it);
        return smoothRing(z, hit);
      })
    }));
  }

  /* ── 1b. pisah per warna (seperti separate by material di Blender) ── */
  const MAX_PARTS = 8;
  /* k-means++ di ruang RGB pada piksel bagian dalam; hasil: palet + label per piksel (-1 = luar) */
  function quantize(rgba, inside, n, k, W) {
    const idx = [], core = [];
    // piksel di pinggiran warna (campuran anti-aliasing) tidak dipakai mencari warna utama, hanya diberi label terdekat
    const diff = (a, b) => Math.abs(rgba[a] - rgba[b]) + Math.abs(rgba[a + 1] - rgba[b + 1]) + Math.abs(rgba[a + 2] - rgba[b + 2]);
    for (let i = 0; i < n; i++) if (inside[i]) {
      idx.push(i);
      const q = i * 4, x = i % W;
      let edge = false;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j < 0 || j >= n || !inside[j] || diff(q, j * 4) > 36) { edge = true; break; }
      if (!edge) core.push(i);
    }
    if (!idx.length) throw new MeshError('Bentuk tidak ditemukan di gambar.');
    const pool = core.length >= idx.length * 0.15 ? core : idx;
    const step = Math.max(1, Math.floor(pool.length / 6000)), S = [];
    for (let j = 0; j < pool.length; j += step) { const q = pool[j] * 4; S.push([rgba[q], rgba[q + 1], rgba[q + 2]]); }
    const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
    let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; // tetap sama tiap kali
    const C = [S[Math.floor(rnd() * S.length)].slice()];
    while (C.length < k) {
      const D = S.map(p => Math.min(...C.map(c => d2(p, c)))), tot = D.reduce((s, v) => s + v, 0);
      if (tot <= 0) break;
      let r = rnd() * tot, j = 0;
      while (j < D.length - 1 && (r -= D[j]) > 0) j++;
      C.push(S[j].slice());
    }
    for (let it = 0; it < 12; it++) {
      const acc = C.map(() => [0, 0, 0, 0]);
      for (const p of S) { let b = 0, bd = Infinity; C.forEach((c, ci) => { const v = d2(p, c); if (v < bd) { bd = v; b = ci; } }); const a = acc[b]; a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; a[3]++; }
      acc.forEach((a, ci) => { if (a[3]) C[ci] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
    }
    const lab = new Int8Array(n).fill(-1);
    for (const i of idx) { const q = i * 4, p = [rgba[q], rgba[q + 1], rgba[q + 2]]; let b = 0, bd = Infinity; C.forEach((c, ci) => { const v = d2(p, c); if (v < bd) { bd = v; b = ci; } }); lab[i] = b; }
    return { lab, pal: C.map(c => c.map(v => Math.round(v))) };
  }
  /* rapikan tepi: piksel ikut warna mayoritas tetangganya (buang garis tipis bekas anti-aliasing) */
  function majority(lab, W, H, k, passes) {
    let a = lab;
    for (let pss = 0; pss < passes; pss++) {
      const b = new Int8Array(a.length), cnt = new Int16Array(k);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (a[i] < 0) { b[i] = -1; continue; }
        cnt.fill(0);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) { const v = a[Y * W + X]; if (v >= 0) cnt[v]++; } }
        let best = a[i]; for (let c = 0; c < k; c++) if (cnt[c] > cnt[best]) best = c;
        b[i] = cnt[best] >= 5 ? best : a[i];
      }
      a = b;
    }
    return a;
  }
  /* gambar -> bagian per warna: [{ rgb, polys }] (polys dalam piksel, satu bingkai untuk semua bagian) */
  function traceParts(rgba, W, H, o, k) {
    k = clamp(Math.round(k || 4), 2, MAX_PARTS);
    const n = W * H;
    // bentuk keseluruhan: untuk PNG transparan pakai seluruh bagian tidak transparan (garis hitam jadi bagian sendiri)
    let { field, ratio, mode } = makeField(rgba, W, H, o);
    if (/^alpha\+/.test(mode)) { field = new Float32Array(n); for (let i = 0; i < n; i++) field[i] = rgba[i * 4 + 3] >= 128 ? 1 : 0; mode = 'alpha'; }
    if (ratio < 0.002) throw new MeshError('Bentuk tidak bisa dipisahkan dari latar. Coba ubah mode deteksi atau geser ambang.');
    const inside = new Uint8Array(n);
    for (let i = 0; i < n; i++) inside[i] = field[i] >= 0.5 ? 1 : 0;
    const q = quantize(rgba, inside, n, k, W);
    const lab = majority(q.lab, W, H, q.pal.length, 2);
    const parts = [];
    for (let c = 0; c < q.pal.length; c++) {
      const f = new Float32Array(n);
      let cnt = 0;
      for (let i = 0; i < n; i++) if (lab[i] === c) { f[i] = 1; cnt++; }
      if (cnt < n * 0.0004) continue;
      let polys = [];
      try { polys = polysOf(f, W, H, Object.assign({}, o, { fillHoles: false, grow: 0.3 })); } catch (e) { if (!(e instanceof MeshError)) throw e; }
      if (polys.length) parts.push({ rgb: q.pal[c], polys, px: cnt });
    }
    if (!parts.length) throw new MeshError('Tidak ada bagian warna yang cukup besar.');
    parts.sort((a, b) => b.px - a.px);
    return { mode, parts };
  }
  const unionBounds = list => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const polys of list) { const q = bounds(polys); a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[2]); d = Math.max(d, q[3]); } return [a, b, c, d]; };
  /* bangun semua bagian dalam satu bingkai: detail dibagi menurut luas, ukuran total tetap sx x sy */
  function generateParts(rawParts, detail, p) {
    let d = clamp(Math.round(detail), 50, 3000);
    const totA = rawParts.reduce((s, r) => s + r.px, 0) || 1;
    for (let i = 0; i < 8; i++) {
      const fitted = rawParts.map(r => ({ rgb: r.rgb, polys: fit(r.polys, Math.max(40, Math.round(d * Math.max(0.12, r.px / totA)))) })).filter(r => r.polys.length);
      if (!fitted.length) throw new MeshError('Bentuk terlalu kecil.');
      const pts = fitted.reduce((s, r) => s + countPts(r.polys), 0);
      if (pts > MAX_POINTS * 2) { d = Math.floor(d * 0.7); if (d < 50) break; continue; }
      const frame = unionBounds(fitted.map(r => r.polys));
      const parts = fitted.map((r, k) => ({ rgb: r.rgb, polys: r.polys, mesh: build(r.polys, p, frame, k) }));
      const tris = parts.reduce((s, r) => s + r.mesh.tris, 0), worst = Math.max(...parts.map(r => r.mesh.tris));
      if (worst <= MAX_TRIS && tris <= MAX_TRIS * 3) { const P = params(p); return { parts, frame, tris, detail: d, size: [P.sx, P.sy, P.sz] }; }
      d = Math.floor(d * Math.min(MAX_TRIS / worst, MAX_TRIS * 3 / tris) * 0.9);
      if (d < 50) break;
    }
    throw new MeshError('Mesh terlalu rumit untuk dipisah per warna. Kurangi jumlah warna, detail, atau bevel.');
  }

  const countPts = polys => polys.reduce((s, p) => s + p.outer.length + p.holes.reduce((q, z) => q + z.length, 0), 0);
  function bounds(polys) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (const p of polys) for (const q of p.outer) { if (q[0] < a) a = q[0]; if (q[1] < b) b = q[1]; if (q[0] > c) c = q[0]; if (q[1] > d) d = q[1]; }
    return [a, b, c, d];
  }
  /* kurangi titik sampai ~detail tanpa meratakan sudut */
  function fit(polys, detail) {
    const simplifyHole = (z, t) => {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const p of z) { if (p[0] < minX) minX = p[0]; if (p[1] < minY) minY = p[1]; if (p[0] > maxX) maxX = p[0]; if (p[1] > maxY) maxY = p[1]; }
      const hSpan = Math.max(maxX - minX, maxY - minY);
      const ht = Math.min(t, Math.max(0.05, hSpan * 0.14));
      let out = dpRing(z, ht);
      if (out.length < 3 || Math.abs(area(out)) <= 1e-6) out = dpRing(z, 0.05);
      if (out.length < 3 || Math.abs(area(out)) <= 1e-6) out = z;
      return out;
    };
    const run = t => polys.map(p => {
      const outer = dpRing(p.outer, t);
      return { outer, holes: p.holes.map(z => simplifyHole(z, t)).filter(z => z.length >= 3 && Math.abs(area(z)) > 1e-6) };
    }).filter(p => p.outer.length >= 3 && Math.abs(area(p.outer)) > 1e-6);
    const b = bounds(polys);
    let lo = clamp(0.12 * 700 / detail, 0.03, 0.3), hi = Math.max(b[2] - b[0], b[3] - b[1]) * 0.03, best = run(lo);
    if (countPts(best) <= detail) return best;
    best = run(hi);
    for (let i = 0; i < 13; i++) {
      const m = (lo + hi) / 2, g = run(m);
      if (countPts(g) > detail) lo = m; else { hi = m; best = g; }
    }
    return best;
  }

  /* ── 3. triangulasi ear clipping dengan lubang (algoritma earcut, lisensi ISC, Mapbox) ── */
  function earcut(data, holeIdx) {
    const tris = [], outerLen = holeIdx.length ? holeIdx[0] * 2 : data.length;
    const node = (i, x, y) => ({ i, x, y, prev: null, next: null, steiner: false });
    const insert = (i, x, y, last) => {
      const p = node(i, x, y);
      if (!last) { p.prev = p; p.next = p; } else { p.next = last.next; p.prev = last; last.next.prev = p; last.next = p; }
      return p;
    };
    const remove = p => { p.next.prev = p.prev; p.prev.next = p.next; };
    const A = (p, q, r) => (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
    const eq = (a, b) => a.x === b.x && a.y === b.y;
    const inTri = (ax, ay, bx, by, cx, cy, px, py) => (cx - px) * (ay - py) >= (ax - px) * (cy - py) &&
      (ax - px) * (by - py) >= (bx - px) * (ay - py) && (bx - px) * (cy - py) >= (cx - px) * (by - py);
    function list(s, e, cw) {
      let last = null, sum = 0;
      for (let i = s, j = e - 2; i < e; i += 2) { sum += (data[j] - data[i]) * (data[i + 1] + data[j + 1]); j = i; }
      if (cw === (sum > 0)) for (let i = s; i < e; i += 2) last = insert(i / 2, data[i], data[i + 1], last);
      else for (let i = e - 2; i >= s; i -= 2) last = insert(i / 2, data[i], data[i + 1], last);
      if (last && eq(last, last.next)) { remove(last); last = last.next; }
      return last;
    }
    function filter(start, end) {
      if (!start) return start;
      if (!end) end = start;
      let p = start, again;
      do {
        again = false;
        if (!p.steiner && (eq(p, p.next) || A(p.prev, p, p.next) === 0)) {
          remove(p); p = end = p.prev;
          if (p === p.next) break;
          again = true;
        } else p = p.next;
      } while (again || p !== end);
      return end;
    }
    function isEar(ear) {
      const a = ear.prev, b = ear, c = ear.next;
      if (A(a, b, c) >= 0) return false;
      const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y);
      for (let p = c.next; p !== a; p = p.next)
        if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && !(p.x === a.x && p.y === a.y) &&
          inTri(a.x, a.y, b.x, b.y, c.x, c.y, p.x, p.y) && A(p.prev, p, p.next) >= 0) return false;
      return true;
    }
    const sgn = v => v > 0 ? 1 : v < 0 ? -1 : 0;
    const onSeg = (p, q, r) => q.x <= Math.max(p.x, r.x) && q.x >= Math.min(p.x, r.x) && q.y <= Math.max(p.y, r.y) && q.y >= Math.min(p.y, r.y);
    function cross(p1, q1, p2, q2) {
      const o1 = sgn(A(p1, q1, p2)), o2 = sgn(A(p1, q1, q2)), o3 = sgn(A(p2, q2, p1)), o4 = sgn(A(p2, q2, q1));
      return (o1 !== o2 && o3 !== o4) || (o1 === 0 && onSeg(p1, p2, q1)) || (o2 === 0 && onSeg(p1, q2, q1)) ||
        (o3 === 0 && onSeg(p2, p1, q2)) || (o4 === 0 && onSeg(p2, q1, q2));
    }
    const locIn = (a, b) => A(a.prev, a, a.next) < 0 ? A(a, b, a.next) >= 0 && A(a, a.prev, b) >= 0 : A(a, b, a.prev) < 0 || A(a, a.next, b) < 0;
    function cure(start) {
      let p = start;
      do {
        const a = p.prev, b = p.next.next;
        if (!eq(a, b) && cross(a, p, p.next, b) && locIn(a, b) && locIn(b, a)) {
          tris.push(a.i, p.i, b.i); remove(p); remove(p.next); p = start = b;
        }
        p = p.next;
      } while (p !== start);
      return filter(p);
    }
    function split(a, b) {
      const a2 = node(a.i, a.x, a.y), b2 = node(b.i, b.x, b.y), an = a.next, bp = b.prev;
      a.next = b; b.prev = a; a2.next = an; an.prev = a2; b2.next = a2; a2.prev = b2; bp.next = b2; b2.prev = bp;
      return b2;
    }
    function validDiag(a, b) {
      if (a.next.i === b.i || a.prev.i === b.i) return false;
      let p = a;
      do { if (p.i !== a.i && p.next.i !== a.i && p.i !== b.i && p.next.i !== b.i && cross(p, p.next, a, b)) return false; p = p.next; } while (p !== a);
      if (!locIn(a, b) || !locIn(b, a)) return false;
      let ins = false; const px = (a.x + b.x) / 2, py = (a.y + b.y) / 2;
      p = a;
      do { if ((p.y > py) !== (p.next.y > py) && p.next.y !== p.y && px < (p.next.x - p.x) * (py - p.y) / (p.next.y - p.y) + p.x) ins = !ins; p = p.next; } while (p !== a);
      return ins && (A(a.prev, a, b.prev) !== 0 || A(a, b.prev, b) !== 0);
    }
    function linked(ear, pass) {
      if (!ear) return;
      let stop = ear;
      while (ear.prev !== ear.next) {
        const prev = ear.prev, next = ear.next;
        if (isEar(ear)) { tris.push(prev.i, ear.i, next.i); remove(ear); ear = next.next; stop = next.next; continue; }
        ear = next;
        if (ear === stop) {
          if (!pass) linked(filter(ear), 1);
          else if (pass === 1) linked(cure(filter(ear)), 2);
          else {
            let a = ear, budget = 40000;
            outer: do {
              for (let b = a.next.next; b !== a.prev; b = b.next) {
                if (--budget < 0) break outer;
                if (a.i !== b.i && validDiag(a, b)) { let c = split(a, b); a = filter(a, a.next); c = filter(c, c.next); linked(a, 0); linked(c, 0); break outer; }
              }
              a = a.next;
            } while (a !== ear);
          }
          break;
        }
      }
    }
    function bridge(hole, outer) {
      let p = outer, qx = -Infinity, m = null;
      const hx = hole.x, hy = hole.y;
      do {
        if (hy <= p.y && hy >= p.next.y && p.next.y !== p.y) {
          const x = p.x + (hy - p.y) * (p.next.x - p.x) / (p.next.y - p.y);
          if (x <= hx && x > qx) { qx = x; m = p.x < p.next.x ? p : p.next; if (x === hx) return m; }
        }
        p = p.next;
      } while (p !== outer);
      if (!m) return null;
      const stop = m, mx = m.x, my = m.y;
      let tanMin = Infinity;
      p = m;
      do {
        if (hx >= p.x && p.x >= mx && hx !== p.x && inTri(hy < my ? hx : qx, hy, mx, my, hy < my ? qx : hx, hy, p.x, p.y)) {
          const t = Math.abs(hy - p.y) / (hx - p.x);
          if (locIn(p, hole) && (t < tanMin || (t === tanMin && (p.x > m.x || (A(m.prev, m, p.prev) < 0 && A(p.next, m, m.next) < 0))))) { m = p; tanMin = t; }
        }
        p = p.next;
      } while (p !== stop);
      return m;
    }
    let outer = list(0, outerLen, true);
    if (!outer || outer.next === outer.prev) return tris;
    if (holeIdx.length) {
      const q = [];
      holeIdx.forEach((s, i) => {
        const l = list(s * 2, i < holeIdx.length - 1 ? holeIdx[i + 1] * 2 : data.length, false);
        if (!l) return;
        if (l === l.next) l.steiner = true;
        let p = l, left = l;
        do { if (p.x < left.x || (p.x === left.x && p.y < left.y)) left = p; p = p.next; } while (p !== l);
        q.push(left);
      });
      q.sort((a, b) => a.x - b.x);
      for (const hl of q) { const b = bridge(hl, outer); if (!b) continue; const br = split(b, hl); filter(br, br.next); outer = filter(b, b.next); }
    }
    linked(outer, 0);
    return tris;
  }

  /* ── 4. extrude + bevel ────────────────────────────────────── */
  function checkPolys(polys) {
    if (!Array.isArray(polys) || !polys.length) throw new MeshError('Data bentuk kosong.');
    let n = 0, rings = 0;
    const ring = r => {
      if (!Array.isArray(r) || r.length < 3) throw new MeshError('Data bentuk tidak valid.');
      n += r.length; rings++;
      if (n > MAX_POINTS || rings > MAX_RINGS * 2) throw new MeshError('Bentuk terlalu rumit.');
      return r.map(p => {
        const x = Number(p && p[0]), y = Number(p && p[1]);
        if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 1e5 || Math.abs(y) > 1e5) throw new MeshError('Data bentuk tidak valid.');
        return [x, y];
      });
    };
    return polys.map(p => ({ outer: ring(p && p.outer), holes: (Array.isArray(p.holes) ? p.holes : []).map(ring) }));
  }
  function params(p) {
    p = p || {};
    const num = (v, d, a, b) => { v = Number(v); return Number.isFinite(v) ? clamp(v, a, b) : d; };
    return {
      sx: num(p.sx, 10, 0.05, 2048), sy: num(p.sy, 10, 0.05, 2048), sz: num(p.sz, 0.2, 0.01, 2048),
      bevel: num(p.bevel, 0, 0, 100), bevelSeg: Math.round(num(p.bevelSeg, 2, 1, 5)), flat: !!p.flat
    };
  }

  const orient2 = (f, a, b, c) => (f[b * 2] - f[a * 2]) * (f[c * 2 + 1] - f[a * 2 + 1]) - (f[b * 2 + 1] - f[a * 2 + 1]) * (f[c * 2] - f[a * 2]);
  /* earcut selalu menghasilkan segitiga berlawanan jarum jam (luas positif) */
  function triQuality(f, t) {
    let min = Infinity, sum = 0;
    for (let i = 0; i < t.length; i += 3) { const s = orient2(f, t[i], t[i + 1], t[i + 2]) / 2; if (s < min) min = s; sum += s; }
    return { min, sum };
  }
  /* geser sisi ke dalam sejauh d; sisi yang habis dilebur (titiknya menyatu), jumlah titik tetap */
  function insetRing(r, en, d, lim) {
    const m = r.length;
    let act = Array.from({ length: m }, (_, i) => i);
    for (let guard = 0; guard < m; guard++) {
      const n = act.length;
      if (n < 3) return null;
      const V = [];
      for (let k = 0; k < n; k++) {
        const a = act[(k + n - 1) % n], b = act[k], na = en[a], nb = en[b], A = r[(a + 1) % m], B = r[b];
        const cr = na[0] * nb[1] - na[1] * nb[0], dt = na[0] * nb[0] + na[1] * nb[1];
        const P = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
        let v = null;
        if (Math.abs(cr) > 0.2) {
          const ca = na[0] * A[0] + na[1] * A[1] - d[a], cb = nb[0] * B[0] + nb[1] * B[1] - d[b];
          v = [(ca * nb[1] - cb * na[1]) / cr, (na[0] * cb - nb[0] * ca) / cr];
          const l = Math.hypot(v[0] - P[0], v[1] - P[1]), mx = 3 * lim;
          if (l > mx) v = [P[0] + (v[0] - P[0]) * mx / l, P[1] + (v[1] - P[1]) * mx / l];
        } else if (dt > 0) {
          const l = Math.hypot(na[0] + nb[0], na[1] + nb[1]), q = (d[a] + d[b]) / 2;
          v = [P[0] - (na[0] + nb[0]) / l * q, P[1] - (na[1] + nb[1]) / l * q];
        } else v = [P[0], P[1]];
        V.push(v);
      }
      const rev = V.map((v, k) => { const e = act[k], z = V[(k + 1) % n]; return (z[0] - v[0]) * -en[e][1] + (z[1] - v[1]) * en[e][0]; });
      const del = new Set();
      for (let k = 0; k < n; k++) if (rev[k] < -1e-9) {
        const p = rev[(k + n - 1) % n], q = rev[(k + 1) % n];
        if (rev[k] <= q && rev[k] <= p && !del.has((k + n - 1) % n)) del.add(k);
      }
      if (!del.size) {
        const out = new Array(m);
        for (let k = 0; k < n; k++) {
          const a = act[(k + n - 1) % n], b = act[k];
          for (let i = (a + 1) % m; ; i = (i + 1) % m) { out[i] = V[k]; if (i === b) break; }
        }
        const A0 = area(r), A1 = area(out);
        return A0 * A1 > 0 ? out : null;
      }
      act = act.filter((_, k) => !del.has(k));
    }
    return null;
  }

  /* frame (opsional) = batas gabungan semua bagian: skala ikut ukuran total, mesh berpusat di bagiannya sendiri,
     posisi bagian dalam model dikembalikan sebagai offset */
  function build(polysIn, pIn, frame, layer) {
    const p = params(pIn), b = bounds(polysIn), w = b[2] - b[0], h = b[3] - b[1];
    /* bagian warna ke-k sedikit lebih tebal (min 0.01 stud per lapis) supaya bagian yang bertumpuk tidak berkedip (z-fighting) */
    if (layer > 0) p.sz += Math.min(layer, 8) * Math.max(p.sz * 0.004, 0.01);
    if (!(w > 0) || !(h > 0)) throw new MeshError('Bentuk tidak punya ukuran.');
    const F = frame || b, fw = F[2] - F[0], fh = F[3] - F[1];
    if (!(fw > 0) || !(fh > 0)) throw new MeshError('Bentuk tidak punya ukuran.');
    const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, kx = p.sx / fw, ky = p.sy / fh, hz = p.sz / 2;
    const offset = [(cx - (F[0] + F[2]) / 2) * kx, (cy - (F[1] + F[3]) / 2) * ky, 0];
    const tf = (r, ccw) => {
      let o = r.map(q => [(q[0] - cx) * kx, (q[1] - cy) * ky]);
      o = o.filter((q, i) => { const z = o[(i + 1) % o.length]; return Math.hypot(q[0] - z[0], q[1] - z[1]) > 1e-7; });
      return (area(o) > 0) === ccw ? o : o.reverse();
    };
    const polys = polysIn.map(q => ({ rings: [tf(q.outer, true), ...q.holes.map(z => tf(z, false))].filter(r => r.length >= 3) })).filter(q => q.rings.length);
    const bevel = Math.min(p.bevel, p.sz * 0.48, Math.min(p.sx, p.sy) * 0.2);
    const useB = bevel > 1e-4, seg = p.bevelSeg;
    const edges = [];
    if (useB) for (const q of polys) for (const r of q.rings) for (let i = 0; i < r.length; i++) edges.push(r[i], r[(i + 1) % r.length]);
    const P = [], N = [], I = [];
    const vert = (x, y, z, a, c, d) => { P.push(x, y, z); N.push(a, c, d); return P.length / 3 - 1; };
    const rows = [];
    if (!useB) rows.push({ t: 0, z: hz, c: 1, s: 0 }, { t: 0, z: -hz, c: 1, s: 0 });
    else {
      for (let i = 0; i <= seg; i++) { const a = (1 - i / seg) * Math.PI / 2; rows.push({ t: 1 - Math.cos(a), z: hz - bevel + bevel * Math.sin(a), c: Math.cos(a), s: Math.sin(a) }); }
      for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI / 2; rows.push({ t: 1 - Math.cos(a), z: -(hz - bevel + bevel * Math.sin(a)), c: Math.cos(a), s: -Math.sin(a) }); }
    }
    for (const q of polys) {
      const caps = [];
      for (const r of q.rings) {
        const m = r.length, en = [], vn = [], sm = [];
        for (let i = 0; i < m; i++) { const z = r[(i + 1) % m], dx = z[0] - r[i][0], dy = z[1] - r[i][1], l = Math.hypot(dx, dy) || 1; en.push([dy / l, -dx / l]); }
        for (let i = 0; i < m; i++) {
          const a = en[(i + m - 1) % m], e = en[i], dot = a[0] * e[0] + a[1] * e[1];
          sm.push(!p.flat && dot > SMOOTH_COS);
          let vx = a[0] + e[0], vy = a[1] + e[1];
          const l = Math.hypot(vx, vy) || 1; vx /= l; vy /= l; vn.push([vx, vy]);
        }
        let inner = null;
        if (useB) {
          /* jarak bevel per sisi dibatasi ketebalan lokal supaya tidak menembus bagian tipis */
          let d = new Float64Array(m);
          for (let i = 0; i < m; i++) {
            const z = r[(i + 1) % m], ox = (r[i][0] + z[0]) / 2, oy = (r[i][1] + z[1]) / 2, dx = -en[i][0], dy = -en[i][1];
            let best = Infinity;
            for (let k = 0; k < edges.length; k += 2) {
              const A = edges[k], B = edges[k + 1];
              if (A === r[i]) continue;
              const ex = B[0] - A[0], ey = B[1] - A[1], den = dx * ey - dy * ex;
              if (Math.abs(den) < 1e-12) continue;
              const t = ((A[0] - ox) * ey - (A[1] - oy) * ex) / den, u = ((A[0] - ox) * dy - (A[1] - oy) * dx) / den;
              if (t > 1e-9 && t < best && u >= -1e-6 && u <= 1 + 1e-6) best = t;
            }
            d[i] = Math.min(bevel, best * 0.4);
          }
          for (let k = 0; k < 2; k++) d = d.map((v, i) => Math.min(v, (d[(i + m - 1) % m] + v + d[(i + 1) % m]) / 3));
          for (let k = 0; k < 6 && !inner; k++) { inner = insetRing(r, en, d, bevel); if (!inner) d = d.map(v => v * 0.5); }
          if (!inner) inner = r;
        }
        const at = (i, t) => inner ? [r[i][0] + (inner[i][0] - r[i][0]) * t, r[i][1] + (inner[i][1] - r[i][1]) * t] : r[i];
        caps.push(inner || r);
        for (let i = 0; i < m; i++) {
          const j = (i + 1) % m, na = sm[i] ? vn[i] : en[i], nb = sm[j] ? vn[j] : en[i];
          let pa = -1, pb = -1;
          for (const w2 of rows) {
            const a = at(i, w2.t), c = at(j, w2.t);
            const va = vert(a[0], a[1], w2.z, na[0] * w2.c, na[1] * w2.c, w2.s), vb = vert(c[0], c[1], w2.z, nb[0] * w2.c, nb[1] * w2.c, w2.s);
            if (pa >= 0) I.push(pa, vb, pb, pa, va, vb);
            pa = va; pb = vb;
          }
        }
      }
      const flat = [], hi = [];
      caps.forEach((r, k) => { if (k) hi.push(flat.length / 2); for (const z of r) flat.push(z[0], z[1]); });
      let t = null;
      if (useB) {
        /* pakai triangulasi bentuk asli (selalu rapat); kalau ada segitiga terbalik, triangulasi ulang bentuk inset */
        const of = [];
        q.rings.forEach(r => { for (const z of r) of.push(z[0], z[1]); });
        const t0 = earcut(of, hi), q0 = triQuality(flat, t0);
        if (q0.min >= -1e-9) t = t0;
        else {
          const t1 = earcut(flat, hi), q1 = triQuality(flat, t1), want = caps.reduce((v, r) => v + area(r), 0);
          t = q1.min >= -1e-9 && Math.abs(q1.sum - want) < 1e-5 * Math.abs(want) + 1e-9 ? t1 : t0;
        }
      } else t = earcut(flat, hi);
      const fb = P.length / 3;
      for (let i = 0; i < flat.length; i += 2) vert(flat[i], flat[i + 1], hz, 0, 0, 1);
      const bb = P.length / 3;
      for (let i = 0; i < flat.length; i += 2) vert(flat[i], flat[i + 1], -hz, 0, 0, -1);
      for (let i = 0; i < t.length; i += 3) {
        let a = t[i], c = t[i + 1], d = t[i + 2];
        if (!useB && orient2(flat, a, c, d) < 0) { const x = c; c = d; d = x; }
        I.push(fb + a, fb + c, fb + d, bb + a, bb + d, bb + c);
      }
    }
    if (!I.length) throw new MeshError('Gagal membuat mesh dari bentuk ini.');
    return { positions: new Float32Array(P), normals: new Float32Array(N), indices: new Uint32Array(I), tris: I.length / 3, size: [w * kx, h * ky, p.sz], offset };
  }
  /* detail otomatis diturunkan kalau lewat batas Roblox */
  function generate(raw, detail, p) {
    let d = clamp(Math.round(detail), 50, 3000), err = null;
    for (let i = 0; i < 8; i++) {
      const polys = fit(raw, d);
      if (!polys.length) throw new MeshError('Bentuk terlalu kecil.');
      if (countPts(polys) <= MAX_POINTS) {
        const mesh = build(polys, p);
        if (mesh.tris <= MAX_TRIS) return { mesh, polys, detail: d };
        d = Math.floor(d * MAX_TRIS / mesh.tris * 0.9);
      } else d = Math.floor(d * 0.7);
      if (d < 50) { err = 1; break; }
    }
    throw new MeshError('Mesh terlalu rumit (lebih dari ' + MAX_TRIS + ' segitiga). Turunkan detail atau bevel, atau pakai gambar lebih sederhana.' + (err ? '' : ''));
  }

  /* ── 5. penulis file ───────────────────────────────────────── */
  /* penulis .glb dan .mesh ada di server (mesh_writer.js) */
  const MATERIALS = { Plastic: 256, SmoothPlastic: 272, Neon: 288, Wood: 512, Marble: 784, Granite: 832, Concrete: 816, Metal: 1088, DiamondPlate: 1056, Foil: 1040, Fabric: 1312, Glass: 1568 };
  function rotation(o) { /* Orientation Roblox: Y, lalu X, lalu Z */
    const r = Math.PI / 180, [x, y, z] = (o || [0, 0, 0]).map(v => v * r);
    const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    return [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx, cx * sz, cx * cz, -sx, -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx];
  }
  function toRbxmx(meshId, o) {
    const esc = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
    const R = rotation(o.orientation), c = o.rgb, f = v => Number(v).toFixed(5), sz = o.size.map(v => Math.max(0.05, v));
    const rot = R.map((v, i) => `<R${Math.floor(i / 3)}${i % 3}>${f(v)}</R${Math.floor(i / 3)}${i % 3}>`).join('');
    const texIdClean = o.textureId ? String(o.textureId).replace(/\D/g, '') : '';
    const col = texIdClean ? 0xffffffff : (((255 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]) >>> 0);
    return `<roblox version="4">
<Item class="MeshPart" referent="RBX0"><Properties>
<string name="Name">${esc(o.name)}</string>
<Content name="MeshId"><url>rbxassetid://${String(meshId).replace(/\D/g, '')}</url></Content>
${texIdClean ? `<Content name="TextureID"><url>rbxassetid://${texIdClean}</url></Content>\n` : ''}<Vector3 name="size"><X>${f(sz[0])}</X><Y>${f(sz[1])}</Y><Z>${f(sz[2])}</Z></Vector3>
<Vector3 name="InitialSize"><X>1</X><Y>1</Y><Z>1</Z></Vector3>
<CoordinateFrame name="CFrame"><X>0</X><Y>${f(sz[1] / 2)}</Y><Z>0</Z>${rot}</CoordinateFrame>
<Color3uint8 name="Color3uint8">${col}</Color3uint8>
<token name="Material">${MATERIALS[o.material] || 272}</token>
<float name="Transparency">${clamp(o.transparency || 0, 0, 1)}</float>
<float name="Reflectance">${clamp(o.reflectance || 0, 0, 1)}</float>
<bool name="Anchored">${!!o.anchored}</bool>
<bool name="CanCollide">${!!o.canCollide}</bool>
<bool name="CastShadow">${!!o.castShadow}</bool>
${texIdClean ? '<bool name="DoubleSided">true</bool>\n' : ''}</Properties></Item>
</roblox>
`;
  }
  /* Model berisi banyak MeshPart (hasil pisah per warna). items: [{ meshId, rgb, size, offset }] */
  function toRbxmxModel(items, o) {
    const esc = s => String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
    const R = rotation(o.orientation), f = v => Number(v).toFixed(5), tot = o.size.map(v => Math.max(0.05, v));
    const rot = R.map((v, i) => `<R${Math.floor(i / 3)}${i % 3}>${f(v)}</R${Math.floor(i / 3)}${i % 3}>`).join('');
    const base = [0, tot[1] / 2, 0];
    const parts = items.map((it, k) => {
      const of = it.offset || [0, 0, 0], sz = it.size.map(v => Math.max(0.05, v)), c = it.rgb;
      const pos = [0, 1, 2].map(r => base[r] + R[r * 3] * of[0] + R[r * 3 + 1] * of[1] + R[r * 3 + 2] * of[2]);
      const col = ((255 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]) >>> 0;
      return `<Item class="MeshPart" referent="RBX${k + 1}"><Properties>
<string name="Name">${esc(o.name + '_' + (k + 1))}</string>
<Content name="MeshId"><url>rbxassetid://${String(it.meshId).replace(/\D/g, '')}</url></Content>
<Vector3 name="size"><X>${f(sz[0])}</X><Y>${f(sz[1])}</Y><Z>${f(sz[2])}</Z></Vector3>
<Vector3 name="InitialSize"><X>1</X><Y>1</Y><Z>1</Z></Vector3>
<CoordinateFrame name="CFrame"><X>${f(pos[0])}</X><Y>${f(pos[1])}</Y><Z>${f(pos[2])}</Z>${rot}</CoordinateFrame>
<Color3uint8 name="Color3uint8">${col}</Color3uint8>
<token name="Material">${MATERIALS[o.material] || 272}</token>
<float name="Transparency">${clamp(o.transparency || 0, 0, 1)}</float>
<float name="Reflectance">${clamp(o.reflectance || 0, 0, 1)}</float>
<bool name="Anchored">${!!o.anchored}</bool>
<bool name="CanCollide">${!!o.canCollide}</bool>
<bool name="CastShadow">${!!o.castShadow}</bool>
</Properties></Item>`;
    }).join('\n');
    return `<roblox version="4">
<Item class="Model" referent="RBX0"><Properties><string name="Name">${esc(o.name)}</string></Properties>
${parts}
</Item>
</roblox>
`;
  }
  /* .rbxm biner (1 MeshPart), chunk tidak dikompres - format sama dengan bot lama */
  function toRbxm(meshId, o) {
    const enc = new TextEncoder(), cat = a => { const n = a.reduce((s, x) => s + x.length, 0), r = new Uint8Array(n); let k = 0; for (const x of a) { r.set(x, k); k += x.length; } return r; };
    const u32 = (v, le) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v >>> 0, le); return b; };
    const f32 = v => { const b = new Uint8Array(4); new DataView(b.buffer).setFloat32(0, v, true); return b; };
    const rf = v => { const b = new Uint8Array(4), d = new DataView(b.buffer); d.setFloat32(0, v); const x = d.getUint32(0); d.setUint32(0, ((x << 1) | (x >>> 31)) >>> 0); return b; };
    const zz = v => u32((v << 1) ^ (v >> 31), false), str = t => { const b = enc.encode(t); return cat([u32(b.length, true), b]); };
    const chunk = (n, d) => cat([enc.encode(n), u32(0, true), u32(d.length, true), u32(0, true), d]);
    const prop = (n, t, d) => chunk('PROP', cat([u32(0, true), str(n), new Uint8Array([t]), d]));
    const v3 = a => cat(a.map(rf)), bool = v => new Uint8Array([v ? 1 : 0]), sz = o.size.map(v => Math.max(0.05, v));
    const zero = u32(0, true), sig = new Uint8Array([0x3c, 0x72, 0x6f, 0x62, 0x6c, 0x6f, 0x78, 0x21, 0x89, 0xff, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    const texIdClean = o.textureId ? String(o.textureId).replace(/\D/g, '') : '';
    const rgb = texIdClean ? [255, 255, 255] : o.rgb;
    return cat([sig, u32(1, true), u32(1, true), zero, zero,
      chunk('INST', cat([zero, str('MeshPart'), bool(0), u32(1, true), zz(0)])),
      prop('Name', 1, str(o.name)), prop('MeshId', 1, str('rbxassetid://' + String(meshId).replace(/\D/g, ''))), prop('TextureID', 1, str(texIdClean ? 'rbxassetid://' + texIdClean : '')),
      prop('size', 0x0e, v3(sz)), prop('InitialSize', 0x0e, v3([1, 1, 1])),
      prop('CFrame', 0x10, cat([bool(0), ...rotation(o.orientation).map(f32), v3([0, sz[1] / 2, 0])])),
      prop('Color3uint8', 0x1a, new Uint8Array(rgb)), prop('Material', 0x12, u32(MATERIALS[o.material] || 272, false)),
      prop('Transparency', 4, rf(clamp(o.transparency || 0, 0, 1))), prop('Reflectance', 4, rf(clamp(o.reflectance || 0, 0, 1))),
      prop('Anchored', 2, bool(o.anchored)), prop('CanCollide', 2, bool(o.canCollide)), prop('CastShadow', 2, bool(o.castShadow)),
      ...(texIdClean ? [prop('DoubleSided', 2, bool(true))] : []),
      chunk('PRNT', cat([bool(0), u32(1, true), zz(0), zz(-1)])), chunk('END\0', enc.encode('</roblox>'))]);
  }
  return { toRbxm, MAX_TRIS, MAX_POINTS, MAX_PARTS, MATERIALS, MeshError, trace, traceParts, generateParts, unionBounds, fit, build, generate, countPts, bounds, area, checkPolys, params, toRbxmx, toRbxmxModel, rotation, earcut };
});
