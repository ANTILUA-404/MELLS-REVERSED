/* MCHLERN STUDIO - Free Aset (User Gallery + Detail Focus View + Owner Upload & Delete) */
(function () {
  'use strict';
  if (typeof PAGES === 'undefined') return;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtSize = (n) => !n ? '' : n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;
  const fmtTime = (ts) => {
    if (!ts) return '';
    try { return new Date(ts).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch { return ''; }
  };
  const copyStr = (txt, label = 'Asset ID disalin!') => {
    if (!txt) return;
    if (typeof copyText === 'function') return copyText(String(txt), label);
    navigator.clipboard?.writeText(String(txt)).then(() => typeof toast === 'function' && toast(label)).catch(() => {});
  };

  /* ── 1. Inject Style khusus Free Aset ────────────────────────── */
  const st = document.createElement('style');
  st.textContent = `
    .fa-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
    @media(max-width:700px){
      .fa-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
      .fa-body{padding:9px 10px;gap:4px}
      .fa-title{font-size:13px}
      .fa-by{font-size:11px}
      .fa-desc-cut{font-size:11.5px;-webkit-line-clamp:2}
      .fa-meta{font-size:10.5px;padding-top:6px}
      .fa-actions .btn{font-size:11px;padding:6px 8px}
      .fa-badge{font-size:9px;padding:2px 6px}
    }
    .fa-filter-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .fa-filter-btn{padding:8px 14px;border-radius:10px;border:1px solid var(--bd);background:rgba(255,255,255,.06);color:var(--ink,var(--tx,#e5e7eb));font-weight:700;font-size:12.5px;cursor:pointer;transition:all .15s}.fa-filter-btn.on{background:#fff;color:#111;border-color:#fff}html[data-theme="light"] .fa-filter-btn{background:#fff;color:#111;border-color:rgba(0,0,0,.22)}html[data-theme="light"] .fa-filter-btn.on{background:#111;color:#fff;border-color:#111}
    .fa-card{display:flex;flex-direction:column;background:var(--card,rgba(255,255,255,.03));border:1px solid var(--bd);border-radius:16px;overflow:hidden;cursor:pointer;transition:transform .16s ease,border-color .16s ease}
    .fa-card:hover{transform:translateY(-2px);border-color:rgba(255,255,255,.28)}
    .fa-thumb{position:relative;aspect-ratio:16/9;background:#0b0d13;overflow:hidden;display:grid;place-items:center}
    .fa-thumb img,.fa-thumb video{width:100%;height:100%;object-fit:cover;display:block}
    .fa-badge-row{position:absolute;top:8px;left:8px;display:flex;gap:5px;flex-wrap:wrap;pointer-events:none}
    .fa-badge{font-size:10.5px;font-weight:700;padding:3px 8px;border-radius:999px;background:rgba(0,0,0,.68);color:#fff;border:1px solid rgba(255,255,255,.18);backdrop-filter:blur(6px)}
    .fa-body{padding:12px 14px;display:flex;flex-direction:column;gap:6px;flex:1}
    .fa-title{font-size:15px;font-weight:700;line-height:1.3;margin:0;color:var(--tx,#fff)}
    .fa-by{font-size:12px;color:var(--mut,#9ca3af)}
    .fa-desc-cut{font-size:12.5px;color:var(--mut,#9ca3af);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.4}
    .fa-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:auto;padding-top:8px;border-top:1px solid var(--bd);font-size:12px;color:var(--mut)}
    .fa-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
    .fa-detail-media{width:100%;max-height:460px;background:#090b10;border:1px solid var(--bd);border-radius:16px;overflow:hidden;display:grid;place-items:center}
    .fa-detail-media img,.fa-detail-media video{width:100%;max-height:460px;object-fit:contain;display:block;background:#000}
    .fa-like-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:10px;border:1px solid var(--bd);background:rgba(255,255,255,.04);color:var(--tx,#fff);font-weight:700;cursor:pointer}
    .fa-like-btn.liked{background:rgba(239,68,68,.16);border-color:rgba(239,68,68,.55);color:#fca5a5}
    .fa-cmt-item{padding:10px 12px;border-radius:12px;border:1px solid var(--bd);background:rgba(255,255,255,.02)}
    .fa-cmt-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;margin-bottom:4px}
    .fa-own-tag{font-size:10px;font-weight:800;padding:2px 6px;border-radius:999px;background:rgba(245,158,11,.2);color:#fbbf24;border:1px solid rgba(245,158,11,.4)}
    .fa-drop{border:1.5px dashed var(--bd);border-radius:14px;padding:16px;text-align:center;cursor:pointer;display:block;transition:border-color .15s,background .15s}
    .fa-drop.drag{border-color:#fff;background:rgba(255,255,255,.05)}
    .fa-paid-badge{background:rgba(245,158,11,.9)!important;color:#111!important;border-color:#fbbf24!important}
    .fa-modal-shade{position:fixed;inset:0;background:rgba(0,0,0,.72);backdrop-filter:blur(6px);z-index:9999;display:grid;place-items:center;padding:16px}
    .fa-modal-shade.hide{display:none}
    .fa-modal{width:100%;max-width:400px;background:var(--card,#14161c);border:1px solid var(--bd);border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:12px}
    .fa-wa-opt{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-radius:12px;border:1px solid var(--bd);background:rgba(16,185,129,.1);color:#fff;text-decoration:none;font-weight:700;transition:border-color .15s,background .15s}
    .fa-wa-opt:hover{border-color:#10b981;background:rgba(16,185,129,.22)}
  `;
  document.head.appendChild(st);

  /* ── Modal BUY HERE (2 Pilihan WA: MELLS & MEDI) ─────────────── */
  const buyModal = document.createElement('div');
  buyModal.id = 'faBuyModal';
  buyModal.className = 'fa-modal-shade hide';
  buyModal.innerHTML = `
    <div class="fa-modal" role="dialog" aria-modal="true">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <b style="font-size:16px">🛒 Pilih Admin WhatsApp</b>
        <button type="button" class="btn sm" id="faBuyClose">✕</button>
      </div>
      <div class="mut" id="faBuyInfo" style="font-size:13px"></div>
      <a id="faWaMells" class="fa-wa-opt" target="_blank" rel="noopener noreferrer">
        <div><div>MELLS</div><small class="mut" style="font-weight:400">082174905591</small></div>
        <span>Chat WA →</span>
      </a>
      <a id="faWaMedi" class="fa-wa-opt" target="_blank" rel="noopener noreferrer">
        <div><div>MEDI</div><small class="mut" style="font-weight:400">62082197014242</small></div>
        <span>Chat WA →</span>
      </a>
    </div>
  `;
  document.body.appendChild(buyModal);
  document.getElementById('faBuyClose')?.addEventListener('click', () => buyModal.classList.add('hide'));
  buyModal.addEventListener('click', (e) => { if (e.target === buyModal) buyModal.classList.add('hide'); });

  function openBuyModal(it) {
    const infoEl = document.getElementById('faBuyInfo');
    if (infoEl) infoEl.textContent = `Aset: ${it.name}${it.price ? ` (${it.price})` : ''} — By ${it.by}`;
    const msgText = `Halo kak, saya mau beli aset "${it.name}" (By ${it.by})${it.price ? ` harga ${it.price}` : ''} di MCHLERN STUDIO.`;
    const enc = encodeURIComponent(msgText);
    const mells = document.getElementById('faWaMells');
    const medi = document.getElementById('faWaMedi');
    if (mells) mells.href = `https://wa.me/6282174905591?text=${enc}`;
    if (medi) medi.href = `https://wa.me/6282197014242?text=${enc}`;
    buyModal.classList.remove('hide');
  }

  /* ── 2. Halaman User #p-freeassets ───────────────────────────── */
  const sec = document.createElement('section');
  sec.id = 'p-freeassets';
  sec.className = 'page hide';
  sec.innerHTML = `
    <div id="faListWrap">
      <div class="ph">
        <span class="eyebrow">Roblox Free Library</span>
        <h1>ASSET MXM</h1>
        <p class="mut">Download file .RBXM / .RBXL atau salin Asset ID gratis. Klik salah satu card untuk melihat preview lengkap, deskripsi, like, dan komentar.</p>
      </div>
      <div class="card" style="padding:12px;margin-bottom:14px;display:flex;flex-direction:column;gap:10px">
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <input id="faSearch" type="search" placeholder="Cari nama aset, creator, atau deskripsi..." style="flex:1;min-width:200px" autocomplete="off">
          <span class="chip" id="faCount">0 Aset</span>
        </div>
        <div class="fa-filter-bar">
          <button type="button" class="fa-filter-btn" id="faFilterFree" data-tier="free">🆓 ASET FREE</button>
          <button type="button" class="fa-filter-btn" id="faFilterPaid" data-tier="paid">💎 ASET PAID</button>
        </div>
      </div>
      <div id="faGrid" class="fa-grid"></div>
      <div id="faEmpty" class="card hide" style="text-align:center;padding:34px 18px">
        <b>Belum ada ASSET MXM</b>
        <div class="mut" style="margin-top:4px">Nantikan aset gratis dari Owner di sini.</div>
      </div>
    </div>

    <div id="faDetailWrap" class="hide">
      <div style="margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
        <button type="button" class="btn" id="faBackBtn">← Kembali ke ASSET MXM</button>
      </div>
      <div id="faDetailCard" class="card" style="padding:16px;display:flex;flex-direction:column;gap:14px"></div>
    </div>
  `;
  const mainEl = document.querySelector('main') || document.body;
  const anchor = document.getElementById('p-owner');
  if (anchor && anchor.parentNode === mainEl) mainEl.insertBefore(sec, anchor);
  else mainEl.appendChild(sec);

  let allItems = [];
  let activeDetailId = null;
  let activeTierFilter = null; // null = semua, 'free', atau 'paid'

  function renderGrid() {
    const q = (document.getElementById('faSearch')?.value || '').trim().toLowerCase();
    const freeCount = allItems.filter((x) => x.tier !== 'paid').length;
    const paidCount = allItems.filter((x) => x.tier === 'paid').length;
    const bFree = document.getElementById('faFilterFree');
    const bPaid = document.getElementById('faFilterPaid');
    if (bFree) { bFree.textContent = `🆓 ASET FREE (${freeCount})`; bFree.classList.toggle('on', activeTierFilter === 'free'); }
    if (bPaid) { bPaid.textContent = `💎 ASET PAID (${paidCount})`; bPaid.classList.toggle('on', activeTierFilter === 'paid'); }

    const list = allItems.filter((x) => {
      if (activeTierFilter === 'free' && x.tier === 'paid') return false;
      if (activeTierFilter === 'paid' && x.tier !== 'paid') return false;
      if (q && !`${x.name} ${x.by} ${x.desc} ${x.assetId}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const grid = document.getElementById('faGrid');
    const empty = document.getElementById('faEmpty');
    const countEl = document.getElementById('faCount');
    if (countEl) countEl.textContent = `${list.length} Aset`;
    if (!grid) return;
    if (!list.length) {
      grid.innerHTML = '';
      empty?.classList.remove('hide');
      return;
    }
    empty?.classList.add('hide');
    grid.innerHTML = list.map((it) => {
      const mediaHtml = it.hasPreview
        ? (it.previewType === 'video'
          ? `<video src="${esc(it.previewUrl)}" muted loop playsinline preload="metadata" onmouseover="this.play().catch(()=>{})" onmouseout="this.pause()"></video>`
          : `<img src="${esc(it.previewUrl)}" alt="${esc(it.name)}" loading="lazy">`)
        : `<div class="mut" style="font-size:12px">Tanpa Preview</div>`;
      const badges = [];
      if (it.tier === 'paid') badges.push({ t: it.price ? `PAID · ${it.price}` : 'PAID', paid: true });
      else badges.push({ t: 'FREE', paid: false });
      if (it.hasFile) badges.push({ t: (it.fileName.split('.').pop() || 'FILE').toUpperCase(), paid: false });
      if (it.assetId) badges.push({ t: 'ASSET ID', paid: false });
      if (it.previewType === 'video') badges.push({ t: 'VIDEO', paid: false });
      const mapIcon = /youtube\.com|youtu\.be|tiktok\.com/i.test(it.mapUrl || '') ? '▶️' : '🎮';
      const actionBtns = it.tier === 'paid'
        ? `<button type="button" class="btn pri sm fa-buy-btn" data-id="${esc(it.id)}">🛒 BUY HERE${it.price ? ` · ${esc(it.price)}` : ''}</button>${it.mapUrl ? `<a class="btn sm" href="${esc(it.mapUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">${mapIcon} PRIVIEW DISINI</a>` : ''}`
        : `${it.hasFile ? `<a class="btn pri sm" href="${esc(it.downloadUrl)}" download="${esc(it.fileName)}" onclick="event.stopPropagation()">Download</a>` : ''}${it.assetId ? `<button type="button" class="btn sm fa-copy-btn" data-copy="${esc(it.assetId)}">Salin ID</button>` : ''}${it.mapUrl ? `<a class="btn sm" href="${esc(it.mapUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">${mapIcon} PRIVIEW DISINI</a>` : ''}`;
      return `
        <article class="fa-card" data-id="${esc(it.id)}">
          <div class="fa-thumb">
            ${mediaHtml}
            <div class="fa-badge-row">${badges.map((b) => `<span class="fa-badge ${b.paid ? 'fa-paid-badge' : ''}">${esc(b.t)}</span>`).join('')}</div>
          </div>
          <div class="fa-body">
            <h3 class="fa-title">${esc(it.name)}</h3>
            <div class="fa-by">By <b>${esc(it.by)}</b></div>
            ${it.desc ? `<div class="fa-desc-cut">${esc(it.desc)}</div>` : ''}
            <div class="fa-actions">${actionBtns}</div>
            <div class="fa-meta">
              <span>♥ ${it.likesCount || 0} · 💬 ${it.commentsCount || 0}</span>
              <span>Klik untuk detail →</span>
            </div>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('.fa-card').forEach((card) => {
      card.addEventListener('click', () => openDetail(card.dataset.id));
    });
    grid.querySelectorAll('.fa-buy-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const found = allItems.find((x) => x.id === btn.dataset.id);
        if (found) openBuyModal(found);
      });
    });
    grid.querySelectorAll('.fa-copy-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        copyStr(btn.dataset.copy, `Asset ID ${btn.dataset.copy} disalin!`);
      });
    });
  }

  function renderDetail(it) {
    const box = document.getElementById('faDetailCard');
    if (!box) return;
    const mediaHtml = it.hasPreview
      ? (it.previewType === 'video'
        ? `<video src="${esc(it.previewUrl)}" controls playsinline autoplay loop></video>`
        : `<img src="${esc(it.previewUrl)}" alt="${esc(it.name)}">`)
      : `<div class="mut" style="padding:48px 16px">Tidak ada foto/video preview</div>`;

    const comments = Array.isArray(it.comments) ? it.comments : [];
    const commentsHtml = comments.length
      ? comments.slice().reverse().map((c) => `
        <div class="fa-cmt-item">
          <div class="fa-cmt-head">
            <span><b>${esc(c.name)}</b> ${c.isOwner ? '<span class="fa-own-tag">OWNER</span>' : ''}</span>
            <span class="mut">${esc(fmtTime(c.createdAt))}</span>
          </div>
          <div style="font-size:13.5px;white-space:pre-wrap;word-break:break-word">${esc(c.text)}</div>
        </div>
      `).join('')
      : `<div class="mut" style="font-size:13px">Belum ada komentar. Jadilah yang pertama berkomentar!</div>`;

    box.innerHTML = `
      <div class="fa-detail-media">${mediaHtml}</div>

      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <div>
          <h2 style="margin:0;font-size:22px">${esc(it.name)}</h2>
          <div class="mut" style="margin-top:4px;font-size:13.5px">By <b style="color:var(--tx,#fff)">${esc(it.by)}</b> · ${esc(fmtTime(it.createdAt))}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <button type="button" id="faLikeBtn" class="fa-like-btn ${it.liked ? 'liked' : ''}">
            <span>${it.liked ? '♥' : '♡'}</span>
            <span id="faLikeCount">${it.likesCount || 0}</span>
            <span>Like</span>
          </button>
          ${it.tier === 'paid'
            ? `<button type="button" class="btn pri" id="faDetailBuyBtn">🛒 BUY HERE${it.price ? ` · ${esc(it.price)}` : ''}</button>${it.mapUrl ? `<a class="btn" href="${esc(it.mapUrl)}" target="_blank" rel="noopener noreferrer">${/youtube\.com|youtu\.be|tiktok\.com/i.test(it.mapUrl) ? '▶️' : '🎮'} PRIVIEW DISINI</a>` : ''}`
            : `${it.hasFile ? `<a class="btn pri" href="${esc(it.downloadUrl)}" download="${esc(it.fileName)}">Download ${esc(it.fileName)} (${fmtSize(it.fileSize)})</a>` : ''}${it.assetId ? `<button type="button" class="btn" id="faDetailCopyId">Salin ID: ${esc(it.assetId)}</button>` : ''}${it.mapUrl ? `<a class="btn" href="${esc(it.mapUrl)}" target="_blank" rel="noopener noreferrer">${/youtube\.com|youtu\.be|tiktok\.com/i.test(it.mapUrl) ? '▶️' : '🎮'} PRIVIEW DISINI</a>` : ''}`}
        </div>
      </div>

      <div style="border-top:1px solid var(--bd);padding-top:12px">
        <div class="l" style="margin-top:0">Deskripsi</div>
        <div style="font-size:14px;line-height:1.55;white-space:pre-wrap;word-break:break-word;color:var(--tx,#e5e7eb)">${it.desc ? esc(it.desc) : '<span class="mut">Tidak ada deskripsi.</span>'}</div>
      </div>

      <div style="border-top:1px solid var(--bd);padding-top:12px;display:flex;flex-direction:column;gap:10px">
        <div class="l" style="margin:0">Komentar (<span id="faCmtCount">${comments.length}</span>)</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <input id="faCmtInput" placeholder="${typeof ME !== 'undefined' && ME.logged_in ? 'Tulis komentar tentang aset ini...' : 'Sign in Discord untuk menulis komentar...'}" style="flex:1;min-width:220px" maxlength="600">
          <button type="button" class="btn pri" id="faCmtSend">Kirim</button>
        </div>
        <div id="faCmtList" style="display:flex;flex-direction:column;gap:8px">${commentsHtml}</div>
      </div>
    `;

    document.getElementById('faDetailBuyBtn')?.addEventListener('click', () => openBuyModal(it));
    document.getElementById('faDetailCopyId')?.addEventListener('click', () => {
      copyStr(it.assetId, `Asset ID ${it.assetId} disalin!`);
    });

    document.getElementById('faLikeBtn')?.addEventListener('click', async () => {
      const btn = document.getElementById('faLikeBtn');
      btn.disabled = true;
      try {
        const res = await fetch(`/api/free-assets/${encodeURIComponent(it.id)}/like`, { method: 'POST' });
        const d = await res.json();
        if (!res.ok || !d.ok) {
          typeof toast === 'function' && toast(d.error || 'Gagal like');
          return;
        }
        it.liked = d.liked;
        it.likesCount = d.likesCount;
        btn.classList.toggle('liked', d.liked);
        btn.innerHTML = `<span>${d.liked ? '♥' : '♡'}</span><span id="faLikeCount">${d.likesCount}</span><span>Like</span>`;
        const idx = allItems.findIndex((x) => x.id === it.id);
        if (idx >= 0) { allItems[idx].liked = d.liked; allItems[idx].likesCount = d.likesCount; }
      } finally {
        btn.disabled = false;
      }
    });

    const sendComment = async () => {
      const inp = document.getElementById('faCmtInput');
      const btn = document.getElementById('faCmtSend');
      const text = (inp?.value || '').trim();
      if (!text) return;
      btn.disabled = true;
      try {
        const res = await fetch(`/api/free-assets/${encodeURIComponent(it.id)}/comment`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        });
        const d = await res.json();
        if (!res.ok || !d.ok) {
          typeof toast === 'function' && toast(d.error || 'Gagal kirim komentar');
          return;
        }
        it.comments = d.comments || [];
        it.commentsCount = d.commentsCount;
        const idx = allItems.findIndex((x) => x.id === it.id);
        if (idx >= 0) allItems[idx].commentsCount = d.commentsCount;
        renderDetail(it);
      } finally {
        if (btn) btn.disabled = false;
      }
    };
    document.getElementById('faCmtSend')?.addEventListener('click', sendComment);
    document.getElementById('faCmtInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); sendComment(); }
    });
  }

  async function openDetail(id, push = true) {
    activeDetailId = id;
    document.getElementById('faListWrap')?.classList.add('hide');
    document.getElementById('faDetailWrap')?.classList.remove('hide');
    const box = document.getElementById('faDetailCard');
    if (box) box.innerHTML = `<div class="mut" style="padding:24px;text-align:center">Memuat detail aset...</div>`;
    if (push) history.replaceState(null, '', '#freeassets/' + encodeURIComponent(id));
    try {
      const res = await fetch(`/api/free-assets/${encodeURIComponent(id)}`);
      const d = await res.json();
      if (!res.ok || !d.ok) {
        if (box) box.innerHTML = `<div class="err">${esc(d.error || 'Aset tidak ditemukan.')}</div>`;
        return;
      }
      renderDetail(d.item);
    } catch {
      if (box) box.innerHTML = `<div class="err">Gagal memuat detail aset.</div>`;
    }
  }

  function closeDetail(push = true) {
    activeDetailId = null;
    document.getElementById('faDetailWrap')?.classList.add('hide');
    document.getElementById('faListWrap')?.classList.remove('hide');
    if (push && location.hash.startsWith('#freeassets/')) history.replaceState(null, '', '#freeassets');
    renderGrid();
  }

  document.getElementById('faBackBtn')?.addEventListener('click', () => closeDetail(true));
  document.getElementById('faSearch')?.addEventListener('input', renderGrid);
  [document.getElementById('faFilterFree'), document.getElementById('faFilterPaid')].forEach((btn) => {
    btn?.addEventListener('click', () => {
      const t = btn.dataset.tier;
      activeTierFilter = activeTierFilter === t ? null : t;
      renderGrid();
    });
  });

  window.loadFreeAssets = async function (detailId = null) {
    try {
      const res = await fetch('/api/free-assets');
      const d = await res.json();
      allItems = d.ok && Array.isArray(d.items) ? d.items : [];
    } catch {
      allItems = [];
    }
    if (detailId) return openDetail(detailId, false);
    if (activeDetailId && location.hash === `#freeassets/${activeDetailId}`) return openDetail(activeDetailId, false);
    closeDetail(false);
  };

  /* ── 3. Panel Owner #otab-freeassets ─────────────────────────── */
  const ownerTab = document.getElementById('otab-freeassets');
  if (ownerTab) {
    ownerTab.innerHTML = `
      <div class="card" style="margin-bottom:16px">
        <div class="l" id="ownFaFormTitle" style="margin-top:0">📦 Upload ASSET MXM Baru</div>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:10px">
          <div>
            <label class="l" for="ownFaName">Name Aset *</label>
            <input id="ownFaName" placeholder="Contoh: R15 Custom Dance Pack" maxlength="120" autocomplete="off">
          </div>
          <div>
            <label class="l" for="ownFaBy">By (Creator) *</label>
            <input id="ownFaBy" placeholder="Contoh: MXM Studio" maxlength="80" autocomplete="off">
          </div>
        </div>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:10px">
          <div>
            <label class="l" for="ownFaTier">Tipe Aset</label>
            <select id="ownFaTier">
              <option value="free">FREE (Gratis Download / Salin ID)</option>
              <option value="paid">PAID (Tombol BUY HERE → WA Admin)</option>
            </select>
          </div>
          <div id="ownFaPriceBox" class="hide">
            <label class="l" for="ownFaPrice">Harga (Opsional)</label>
            <input id="ownFaPrice" placeholder="Contoh: Rp 25.000" maxlength="50" autocomplete="off">
          </div>
        </div>
        <div id="ownFaMapBox" style="margin-top:10px">
          <label class="l" for="ownFaMapUrl">Link Preview (YouTube / TikTok / Map Roblox) — untuk tombol PRIVIEW DISINI</label>
          <input id="ownFaMapUrl" placeholder="Contoh: https://youtu.be/... atau https://tiktok.com/... atau https://www.roblox.com/games/..." maxlength="500" autocomplete="off">
        </div>
        <div style="margin-top:10px">
          <label class="l" for="ownFaAssetId">Asset ID Roblox (Opsional jika upload file)</label>
          <input id="ownFaAssetId" inputmode="numeric" placeholder="Contoh: 1234567890" autocomplete="off">
        </div>
        <div style="margin-top:10px">
          <label class="l" for="ownFaDesc">Deskripsi</label>
          <textarea id="ownFaDesc" rows="3" placeholder="Tulis penjelasan aset, cara pakai, dll..."></textarea>
        </div>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:12px">
          <label class="fa-drop" id="ownFaFileDrop">
            <b id="ownFaFileLbl">Drop / Pilih File (.rbxm / .rbxl)</b>
            <div class="mut" style="font-size:12px;margin-top:4px">Format: .rbxm, .rbxl, .rbxmx, .rbxlx</div>
            <input type="file" id="ownFaFile" accept=".rbxm,.rbxl,.rbxmx,.rbxlx,.zip,.obj,.glb" hidden>
          </label>
          <label class="fa-drop" id="ownFaPrevDrop">
            <b id="ownFaPrevLbl">Drop / Pilih Foto atau Video Preview</b>
            <div class="mut" style="font-size:12px;margin-top:4px">PNG, JPG, WEBP, GIF, MP4, WEBM</div>
            <input type="file" id="ownFaPrev" accept="image/*,video/*" hidden>
          </label>
        </div>
        <div style="margin-top:12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <button type="button" class="btn pri" id="ownFaSubmit">Upload ASSET MXM</button>
          <button type="button" class="btn hide" id="ownFaCancelEdit">Batal Edit</button>
          <span id="ownFaMsg" class="mut" style="font-size:13px"></span>
        </div>
      </div>

      <div class="card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">
          <div class="l" style="margin:0">Daftar ASSET MXM</div>
          <button type="button" class="btn sm" id="ownFaRefresh">Refresh</button>
        </div>
        <div id="ownFaList" style="display:flex;flex-direction:column;gap:8px"></div>
      </div>
    `;

    let droppedAssetFile = null;
    let droppedPrevFile = null;
    let editingId = null;

    function resetOwnerForm() {
      editingId = null;
      const titleEl = document.getElementById('ownFaFormTitle');
      if (titleEl) titleEl.textContent = '📦 Upload ASSET MXM Baru';
      const subBtn = document.getElementById('ownFaSubmit');
      if (subBtn) subBtn.textContent = 'Upload ASSET MXM';
      document.getElementById('ownFaCancelEdit')?.classList.add('hide');
      document.getElementById('ownFaName').value = '';
      document.getElementById('ownFaBy').value = '';
      document.getElementById('ownFaTier').value = 'free';
      document.getElementById('ownFaPriceBox')?.classList.add('hide');
      if (document.getElementById('ownFaPrice')) document.getElementById('ownFaPrice').value = '';
      if (document.getElementById('ownFaMapUrl')) document.getElementById('ownFaMapUrl').value = '';
      document.getElementById('ownFaAssetId').value = '';
      document.getElementById('ownFaDesc').value = '';
      droppedAssetFile = null;
      droppedPrevFile = null;
      document.getElementById('ownFaFile').value = '';
      document.getElementById('ownFaPrev').value = '';
      document.getElementById('ownFaFileLbl').textContent = 'Drop / Pilih File (.rbxm / .rbxl)';
      document.getElementById('ownFaPrevLbl').textContent = 'Drop / Pilih Foto atau Video Preview';
    }
    document.getElementById('ownFaCancelEdit')?.addEventListener('click', () => {
      resetOwnerForm();
      const msgEl = document.getElementById('ownFaMsg');
      if (msgEl) msgEl.textContent = '';
    });
    const wireDrop = (dropEl, inpEl, lblEl, onPick) => {
      inpEl?.addEventListener('change', () => {
        const f = inpEl.files?.[0] || null;
        onPick(f);
        if (lblEl && f) lblEl.textContent = `${f.name} (${fmtSize(f.size)})`;
      });
      dropEl?.addEventListener('dragover', (e) => { e.preventDefault(); dropEl.classList.add('drag'); });
      dropEl?.addEventListener('dragleave', () => dropEl.classList.remove('drag'));
      dropEl?.addEventListener('drop', (e) => {
        e.preventDefault();
        dropEl.classList.remove('drag');
        const f = e.dataTransfer?.files?.[0] || null;
        if (f) {
          onPick(f);
          if (lblEl) lblEl.textContent = `${f.name} (${fmtSize(f.size)})`;
        }
      });
    };
    wireDrop(document.getElementById('ownFaFileDrop'), document.getElementById('ownFaFile'), document.getElementById('ownFaFileLbl'), (f) => { droppedAssetFile = f; });
    wireDrop(document.getElementById('ownFaPrevDrop'), document.getElementById('ownFaPrev'), document.getElementById('ownFaPrevLbl'), (f) => { droppedPrevFile = f; });
    document.getElementById('ownFaTier')?.addEventListener('change', (e) => {
      const isPaid = e.target.value === 'paid';
      document.getElementById('ownFaPriceBox')?.classList.toggle('hide', !isPaid);
    });

    let ownerItems = [];
    window.loadOwnerFreeAssets = async function () {
      const listEl = document.getElementById('ownFaList');
      if (!listEl) return;
      listEl.innerHTML = `<div class="mut">Memuat daftar aset...</div>`;
      try {
        const res = await fetch('/api/free-assets?owner=1');
        const d = await res.json();
        const items = d.ok && Array.isArray(d.items) ? d.items : [];
        ownerItems = items;
        if (!items.length) {
          listEl.innerHTML = `<div class="mut">Belum ada aset diupload.</div>`;
          return;
        }
        listEl.innerHTML = items.map((it) => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid var(--bd);border-radius:12px;flex-wrap:wrap">
            <div style="min-width:0;flex:1">
              <div style="font-weight:700">${esc(it.name)} <span class="chip" style="font-size:10px">${it.tier === 'paid' ? `PAID${it.price ? ' · ' + esc(it.price) : ''}` : 'FREE'}</span></div>
              <div class="mut" style="font-size:12px">By ${esc(it.by)}${it.fileName ? ` · ${esc(it.fileName)}` : ''}${it.assetId ? ` · ID: ${esc(it.assetId)}` : ''} · ♥ ${it.likesCount} · 💬 ${it.commentsCount}</div>
            </div>
            <div style="display:flex;gap:6px">
              <button type="button" class="btn sm own-fa-edit" data-id="${esc(it.id)}">Edit</button>
              <button type="button" class="btn sm own-fa-del" data-id="${esc(it.id)}" style="background:rgba(239,68,68,.18);border-color:rgba(239,68,68,.5);color:#fca5a5">Hapus</button>
            </div>
          </div>
        `).join('');
        listEl.querySelectorAll('.own-fa-edit').forEach((btn) => {
          btn.addEventListener('click', () => {
            const it = ownerItems.find((x) => x.id === btn.dataset.id);
            if (!it) return;
            editingId = it.id;
            const titleEl = document.getElementById('ownFaFormTitle');
            if (titleEl) titleEl.textContent = `✏️ Edit ASSET MXM: ${it.name}`;
            const subBtn = document.getElementById('ownFaSubmit');
            if (subBtn) subBtn.textContent = 'Simpan Perubahan';
            document.getElementById('ownFaCancelEdit')?.classList.remove('hide');
            document.getElementById('ownFaName').value = it.name || '';
            document.getElementById('ownFaBy').value = it.by || '';
            document.getElementById('ownFaTier').value = it.tier === 'paid' ? 'paid' : 'free';
            document.getElementById('ownFaPriceBox')?.classList.toggle('hide', it.tier !== 'paid');
            if (document.getElementById('ownFaPrice')) document.getElementById('ownFaPrice').value = it.price || '';
            if (document.getElementById('ownFaMapUrl')) document.getElementById('ownFaMapUrl').value = it.mapUrl || '';
            document.getElementById('ownFaAssetId').value = it.assetId || '';
            document.getElementById('ownFaDesc').value = it.desc || '';
            droppedAssetFile = null;
            droppedPrevFile = null;
            document.getElementById('ownFaFileLbl').textContent = it.fileName ? `File saat ini: ${it.fileName} (pilih jika ingin ganti)` : 'Drop / Pilih File (.rbxm / .rbxl)';
            document.getElementById('ownFaPrevLbl').textContent = it.hasPreview ? `Preview saat ini: ${it.previewType} (pilih jika ingin ganti)` : 'Drop / Pilih Foto atau Video Preview';
            document.getElementById('ownFaMsg').textContent = 'Mode edit aktif. Ubah lalu klik Simpan Perubahan.';
            document.getElementById('ownFaFormTitle')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          });
        });
        listEl.querySelectorAll('.own-fa-del').forEach((btn) => {
          btn.addEventListener('click', async () => {
            if (!confirm('Hapus aset ini secara permanen?')) return;
            btn.disabled = true;
            try {
              const r = await fetch(`/api/free-assets/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
              const j = await r.json();
              if (!r.ok || !j.ok) {
                typeof toast === 'function' && toast(j.error || 'Gagal hapus aset');
                btn.disabled = false;
                return;
              }
              typeof toast === 'function' && toast('Aset dihapus');
              window.loadOwnerFreeAssets();
            } catch {
              btn.disabled = false;
            }
          });
        });
      } catch {
        listEl.innerHTML = `<div class="err">Gagal memuat daftar aset.</div>`;
      }
    };

    document.getElementById('ownFaRefresh')?.addEventListener('click', window.loadOwnerFreeAssets);
    document.getElementById('ownFaSubmit')?.addEventListener('click', async () => {
      const btn = document.getElementById('ownFaSubmit');
      const msgEl = document.getElementById('ownFaMsg');
      const name = (document.getElementById('ownFaName')?.value || '').trim();
      const by = (document.getElementById('ownFaBy')?.value || '').trim();
      const desc = (document.getElementById('ownFaDesc')?.value || '').trim();
      const tier = document.getElementById('ownFaTier')?.value || 'free';
      const price = (document.getElementById('ownFaPrice')?.value || '').trim();
      const mapUrl = (document.getElementById('ownFaMapUrl')?.value || '').trim();
      const assetId = (document.getElementById('ownFaAssetId')?.value || '').trim();
      if (!name) { msgEl.textContent = 'Name Aset wajib diisi.'; return; }
      if (!editingId && tier === 'free' && !droppedAssetFile && !assetId) { msgEl.textContent = 'Upload file (.rbxm/.rbxl) atau isi Asset ID.'; return; }
      const fd = new FormData();
      fd.append('name', name);
      fd.append('by', by || 'MXM Studio');
      fd.append('desc', desc);
      fd.append('tier', tier);
      fd.append('price', price);
      fd.append('mapUrl', mapUrl);
      fd.append('assetId', assetId);
      if (droppedAssetFile) fd.append('assetFile', droppedAssetFile);
      if (droppedPrevFile) fd.append('previewFile', droppedPrevFile);

      btn.disabled = true;
      msgEl.textContent = editingId ? 'Menyimpan perubahan...' : 'Mengupload aset...';
      try {
        const url = editingId ? `/api/free-assets/${encodeURIComponent(editingId)}` : '/api/free-assets';
        const res = await fetch(url, { method: editingId ? 'PUT' : 'POST', body: fd });
        const d = await res.json();
        if (!res.ok || !d.ok) {
          msgEl.textContent = d.error || 'Gagal menyimpan aset.';
          return;
        }
        msgEl.textContent = editingId ? 'Perubahan berhasil disimpan!' : 'Berhasil diupload!';
        resetOwnerForm();
        window.loadOwnerFreeAssets();
      } catch {
        msgEl.textContent = 'Error jaringan saat upload.';
      } finally {
        btn.disabled = false;
      }
    });
  }
})();
