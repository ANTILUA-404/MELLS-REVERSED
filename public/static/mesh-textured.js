/* MXM STUDIO - Engine Mesh 3D Bertekstur HD (Browser Canvas + Marching Squares + Ear Clipping + UV Mapping + GLB) */
(function () {
  'use strict';
  const ROBLOX_MAX_TRIS = 9500;

  function removeBackground(data, width, height, channels, threshold = 36) {
    const total = width * height;
    let transparentCount = 0;
    for (let i = 0; i < total; i++) if (data[i * channels + 3] < 40) transparentCount++;
    if (transparentCount / total > 0.1) return data;

    const idx = (x, y) => y * width + x;
    const distSq = (r1, g1, b1, r2, g2, b2) => (r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2;
    const cIds = [idx(0, 0), idx(width - 1, 0), idx(0, height - 1), idx(width - 1, height - 1)];
    let bgR = 0, bgG = 0, bgB = 0;
    for (const ci of cIds) {
      bgR += data[ci * channels];
      bgG += data[ci * channels + 1];
      bgB += data[ci * channels + 2];
    }
    bgR /= 4; bgG /= 4; bgB /= 4;

    const thSq = threshold * threshold;
    const maxBgSq = (threshold * 2.4) ** 2;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0, tail = 0;

    const enqueue = (i) => {
      if (visited[i]) return;
      const p = i * channels;
      if (distSq(data[p], data[p + 1], data[p + 2], bgR, bgG, bgB) <= maxBgSq) {
        visited[i] = 1;
        queue[tail++] = i;
      }
    };
    for (let x = 0; x < width; x++) { enqueue(idx(x, 0)); enqueue(idx(x, height - 1)); }
    for (let y = 0; y < height; y++) { enqueue(idx(0, y)); enqueue(idx(width - 1, y)); }

    let removed = 0;
    while (head < tail) {
      const i = queue[head++];
      const p = i * channels;
      const r = data[p], g = data[p + 1], b = data[p + 2];
      data[p + 3] = 0;
      removed++;
      const x = i % width, y = (i - x) / width;
      const check = (nx, ny) => {
        const ni = ny * width + nx;
        if (visited[ni]) return;
        const np = ni * channels;
        const nr = data[np], ng = data[np + 1], nb = data[np + 2];
        if (distSq(r, g, b, nr, ng, nb) < thSq && distSq(nr, ng, nb, bgR, bgG, bgB) < maxBgSq) {
          visited[ni] = 1;
          queue[tail++] = ni;
        }
      };
      if (x > 0) check(x - 1, y);
      if (x < width - 1) check(x + 1, y);
      if (y > 0) check(x, y - 1);
      if (y < height - 1) check(x, y + 1);
    }

    // Bersihkan juga lubang tertutup (seperti di dalam huruf A, B, O, P, R) yang warnanya sama dengan background.
    if (removed / total > 0.015) {
      const holeSq = thSq * 1.35;
      for (let i = 0; i < total; i++) {
        if (visited[i]) continue;
        const p = i * channels;
        if (distSq(data[p], data[p + 1], data[p + 2], bgR, bgG, bgB) <= holeSq) {
          data[p + 3] = 0;
        }
      }
    }
    return data;
  }

  function cleanAlphaEdges(data, width, height, channels) {
    const total = width * height;
    const a1 = new Uint8Array(total);
    const a2 = new Uint8Array(total);
    for (let i = 0; i < total; i++) a1[i] = data[i * channels + 3];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        const sum = a1[i] * 4 + a1[i - 1] * 2 + a1[i + 1] * 2 + a1[i - width] * 2 + a1[i + width] * 2 +
          a1[i - width - 1] + a1[i - width + 1] + a1[i + width - 1] + a1[i + width + 1];
        a2[i] = (sum / 16) | 0;
      }
    }
    for (let i = 0; i < total; i++) {
      const v = a2[i];
      if (v <= 95) data[i * channels + 3] = 0;
      else if (v >= 205) data[i * channels + 3] = 255;
      else data[i * channels + 3] = (((v - 95) / 110) * 255) | 0;
    }
    return data;
  }

  function cropToContent(data, width, height, channels) {
    let minX = width, maxX = -1, minY = height, maxY = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * channels + 3] > 100) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) throw new Error('Objek tidak terdeteksi (gambar terlalu polos atau background kehapus semua).');
    const cw = maxX - minX + 1, ch = maxY - minY + 1;
    const cropped = new Uint8ClampedArray(cw * ch * channels);
    for (let y = 0; y < ch; y++) {
      const srcStart = ((y + minY) * width + minX) * channels;
      cropped.set(data.subarray(srcStart, srcStart + cw * channels), (y * cw) * channels);
    }
    return { data: cropped, width: cw, height: ch };
  }

  function extractSmoothContours(data, width, height, channels, level = 128) {
  const pw = width + 2
  const ph = height + 2
  const field = new Float32Array(pw * ph)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      field[(y + 1) * pw + (x + 1)] = data[(y * width + x) * channels + 3]
    }
  }
  const interp = (v1, v2) => {
    const d = v2 - v1
    if (Math.abs(d) < 1e-5) return 0.5
    return Math.max(0.02, Math.min(0.98, (level - v1) / d))
  }
  const segments = []
  const addSeg = (p1, p2) => segments.push([p1, p2])

  for (let y = 0; y < ph - 1; y++) {
    for (let x = 0; x < pw - 1; x++) {
      const tl = field[y * pw + x]
      const tr = field[y * pw + x + 1]
      const br = field[(y + 1) * pw + x + 1]
      const bl = field[(y + 1) * pw + x]
      const idx = (tl >= level ? 8 : 0) | (tr >= level ? 4 : 0) | (br >= level ? 2 : 0) | (bl >= level ? 1 : 0)
      if (idx === 0 || idx === 15) continue

      const top = [x + interp(tl, tr), y]
      const right = [x + 1, y + interp(tr, br)]
      const bottom = [x + interp(bl, br), y + 1]
      const left = [x, y + interp(tl, bl)]

      switch (idx) {
        case 1: addSeg(left, bottom); break
        case 2: addSeg(bottom, right); break
        case 3: addSeg(left, right); break
        case 4: addSeg(right, top); break
        case 5: {
          const avg = (tl + tr + br + bl) * 0.25
          if (avg >= level) { addSeg(left, top); addSeg(right, bottom) }
          else { addSeg(left, bottom); addSeg(right, top) }
          break
        }
        case 6: addSeg(bottom, top); break
        case 7: addSeg(left, top); break
        case 8: addSeg(top, left); break
        case 9: addSeg(top, bottom); break
        case 10: {
          const avg = (tl + tr + br + bl) * 0.25
          if (avg >= level) { addSeg(top, right); addSeg(bottom, left) }
          else { addSeg(top, left); addSeg(bottom, right) }
          break
        }
        case 11: addSeg(top, right); break
        case 12: addSeg(right, left); break
        case 13: addSeg(right, bottom); break
        case 14: addSeg(bottom, left); break
      }
    }
  }

  const keyOf = (p) => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`
  const nextMap = new Map()
  for (const seg of segments) {
    const k = keyOf(seg[0])
    if (!nextMap.has(k)) nextMap.set(k, [])
    nextMap.get(k).push(seg)
  }

  const used = new Set()
  const loops = []
  for (const seg of segments) {
    if (used.has(seg)) continue
    const loop = []
    let curr = seg
    while (curr && !used.has(curr)) {
      used.add(curr)
      loop.push([curr[0][0] - 1, curr[0][1] - 1])
      const candidates = nextMap.get(keyOf(curr[1]))
      curr = candidates ? candidates.find((s) => !used.has(s)) : null
    }
    if (loop.length >= 4) loops.push(loop)
  }
  return loops
}

  function signedArea(poly) {
    let a = 0;
    for (let i = 0, n = poly.length; i < n; i++) {
      const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % n];
      a += x1 * y2 - x2 * y1;
    }
    return a * 0.5;
  }

  function smoothLoop(poly, iterations = 3) {
    let pts = poly;
    for (let it = 0; it < iterations; it++) {
      const n = pts.length, next = new Array(n);
      for (let i = 0; i < n; i++) {
        const prev = pts[(i - 1 + n) % n], curr = pts[i], nxt = pts[(i + 1) % n];
        next[i] = [prev[0] * 0.25 + curr[0] * 0.5 + nxt[0] * 0.25, prev[1] * 0.25 + curr[1] * 0.5 + nxt[1] * 0.25];
      }
      pts = next;
    }
    return pts;
  }

  function simplifyLoop(poly, eps = 0.55) {
    if (poly.length <= 6) return poly;
    const distToSeg = (p, a, b) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      if (l2 < 1e-9) return Math.hypot(p[0] - a[0], p[1] - a[1]);
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
      return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
    };
    const rdp = (pts) => {
      let maxD = 0, idx = 0;
      const end = pts.length - 1;
      for (let i = 1; i < end; i++) { const d = distToSeg(pts[i], pts[0], pts[end]); if (d > maxD) { maxD = d; idx = i; } }
      if (maxD > eps) return rdp(pts.slice(0, idx + 1)).slice(0, -1).concat(rdp(pts.slice(idx)));
      return [pts[0], pts[end]];
    };
    const simplified = rdp(poly.concat([poly[0]]));
    simplified.pop();
    return simplified.length >= 3 ? simplified : poly;
  }

  function pointInPoly(pt, poly) {
    let inside = false;
    const [px, py] = pt;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi)) inside = !inside;
    }
    return inside;
  }

  function segsProperlyIntersect(a, b, c, d) {
    const orient = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b);
    return ((o1 > 1e-7 && o2 < -1e-7) || (o1 < -1e-7 && o2 > 1e-7)) &&
      ((o3 > 1e-7 && o4 < -1e-7) || (o3 < -1e-7 && o4 > 1e-7));
  }

  function mergeHolesIntoOuter(outer, holes) {
    if (!holes || !holes.length) return outer;
    let poly = outer.slice();
    const sortedHoles = holes
      .map((h) => {
        let maxIdx = 0;
        for (let i = 1; i < h.length; i++) if (h[i][0] > h[maxIdx][0]) maxIdx = i;
        return { h, maxIdx, maxX: h[maxIdx][0] };
      })
      .sort((a, b) => b.maxX - a.maxX);
    const ptInTri2 = (p, a, b, c) => {
      const cross = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
      const s1 = cross(a, b, p), s2 = cross(b, c, p), s3 = cross(c, a, p);
      return !((s1 < -1e-7 || s2 < -1e-7 || s3 < -1e-7) && (s1 > 1e-7 || s2 > 1e-7 || s3 > 1e-7));
    };
    for (const { h, maxIdx } of sortedHoles) {
      const M = h[maxIdx], mx = M[0], my = M[1], n = poly.length;
      let bestIx = Infinity, edgeAIdx = -1, edgeBIdx = -1;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = poly[i], b = poly[j];
        if ((a[1] <= my && b[1] > my) || (b[1] <= my && a[1] > my)) {
          const ix = a[0] + ((my - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
          if (ix >= mx - 1e-6 && ix < bestIx) { bestIx = ix; edgeAIdx = i; edgeBIdx = j; }
        }
      }
      let bestIdx = -1;
      if (edgeAIdx >= 0) {
        const candIdx = poly[edgeAIdx][0] >= poly[edgeBIdx][0] ? edgeAIdx : edgeBIdx;
        const V = poly[candIdx], I = [bestIx, my];
        bestIdx = candIdx;
        let bestCos = -Infinity, bestDist = Infinity;
        for (let i = 0; i < n; i++) {
          if (i === edgeAIdx || i === edgeBIdx) continue;
          const p = poly[i];
          if (p[0] < mx - 1e-6) continue;
          if (ptInTri2(p, M, I, V)) {
            const dx = p[0] - mx, dy = p[1] - my, d2 = dx * dx + dy * dy, cosA = dx / (Math.sqrt(d2) || 1);
            if (cosA > bestCos + 1e-7 || (Math.abs(cosA - bestCos) <= 1e-7 && d2 < bestDist)) { bestCos = cosA; bestDist = d2; bestIdx = i; }
          }
        }
      }
      if (bestIdx < 0) {
        let bestDist = Infinity;
        for (let i = 0; i < n; i++) {
          const p = poly[i];
          let hits = false;
          for (let e = 0; e < n; e++) {
            const e2 = (e + 1) % n;
            if (e === i || e2 === i) continue;
            if (segsProperlyIntersect(M, p, poly[e], poly[e2])) { hits = true; break; }
          }
          if (!hits) { const d = (p[0] - mx) ** 2 + (p[1] - my) ** 2; if (d < bestDist) { bestDist = d; bestIdx = i; } }
        }
        if (bestIdx < 0) for (let i = 0; i < n; i++) { const d = (poly[i][0] - mx) ** 2 + (poly[i][1] - my) ** 2; if (d < bestDist) { bestDist = d; bestIdx = i; } }
      }
      const rotatedHole = [];
      for (let i = 0; i < h.length; i++) rotatedHole.push(h[(maxIdx + i) % h.length]);
      rotatedHole.push(h[maxIdx]);
      poly = [...poly.slice(0, bestIdx + 1), ...rotatedHole, poly[bestIdx], ...poly.slice(bestIdx + 1)];
    }
    return poly;
  }

  function earClipTriangulate(poly) {
    const n = poly.length;
    if (n < 3) return [];
    const idxList = Array.from({ length: n }, (_, i) => i);
    const cross2 = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const ptInTri = (p, a, b, c) => cross2(a, b, p) >= -1e-6 && cross2(b, c, p) >= -1e-6 && cross2(c, a, p) >= -1e-6;
    const tris = [];
    let guard = n * n * 2;
    while (idxList.length > 3 && guard-- > 0) {
      let earFound = false;
      const len = idxList.length;
      for (let i = 0; i < len; i++) {
        const i0 = idxList[(i - 1 + len) % len], i1 = idxList[i], i2 = idxList[(i + 1) % len];
        const a = poly[i0], b = poly[i1], c = poly[i2];
        if (cross2(a, b, c) <= 1e-7) continue;
        let hasInside = false;
        for (let j = 0; j < len; j++) {
          const k = idxList[j];
          if (k === i0 || k === i1 || k === i2) continue;
          const p = poly[k];
          if ((Math.abs(p[0] - a[0]) < 1e-6 && Math.abs(p[1] - a[1]) < 1e-6) ||
              (Math.abs(p[0] - b[0]) < 1e-6 && Math.abs(p[1] - b[1]) < 1e-6) ||
              (Math.abs(p[0] - c[0]) < 1e-6 && Math.abs(p[1] - c[1]) < 1e-6)) continue;
          if (ptInTri(p, a, b, c)) { hasInside = true; break; }
        }
        if (!hasInside) { tris.push([i0, i1, i2]); idxList.splice(i, 1); earFound = true; break; }
      }
      if (!earFound) {
        let removedCollinear = false;
        for (let i = 0; i < len; i++) {
          const i0 = idxList[(i - 1 + len) % len], i1 = idxList[i], i2 = idxList[(i + 1) % len];
          if (Math.abs(cross2(poly[i0], poly[i1], poly[i2])) <= 1e-3) { idxList.splice(i, 1); removedCollinear = true; break; }
        }
        if (!removedCollinear) break;
      }
    }
    if (idxList.length === 3) tris.push([idxList[0], idxList[1], idxList[2]]);
    return tris;
  }

  function buildSmoothMeshGeometry(data, width, height, channels, depth = 0.45, span = 8, simplifyEps = 0.55, smoothIter = 3) {
    const rawLoops = extractSmoothContours(data, width, height, channels, 128);
    const outers = [], holes = [];
    for (const raw of rawLoops) {
      const sp = simplifyLoop(smoothLoop(raw, smoothIter), simplifyEps);
      if (sp.length < 3) continue;
      const area = signedArea(sp);
      if (Math.abs(area) < 3.5) continue;
      if (area > 0) outers.push({ poly: sp, area, holes: [] });
      else holes.push({ poly: sp, area: Math.abs(area) });
    }
    for (const hole of holes) {
      let parent = null;
      for (const outer of outers) {
        if (outer.area > hole.area && pointInPoly(hole.poly[0], outer.poly)) {
          if (!parent || outer.area < parent.area) parent = outer;
        }
      }
      if (parent) parent.holes.push(hole.poly);
    }

    const scale = span / Math.max(width, height), halfD = depth / 2;
    const positions = [], normals = [], uvs = [], indices = [];
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    const pushVert = (gx, gy, pz, nx, ny, nz, u, v) => {
      const px = (gx - width / 2) * scale, py = -(gy - height / 2) * scale;
      positions.push(px, py, pz); normals.push(nx, ny, nz);
      uvs.push(Math.max(0, Math.min(1, u)), Math.max(0, Math.min(1, v)));
      if (px < minX) minX = px; if (px > maxX) maxX = px;
      if (py < minY) minY = py; if (py > maxY) maxY = py;
      if (pz < minZ) minZ = pz; if (pz > maxZ) maxZ = pz;
      return (positions.length / 3) - 1;
    };

    const addSideLoop = (loop) => {
      const n = loop.length, edgeNormals = new Array(n);
      for (let i = 0; i < n; i++) {
        const a = loop[i], b = loop[(i + 1) % n], dx = b[0] - a[0], dy = -(b[1] - a[1]), len = Math.hypot(dx, dy) || 1;
        edgeNormals[i] = [dy / len, -dx / len];
      }
      const frontIds = new Array(n), backIds = new Array(n);
      for (let i = 0; i < n; i++) {
        const p = loop[i], nPrev = edgeNormals[(i - 1 + n) % n], nCurr = edgeNormals[i];
        let nx = nPrev[0] + nCurr[0], ny = nPrev[1] + nCurr[1];
        const nLen = Math.hypot(nx, ny) || 1; nx /= nLen; ny /= nLen;
        const u = (p[0] - nx * 0.65) / width, v = (p[1] + ny * 0.65) / height;
        frontIds[i] = pushVert(p[0], p[1], halfD, nx, ny, 0, u, v);
        backIds[i] = pushVert(p[0], p[1], -halfD, nx, ny, 0, u, v);
      }
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        indices.push(frontIds[i], backIds[i], backIds[j], frontIds[i], backIds[j], frontIds[j]);
      }
    };

    for (const outer of outers) {
      const merged = mergeHolesIntoOuter(outer.poly, outer.holes);
      const tris = earClipTriangulate(merged);
      const fBase = positions.length / 3;
      for (const p of merged) pushVert(p[0], p[1], halfD, 0, 0, 1, p[0] / width, p[1] / height);
      const bBase = positions.length / 3;
      for (const p of merged) pushVert(p[0], p[1], -halfD, 0, 0, -1, p[0] / width, p[1] / height);
      for (const [a, b, c] of tris) {
        indices.push(fBase + a, fBase + c, fBase + b);
        indices.push(bBase + a, bBase + b, bBase + c);
      }
      addSideLoop(outer.poly);
      for (const hole of outer.holes) addSideLoop(hole);
    }

    return {
      positions, normals, uvs, indices,
      bounds: { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] },
      vertices: positions.length / 3,
      triangles: indices.length / 3,
    };
  }

  /* ══ MESIN BENTUK v2 (anti-cacat) ═══════════════════════════════════════════════════════════════
     - Bentuk dilacak di resolusi penuh tekstur (bukan 160–320 px), jadi garis tipis & teks kecil ikut.
     - Kontur berarah (bagian isi selalu di kiri), tidak ada sambungan ambigu.
     - Segitiga pakai earcut (MeshEngine) yang tahan lubang banyak.
     - Penyederhanaan dicari otomatis supaya pas di bawah batas Roblox 20.000 segitiga.
     - Tiap bagian dicek: luas segitiga harus = luas bentuk. Kalau bolong, diulang dengan penyederhanaan lebih halus.
     - Sisi samping: sudut tajam tetap tajam, lengkungan tetap halus. */
  const V2_MAX_TRIS = 19500;          // batas Roblox 20.000, sisakan sedikit
  const V2_SMOOTH_COS = Math.cos(38 * Math.PI / 180);

  /* marching squares berarah pada medan alpha 0..1 (ambang 0.5). Hasil: ring dalam koordinat gambar (x, y ke bawah),
     isi di kiri arah jalan di sistem Y-atas -> luas (area2) positif = ring luar, negatif = lubang */
  function v2Contours(f, W, H) {
    const w = W + 2, h = H + 2, F = new Float32Array(w * h);
    for (let y = 0; y < H; y++) F.set(f.subarray(y * W, y * W + W), (y + 1) * w + 1);
    const next = new Map(), pos = new Map();
    const lerp = (a, b) => a === b ? 0.5 : Math.min(0.999, Math.max(0.001, (0.5 - a) / (b - a)));
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const i = y * w + x, a = F[i], b = F[i + 1], c = F[i + w + 1], d = F[i + w];
      const k = (a >= 0.5 ? 1 : 0) | (b >= 0.5 ? 2 : 0) | (c >= 0.5 ? 4 : 0) | (d >= 0.5 ? 8 : 0);
      if (k === 0 || k === 15) continue;
      const T = 2 * i, B = 2 * (i + w), L = 2 * i + 1, R = 2 * (i + 1) + 1;
      const seg = (p, q) => {
        next.set(p, q);
        for (const e of [p, q]) if (!pos.has(e)) {
          // titik dalam koordinat gambar (pusat piksel asli = indeks + 0.5)
          const px = e === T ? [x + lerp(a, b), y] : e === B ? [x + lerp(d, c), y + 1] : e === L ? [x, y + lerp(a, d)] : [x + 1, y + lerp(b, c)];
          pos.set(e, [px[0] - 0.5, px[1] - 0.5]);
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
  /* luas bertanda di sistem Y-atas (y gambar dibalik): + = berlawanan jarum jam = ring luar */
  const v2Area = (r) => { let s = 0; for (let i = 0, n = r.length; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; s += a[0] * (-b[1]) - b[0] * (-a[1]); } return s / 2; };
  function v2InRing(p, r) {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[i], b = r[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function v2Smooth(r) { // satu kali, hanya meratakan anak tangga piksel
    if (r.length < 12) return r;
    const n = r.length;
    return r.map((p, i) => { const a = r[(i + n - 1) % n], b = r[(i + 1) % n]; return [a[0] * 0.25 + p[0] * 0.5 + b[0] * 0.25, a[1] * 0.25 + p[1] * 0.5 + b[1] * 0.25]; });
  }
  function v2Dp(r, tol) { // Douglas-Peucker untuk ring tertutup (tanpa rekursi)
    const n = r.length;
    if (n <= 6 || tol <= 0) return r;
    let far = 0, fd = -1;
    for (let i = 1; i < n; i++) { const d = Math.hypot(r[i][0] - r[0][0], r[i][1] - r[0][1]); if (d > fd) { fd = d; far = i; } }
    const keep = new Uint8Array(n); keep[0] = keep[far] = 1;
    const st = [[0, far], [far, n]];
    while (st.length) {
      const [a, b] = st.pop(), A = r[a], B = r[b % n], dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy;
      let m = -1, md = tol;
      for (let i = a + 1; i < b; i++) {
        const px = r[i][0] - A[0], py = r[i][1] - A[1];
        let d;
        if (L2 < 1e-12) d = Math.hypot(px, py);
        else { const t = Math.max(0, Math.min(1, (px * dx + py * dy) / L2)); d = Math.hypot(px - t * dx, py - t * dy); }
        if (d > md) { md = d; m = i; }
      }
      if (m > 0) { keep[m] = 1; st.push([a, m], [m, b]); }
    }
    const out = r.filter((_, i) => keep[i]);
    return out.length >= 3 ? out : r;
  }
  /* sederhanakan satu bagian (ring luar + lubang). Lubang kecil disederhanakan lebih hati-hati */
  function v2SimplifyPoly(q, tol) {
    const outer = v2Dp(q.outer, tol);
    const holes = [];
    for (const z of q.holes) {
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
      for (const p of z) { if (p[0] < bx0) bx0 = p[0]; if (p[1] < by0) by0 = p[1]; if (p[0] > bx1) bx1 = p[0]; if (p[1] > by1) by1 = p[1]; }
      const zz = v2Dp(z, Math.min(tol, Math.max(0.08, Math.max(bx1 - bx0, by1 - by0) * 0.12)));
      if (zz.length >= 3 && Math.abs(v2Area(zz)) > 0.05) holes.push(zz);
    }
    return { outer, holes };
  }
  /* triangulasi satu bagian + cek luas. Hasil null kalau segitiganya tidak menutup bentuk dengan rapat */
  function v2Triangulate(q) {
    const ME = window.MeshEngine;
    const flat = [], holeIdx = [];
    const push = (r) => { for (const p of r) flat.push(p[0], -p[1]); }; // Y-atas
    push(q.outer);
    for (const z of q.holes) { holeIdx.push(flat.length / 2); push(z); }
    const t = ME.earcut(flat, holeIdx);
    if (!t || !t.length) return null;
    let sum = 0, neg = 0;
    for (let i = 0; i < t.length; i += 3) {
      const a = t[i] * 2, b = t[i + 1] * 2, c = t[i + 2] * 2;
      const s = ((flat[b] - flat[a]) * (flat[c + 1] - flat[a + 1]) - (flat[b + 1] - flat[a + 1]) * (flat[c] - flat[a])) / 2;
      sum += Math.abs(s); if (s < 0) neg++;
    }
    const want = Math.abs(v2Area(q.outer)) - q.holes.reduce((s, z) => s + Math.abs(v2Area(z)), 0);
    const ok = want > 0 && Math.abs(sum - want) <= Math.max(0.002 * want, 0.05);
    return { tris: t, flat, ok, cover: want > 0 ? sum / want : 0 };
  }

  function buildMeshGeometryV2(data, width, height, channels, depth, span) {
    if (!window.MeshEngine || !window.MeshEngine.earcut) throw new Error('MeshEngine belum dimuat');
    const n = width * height, f = new Float32Array(n);
    for (let i = 0; i < n; i++) f[i] = data[i * channels + 3] / 255;
    let rings = v2Contours(f, width, height).map((r) => { const s = v2Smooth(r); return { r: s, a: v2Area(s) }; });
    let total = 0;
    for (const x of rings) if (x.a > 0) total += x.a;
    if (!(total > 0)) throw new Error('Bentuk tidak ditemukan.');
    // buang bintik sangat kecil saja (sisa noise), bagian kecil yang wajar tetap dipertahankan
    const minOuter = Math.max(2.5, total * 0.00002), minHole = 1.2;
    rings = rings.filter((x) => (x.a > 0 ? x.a >= minOuter : -x.a >= minHole));
    const outers = rings.filter((x) => x.a > 0).sort((a, b) => a.a - b.a).map((x) => ({ outer: x.r, area: x.a, holes: [] }));
    for (const x of rings) if (x.a < 0) {
      const ha = -x.a;
      const own = outers.find((q) => q.area > ha && v2InRing(x.r[0], q.outer)); // terkecil yang memuat
      if (own) own.holes.push(x.r);
    }
    outers.sort((a, b) => b.area - a.area);
    const polys = outers.slice(0, 1500);
    const countPts = (ps) => ps.reduce((s, q) => s + q.outer.length + q.holes.reduce((t, z) => t + z.length, 0), 0);

    // cari toleransi terkecil yang muat batas segitiga (perkiraan: ~4 segitiga per titik: depan, belakang, 2 sisi)
    let budgetPts = Math.floor(V2_MAX_TRIS / 4.1);
    const simplifyAll = (tol) => polys.map((q) => v2SimplifyPoly(q, tol));
    const searchTol = () => {
      let lo = 0.15, hi = Math.max(2, Math.max(width, height) * 0.02), best = simplifyAll(lo);
      if (countPts(best) <= budgetPts) return { tol: lo, ps: best };
      best = simplifyAll(hi);
      for (let i = 0; i < 12; i++) {
        const m = (lo + hi) / 2, g = simplifyAll(m);
        if (countPts(g) > budgetPts) lo = m; else { hi = m; best = g; }
      }
      return { tol: hi, ps: best };
    };

    for (let attempt = 0; attempt < 5; attempt++) {
      const { tol, ps } = searchTol();
      // triangulasi + perbaiki bagian yang bolong
      const parts = [];
      let fixed = 0, weak = 0;
      ps.forEach((q, k) => {
        let tq = q, tr = v2Triangulate(tq);
        for (let s = tol / 2; (!tr || !tr.ok) && s >= 0.05; s /= 2) { tq = v2SimplifyPoly(polys[k], s); tr = v2Triangulate(tq); fixed++; }
        if (!tr || !tr.ok) { tq = polys[k]; const t2 = v2Triangulate(tq); if (t2 && (!tr || Math.abs(1 - t2.cover) < Math.abs(1 - tr.cover))) tr = t2; }
        if (!tr) return;
        if (!tr.ok) weak++;
        parts.push({ q: tq, tr });
      });
      const geom = v2Assemble(parts, width, height, depth, span);
      geom.report = { tol: Math.round(tol * 100) / 100, parts: parts.length, fixed, weak, cover: v2Cover(parts) };
      if (geom.triangles <= V2_MAX_TRIS || attempt === 4) {
        if (geom.triangles > V2_MAX_TRIS) throw new Error('Bentuk terlalu rumit untuk batas Roblox (20.000 segitiga).');
        return geom;
      }
      budgetPts = Math.floor(budgetPts * (V2_MAX_TRIS / geom.triangles) * 0.92);
    }
    throw new Error('Gagal menyusun mesh.');
  }
  function v2Cover(parts) {
    let got = 0, want = 0;
    for (const p of parts) { const w = Math.abs(v2Area(p.q.outer)) - p.q.holes.reduce((s, z) => s + Math.abs(v2Area(z)), 0); want += w; got += w * p.tr.cover; }
    return want > 0 ? got / want : 0;
  }
  /* susun posisi, normal, UV, indeks dari bagian-bagian yang sudah ditriangulasi */
  function v2Assemble(parts, width, height, depth, span) {
    const scale = span / Math.max(width, height), halfD = depth / 2;
    const positions = [], normals = [], uvs = [], indices = [];
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    const vert = (gx, gy, pz, nx, ny, nz, u, v) => {
      const px = (gx - width / 2) * scale, py = -(gy - height / 2) * scale;
      positions.push(px, py, pz); normals.push(nx, ny, nz);
      uvs.push(Math.max(0, Math.min(1, u)), Math.max(0, Math.min(1, v)));
      if (px < minX) minX = px; if (px > maxX) maxX = px;
      if (py < minY) minY = py; if (py > maxY) maxY = py;
      if (pz < minZ) minZ = pz; if (pz > maxZ) maxZ = pz;
      return positions.length / 3 - 1;
    };
    const inset = 1.2; // sisi samping ambil warna sedikit ke dalam dari pinggir (hindari warna latar)
    const side = (r) => {
      // r: koordinat gambar; isi di kiri arah jalan (di sistem Y-atas). Normal luar (Y-atas) = (dy, -dx)
      const m = r.length, en = new Array(m);
      for (let i = 0; i < m; i++) {
        const a = r[i], b = r[(i + 1) % m], dx = b[0] - a[0], dy = -(b[1] - a[1]), l = Math.hypot(dx, dy) || 1;
        en[i] = [dy / l, -dx / l];
      }
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m, e = en[i];
        // normal tiap ujung: rata-rata dengan sisi tetangga kalau sudutnya landai, kalau tajam pakai normal sisi sendiri
        const endN = (k, nb) => { const d = e[0] * nb[0] + e[1] * nb[1]; if (d > V2_SMOOTH_COS) { const x = e[0] + nb[0], y = e[1] + nb[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; } return e; };
        const na = endN(i, en[(i + m - 1) % m]), nb = endN(j, en[j]);
        const A = r[i], B = r[j];
        const uv = (p, nn) => [(p[0] - nn[0] * inset) / width, (p[1] + nn[1] * inset) / height];
        const ua = uv(A, na), ub = uv(B, nb);
        const fa = vert(A[0], A[1], halfD, na[0], na[1], 0, ua[0], ua[1]);
        const fb = vert(B[0], B[1], halfD, nb[0], nb[1], 0, ub[0], ub[1]);
        const bb = vert(B[0], B[1], -halfD, nb[0], nb[1], 0, ub[0], ub[1]);
        const ba = vert(A[0], A[1], -halfD, na[0], na[1], 0, ua[0], ua[1]);
        indices.push(fa, ba, bb, fa, bb, fb);
      }
    };
    for (const { q, tr } of parts) {
      const fl = tr.flat, t = tr.tris, cnt = fl.length / 2;
      const fBase = positions.length / 3;
      for (let i = 0; i < cnt; i++) vert(fl[i * 2], -fl[i * 2 + 1], halfD, 0, 0, 1, fl[i * 2] / width, -fl[i * 2 + 1] / height);
      const bBase = positions.length / 3;
      for (let i = 0; i < cnt; i++) vert(fl[i * 2], -fl[i * 2 + 1], -halfD, 0, 0, -1, fl[i * 2] / width, -fl[i * 2 + 1] / height);
      for (let i = 0; i < t.length; i += 3) {
        let a = t[i], b = t[i + 1], c = t[i + 2];
        const s = (fl[b * 2] - fl[a * 2]) * (fl[c * 2 + 1] - fl[a * 2 + 1]) - (fl[b * 2 + 1] - fl[a * 2 + 1]) * (fl[c * 2] - fl[a * 2]);
        if (s < 0) { const x = b; b = c; c = x; } // depan: berlawanan jarum jam dilihat dari +Z
        indices.push(fBase + a, fBase + b, fBase + c, bBase + a, bBase + c, bBase + b);
      }
      side(q.outer);
      for (const z of q.holes) side(z);
    }
    return {
      positions, normals, uvs, indices,
      bounds: { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] },
      vertices: positions.length / 3,
      triangles: indices.length / 3,
    };
  }

  function fillOpaqueColors(pixels, w, h) {
    const out = new Uint8ClampedArray(pixels);
    const visited = new Uint8Array(w * h), queue = new Int32Array(w * h);
    let head = 0, tail = 0;
    for (let i = 0; i < w * h; i++) if (out[i * 4 + 3] >= 180) { visited[i] = 1; queue[tail++] = i; }
    let steps = 0;
    const maxSteps = w * h * 2;
    while (head < tail && steps++ < maxSteps) {
      const i = queue[head++], x = i % w, y = (i - x) / w;
      const r = out[i * 4], g = out[i * 4 + 1], b = out[i * 4 + 2];
      const spread = (nx, ny) => {
        const ni = ny * w + nx;
        if (visited[ni]) return;
        visited[ni] = 1;
        out[ni * 4] = r; out[ni * 4 + 1] = g; out[ni * 4 + 2] = b; out[ni * 4 + 3] = 255;
        queue[tail++] = ni;
      };
      if (x > 0) spread(x - 1, y);
      if (x < w - 1) spread(x + 1, y);
      if (y > 0) spread(x, y - 1);
      if (y < h - 1) spread(x, y + 1);
    }
    return out;
  }

  function packGLB(geom, texPngBytes) {
    const posU8 = new Uint8Array(new Float32Array(geom.positions).buffer);
    const normU8 = new Uint8Array(new Float32Array(geom.normals).buffer);
    const uvU8 = new Uint8Array(new Float32Array(geom.uvs).buffer);
    const idxU8 = new Uint8Array(new Uint32Array(geom.indices).buffer);
    const pad4 = (arr, fill = 0) => {
      const rem = arr.length % 4;
      if (!rem) return arr;
      const out = new Uint8Array(arr.length + (4 - rem));
      if (fill) out.fill(fill);
      out.set(arr, 0);
      return out;
    };
    const parts = [pad4(posU8), pad4(normU8), pad4(uvU8), pad4(idxU8), pad4(texPngBytes)];
    const offsets = [];
    let offset = 0;
    for (const p of parts) { offsets.push(offset); offset += p.length; }
    const binChunk = new Uint8Array(offset);
    let pos = 0;
    for (const p of parts) { binChunk.set(p, pos); pos += p.length; }

    const gltf = {
      asset: { version: '2.0', generator: 'MXM-Mesh3D' },
      scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'MXM_Mesh3D', mesh: 0 }],
      meshes: [{ name: 'MXM_Mesh3D', primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
      materials: [{ name: 'MXM_Material', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0.0, roughnessFactor: 0.55 }, doubleSided: true }],
      textures: [{ sampler: 0, source: 0 }],
      samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
      images: [{ bufferView: 4, mimeType: 'image/png' }],
      buffers: [{ byteLength: binChunk.length }],
      bufferViews: [
        { buffer: 0, byteOffset: offsets[0], byteLength: posU8.length, target: 34962 },
        { buffer: 0, byteOffset: offsets[1], byteLength: normU8.length, target: 34962 },
        { buffer: 0, byteOffset: offsets[2], byteLength: uvU8.length, target: 34962 },
        { buffer: 0, byteOffset: offsets[3], byteLength: idxU8.length, target: 34963 },
        { buffer: 0, byteOffset: offsets[4], byteLength: texPngBytes.length },
      ],
      accessors: [
        { bufferView: 0, componentType: 5126, count: geom.vertices, type: 'VEC3', min: geom.bounds.min, max: geom.bounds.max },
        { bufferView: 1, componentType: 5126, count: geom.vertices, type: 'VEC3' },
        { bufferView: 2, componentType: 5126, count: geom.vertices, type: 'VEC2' },
        { bufferView: 3, componentType: 5125, count: geom.indices.length, type: 'SCALAR' },
      ],
    };
    const jsonBytes = pad4(new TextEncoder().encode(JSON.stringify(gltf)), 0x20);
    const totalLen = 12 + 8 + jsonBytes.length + 8 + binChunk.length;
    const out = new Uint8Array(totalLen), dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, totalLen, true);
    dv.setUint32(12, jsonBytes.length, true); dv.setUint32(16, 0x4E4F534A, true);
    out.set(jsonBytes, 20);
    dv.setUint32(20 + jsonBytes.length, binChunk.length, true); dv.setUint32(24 + jsonBytes.length, 0x004E4942, true);
    out.set(binChunk, 28 + jsonBytes.length);
    return new Blob([out], { type: 'model/gltf-binary' });
  }

  function canvasToPngBytes(canvas) {
    return new Promise((resolve) => {
      canvas.toBlob(async (b) => {
        if (b && b.arrayBuffer) {
          resolve(new Uint8Array(await b.arrayBuffer()));
          return;
        }
        const raw = atob(canvas.toDataURL('image/png').split(',')[1]);
        const out = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
        resolve(out);
      }, 'image/png');
    });
  }

  function u8ToBase64(u8) {
    let bin = '';
    for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  async function buildFromImage(imgEl, opts = {}) {
    const depth = opts.depth == null ? 0.45 : opts.depth, span = opts.span == null ? 8 : opts.span;
    const maxDim = 1024;
    const scaleHD = Math.min(1, maxDim / Math.max(imgEl.naturalWidth || imgEl.width, imgEl.naturalHeight || imgEl.height));
    const hw = Math.max(1, Math.round((imgEl.naturalWidth || imgEl.width) * scaleHD));
    const hh = Math.max(1, Math.round((imgEl.naturalHeight || imgEl.height) * scaleHD));

    const hdCv = document.createElement('canvas');
    hdCv.width = hw; hdCv.height = hh;
    const hdCtx = hdCv.getContext('2d');
    hdCtx.drawImage(imgEl, 0, 0, hw, hh);
    const hdImg = hdCtx.getImageData(0, 0, hw, hh);
    const origCopy = new Uint8ClampedArray(hdImg.data);

    removeBackground(hdImg.data, hw, hh, 4, 36);
    cleanAlphaEdges(hdImg.data, hw, hh, 4);
    let cropped;
    try {
      cropped = cropToContent(hdImg.data, hw, hh, 4);
    } catch {
      // Jika seluruh gambar dianggap background (misal foto penuh), pakai gambar utuh tanpa hapus background
      cropped = { data: origCopy, width: hw, height: hh };
    }

    const texCv = document.createElement('canvas');
    texCv.width = cropped.width; texCv.height = cropped.height;
    texCv.getContext('2d').putImageData(new ImageData(cropped.data, cropped.width, cropped.height), 0, 0);
    const texPngBytes = await canvasToPngBytes(texCv);

    // Bleed texture untuk Roblox Studio (mencegah garis pinggiran)
    const filled = fillOpaqueColors(cropped.data, cropped.width, cropped.height);
    for (let i = 3; i < filled.length; i += 4) filled[i] = 255;
    const bleedCv = document.createElement('canvas');
    bleedCv.width = cropped.width; bleedCv.height = cropped.height;
    bleedCv.getContext('2d').putImageData(new ImageData(filled, cropped.width, cropped.height), 0, 0);
    const robloxTexBase64 = u8ToBase64(await canvasToPngBytes(bleedCv));

    // mesin v2: bentuk dilacak di resolusi penuh tekstur + cek anti-bolong. Mesin lama hanya cadangan kalau v2 gagal.
    let finalGeom = null;
    if (!opts.legacy) {
      try {
        finalGeom = buildMeshGeometryV2(cropped.data, cropped.width, cropped.height, 4, depth, span);
      } catch (e) {
        console.warn('[MeshTextured] mesin v2 gagal, pakai mesin lama:', e && e.message);
        finalGeom = null;
      }
    }
    const presets = finalGeom ? [] : [{ res: 320, eps: 0.45 }, { res: 260, eps: 0.65 }, { res: 200, eps: 0.85 }, { res: 160, eps: 1.1 }];
    for (const p of presets) {
      const s = p.res / Math.max(cropped.width, cropped.height);
      const mw = Math.max(8, Math.round(cropped.width * s)), mh = Math.max(8, Math.round(cropped.height * s));
      const mCv = document.createElement('canvas');
      mCv.width = mw; mCv.height = mh;
      const mCtx = mCv.getContext('2d');
      mCtx.imageSmoothingEnabled = true; mCtx.imageSmoothingQuality = 'high';
      mCtx.drawImage(texCv, 0, 0, mw, mh);
      const mData = mCtx.getImageData(0, 0, mw, mh).data;
      const geom = buildSmoothMeshGeometry(mData, mw, mh, 4, depth, span, p.eps, 3);
      finalGeom = geom;
      if (geom.triangles > 0 && geom.triangles <= ROBLOX_MAX_TRIS) break;
    }
    if (!finalGeom || finalGeom.triangles === 0) throw new Error('Gagal membangun geometri mesh dari gambar.');

    const glbBlob = packGLB(finalGeom, texPngBytes);
    const min = finalGeom.bounds.min, max = finalGeom.bounds.max;
    const size = [
      Math.max(0.05, Number((max[0] - min[0]).toFixed(3))),
      Math.max(0.05, Number((max[1] - min[1]).toFixed(3))),
      Math.max(0.05, Number((max[2] - min[2]).toFixed(3))),
    ];
    return {
      geom: finalGeom,
      texCanvas: texCv,
      robloxTexBase64,
      glbBlob,
      width: cropped.width,
      height: cropped.height,
      size,
      tris: finalGeom.triangles,
      verts: finalGeom.vertices,
      report: finalGeom.report || null, // { tol, parts, fixed, weak, cover } dari mesin v2
    };
  }

  window.MeshTextured = { buildFromImage };
})();
