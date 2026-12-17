/* MCHLERN STUDIO - halaman Decal to Mesh (editor 3D ala Studio). Memakai helper global dari app.js. */
(function () {
  'use strict';
  const E = window.MeshEngine;
  if (!E || typeof PAGES === 'undefined') return;

  /* ── tampilan ──────────────────────────────────────────────── */
  const slider = (id, label, min, max, step, val) => `<div class="ms-row"><label for="${id}">${label}</label><input type="range" id="${id}R" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${label}"><input type="number" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
  const xyz = (id, v, step) => `<div class="ms-xyz">${['X', 'Y', 'Z'].map((a, i) => `<label><i style="color:${['#e5484d', '#30a46c', '#3b82f6'][i]}">${a}</i><input type="number" id="${id}${a}" step="${step}" value="${v[i]}" aria-label="${id} ${a}"></label>`).join('')}</div>`;
  const chk = (id, t, on) => `<label><input type="checkbox" id="${id}"${on ? ' checked' : ''}>${t}</label>`;
  const sec = document.createElement('section');
  sec.id = 'p-mesh'; sec.className = 'page hide';
  sec.innerHTML = `
 <div class="ph"><span class="eyebrow">Roblox 3D</span><h1>Decal to Mesh</h1><p class="mut">Ubah logo, teks, atau gambar jadi mesh 3D. Atur tebal, ukuran, bevel, dan material langsung di editor.</p></div>
 <div class="card hide ms-lock" id="msLock"><svg class="i"><use href="#i-lock"/></svg><div><b>Mode preview</b><div class="mut">Kamu bisa pasang gambar dan lihat hasilnya gratis. Unduh file, foto, dan upload ke Roblox khusus VIP.</div></div><button class="btn pri sm" id="msBuy"><svg class="i"><use href="#i-gem"/></svg>Beli VIP</button></div>
 <div class="ms-wrap" id="msBody">
  <div class="ms-view" id="msView"><canvas id="msCv" aria-label="Preview 3D"></canvas>
   <div class="ms-empty" id="msEmpty">Pilih gambar untuk mulai membuat mesh</div>
   <div class="ms-bar"><button data-v="iso">Iso</button><button data-v="front">Depan</button><button data-v="side">Samping</button><button data-v="top">Atas</button><button data-v="back">Belakang</button><button id="msFit">Fokus</button><button id="msWire">Wireframe</button><button id="msGrid" class="on">Grid</button></div>
   <button class="ms-h x hide" id="msHx" aria-label="Tarik ukuran X">X</button><button class="ms-h y hide" id="msHy" aria-label="Tarik ukuran Y">Y</button><button class="ms-h z hide" id="msHz" aria-label="Tarik tebal Z">Z</button>
   <div class="ms-info" id="msInfo"></div><div class="ms-busy hide" id="msBusy">Memproses…</div></div>
  <div class="card ms-props">
   <label class="drop" id="msDrop"><svg class="i"><use href="#i-image"/></svg><b id="msFn">Pilih atau tarik gambar</b><small class="mut">PNG, JPG, WEBP, SVG · maks 8 MB · PNG transparan paling bagus</small><input type="file" id="msFile" accept=".png,.jpg,.jpeg,.webp,.svg,image/*" hidden></label>
   <div class="msg" id="msMsg"></div>
   <details open><summary>Bentuk</summary>
    ${slider('msZ', 'Tebal', 0.01, 10, 0.01, 0.2)}
    ${slider('msB', 'Bevel', 0, 1, 0.01, 0)}
    ${slider('msBs', 'Segmen bevel', 1, 5, 1, 2)}
    ${slider('msD', 'Detail (titik)', 50, 3000, 10, 700)}
    ${slider('msS', 'Kehalusan', 0, 12, 1, 1)}
    <div class="ms-chk">${chk('msHole', 'Tutup lubang')}${chk('msFlat', 'Sisi tajam (flat)')}</div></details>
   <details open><summary>Transform</summary>
    <div class="ms-row two"><span>Size (stud)</span>${xyz('msP', [10, 10, 0.2], 0.1)}</div>
    <div class="ms-row two"><span>Orientation</span>${xyz('msO', [0, 0, 0], 15)}</div>
    <div class="ms-chk">${chk('msLockR', 'Kunci rasio X : Y', 1)}</div></details>
   <details open><summary>Appearance</summary>
    <div class="ms-chk">${chk('msTextured', 'Mode Bertekstur HD (Full Color)', 1)}</div>
    <div class="ms-chk">${chk('msSplit', 'Pisah per warna (multi-part, ikut warna gambar)')}</div>
    <div class="hide" id="msSplitBox">${slider('msK', 'Jumlah warna', 2, 8, 1, 4)}
     <div class="ms-pal" id="msPal" aria-label="Warna tiap bagian"></div>
     <small class="mut" style="display:block;margin:4px 0 8px">Tiap warna jadi MeshPart sendiri dalam satu Model. Klik kotak warna untuk menggantinya.</small></div>
    <div class="ms-row two" id="msColRow"><label for="msCol">Color</label><input type="color" id="msCol" value="#a78bfa"></div>
    <div class="ms-row two"><label for="msMat">Material</label><select id="msMat">${Object.keys(E.MATERIALS).map(m => `<option${m === 'SmoothPlastic' ? ' selected' : ''}>${m}</option>`).join('')}</select></div>
    ${slider('msT', 'Transparency', 0, 1, 0.01, 0)}
    ${slider('msRf', 'Reflectance', 0, 1, 0.01, 0)}</details>
   <details><summary>Deteksi gambar</summary>
    <div class="ms-row two"><label for="msMode">Mode</label><select id="msMode"><option value="auto">Otomatis</option><option value="alpha">Transparansi</option><option value="bg">Beda dari warna latar</option><option value="dark">Bagian gelap</option></select></div>
    ${slider('msTh', 'Ambang', 0.02, 0.98, 0.01, 0.5)}
    ${slider('msMin', 'Buang bintik %', 0, 5, 0.01, 0.05)}
    <div class="ms-chk">${chk('msInv', 'Balik (invert)')}</div></details>
   <details><summary>Part</summary>
    <div class="ms-row two"><label for="msName">Name</label><input id="msName" maxlength="40" value="DecalMesh" autocomplete="off"></div>
    <div class="ms-chk">${chk('msAnc', 'Anchored', 1)}${chk('msCol2', 'CanCollide', 1)}${chk('msSh', 'CastShadow', 1)}</div></details>
   <div class="row" style="margin-top:14px"><button class="btn pri" id="msUp" disabled><svg class="i"><use href="#i-up"/></svg>Upload ke Roblox</button><button class="btn" id="msGlb" disabled><svg class="i"><use href="#i-down"/></svg>.glb</button><button class="btn" id="msPng" disabled><svg class="i"><use href="#i-image"/></svg>Foto</button><button class="btn" id="msReset">Reset</button></div>
   <div class="pbar run hide" id="msPbar" style="margin-top:14px"><i style="width:100%"></i></div><div class="msg" id="msUm" style="white-space:pre-line"></div>
   <div class="ms-res hide" id="msRes"><div class="l" id="msIdL">Mesh ID</div><div class="mono" id="msId" style="font-size:18px;margin-bottom:10px"></div><div class="row"><button class="btn sm" id="msCp">Salin ID</button><button class="btn sm pri" id="msRbm">Unduh .rbxm</button><button class="btn sm" id="msRbx">.rbxmx</button></div><div id="msGuide" class="hide" style="margin-top:14px;padding:12px 14px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid var(--bd);font-size:12.5px;line-height:1.55;"></div></div>
  </div></div>`;
  document.querySelector('main').append(sec);
  PAGES.push('mesh');

  const nav = $('nav'), ref = nav.querySelector('[data-go="toolbox"]');
  const nb = h('button', { 'data-go': 'mesh', onclick: () => go('mesh') }, ico('cube'), h('span', null, 'Decal to Mesh'));
  ref ? ref.before(nb) : nav.append(nb);
  const tl = document.querySelector('#p-home .qa [data-go="toolbox"]');
  const tileSm = h('small', null, 'Gambar jadi mesh 3D');
  if (tl) tl.before(h('button', { class: 'tile', 'data-go': 'mesh', onclick: () => go('mesh') }, (() => { const i = ico('lock'); i.setAttribute('class', 'i lk'); return i; })(), h('span', { class: 'ti' }, ico('cube')), h('span', null, h('b', null, 'Decal to Mesh'), tileSm)));
  $('msBuy').onclick = () => go('buy');

  const allowed = () => !!(ME.vip || ME.owner);
  function gate() { show($('msLock'), !!ME.logged_in && !allowed()); ['msUp', 'msGlb', 'msPng'].forEach(i => { $(i).classList.toggle('lockd', !allowed()); if (!allowed()) $(i).disabled = false; }); tileSm.textContent = ME.logged_in && !allowed() ? 'Preview gratis' : 'Gambar jadi mesh 3D'; }
  const oldRender = render; render = function () { oldRender(); gate(); };
  const oldGo = go; go = function (p, push = true) { oldGo(p, push); if (p === 'mesh') { requestAnimationFrame(() => { resize(); draw(); }); setTimeout(() => { resize(); draw(); }, 120); } };
  gate();

  /* ── state ─────────────────────────────────────────────────── */
  const num = (id, d) => { const v = parseFloat(String($(id).value).replace(',', '.')); return Number.isFinite(v) ? v : d; };
  let img = null, raw = null, cur = null, ratio = 1, tTrace = 0, tBuild = 0, wire = false, grid = true, uploading = false, lastUp = null;
  let rawParts = null, partCols = []; // pisah per warna
  const split = () => $('msSplit').checked;
  const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  const unhex = s => { const v = parseInt(String(s).slice(1), 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
  function paintPal() {
    const box = $('msPal'); box.replaceChildren();
    if (!cur || !cur.multi) return;
    cur.parts.forEach((pt, i) => {
      const inp = h('input', { type: 'color', value: hex(pt.rgb), title: 'Warna bagian ' + (i + 1), 'aria-label': 'Warna bagian ' + (i + 1) });
      inp.addEventListener('input', () => { pt.rgb = unhex(inp.value); partCols[i] = pt.rgb; draw(); });
      box.append(inp);
    });
  }
  const rgb = () => { const v = parseInt($('msCol').value.slice(1), 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
  const orient = () => ['X', 'Y', 'Z'].map(a => num('msO' + a, 0));
  const nm = () => ($('msName').value.replace(/[^A-Za-z0-9 _-]/g, '').trim() || 'DecalMesh').slice(0, 40);
  const params = () => ({ sx: num('msPX', 10), sy: num('msPY', 10), sz: num('msPZ', 0.2), bevel: num('msB', 0), bevelSeg: num('msBs', 2), flat: $('msFlat').checked });
  const part = size => ({ name: nm(), size, orientation: orient(), rgb: rgb(), material: $('msMat').value, transparency: num('msT', 0), reflectance: num('msRf', 0), anchored: $('msAnc').checked, canCollide: $('msCol2').checked, castShadow: $('msSh').checked });
  const r3 = v => String(Math.round(v * 1000) / 1000);
  // user free: tombol selalu aktif, klik langsung ke halaman Beli VIP
  const enable = on => ['msUp', 'msGlb', 'msPng'].forEach(i => { $(i).disabled = allowed() && (!on || (i === 'msUp' && uploading)); });

  function loadFile(f) {
    if (!f) return;
    const svg = /\.svg$/i.test(f.name) || f.type === 'image/svg+xml';
    if (!svg && !/\.(png|jpe?g|webp)$/i.test(f.name)) { toast('Format harus PNG, JPG, WEBP, atau SVG'); return; }
    if (f.size > (svg ? 2 : 8) * 1048576) { toast(`File terlalu besar (maks ${svg ? 2 : 8} MB)`); return; }
    const u = URL.createObjectURL(svg ? new Blob([f], { type: 'image/svg+xml' }) : f), im = new Image();
    im.onload = () => {
      const iw = im.naturalWidth || 512, ih = im.naturalHeight || 512, mx = Math.max(iw, ih);
      const s = (svg ? 1024 : clampN(mx, 512, 1024)) / mx, W = Math.max(2, Math.round(iw * s)), H = Math.max(2, Math.round(ih * s));
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, W, H); URL.revokeObjectURL(u);
      let d;
      try { d = g.getImageData(0, 0, W, H).data; } catch (e) { msg('msMsg', 'Gambar ini tidak bisa dibaca browser.', 1); return; }
      img = { d, W, H, canvas: c }; $('msFn').textContent = f.name;
      $('msName').value = (f.name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9 _-]/g, '').trim() || 'DecalMesh').slice(0, 40);
      traceNow(true);
    };
    im.onerror = () => { URL.revokeObjectURL(u); msg('msMsg', 'Gambar tidak bisa dibaca.', 1); };
    im.src = u;
  }
  const clampN = (v, a, b) => Math.min(b, Math.max(a, v));

  function traceNow(fresh) {
    if (!img) return;
    show($('msBusy'), true);
    setTimeout(async () => {
      try {
        if ($('msTextured')?.checked && !split() && window.MeshTextured && img.canvas) {
          const depth = Math.max(0.05, Math.min(10, num('msZ', 0.45)));
          const res = await window.MeshTextured.buildFromImage(img.canvas, { depth, span: 8 });
          ratio = res.width > 0 && res.height > 0 ? clampN(res.height / res.width, 0.05, 20) : 1;
          if (fresh) { $('msPX').value = r3(res.size[0]); $('msPY').value = r3(res.size[1]); $('msZ').value = $('msZR').value = $('msPZ').value = r3(res.size[2]); }
          cur = {
            textured: true,
            geom: res.geom,
            texCanvas: res.texCanvas,
            robloxTexBase64: res.robloxTexBase64,
            glbBlob: res.glbBlob,
            width: res.width,
            height: res.height,
            mesh: {
              tris: res.tris,
              size: res.size,
              positions: new Float32Array(res.geom.positions),
              normals: new Float32Array(res.geom.normals),
              uvs: new Float32Array(res.geom.uvs),
              indices: new Uint32Array(res.geom.indices),
            },
          };
          raw = null; rawParts = null;
          msg('msMsg', '');
          setGeo(cur); enable(true); paintPal();
          $('msInfo').textContent = `${res.tris.toLocaleString('id-ID')} segitiga · Tekstur ${res.width}×${res.height} px\n${r3(res.size[0])} × ${r3(res.size[1])} × ${r3(res.size[2])} stud`;
          $('msInfo').style.whiteSpace = 'pre';
          show($('msEmpty'), false);
          if (fresh) { view('iso'); focusCam(); } else draw();
          show($('msBusy'), false);
          return;
        }
        const opt = { mode: $('msMode').value, threshold: num('msTh', 0.5), invert: $('msInv').checked, fillHoles: $('msHole').checked, smooth: num('msS', 1), minArea: num('msMin', 0.05) / 100 };
        if (split()) {
          rawParts = E.traceParts(img.d, img.W, img.H, opt, num('msK', 4)).parts;
          partCols = [];
          raw = rawParts.flatMap(p => p.polys);
        } else { rawParts = null; raw = E.trace(img.d, img.W, img.H, opt).polys; }
        const b = E.bounds(raw); const bw = b[2] - b[0], bh = b[3] - b[1]; ratio = bw > 0 && bh > 0 ? clampN(bh / bw, 0.05, 20) : 1;
        if (fresh) { $('msPX').value = r3(ratio > 1 ? 10 / ratio : 10); $('msPY').value = r3(ratio > 1 ? 10 : 10 * ratio); }
        else if ($('msLockR').checked) $('msPY').value = r3(num('msPX', 10) * ratio);
        msg('msMsg', ''); buildNow(); if (fresh) { view('iso'); focusCam(); }
      } catch (e) { raw = cur = rawParts = null; enable(false); setGeo(null); paintPal(); msg('msMsg', (e && e.message) ? e.message : 'Gagal memproses gambar.', 1); console.error('[MESH]', e); draw(); }
      show($('msBusy'), false);
    }, 20);
  }
  function buildNow() {
    if (!raw) return;
    try {
      if (rawParts) {
        const g = E.generateParts(rawParts, num('msD', 700), params());
        cur = { multi: true, detail: g.detail, parts: g.parts.map((p, i) => ({ rgb: partCols[i] || p.rgb, polys: p.polys, mesh: p.mesh })), mesh: { tris: g.tris, size: g.size } };
        cur.polys = cur.parts.flatMap(p => p.polys);
      } else cur = E.generate(raw, num('msD', 700), params());
      const want = Math.round(num('msD', 700));
      msg('msMsg', cur.detail < want ? `Detail otomatis diturunkan ke ${cur.detail} supaya muat batas Roblox (20.000 segitiga per bagian).` : '');
      setGeo(cur); enable(true); paintPal();
      const s = cur.mesh.size;
      $('msInfo').textContent = `${cur.mesh.tris.toLocaleString('id-ID')} segitiga · ${E.countPts(cur.polys)} titik` + (cur.multi ? ` · ${cur.parts.length} bagian warna` : '') + `\n${r3(s[0])} × ${r3(s[1])} × ${r3(s[2])} stud`; $('msInfo').style.whiteSpace = 'pre';
    } catch (e) { cur = null; enable(false); setGeo(null); paintPal(); $('msInfo').textContent = ''; msg('msMsg', e instanceof E.MeshError ? e.message : 'Gagal membuat mesh.', 1); if (!(e instanceof E.MeshError)) console.error(e); }
    show($('msEmpty'), !cur); draw();
  }
  const qTrace = () => { clearTimeout(tTrace); tTrace = setTimeout(() => traceNow(false), 180); };
  let buildMs = 0; // mesh berat: tunggu slider berhenti sebentar supaya tidak patah-patah
  const qBuild = () => {
    const go1 = () => { tBuild = 0; const t = performance.now(); buildNow(); buildMs = performance.now() - t; };
    if (buildMs > 24) { clearTimeout(tBuild); tBuild = setTimeout(go1, 110); } else if (!tBuild) tBuild = setTimeout(go1, 16);
  };

  /* ── kontrol ───────────────────────────────────────────────── */
  const pair = (id, fn) => {
    const a = $(id), b = $(id + 'R');
    b.addEventListener('input', () => { a.value = b.value; fn(); });
    a.addEventListener('input', () => { if (Number.isFinite(parseFloat(a.value))) { b.value = a.value; fn(); } });
    a.addEventListener('change', () => { a.value = clampN(num(id, +a.min), +a.min, +a.max); b.value = a.value; fn(); });
  };
  pair('msZ', () => { $('msPZ').value = $('msZ').value; if (cur?.textured) qTrace(); else qBuild(); });
  ['msB', 'msBs', 'msD'].forEach(i => pair(i, qBuild));
  ['msS', 'msTh', 'msMin'].forEach(i => pair(i, qTrace));
  ['msT', 'msRf'].forEach(i => pair(i, () => draw()));
  const sizeOk = v => Number.isFinite(v) && v > 0;
  $('msPX').addEventListener('input', () => { const v = num('msPX', NaN); if (!sizeOk(v)) return; if ($('msLockR').checked) $('msPY').value = r3(v * ratio); qBuild(); });
  $('msPY').addEventListener('input', () => { const v = num('msPY', NaN); if (!sizeOk(v)) return; if ($('msLockR').checked) $('msPX').value = r3(v / ratio); qBuild(); });
  $('msPZ').addEventListener('input', () => { const v = num('msPZ', NaN); if (!sizeOk(v)) return; $('msZ').value = $('msZR').value = v; if (cur?.textured) qTrace(); else qBuild(); });
  $('msLockR').onchange = () => { if ($('msLockR').checked) { $('msPY').value = r3(num('msPX', 10) * ratio); qBuild(); } };
  ['X', 'Y', 'Z'].forEach(a => $('msO' + a).addEventListener('input', () => draw()));
  ['msCol', 'msMat'].forEach(i => $(i).addEventListener('input', () => draw()));
  $('msFlat').onchange = qBuild; ['msHole', 'msInv', 'msMode'].forEach(i => { $(i).onchange = qTrace; });
  pair('msK', qTrace);
  $('msTextured').onchange = () => { if ($('msTextured').checked) $('msSplit').checked = false; show($('msSplitBox'), split()); show($('msColRow'), !split() && !$('msTextured').checked); if (img) traceNow(true); else draw(); };
  $('msSplit').onchange = () => { const on = split(); if (on) $('msTextured').checked = false; show($('msSplitBox'), on); show($('msColRow'), !on && !$('msTextured').checked); if (img) traceNow(false); else draw(); };
  $('msFile').onchange = e => { loadFile(e.target.files[0]); e.target.value = ''; };
  for (const z of [$('msDrop'), $('msView')]) {
    ['dragenter', 'dragover'].forEach(v => z.addEventListener(v, e => { e.preventDefault(); $('msDrop').classList.add('over'); }));
    ['dragleave', 'drop'].forEach(v => z.addEventListener(v, e => { e.preventDefault(); $('msDrop').classList.remove('over'); }));
    z.addEventListener('drop', e => loadFile(e.dataTransfer.files[0]));
  }
  $('msReset').onclick = () => {
    const D = { msZ: 0.2, msB: 0, msBs: 2, msD: 700, msS: 1, msT: 0, msRf: 0, msTh: 0.5, msMin: 0.05 };
    for (const k in D) { $(k).value = D[k]; $(k + 'R').value = D[k]; }
    $('msPZ').value = 0.2; ['X', 'Y', 'Z'].forEach(a => { $('msO' + a).value = 0; });
    $('msHole').checked = $('msFlat').checked = $('msInv').checked = false; $('msLockR').checked = true; $('msMode').value = 'auto'; $('msCol').value = '#a78bfa'; $('msMat').value = 'SmoothPlastic';
    img ? traceNow(true) : draw();
  };
  const vipOnly = () => { if (allowed()) return false; toast('Fitur ini khusus VIP. Upgrade dulu ya!'); go('buy'); return true; };
  const polyBody = polys => polys.map(q => ({ outer: q.outer.map(rd), holes: q.holes.map(z => z.map(rd)) }));
  const meshBody = p => cur.multi
    ? { name: p.name, params: params(), parts: cur.parts.map(pt => ({ rgb: pt.rgb, polys: polyBody(pt.polys) })) }
    : { name: p.name, rgb: p.rgb, params: params(), polys: polyBody(cur.polys) };
  let exporting = false;
  $('msGlb').onclick = async () => { /* file dibuat server, hanya untuk VIP */
    if (vipOnly() || !cur || exporting) return;
    if (cur.textured && cur.glbBlob) {
      save(nm() + '.glb', cur.glbBlob, 'model/gltf-binary');
      msg('msUm', 'File .glb bertekstur diunduh.');
      return;
    }
    exporting = true; msg('msUm', 'Menyiapkan file…');
    try {
      const n = nm(), r = await fetch('/api/mesh/export', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' }, body: JSON.stringify(meshBody({ name: n, rgb: rgb() })) });
      if (!r.ok) { let d = {}; try { d = await r.json(); } catch (e) { /* bukan JSON */ } throw new Error(d.error || 'HTTP ' + r.status); }
      save(n + '.glb', await r.blob(), 'model/gltf-binary'); msg('msUm', 'File diunduh.');
    } catch (e) { msg('msUm', e.message, 1); }
    exporting = false;
  };
  $('msPng').onclick = () => { if (vipOnly() || !cur) return; draw(); cv.toBlob(b => { if (b) save(nm() + '.png', b, 'image/png'); }); };
  $('msCp').onclick = () => copy($('msId').textContent, 'ID disalin');
  $('msRbx').onclick = () => {
    if (lastUp && lastUp.parts) save(lastUp.part.name + '.rbxmx', E.toRbxmxModel(lastUp.parts.map(x => ({ meshId: x.mesh_id, rgb: x.rgb, size: x.size, offset: x.offset })), lastUp.part), 'application/xml');
    else if (lastUp && lastUp.mesh_id) save(lastUp.part.name + '.rbxmx', E.toRbxmx(lastUp.mesh_id, lastUp.part), 'application/xml');
  };
  $('msRbm').onclick = () => { if (lastUp && lastUp.mesh_id) save(lastUp.part.name + '.rbxm', E.toRbxm(lastUp.mesh_id, lastUp.part), 'application/octet-stream'); };
  $('msUp').onclick = async () => {
    if (vipOnly() || !cur || uploading) return;
    if (!ME.api_key) { msg('msUm', 'Isi API key & target dulu di menu Setup.', 1); return; }
    uploading = true; enable(true); show($('msPbar'), true); show($('msRes'), false); msg('msUm', 'Mengirim ke server…');
    const p = part(cur.mesh.size.slice());
    const body = cur.textured
      ? { mode: 'textured', name: p.name, robloxTexBase64: cur.robloxTexBase64, geom: cur.geom }
      : meshBody(p);
    try {
      const { job } = await api('/api/mesh/upload', body);
      let fails = 0, s;
      for (;;) {
        await new Promise(r => setTimeout(r, 2000));
        try { s = await api('/api/mesh/job?id=' + job); fails = 0; } catch (e) { if (++fails > 4) throw e; continue; }
        if (s.state !== 'run') break;
        msg('msUm', s.step + '…');
      }
      if (s.state !== 'done') throw new Error(s.error || 'Upload gagal.');
      const renderPublishGuide = (opts) => {
        const g = $('msGuide');
        if (!g) return;
        const { meshIds = [], textureId = null, modelId = null, multi = false } = opts || {};
        const storeUrl = id => `https://create.roblox.com/dashboard/creations/store/${encodeURIComponent(id)}/configure`;
        const steps = [];
        if (meshIds.length) {
          steps.push(meshIds.length > 1
            ? 'Buka semua link <b>Mesh</b> di bawah (<i>Creator Hub → Development Items → Meshes</i>), aktifkan <b>Distribute on Creator Store</b> lalu klik <b>Save Changes</b> pada tiap bagian.'
            : 'Buka link <b>Mesh</b> di bawah (<i>Creator Hub → Development Items → Meshes</i>), aktifkan <b>Distribute on Creator Store</b> lalu klik <b>Save Changes</b>.');
        } else if (modelId) {
          steps.push('Buka link <b>Model</b> di bawah, aktifkan <b>Distribute on Creator Store</b> lalu klik <b>Save Changes</b> bila ingin dibagikan, atau insert lewat Toolbox di Roblox Studio.');
        }
        if (textureId) {
          steps.push('Buka link <b>Texture (Image)</b> di bawah (<i>Creator Hub → Development Items → Images</i>), aktifkan <b>Distribute on Creator Store</b> lalu klik <b>Save Changes</b>.');
        }
        if (meshIds.length) {
          steps.push(multi
            ? 'Setelah di-publish, klik <b>.rbxmx</b> di atas lalu seret (<i>drag &amp; drop</i>) ke <b>Roblox Studio</b>!'
            : 'Setelah di-publish, klik <b>Unduh .rbxm</b> (atau <b>.rbxmx</b>) di atas lalu seret (<i>drag &amp; drop</i>) ke <b>Roblox Studio</b>!');
        }
        const links = [];
        meshIds.forEach((id, idx) => {
          const lbl = meshIds.length > 1 ? `Publish Mesh #${idx + 1} (${id})` : `Publish Mesh (${id})`;
          links.push(`<a class="btn sm" href="${storeUrl(id)}" target="_blank" rel="noopener noreferrer">${lbl}</a>`);
        });
        if (textureId) {
          links.push(`<a class="btn sm" href="${storeUrl(textureId)}" target="_blank" rel="noopener noreferrer">Publish Texture (${textureId})</a>`);
        }
        if (!meshIds.length && modelId) {
          links.push(`<a class="btn sm" href="${storeUrl(modelId)}" target="_blank" rel="noopener noreferrer">Buka Model (${modelId})</a>`);
        }
        g.innerHTML = `<div style="font-weight:700;color:#fff;margin-bottom:6px;">📌 Cara Publish${textureId ? ' Mesh &amp; Texture (Image)' : (meshIds.length ? ' Mesh' : ' Model')}:</div>` +
          `<ol style="margin:0 0 10px 18px;padding:0;color:var(--muted);">${steps.map(st => `<li style="margin-bottom:4px;">${st}</li>`).join('')}</ol>` +
          (links.length ? `<div style="font-weight:700;color:#fff;margin-bottom:6px;">🔗 Link Creator Hub:</div><div style="display:flex;flex-wrap:wrap;gap:6px;">${links.join('')}</div>` : '');
        show(g, true);
      };
      if (Array.isArray(s.parts) && s.parts.length) {
        lastUp = { parts: s.parts, part: p };
        $('msIdL').textContent = `Mesh ID (${s.parts.length} bagian)`; $('msId').textContent = s.parts.map(x => x.mesh_id).join(', ');
        show($('msRbx'), true); show($('msRbm'), false); show($('msRes'), true);
        renderPublishGuide({ meshIds: s.parts.map(x => x.mesh_id).filter(Boolean), multi: true });
        msg('msUm', 'Upload berhasil. Publish semua Mesh di Creator Hub dulu, lalu unduh .rbxmx dan seret ke Studio.'); toast('Semua bagian berhasil diupload');
      } else if (s.texture_id) {
        const partWithTex = { ...p, textureId: s.texture_id, rgb: [255, 255, 255] };
        lastUp = { mesh_id: s.mesh_id, texture_id: s.texture_id, part: partWithTex };
        $('msIdL').textContent = 'Mesh ID & Texture ID';
        $('msId').textContent = `${s.mesh_id} | Tex: ${s.texture_id}`;
        show($('msRbx'), !!s.mesh_id); show($('msRbm'), !!s.mesh_id); show($('msRes'), true);
        renderPublishGuide({ meshIds: s.mesh_id ? [s.mesh_id] : [], textureId: s.texture_id });
        msg('msUm', s.tex_resolved ? 'Upload berhasil! Ikuti langkah publish di bawah, lalu unduh .rbxm/.rbxmx dan seret ke Studio.' : 'Mesh & Texture terupload (Decal ID). Ikuti langkah publish di bawah, lalu unduh .rbxm dan seret ke Studio.');
        toast('Mesh & Texture berhasil diupload');
      } else {
        lastUp = { mesh_id: s.mesh_id, part: p };
        $('msIdL').textContent = s.mesh_id ? 'Mesh ID' : 'Model ID'; $('msId').textContent = s.mesh_id || s.model_id; show($('msRbx'), !!s.mesh_id); show($('msRbm'), !!s.mesh_id); show($('msRes'), true);
        renderPublishGuide({ meshIds: s.mesh_id ? [s.mesh_id] : [], modelId: s.model_id });
        msg('msUm', s.mesh_id ? 'Upload berhasil. Ikuti langkah publish di bawah sebelum memasukkan ke Roblox Studio.' : 'Terupload sebagai Model. Insert Model ID di Studio, lalu lihat MeshId pada MeshPart.'); toast('Mesh berhasil diupload');
      }
    } catch (e) { msg('msUm', e.message, 1); }
    uploading = false; show($('msPbar'), false); enable(!!cur);
  };
  const rd = q => [Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100];

  /* ── renderer WebGL2 kecil ─────────────────────────────────── */
  const cv = $('msCv'), gl = cv.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true, alpha: true }) || cv.getContext('webgl2', { antialias: true, alpha: true });
  const ctx2d = !gl ? cv.getContext('2d') : null;
  cv.style.background = 'transparent';
  if (!gl && !ctx2d) { cv.style.display = 'none'; $('msEmpty').textContent = 'Browser ini tidak mendukung preview 3D.'; }
  const cam = { yaw: -0.6, pitch: 0.3, dist: 18, t: [0, 0, 0] };
  let geo = null, prog, tprog, lprog, glTex = null, gridBuf, gridN = 0, gridKey = '', MVP = null;
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  function initGL() {
    if (!gl) return;
    const mk = (v, f, withUv) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }); gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 'n'); if (withUv) gl.bindAttribLocation(p, 2, 'uv'); gl.linkProgram(p); return p; };
    prog = mk(`#version 300 es
in vec3 p;in vec3 n;uniform mat4 m,mo;out vec3 N,W;void main(){N=mat3(mo)*n;vec4 w=mo*vec4(p,1.);W=w.xyz;gl_Position=m*w;}`,
      `#version 300 es
precision highp float;in vec3 N,W;uniform vec3 c,eye;uniform float a,sh,sp,em,rf;out vec4 o;void main(){vec3 n=normalize(N),v=normalize(eye-W);if(!gl_FrontFacing)n=-n;vec3 l=normalize(vec3(.35,.8,.55));float d=max(dot(n,l),0.),f=max(dot(n,normalize(vec3(-.6,.1,-.5))),0.);vec3 h=normalize(l+v);float s=pow(max(dot(n,h),0.),sh)*sp;vec3 r=reflect(-v,n);vec3 sky=mix(vec3(.25,.26,.3),vec3(.75,.82,.95),r.y*.5+.5);vec3 k=c*(.36+.62*d+.16*f)+s;k=mix(k,sky,rf);k=mix(k,c*1.15,em);o=vec4(k,a);}`);
    tprog = mk(`#version 300 es
in vec3 p;in vec3 n;in vec2 uv;uniform mat4 m,mo;out vec3 N,W;out vec2 U;void main(){N=mat3(mo)*n;U=uv;vec4 w=mo*vec4(p,1.);W=w.xyz;gl_Position=m*w;}`,
      `#version 300 es
precision highp float;in vec3 N,W;in vec2 U;uniform sampler2D uTex;uniform vec3 eye;uniform float a,sh,sp,em,rf;out vec4 o;void main(){vec3 n=normalize(N),v=normalize(eye-W);if(!gl_FrontFacing)n=-n;vec3 texC=texture(uTex,U).rgb;vec3 l=normalize(vec3(.35,.8,.55));float d=max(dot(n,l),0.),f=max(dot(n,normalize(vec3(-.6,.1,-.5))),0.);vec3 h=normalize(l+v);float s=pow(max(dot(n,h),0.),sh)*sp;vec3 r=reflect(-v,n);vec3 sky=mix(vec3(.25,.26,.3),vec3(.75,.82,.95),r.y*.5+.5);vec3 k=texC*(.48+.52*d+.14*f)+s*0.5;k=mix(k,sky,rf);k=mix(k,texC*1.15,em);o=vec4(k,a);}`, true);
    lprog = mk(`#version 300 es
in vec3 p;uniform mat4 m;void main(){gl_Position=m*vec4(p,1.);}`, `#version 300 es
precision mediump float;uniform vec4 c;out vec4 o;void main(){o=c;}`);
    gridBuf = gl.createBuffer(); glTex = gl.createTexture(); geo = null; gridKey = '';
  }
  /* geo = ringkasan (ukuran total); geos = satu buffer per bagian warna */
  let geos = [];
  function setGeo(c, lost) {
    show($('msHx'), !!(gl && c)); show($('msHy'), !!(gl && c)); show($('msHz'), !!(gl && c)); show($('msEmpty'), !c);
    if (!gl) {
      geo = c ? { size: c.mesh.size, raw: c } : null;
      return;
    }
    if (!lost) geos.forEach(g => { g.b.forEach(x => gl.deleteBuffer(x)); gl.deleteVertexArray(g.v); gl.deleteVertexArray(g.l); });
    geos = []; geo = null;
    if (!c) return;
    if (c.textured && c.texCanvas && glTex) {
      gl.bindTexture(gl.TEXTURE_2D, glTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.texCanvas);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    geos = (c.multi ? c.parts.map(pt => [pt.mesh, pt]) : [[c.mesh, null]]).map(([m, pt]) => oneGeo(m, pt));
    geo = { size: c.mesh.size, textured: !!c.textured };
  }
  function oneGeo(m, pt) {
    const bf = (t, d) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };
    const v = gl.createVertexArray(); gl.bindVertexArray(v);
    const b1 = bf(gl.ARRAY_BUFFER, m.positions); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const b2 = bf(gl.ARRAY_BUFFER, m.normals); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    const bufs = [b1, b2];
    if (m.uvs) { const bUv = bf(gl.ARRAY_BUFFER, m.uvs); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0); bufs.push(bUv); }
    const b3 = bf(gl.ELEMENT_ARRAY_BUFFER, m.indices); bufs.push(b3);
    const L = new Uint32Array(m.indices.length * 2);
    for (let i = 0; i < m.indices.length; i += 3) L.set([m.indices[i], m.indices[i + 1], m.indices[i + 1], m.indices[i + 2], m.indices[i + 2], m.indices[i]], i * 2);
    const lv = gl.createVertexArray(); gl.bindVertexArray(lv);
    gl.bindBuffer(gl.ARRAY_BUFFER, b1); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const b4 = bf(gl.ELEMENT_ARRAY_BUFFER, L); bufs.push(b4);
    gl.bindVertexArray(null);
    return { v, lv, b: bufs, n: m.indices.length, ln: L.length, off: m.offset || [0, 0, 0], pt };
  }
  function resize() {
    const r = $('msView').getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(r.width * d)), hh = Math.max(1, Math.round(r.height * d));
    if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
  }
  const eyePos = () => { const c = Math.cos(cam.pitch); return [cam.t[0] + cam.dist * c * Math.sin(cam.yaw), cam.t[1] + cam.dist * Math.sin(cam.pitch), cam.t[2] + cam.dist * c * Math.cos(cam.yaw)]; };
  const axes = () => { const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch); return { r: [cy, 0, -sy], u: [-sy * sp, cp, -cy * sp], f: [cp * sy, sp, cp * cy] }; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const rot = v => { const R = E.rotation(orient()); return [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]]; };
  function project(p) {
    const q = [0, 0, 0, 0];
    for (let r = 0; r < 4; r++) q[r] = MVP[r] * p[0] + MVP[4 + r] * p[1] + MVP[8 + r] * p[2] + MVP[12 + r];
    const b = cv.getBoundingClientRect();
    return [(q[0] / q[3] * 0.5 + 0.5) * b.width, (0.5 - q[1] / q[3] * 0.5) * b.height, q[3]];
  }
  let dq = 0;
  function draw() { if (!dq) dq = requestAnimationFrame(() => { dq = 0; paint(); }); }
  function paint2d() {
    if (!ctx2d) return;
    resize();
    const w = cv.width, h = cv.height;
    ctx2d.fillStyle = '#1b1c20';
    ctx2d.fillRect(0, 0, w, h);
    if (!geo || !geo.raw) return;
    const s = geo.size || [10, 10, 1], sc = Math.min(w, h) * 0.72 / Math.max(1, s[0], s[1]);
    const parts = geo.raw.multi ? geo.raw.parts : [{ polys: geo.raw.polys, rgb: rgb() }];
    ctx2d.save();
    ctx2d.translate(w / 2, h / 2);
    ctx2d.scale(sc, -sc);
    for (const pt of parts) {
      const c = pt.rgb || rgb();
      ctx2d.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
      for (const poly of pt.polys || []) {
        const rings = Array.isArray(poly[0]?.[0]) ? poly : [poly];
        ctx2d.beginPath();
        for (const ring of rings) {
          ring.forEach(([x, y], idx) => (idx === 0 ? ctx2d.moveTo(x, y) : ctx2d.lineTo(x, y)));
          ctx2d.closePath();
        }
        ctx2d.fill('evenodd');
      }
    }
    ctx2d.restore();
  }

  function paint() {
    if (!gl) { if (ctx2d && cv.clientWidth >= 2 && cv.clientHeight >= 2) paint2d(); return; }
    if (cv.clientWidth < 2 || cv.clientHeight < 2) { setTimeout(draw, 100); return; }
    resize();
    const A = axes(), e = eyePos(), n = cam.dist * 0.01, f = cam.dist * 40, fl = 1 / Math.tan(0.4), as = cv.width / Math.max(1, cv.height);
    const V = new Float32Array([A.r[0], A.u[0], A.f[0], 0, A.r[1], A.u[1], A.f[1], 0, A.r[2], A.u[2], A.f[2], 0, -dot(A.r, e), -dot(A.u, e), -dot(A.f, e), 1]);
    MVP = mul(new Float32Array([fl / as, 0, 0, 0, 0, fl, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]), V);
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0.106, 0.11, 0.125, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const s = geo ? geo.size : [10, 10, 1];
    if (grid) {
      let y = 0;
      if (geo) for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) y = Math.min(y, rot([i * s[0] / 2, j * s[1] / 2, k * s[2] / 2])[1]); else y = -5;
      const step = Math.pow(2, Math.max(-2, Math.round(Math.log2(Math.max(...s) / 12)))), key = step + '|' + y.toFixed(3);
      if (key !== gridKey) {
        gridKey = key; const g = [], R = step * 24;
        for (let i = -24; i <= 24; i++) { g.push(-R, y, i * step, R, y, i * step, i * step, y, -R, i * step, y, R); }
        gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g), gl.STATIC_DRAW); gridN = g.length / 3;
      }
      gl.useProgram(lprog); gl.uniformMatrix4fv(gl.getUniformLocation(lprog, 'm'), false, MVP); gl.uniform4f(gl.getUniformLocation(lprog, 'c'), 1, 1, 1, 0.1);
      gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf); gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.depthMask(false); gl.drawArrays(gl.LINES, 0, gridN); gl.depthMask(true);
    }
    if (geo) {
      const R = E.rotation(orient()), mt = $('msMat').value;
      const useTex = Boolean(geo.textured && tprog && glTex);
      const actProg = useTex ? tprog : prog;
      const u = k => gl.getUniformLocation(actProg, k);
      const L = { Metal: [40, 0.7], DiamondPlate: [40, 0.6], Foil: [60, 0.9], Glass: [90, 0.9], SmoothPlastic: [32, 0.3], Plastic: [20, 0.2], Marble: [40, 0.3] }[mt] || [8, 0.04];
      gl.useProgram(actProg); gl.uniformMatrix4fv(u('m'), false, MVP); gl.uniform3f(u('eye'), e[0], e[1], e[2]);
      gl.uniform1f(u('a'), Math.max(0.04, 1 - num('msT', 0)) * (mt === 'Glass' ? 0.75 : 1)); gl.uniform1f(u('sh'), L[0]); gl.uniform1f(u('sp'), L[1]); gl.uniform1f(u('em'), mt === 'Neon' ? 1 : 0); gl.uniform1f(u('rf'), Math.max(num('msRf', 0), mt === 'Metal' || mt === 'Foil' ? 0.2 : 0));
      if (useTex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, glTex); gl.uniform1i(u('uTex'), 0); }
      gl.enable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
      // tiap bagian: putar model, lalu geser sesuai posisinya di dalam model
      const mats = geos.map(g => { const o = g.off, t = [R[0] * o[0] + R[1] * o[1] + R[2] * o[2], R[3] * o[0] + R[4] * o[1] + R[5] * o[2], R[6] * o[0] + R[7] * o[1] + R[8] * o[2]]; return new Float32Array([R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, t[0], t[1], t[2], 1]); });
      geos.forEach((g, k) => {
        const c = g.pt ? g.pt.rgb : rgb();
        gl.uniformMatrix4fv(u('mo'), false, mats[k]);
        if (!useTex) gl.uniform3f(u('c'), c[0] / 255, c[1] / 255, c[2] / 255);
        gl.bindVertexArray(g.v); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0);
      });
      gl.disable(gl.CULL_FACE); gl.disable(gl.POLYGON_OFFSET_FILL);
      if (wire) { gl.useProgram(lprog); gl.uniform4f(gl.getUniformLocation(lprog, 'c'), 0, 0, 0, 0.55); geos.forEach((g, k) => { gl.uniformMatrix4fv(gl.getUniformLocation(lprog, 'm'), false, mul(MVP, mats[k])); gl.bindVertexArray(g.lv); gl.drawElements(gl.LINES, g.ln, gl.UNSIGNED_INT, 0); }); }
      gl.bindVertexArray(null);
      const off = cam.dist * 0.05, B = cv.getBoundingClientRect();
      [['msHx', [s[0] / 2 + off, 0, 0]], ['msHy', [0, s[1] / 2 + off, 0]], ['msHz', [0, 0, s[2] / 2 + off]]].forEach(([id, p]) => {
        const q = project(rot(p)), el = $(id), ok = q[2] > 0;
        el.style.visibility = ok ? 'visible' : 'hidden'; el.style.left = clampN(q[0], 14, B.width - 14) + 'px'; el.style.top = clampN(q[1], 14, B.height - 14) + 'px';
      });
    }
  }
  const VIEWS = { iso: [-0.6, 0.35], front: [0, 0], side: [Math.PI / 2, 0], top: [0, 1.55], back: [Math.PI, 0] };
  function view(k) { [cam.yaw, cam.pitch] = VIEWS[k]; draw(); }
  function focusCam() { cam.t = [0, 0, 0]; const s = geo ? geo.size : [10, 10, 1], r = Math.max(0.5, Math.hypot(...s) / 2), as = Math.min(1, cv.clientWidth / Math.max(1, cv.clientHeight)); cam.dist = Math.max(0.5, r / Math.sin(0.4) / Math.max(0.4, as) * 1.02); if (!Number.isFinite(cam.dist)) cam.dist = 18; draw(); }
  document.querySelectorAll('#msView [data-v]').forEach(b => { b.onclick = () => view(b.dataset.v); });
  $('msFit').onclick = focusCam;
  $('msWire').onclick = () => { wire = !wire; $('msWire').classList.toggle('on', wire); draw(); };
  $('msGrid').onclick = () => { grid = !grid; $('msGrid').classList.toggle('on', grid); draw(); };

  /* kamera: geser = putar, klik kanan / 2 jari = pan, scroll / cubit = zoom */
  const pts = new Map(); let pinch = 0;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); pinch = 0; });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    const pan = k => { const A = axes(), q = cam.dist * 0.85 / cv.clientHeight * k; for (let i = 0; i < 3; i++) cam.t[i] += (-A.r[i] * dx + A.u[i] * dy) * q; };
    if (pts.size >= 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.dist = clampN(cam.dist * pinch / Math.max(1, d), 0.2, 8000); pinch = d; pan(0.5); }
    else if (p.b === 2 || p.b === 1 || e.shiftKey) pan(1);
    else { cam.yaw -= dx * 0.008; cam.pitch = clampN(cam.pitch + dy * 0.008, -1.55, 1.55); }
    draw();
  });
  ['pointerup', 'pointercancel'].forEach(v => cv.addEventListener(v, e => { pts.delete(e.pointerId); pinch = 0; }));
  cv.addEventListener('wheel', e => { e.preventDefault(); cam.dist = clampN(cam.dist * Math.exp(clampN(e.deltaY, -120, 120) * 0.0015), 0.2, 8000); draw(); }, { passive: false });

  /* pegangan X / Y / Z: tarik untuk ubah ukuran */
  [['msHx', 'X', [1, 0, 0]], ['msHy', 'Y', [0, 1, 0]], ['msHz', 'Z', [0, 0, 1]]].forEach(([id, ax, v]) => {
    const el = $(id); let st = null;
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      const a = project([0, 0, 0]), b = project(rot(v)), dx = b[0] - a[0], dy = b[1] - a[1];
      st = { x: e.clientX, y: e.clientY, dx, dy, l2: Math.max(16, dx * dx + dy * dy), v: num('msP' + ax, 1) };
    });
    el.addEventListener('pointermove', e => {
      if (!st) return;
      const d = ((e.clientX - st.x) * st.dx + (e.clientY - st.y) * st.dy) / st.l2, snap = ax === 'Z' || st.v < 2 ? 0.01 : 0.1;
      const f = $('msP' + ax); f.value = r3(clampN(Math.round((st.v + 2 * d) / snap) * snap, 0.05, ax === 'Z' ? 10 : 2048));
      f.dispatchEvent(new Event('input'));
    });
    ['pointerup', 'pointercancel'].forEach(k => el.addEventListener(k, () => { st = null; }));
  });
  new ResizeObserver(() => draw()).observe($('msView'));
  cv.addEventListener('webglcontextlost', e => e.preventDefault());
  cv.addEventListener('webglcontextrestored', () => { initGL(); if (cur) setGeo(cur, true); draw(); });
  initGL();
  if (location.hash === '#mesh' && ME.logged_in) go('mesh', false);
})();
