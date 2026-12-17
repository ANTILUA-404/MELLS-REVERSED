/* Animasi skin "Ink & Volt" pakai Motion (motion.dev, sama mesinnya dengan framer-motion, versi tanpa React).
   Aman: hanya menganimasikan tampilan. Tidak mengubah isi, class, atau event milik app.js.
   Kalau Motion gagal dimuat / user pilih "kurangi animasi", file ini diam saja dan situs tampil normal. */
/* ── LAYOUT: breadcrumb, navbar tamu, ilustrasi hero, modal login ──
   Hanya MENAMBAH elemen hiasan/navigasi. Navigasi tetap lewat fungsi go() milik app.js,
   login tetap lewat /auth/discord. Kalau bagian ini error, situs tetap jalan seperti biasa. */
(function () {
  'use strict';
  try {
    var $ = function (id) { return document.getElementById(id); };
    var top = document.querySelector('header.top');
    var nav = $('nav');
    var ico = function (n) { return '<svg class="i" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };

    /* 1. breadcrumb: "MCHLERN STUDIO / <halaman aktif>" */
    if (top && nav) {
      var crumb = document.createElement('div');
      crumb.className = 'sk-crumb';
      crumb.setAttribute('aria-label', 'Lokasi halaman');
      crumb.innerHTML = '<span>MCHLERN STUDIO</span><i>/</i><b></b>';
      var sp = top.querySelector('.sp');
      top.insertBefore(crumb, sp || top.firstChild);
      var cb = crumb.querySelector('b');
      var paint = function () {
        var on = nav.querySelector('button[data-go].on span');
        cb.textContent = on ? on.textContent : 'Beranda';
      };
      paint();
      new MutationObserver(paint).observe($('sbList') || nav, { attributes: true, attributeFilter: ['class'], subtree: true });
    }

    /* 2. navbar tamu (desktop): link cepat */
    if (top && typeof window.go === 'function') {
      var links = document.createElement('nav');
      links.className = 'sk-links';
      links.setAttribute('aria-label', 'Navigasi tamu');
      var scrollTo = function (sel) { var el = document.querySelector(sel); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      [
        ['Beranda', function () { window.go('home'); }],
        ['Fitur', function () { window.go('home'); setTimeout(function () { scrollTo('#p-home .grid.qa'); }, 60); }],
        ['Cara Kerja', function () { window.go('home'); setTimeout(function () { scrollTo('#p-home .stp'); }, 60); }],
        ['ASSET MXM', function () { window.go('freeassets'); }],
        ['Paket VIP', function () { window.go('buy'); }]
      ].forEach(function (l) {
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = l[0]; b.onclick = l[1];
        links.append(b);
      });
      var sp2 = top.querySelector('.sp');
      if (sp2) sp2.before(links); else top.append(links);
    }

    /* 3. ilustrasi dashboard mini di hero (hiasan saja) */
    var hero = document.querySelector('#p-home .hero');
    if (hero) {
      var mock = document.createElement('div');
      mock.className = 'sk-mock';
      mock.setAttribute('aria-hidden', 'true');
      // Mockup dashboard MCHLERN (hiasan, bukan gambar): sidebar bergrup + kartu sambutan + pemakaian.
      var row = function (t, d, p) { return '<s><span class="t">' + t + '</span><span class="d">' + d + '</span><span class="p">' + p + '</span><em style="--w:' + p + '"></em></s>'; };
      mock.innerHTML =
        '<div class="bar"><i></i><i></i><i></i><span class="tt">MCHLERN STUDIO — Workspace</span></div>' +
        '<div class="bd">' +
          '<div class="sd"><span class="br"><span class="mk">M</span>MCHLERN<small>ASSET WORKSPACE</small></span>' +
            '<span class="gl">Workspace</span><u class="on">Beranda</u>' +
            '<span class="gl">Roblox Tools</span><u>Spoof Asset</u><u>Upload &amp; Audio</u><u>Grant Animasi</u>' +
            '<span class="gl">Asset</span><u>ASSET MXM</u><u>Decal to Mesh</u>' +
            '<span class="pl">VIP <b>AKTIF</b></span></div>' +
          '<div class="mn">' +
            '<span class="cr">Beranda <b>● Online</b></span>' +
            '<s class="w"><span class="ey">MCHLERN // BERANDA</span><span class="hi">Selamat datang kembali, Creator</span><span class="ds">Spoof, upload, dan grant asset Roblox dari satu workspace.</span><span class="bt"><i>Spoof sekarang →</i><i class="o">Paket VIP</i></span></s>' +
            '<span class="ut">Pemakaian hari ini<small>Reset tiap 24 jam</small></span>' +
            row('Spoof Asset', '12 dipakai · sisa jatah', '76%') +
            row('Upload Audio', '4 dipakai · batch', '92%') +
            row('Grant Animasi', '2 dipakai · ke game', '96%') +
            row('Decal to Mesh', '1 dipakai · 3D', '98%') +
          '</div>' +
        '</div>';
      hero.append(mock);

      // Kolom kiri ala landing: eyebrow bergaris, angka asli dari panel statistik, tombol tambahan, baris info.
      var heroT0 = document.getElementById('heroT');
      if (heroT0) {
        var ey = document.createElement('div');
        ey.className = 'sk-eyebrow';
        ey.innerHTML = '<i aria-hidden="true"></i>MCHLERN STUDIO · ROBLOX ASSET WORKSPACE';
        heroT0.before(ey);
      }
      var heroBtn0 = document.getElementById('heroBtn');
      var extra = document.createElement('div');
      extra.className = 'sk-hx';
      extra.innerHTML =
        '<div class="sk-hstat" aria-label="Statistik MCHLERN STUDIO"></div>' +
        '<div class="sk-hbtn"><button type="button" class="btn" data-sk="fitur">Lihat fitur</button><button type="button" class="btn" data-sk="vip">Paket VIP</button></div>' +
        '<p class="sk-hmeta">Web · tanpa install · login pakai Discord</p>' +
        '<div class="sk-hbadge"><span><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="m9 12 2 2 4-4"/></svg>Login aman lewat Discord</span>' +
        '<button type="button" class="lk" data-sk="mxm">Lihat ASSET MXM gratis →</button></div>';
      if (heroBtn0) heroBtn0.after(extra); else hero.append(extra);
      // angka statistik di atas tombol utama (urutan: deskripsi → angka → tombol)
      var hsEl = extra.querySelector('.sk-hstat');
      if (heroBtn0 && hsEl) { hsEl.classList.add('sk-hx-on'); heroBtn0.before(hsEl); }
      extra.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-sk]');
        if (!b || typeof window.go !== 'function') return;
        var k = b.getAttribute('data-sk');
        if (k === 'vip') window.go('buy');
        else if (k === 'mxm') window.go('freeassets');
        else { var g = document.querySelector('#p-home .grid.qa'); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      });
      // angka diambil dari panel statistik asli (ikut berubah waktu app.js selesai menghitung)
      var hs = hsEl;
      var hIco = { // jangan dinamai "ico": bentrok dengan fungsi ico() di atas (var di-hoist)
        eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
        vip: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20"/>',
        sw: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>'
      };
      // angka hero: sekali saja hitung naik dari 0 ke angka asli (format titik ribuan), selanjutnya langsung ganti
      var calmNum = !(window.Motion && window.Motion.animate) || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      var fmtNum = function (n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
      var setNum = function (el, text) {
        var n = Number(String(text).replace(/\./g, ''));
        if (el.__final === text) return;
        if (calmNum || el.__counted || !isFinite(n) || n <= 0 || !/^[\d.]+$/.test(String(text).trim())) {
          if (!el.__running) el.textContent = text;
          el.__final = text; return;
        }
        // tunggu app.js selesai menghitung panel statistik (angka berhenti berubah) baru mulai
        if (el.__pending !== text) { el.__pending = text; el.textContent = el.textContent || '0'; return; }
        el.__counted = true; el.__running = true; el.__final = text;
        window.Motion.animate(0, n, { duration: Math.min(1.8, 0.8 + String(Math.round(n)).length * 0.15), ease: [0.16, 1, 0.3, 1],
          onUpdate: function (v) { el.textContent = fmtNum(v); } })
          .finished.then(function () { el.__running = false; el.textContent = el.__final; }, function () { el.__running = false; el.textContent = el.__final; });
      };
      var pickStat = function () {
        var cs = document.querySelectorAll('#stats .stat-c');
        var want = [[0, 'eye', 'pengunjung'], [1, 'vip', 'member VIP'], [3, 'sw', 'spoof global']];
        var html = '';
        want.forEach(function (w) {
          var c = cs[w[0]], b = c && c.querySelector('b');
          if (!b) return;
          html += '<span><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + hIco[w[1]] + '</svg><b></b> ' + w[2] + '</span>';
        });
        if (hs.childElementCount !== want.length) hs.innerHTML = html;
        var spans = hs.querySelectorAll('span');
        want.forEach(function (w, i) { var c = cs[w[0]], b = c && c.querySelector('b'); if (b && spans[i]) setNum(spans[i].querySelector('b'), b.textContent); });
      };
      pickStat();
      setInterval(function () { if (document.body.classList.contains('out') && !document.hidden) pickStat(); }, 1500);
    }

    /* 4. modal login: dibuka dari tombol Sign in, tombol di dalamnya tetap ke /auth/discord */
    var modal = document.createElement('div');
    modal.className = 'sk-login'; modal.hidden = true;
    modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'skLoginT');
    modal.innerHTML =
      '<div class="box"><div class="hd"><span class="tag">AKSES STUDIO</span><h2 id="skLoginT">Masuk ke MCHLERN STUDIO</h2>' +
      '<p>Sign in sekali pakai Discord untuk membuka semua tools.</p>' +
      '<button class="x" type="button" aria-label="Tutup">' + ico('x') + '</button></div>' +
      '<div class="bd"><a class="btn pri dc" href="/auth/discord">' + ico('login') + 'Lanjut dengan Discord</a>' +
      '<ul><li>' + ico('repeat') + 'Spoof &amp; upload aset ke akun Roblox kamu</li><li>' + ico('clock') + 'Jatah gratis harian, VIP tanpa batas</li><li>' + ico('shield') + 'Tanpa password, login aman lewat Discord</li></ul>' +
      '<small>Dengan masuk, kamu setuju dengan aturan pemakaian MCHLERN STUDIO.</small></div></div>';
    document.body.append(modal);
    var lastFocus = null;
    var open = function (e) {
      if (!document.body.classList.contains('out')) return; // sudah login: biarkan link normal
      if (e) e.preventDefault();
      lastFocus = document.activeElement; modal.hidden = false;
      var M = window.Motion;
      if (M && M.animate && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        M.animate(modal, { opacity: [0, 1] }, { duration: 0.18 });
        M.animate(modal.querySelector('.box'), { opacity: [0, 1], y: [24, 0], scale: [0.96, 1] }, { type: 'spring', stiffness: 380, damping: 28 });
      }
      modal.querySelector('.dc').focus();
    };
    var close = function () { modal.hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus(); };
    modal.querySelector('.x').onclick = close;
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) close(); });
    ['signin', 'heroBtn'].forEach(function (id) { var a = $(id); if (a) a.addEventListener('click', open); });
  } catch (err) { if (window.console) console.warn('[skin] layout dilewati:', err); }
})();

(function () {
  'use strict';
  var M = window.Motion;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!M || !M.animate || reduce) return;
  var animate = M.animate, stagger = M.stagger, inView = M.inView;
  var root = document.documentElement;
  root.classList.add('sk-motion'); // matikan animasi CSS lama (lihat skin.css)

  var EASE = [0.22, 1, 0.36, 1];
  var SPRING = { type: 'spring', stiffness: 420, damping: 30 };

  // jaring pengaman: apa pun yang terjadi, elemen tidak boleh tertinggal transparan
  function reveal(els) { els.forEach(function (e) { e.style.opacity = ''; e.style.transform = ''; }); }

  function inViewport(el) {
    var r = el.getBoundingClientRect();
    return r.top < innerHeight && r.bottom > 0;
  }

  /* 1. Halaman masuk: anak-anak halaman muncul berurutan */
  function enterPage(page) {
    var kids = Array.prototype.filter.call(page.children, function (c) {
      return !c.classList.contains('hide') && c.offsetParent !== null;
    });
    var now = kids.filter(inViewport), later = kids.filter(function (k) { return !inViewport(k); });
    if (now.length) {
      animate(now, { opacity: [0, 1], y: [14, 0] }, { duration: 0.42, ease: EASE, delay: stagger(0.05) })
        .finished.then(function () { reveal(now); }, function () { reveal(now); });
    }
    // grid tile & statistik di layar: pop kecil berurutan
    var cells = page.querySelectorAll('.grid > .tile, .stats > .stat-c');
    var vis = Array.prototype.filter.call(cells, inViewport);
    if (vis.length) {
      animate(vis, { opacity: [0, 1], scale: [0.94, 1] }, { delay: stagger(0.035, { startDelay: 0.08 }), type: 'spring', stiffness: 380, damping: 26 })
        .finished.then(function () { reveal(vis); }, function () { reveal(vis); });
    }
    // kartu grid di bawah layar: satu grid muncul berurutan (kartu demi kartu) saat di-scroll
    var groups = new Map();
    Array.prototype.forEach.call(cells, function (c) {
      if (inViewport(c) || c.__skSeen) return;
      c.__skSeen = true;
      var g = c.parentElement; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(c);
    });
    groups.forEach(function (list, g) {
      list.forEach(function (c) { c.style.opacity = '0'; });
      inView(g, function () {
        animate(list, { opacity: [0, 1], y: [22, 0], scale: [0.96, 1] }, { delay: stagger(0.06), type: 'spring', stiffness: 300, damping: 24 })
          .finished.then(function () { reveal(list); }, function () { reveal(list); });
      }, { amount: 0.12 });
    });
    // sisanya (bukan kartu grid): muncul saat di-scroll
    later.forEach(function (el) {
      if (el.__skSeen) return;
      el.__skSeen = true;
      inView(el, function () {
        animate(el, { opacity: [0, 1], y: [18, 0] }, { duration: 0.45, ease: EASE })
          .finished.then(function () { reveal([el]); }, function () { reveal([el]); });
      }, { amount: 0.15 });
    });
  }

  var pages = document.querySelectorAll('main > .page, .page');
  var seen = new WeakSet();
  var mo = new MutationObserver(function (list) {
    list.forEach(function (m) {
      var p = m.target;
      if (p.classList.contains('page') && !p.classList.contains('hide')) {
        // hanya saat halaman baru saja dibuka (sebelumnya tersembunyi)
        if (m.oldValue && /\bhide\b/.test(m.oldValue)) {
          Array.prototype.forEach.call(p.querySelectorAll('*'), function (e) { e.__skSeen = false; });
          enterPage(p);
        }
      }
    });
  });
  Array.prototype.forEach.call(pages, function (p) {
    if (seen.has(p)) return; seen.add(p);
    mo.observe(p, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  });

  /* halaman pertama setelah loader hilang */
  function firstPage() {
    var p = document.querySelector('.page:not(.hide)');
    if (p) enterPage(p);
    heroIn();
  }
  var ld = document.getElementById('ld');
  if (ld && getComputedStyle(ld).display !== 'none') {
    var t0 = Date.now();
    (function wait() {
      var gone = !document.body.contains(ld) || getComputedStyle(ld).display === 'none' || getComputedStyle(ld).opacity === '0' || ld.classList.contains('hide') || ld.classList.contains('out');
      if (gone || Date.now() - t0 > 6000) firstPage(); else setTimeout(wait, 120);
    })();
  } else setTimeout(firstPage, 0); // tunggu sisa file ini selesai dibaca dulu

  /* 2. Angka statistik: app.js sudah punya animasi hitung sendiri (countTo), jadi tidak diganggu. */

  /* 3. Judul hero: kata per kata muncul dari bawah + blur */
  var heroT = document.getElementById('heroT');
  function splitHero() {
    if (!heroT || heroT.querySelector('.sk-w')) return;
    var txt = heroT.textContent.trim();
    if (!txt) return;
    heroT.setAttribute('aria-label', txt);
    heroT.innerHTML = '';
    txt.split(/\s+/).forEach(function (w, i, a) {
      var s = document.createElement('span');
      s.className = 'sk-w'; s.setAttribute('aria-hidden', 'true'); s.textContent = w;
      heroT.append(s); if (i < a.length - 1) heroT.append(' ');
    });
    animate(heroT.querySelectorAll('.sk-w'), { opacity: [0, 1], y: ['0.5em', 0], filter: ['blur(8px)', 'blur(0px)'] },
      { duration: 0.6, ease: EASE, delay: stagger(0.07, { startDelay: 0.15 }) });
  }
  if (heroT) {
    // app.js bisa mengganti teks judul (mis. setelah login) -> pecah ulang
    new MutationObserver(function () { if (!heroT.querySelector('.sk-w')) splitHero(); }).observe(heroT, { childList: true });
  }

  /* 4. Ilustrasi dashboard di hero: mengambang + menu aktif berpindah */
  function liveMock() {
    var mock = document.querySelector('.sk-mock');
    if (!mock || mock.__live) return; mock.__live = true;
    animate(mock, { opacity: [0, 1], y: [30, 0], rotate: [-2, 0] }, { type: 'spring', stiffness: 160, damping: 18, delay: 0.35 });
    animate(mock, { y: [0, -8, 0] }, { duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 1.4 });
    var items = mock.querySelectorAll('.sd u'), cards = mock.querySelectorAll('.mn s:not(.l)'), k = 0;
    setInterval(function () {
      if (document.hidden || !mock.offsetParent) return;
      items.forEach(function (u) { u.classList.remove('on'); });
      k = (k + 1) % items.length; items[k].classList.add('on');
      animate(items[k], { x: [-6, 0] }, SPRING);
      animate(cards, { opacity: [0.35, 1], y: [6, 0] }, { duration: 0.4, delay: stagger(0.05), ease: EASE });
    }, 2200);
  }

  /* 5. Lingkaran aksen di hero: bernapas pelan */
  var heroCard = document.querySelector('#p-home .hero');
  if (heroCard) {
    var orb = document.createElement('span');
    orb.className = 'sk-orb'; orb.setAttribute('aria-hidden', 'true');
    heroCard.append(orb);
    animate(orb, { scale: [1, 1.12, 1], rotate: [0, 90, 0] }, { duration: 7, repeat: Infinity, ease: 'easeInOut' });
  }

  /* 6. Ikon di kartu fitur: pegas saat disentuh/hover */
  if (M.hover) {
    M.hover('.tile, .stat-c', function (el) {
      var ic = el.querySelector('.ti, .si');
      if (!ic) return;
      animate(ic, { scale: 1.15, rotate: -8 }, SPRING);
      return function () { animate(ic, { scale: 1, rotate: 0 }, SPRING); };
    });
  }

  /* 7. Penanda judul bagian: berputar masuk saat terlihat */
  document.querySelectorAll('.sec-h h2').forEach(function (h) {
    inView(h, function () { animate(h, { x: [-12, 0], opacity: [0, 1] }, { duration: 0.5, ease: EASE }); }, { amount: 0.8 });
  });

  /* 8. Latar kisi bergeser pelan mengikuti scroll (parallax ringan) */
  if (M.scroll) {
    M.scroll(function (p) { root.style.setProperty('--sk-gy', (p * -120).toFixed(1) + 'px'); });
  }

  // jalankan bagian hero setelah loader selesai
  function heroIn() { splitHero(); liveMock(); }

  /* 3. Menu akun: muncul pakai pegas (toast sengaja tidak, posisinya pakai transform CSS) */
  function onShow(id, cls, wantOn, keyframes) {
    var el = document.getElementById(id);
    if (!el) return;
    new MutationObserver(function (list) {
      var m = list[list.length - 1];
      var wasOn = wantOn ? /\bon\b/.test(m.oldValue || '') : !/\bhide\b/.test(m.oldValue || '');
      var isOn = wantOn ? el.classList.contains(cls) : !el.classList.contains(cls);
      if (isOn && !wasOn) animate(el, keyframes, SPRING);
    }).observe(el, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  }
  onShow('menu', 'hide', false, { opacity: [0, 1], y: [-8, 0], scale: [0.97, 1] });
})();

/* ── PERFORMA REALTIME: FPS, waktu frame, ping, RAM tab, jaringan, + CPU/RAM server kalau ada /api/perf ──
   Ringan: hitung FPS pakai requestAnimationFrame, UI diperbarui 1x/detik, ping berhenti saat tab disembunyikan. */
(function () {
  'use strict';
  try {
    var KEY = 'skPerfOpen';
    var box = document.createElement('div');
    box.className = 'sk-perf';
    box.innerHTML =
      '<button class="sk-pf-pill" type="button" aria-expanded="false" aria-controls="skPerfPanel" aria-label="Buka panel performa">' +
        '<i class="dot"></i><b data-k="fps">--</b><span>FPS</span><em></em><b data-k="ping">--</b><span>ms</span></button>' +
      '<div class="sk-pf-panel" id="skPerfPanel" role="region" aria-label="Performa realtime" hidden>' +
        '<div class="hd"><i class="dot"></i><b>Performa realtime</b><span class="live">LIVE</span>' +
          '<button class="x" type="button" aria-label="Tutup panel performa"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button></div>' +
        '<div class="grid">' +
          '<div class="m" data-m="fps"><small>FPS</small><b>--</b><canvas width="160" height="34" aria-hidden="true"></canvas></div>' +
          '<div class="m" data-m="ping"><small>Ping server</small><b>--</b><canvas width="160" height="34" aria-hidden="true"></canvas></div>' +
          '<div class="m" data-m="cpu"><small>CPU server</small><b>--</b><canvas width="160" height="34" aria-hidden="true"></canvas></div>' +
          '<div class="m" data-m="ram"><small>RAM</small><b>--</b><canvas width="160" height="34" aria-hidden="true"></canvas></div>' +
        '</div>' +
        '<dl class="info"><div><dt>Waktu frame</dt><dd data-i="ft">--</dd></div><div><dt>Frame macet</dt><dd data-i="jank">0</dd></div>' +
        '<div><dt>Jaringan</dt><dd data-i="net">--</dd></div><div><dt>Core CPU</dt><dd data-i="core">--</dd></div>' +
        '<div><dt>Uptime server</dt><dd data-i="up">--</dd></div><div><dt>Sesi ini</dt><dd data-i="ses">0 dtk</dd></div></dl>' +
      '</div>';
    document.body.append(box);

    var pill = box.querySelector('.sk-pf-pill'), panel = box.querySelector('.sk-pf-panel');
    var q = function (s) { return box.querySelector(s); };
    var M = window.Motion, calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function setOpen(on) {
      panel.hidden = !on; pill.setAttribute('aria-expanded', String(on));
      box.classList.toggle('open', on);
      try { sessionStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {}
      if (on && M && M.animate && !calm) M.animate(panel, { opacity: [0, 1], y: [12, 0], scale: [0.96, 1] }, { type: 'spring', stiffness: 420, damping: 30 });
      if (on) { draw(); pingNow(); }
    }
    pill.onclick = function () { setOpen(panel.hidden); };
    q('.x').onclick = function () { setOpen(false); pill.focus(); };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) setOpen(false); });

    /* riwayat 60 titik per metrik untuk grafik garis */
    var H = { fps: [], ping: [], cpu: [], ram: [] };
    var push = function (k, v) { H[k].push(v); if (H[k].length > 60) H[k].shift(); };
    var lvl = function (k, v) {
      if (v == null || isNaN(v)) return '';
      if (k === 'fps') return v >= 50 ? 'ok' : v >= 30 ? 'warn' : 'bad';
      if (k === 'ping') return v <= 150 ? 'ok' : v <= 400 ? 'warn' : 'bad';
      if (k === 'cpu') return v <= 60 ? 'ok' : v <= 85 ? 'warn' : 'bad';
      return 'ok';
    };
    function spark(c, arr, max, cls) {
      var x = c.getContext('2d'), w = c.width, h = c.height;
      x.clearRect(0, 0, w, h);
      if (arr.length < 2) return;
      var css = getComputedStyle(box), col = css.getPropertyValue(cls === 'bad' ? '--pf-bad' : cls === 'warn' ? '--pf-warn' : '--pf-ok').trim() || '#b8f236';
      var m = Math.max(max || 0, Math.max.apply(null, arr)) || 1, step = w / 59;
      x.beginPath();
      arr.forEach(function (v, i) { var px = w - (arr.length - 1 - i) * step, py = h - 2 - (v / m) * (h - 4); i ? x.lineTo(px, py) : x.moveTo(px, py); });
      x.lineWidth = 2; x.strokeStyle = col; x.lineJoin = 'round'; x.stroke();
      x.lineTo(w, h); x.lineTo(w - (arr.length - 1) * step, h); x.closePath();
      x.globalAlpha = 0.18; x.fillStyle = col; x.fill(); x.globalAlpha = 1;
    }
    function setM(k, txt, v, max) {
      var m = q('[data-m="' + k + '"]'); if (!m) return;
      m.querySelector('b').textContent = txt;
      var c = lvl(k, v); m.dataset.lvl = c;
      if (!panel.hidden) spark(m.querySelector('canvas'), H[k], max, c);
    }
    var info = function (k, t) { var d = q('[data-i="' + k + '"]'); if (d) d.textContent = t; };

    /* FPS + waktu frame */
    var frames = 0, last = performance.now(), worst = 0, jank = 0, fps = 0, ft = 0, sum = 0;
    function loop(t) {
      var d = t - last; last = t; frames++; sum += d;
      if (d > worst) worst = d;
      if (d > 50 && !document.hidden) jank++;
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(function (t) { last = t; requestAnimationFrame(loop); });

    /* ping ke server: file kecil, tanpa cache */
    var ping = null, pinging = false;
    function pingNow() {
      if (pinging || document.hidden) return; pinging = true;
      var t0 = performance.now();
      fetch('/static/favicon.png?pf=' + Date.now(), { method: 'HEAD', cache: 'no-store' })
        .then(function () { ping = Math.round(performance.now() - t0); }, function () { ping = null; })
        .then(function () { pinging = false; push('ping', ping || 0); });
    }

    /* CPU/RAM server: hanya kalau backend menyediakan /api/perf (JSON: cpu, ram_mb, ram_total_mb, uptime_s) */
    var srv = { ok: null };
    function pollServer() {
      if (srv.ok === false || document.hidden) return;
      fetch('/api/perf', { cache: 'no-store', headers: { 'Accept': 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
        .then(function (d) {
          if (!d || typeof d.cpu !== 'number') { srv.ok = false; return; }
          srv = { ok: true, cpu: d.cpu, ram: d.ram_mb, ramT: d.ram_total_mb, up: d.uptime_s };
          push('cpu', d.cpu);
        }, function () { srv.ok = false; });
    }

    var t0 = Date.now(), tick = 0;
    var fmtUp = function (s) { s = Math.floor(s); var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? d + 'h ' + h + 'j' : h ? h + 'j ' + m + 'm' : m + 'm ' + (s % 60) + 'd'; };
    setInterval(function () {
      if (document.hidden) { frames = 0; sum = 0; worst = 0; return; }
      fps = frames; ft = frames ? sum / frames : 0; frames = 0; sum = 0;
      push('fps', fps);
      tick++;
      if (tick % (panel.hidden ? 10 : 3) === 1) pingNow();
      if (tick % 5 === 1) pollServer();

      /* RAM: dari server kalau ada, kalau tidak pakai memori JS tab ini (Chrome) */
      var ramTxt = '--', ramV = null;
      if (srv.ok && srv.ram != null) { ramV = srv.ram; ramTxt = Math.round(srv.ram) + (srv.ramT ? ' / ' + Math.round(srv.ramT) : '') + ' MB'; q('[data-m="ram"] small').textContent = 'RAM server'; }
      else if (performance.memory) { ramV = performance.memory.usedJSHeapSize / 1048576; ramTxt = ramV.toFixed(0) + ' MB'; q('[data-m="ram"] small').textContent = 'RAM tab ini'; }
      if (ramV != null) push('ram', ramV);

      pill.querySelector('[data-k="fps"]').textContent = fps;
      pill.querySelector('[data-k="ping"]').textContent = ping == null ? '--' : ping;
      pill.dataset.lvl = lvl('fps', fps);
      setM('fps', String(fps), fps, 60);
      setM('ping', ping == null ? '--' : ping + ' ms', ping, 200);
      setM('cpu', srv.ok ? Math.round(srv.cpu) + '%' : (srv.ok === false ? 'n/a' : '--'), srv.ok ? srv.cpu : null, 100);
      setM('ram', ramTxt, ramV, 0);
      info('ft', ft.toFixed(1) + ' ms (terlama ' + Math.round(worst) + ' ms)'); worst = 0;
      info('jank', String(jank));
      var c = navigator.connection;
      info('net', c ? (c.effectiveType || '').toUpperCase() + (c.downlink ? ' · ' + c.downlink + ' Mbps' : '') : 'n/a');
      info('core', navigator.hardwareConcurrency ? navigator.hardwareConcurrency + ' core' : 'n/a');
      info('up', srv.ok && srv.up ? fmtUp(srv.up) : 'n/a');
      info('ses', fmtUp((Date.now() - t0) / 1000));
      if (srv.ok === false) q('[data-m="cpu"]').title = 'Server belum menyediakan /api/perf';
    }, 1000);
    function draw() { ['fps', 'ping', 'cpu', 'ram'].forEach(function (k) { var m = q('[data-m="' + k + '"]'); spark(m.querySelector('canvas'), H[k], k === 'fps' ? 60 : k === 'cpu' ? 100 : k === 'ping' ? 200 : 0, m.dataset.lvl); }); }

    try { if (sessionStorage.getItem(KEY) === '1') setOpen(true); } catch (e) {}
  } catch (err) { if (window.console) console.warn('[skin] panel performa dilewati:', err); }
})();

/* ── 5. Gerbang verifikasi: setelah login Discord, wajib gabung server Discord + ikuti 2 saluran WhatsApp ──
   Status asli dari server (/api/me -> gate). Discord dicek beneran di server waktu login;
   saluran WhatsApp ditandai selesai waktu user balik ke web setelah membuka salurannya. */
(function () {
  'use strict';
  try {
    var M = window.Motion;
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var CK_KEY = 'skGateCheck';
    var I = {
      dc: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.6 5.3A17 17 0 0 0 15.4 4l-.5 1.1a15.8 15.8 0 0 0-5.8 0L8.6 4a17 17 0 0 0-4.2 1.3C1.7 9.3 1 13.2 1.3 17a17 17 0 0 0 5.2 2.6l1.1-1.8a11 11 0 0 1-1.7-.8l.4-.3a12.2 12.2 0 0 0 11.4 0l.4.3c-.5.3-1.1.6-1.7.8l1.1 1.8a17 17 0 0 0 5.2-2.6c.4-4.4-.7-8.3-3.1-11.7ZM8.7 14.7c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1Zm6.6 0c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1Z"/></svg>',
      wa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>',
      ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5 10 17l9-10"/></svg>',
      ext: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>'
    };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var safeUrl = function (u) { return /^https:\/\/(discord\.gg|discord\.com|whatsapp\.com|chat\.whatsapp\.com)\//.test(u || '') ? u : ''; };

    // Tanda "barusan cek Discord" cuma berlaku untuk satu kali muat halaman.
    var justChecked = false;
    try { justChecked = sessionStorage.getItem(CK_KEY) === '1'; sessionStorage.removeItem(CK_KEY); } catch (e) {}

    fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (me) { if (me && me.logged_in && me.gate && me.gate.ok === false) build(me); })
      .catch(function () {});

    function build(me) {
      var g = me.gate, root = document.createElement('div');
      root.className = 'sk-gate';
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      root.setAttribute('aria-labelledby', 'skGateT');
      var name = me.name || me.username || 'kamu';
      var av = me.avatar ? ' style="background-image:url(\'' + esc(me.avatar) + '\')"' : '';
      root.innerHTML =
        '<div class="sk-gate-card">' +
          '<div class="sk-gate-top"><div class="sk-gate-av"' + av + '>' + (me.avatar ? '' : esc(name.charAt(0).toUpperCase())) + '</div>' +
          '<div class="sk-gate-hi">Login berhasil<b>' + esc(name) + '</b></div></div>' +
          '<h2 id="skGateT">Satu langkah lagi sebelum masuk</h2>' +
          '<p class="sk-gate-sub">Gabung server Discord dan ikuti saluran WhatsApp MCHLERN biar dapet info update, asset baru, dan promo VIP.</p>' +
          '<div class="sk-gate-bar" aria-hidden="true"><i></i></div>' +
          '<ol class="sk-gate-steps"></ol>' +
          '<p class="sk-gate-note" role="status" aria-live="polite"></p>' +
          '<div class="sk-gate-foot"><span>MCHLERN STUDIO</span><button type="button" data-out>Ganti akun / keluar</button></div>' +
        '</div>';
      document.body.appendChild(root);
      document.body.classList.add('sk-gated');
      var list = root.querySelector('.sk-gate-steps'), note = root.querySelector('.sk-gate-note');
      var card = root.querySelector('.sk-gate-card');

      // langkah 1: Discord (dicek beneran lewat login ulang)
      var inv = safeUrl(g.discord && g.discord.invite);
      var dc = li('dc', I.dc, 'Gabung server Discord', inv ? 'Masuk server, terus tekan "Cek" buat verifikasi otomatis.' : 'Gabung server Discord MCHLERN, terus tekan "Cek".',
        (inv ? '<a class="gbtn pri" href="' + esc(inv) + '" target="_blank" rel="noopener" data-join>' + I.ext + ' Gabung server</a>' : '') +
        '<button type="button" class="gbtn' + (inv ? '' : ' pri') + '" data-check>Sudah gabung, cek</button>');
      // langkah 2 & 3: saluran WhatsApp
      var waEls = (g.wa || []).map(function (c) {
        var u = safeUrl(c.url);
        return li('wa:' + c.id, I.wa, 'Ikuti saluran ' + esc(c.name), 'Buka saluran, tekan "Ikuti", lalu balik lagi ke sini.',
          '<a class="gbtn pri" href="' + esc(u) + '" target="_blank" rel="noopener" data-wa="' + esc(c.id) + '">' + I.ext + ' Buka saluran WhatsApp</a>');
      });

      // Hasil cek Discord sebelumnya (balik dari login ulang)
      if (justChecked && !(g.discord && g.discord.done)) say('Akun kamu belum kebaca jadi member server. Pastikan udah gabung pakai akun Discord yang sama, lalu cek lagi.', true);

      paint(g);

      root.addEventListener('click', function (ev) {
        var t = ev.target.closest('[data-check],[data-wa],[data-out],[data-join]');
        if (!t) return;
        if (t.hasAttribute('data-check')) {
          t.setAttribute('aria-busy', 'true');
          t.textContent = 'Mengecek…';
          try { sessionStorage.setItem(CK_KEY, '1'); } catch (e) {}
          location.href = '/auth/discord';
        } else if (t.hasAttribute('data-wa')) {
          waOpened(t.getAttribute('data-wa'), t);
        } else if (t.hasAttribute('data-out')) {
          fetch('/api/logout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' }, body: '{}' })
            .catch(function () {}).then(function () { location.href = '/'; });
        }
      });

      // WhatsApp: tandai selesai setelah user membuka saluran.
      // Di HP, pindah ke aplikasi WhatsApp sering bikin browser memuat ulang halaman ini, jadi "sedang menunggu"
      // disimpan di localStorage (bukan cuma di memori) dan dikirim juga langsung tanpa menunggu user balik.
      var WA_KEY = 'skGateWaPending';
      var readPend = function () { try { return JSON.parse(localStorage.getItem(WA_KEY) || '[]').filter(function (x) { return x && x.id && Date.now() - x.t < 3600e3; }); } catch (e) { return []; } };
      var writePend = function (list) { try { if (list.length) localStorage.setItem(WA_KEY, JSON.stringify(list)); else localStorage.removeItem(WA_KEY); } catch (e) {} };
      var btnOf = function (id) { return root.querySelector('[data-wa="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]'); };
      function waOpened(id, btn) {
        var list = readPend().filter(function (x) { return x.id !== id; });
        list.push({ id: id, t: Date.now() });
        writePend(list);
        btn.setAttribute('aria-busy', 'true');
        btn.innerHTML = 'Menunggu kamu balik…';
        // kirim juga tanpa menunggu balik (keepalive: tetap terkirim walau tab ditinggal ke WhatsApp)
        setTimeout(function () { commit(id, true); }, 2500);
      }
      function back() {
        if (document.visibilityState !== 'visible') return;
        readPend().forEach(function (x) { if (Date.now() - x.t > 1200) commit(x.id); });
      }
      document.addEventListener('visibilitychange', back);
      window.addEventListener('focus', back);
      window.addEventListener('pageshow', back);
      var sending = {};
      function commit(id, quiet) {
        if (sending[id]) return;
        sending[id] = true;
        fetch('/api/gate/wa', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' }, body: JSON.stringify({ id: id }) })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (!d || !d.gate) throw 0;
            writePend(readPend().filter(function (x) { return x.id !== id; }));
            say(''); paint(d.gate);
          })
          .catch(function () {
            if (quiet) return; // dicoba lagi waktu user balik
            var b = btnOf(id);
            if (b) { b.removeAttribute('aria-busy'); b.innerHTML = I.ext + ' Buka saluran WhatsApp'; }
            say('Gagal nyimpen, cek koneksi lalu buka salurannya lagi.', true);
          })
          .then(function () { sending[id] = false; });
      }
      // halaman dimuat ulang setelah balik dari WhatsApp: selesaikan yang masih tertunda
      setTimeout(back, 400);

      function li(key, icon, title, desc, acts) {
        var el = document.createElement('li');
        el.className = 'sk-gate-step';
        el.dataset.key = key;
        el.innerHTML = '<span class="ico">' + icon + '</span><span class="t">' + title + '</span><span class="d">' + desc + '</span><div class="acts">' + acts + '</div>';
        list.appendChild(el);
        el._ico = icon;
        return el;
      }
      function setDone(el, done) {
        var was = el.classList.contains('done');
        el.classList.toggle('done', !!done);
        el.querySelector('.ico').innerHTML = done ? I.ok : el._ico;
        if (done && !was && M && !reduce) M.animate(el.querySelector('.ico'), { scale: [0.6, 1.12, 1], rotate: [-12, 0] }, { duration: 0.45 });
      }
      function paint(st) {
        setDone(dc, st.discord && st.discord.done);
        (st.wa || []).forEach(function (c, i) { if (waEls[i]) setDone(waEls[i], c.done); });
        var all = 1 + (st.wa || []).length;
        var n = (st.discord && st.discord.done ? 1 : 0) + (st.wa || []).filter(function (c) { return c.done; }).length;
        root.querySelector('.sk-gate-bar i').style.width = Math.round(n / all * 100) + '%';
        if (st.ok) finish();
      }
      function say(t, err) { note.textContent = t; note.classList.toggle('err', !!err); }
      function finish() {
        card.querySelector('.sk-gate-steps').insertAdjacentHTML('afterend', '<div class="sk-gate-ok"><div class="big">' + I.ok.replace('<svg ', '<svg width="34" height="34" ') + '</div><b style="font:700 18px var(--f-d)">Verifikasi selesai</b><div class="sk-gate-hi" style="margin-top:4px">Masuk ke workspace…</div></div>');
        var done = function () { location.reload(); };
        if (M && !reduce) {
          M.animate(card.querySelector('.sk-gate-ok .big'), { scale: [0.4, 1.1, 1], rotate: [-20, 0] }, { duration: 0.55 });
          setTimeout(function () { M.animate(root, { opacity: [1, 0] }, { duration: 0.35 }).then(done); }, 1100);
        } else setTimeout(done, 900);
      }

      // Animasi masuk
      if (M && !reduce) {
        M.animate(card, { opacity: [0, 1], y: [28, 0], scale: [0.97, 1] }, { type: 'spring', stiffness: 260, damping: 24 });
        M.animate(root.querySelectorAll('.sk-gate-step'), { opacity: [0, 1], x: [-14, 0] }, { delay: M.stagger(0.08, { startDelay: 0.18 }), duration: 0.35 });
      }
      var first = root.querySelector('.sk-gate-step:not(.done) .gbtn');
      if (first) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) {} }, 60);
    }
  } catch (err) { if (window.console) console.warn('[skin] gerbang verifikasi dilewati:', err); }
})();

/* ── 6. Dashboard workspace: grup menu + kartu paket di bawah menu ──
   Cuma menambah label & kartu; tombol menu asli, pencarian menu, dan datanya tidak diubah. */
(function () {
  'use strict';
  try {
    var list = document.getElementById('sbList');
    if (list) {
      var lbls = list.querySelectorAll(':scope > .dr-lbl');
      if (lbls[0]) lbls[0].textContent = 'Workspace';
      if (lbls[1]) lbls[1].textContent = 'Akun & Paket';
      var addLbl = function (before, text) {
        var b = list.querySelector(':scope > button[data-go="' + before + '"]');
        if (!b) return;
        var l = document.createElement('div');
        l.className = 'dr-lbl';
        l.textContent = text;
        list.insertBefore(l, b);
      };
      addLbl('spoof', 'Roblox Tools');
      addLbl('freeassets', 'Asset & Konversi');
    }

    var acc = document.getElementById('navAcc');
    if (!acc) return;
    var card = document.createElement('button');
    card.type = 'button';
    card.className = 'sk-plan';
    card.hidden = true;
    card.innerHTML = '<span class="r1"><b></b><span class="tag"></span></span><span class="bar"><i></i></span><span class="r2"><span class="a"></span><span class="b"></span></span>';
    acc.parentNode.insertBefore(card, acc);
    var plan = 'free';
    card.addEventListener('click', function () { if (typeof window.go === 'function') window.go(plan === 'free' ? 'buy' : 'vip'); });

    var last = '';
    function paint() {
      var me = null;
      try { me = typeof ME !== 'undefined' ? ME : null; } catch (e) {}
      if (!me || !me.logged_in) { card.hidden = true; return; }
      var owner = !!me.owner, vip = !owner && (me.vip || me.role === 'vip');
      plan = owner ? 'owner' : vip ? 'vip' : 'free';
      var lim = Number(me.limit), used = Number(me.used);
      var hasLim = isFinite(lim) && lim > 0 && isFinite(used);
      var pct = owner ? 100 : hasLim ? Math.min(100, Math.round(used / lim * 100)) : 0;
      var name = owner ? 'Owner' : vip ? 'Paket VIP' : 'Free';
      var tag = owner ? 'Owner' : vip ? 'VIP' : 'Free';
      var a = owner ? 'Tanpa batas' : hasLim ? used + '/' + lim + ' hari ini' : 'Jatah harian';
      var b = owner ? '∞' : vip && me.vip_days != null ? 'sisa ' + me.vip_days + ' hr' : vip ? 'Aktif' : 'Upgrade →';
      var key = [name, tag, pct, a, b].join('|');
      card.hidden = false;
      if (key === last) return;
      last = key;
      card.querySelector('.r1 b').textContent = name;
      var t = card.querySelector('.tag');
      t.textContent = tag;
      t.classList.toggle('free', plan === 'free');
      card.querySelector('.bar i').style.width = pct + '%';
      card.querySelector('.r2 .a').innerHTML = '<span class="dot" aria-hidden="true"></span>';
      card.querySelector('.r2 .a').appendChild(document.createTextNode(a));
      card.querySelector('.r2 .b').textContent = b;
      card.setAttribute('aria-label', name + ', ' + a + '. Buka halaman ' + (plan === 'free' ? 'beli VIP' : 'VIP'));
    }
    paint();
    setInterval(paint, 2000);
  } catch (err) { if (window.console) console.warn('[skin] dashboard workspace dilewati:', err); }
})();

/* ── 7. Chat global: tombol di bar atas + menu "Chat Global", panel samping (HP: layar penuh) ──
   Data dari /api/chat (chat_routes.js). Isi pesan selalu dipasang sebagai teks, bukan HTML. */
(function () {
  'use strict';
  try {
    var M = window.Motion;
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var top = document.querySelector('.top'), tg = document.getElementById('tg');
    if (!top) return;
    var IC = {
      chat: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14.5h4"/></svg>',
      x: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
      send: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg>',
      del: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>'
    };

    // tombol di bar atas
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ib sk-chat-btn';
    btn.hidden = true;
    btn.setAttribute('aria-label', 'Buka chat global');
    btn.innerHTML = IC.chat + '<span class="bdg" hidden>0</span>';
    if (tg) tg.before(btn); else top.append(btn);

    // menu samping (grup Workspace, di bawah Beranda)
    var navBtn = null, home = document.querySelector('#sbList button[data-go="home"]');
    if (home) {
      navBtn = document.createElement('button');
      navBtn.type = 'button';
      navBtn.setAttribute('data-go', 'chat');
      navBtn.className = 'sk-chat-nav';
      navBtn.hidden = true;
      navBtn.innerHTML = IC.chat.replace('class="', 'class="i ') .replace('<svg ', '<svg class="i" ') + '<span>Chat Global</span><b class="bdg" hidden>0</b>';
      home.after(navBtn);
      navBtn.onclick = function (e) { e.preventDefault(); e.stopImmediatePropagation(); openChat(); };
    }

    // panel
    var box = document.createElement('aside');
    box.className = 'sk-chat';
    box.hidden = true;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-labelledby', 'skChatT');
    box.innerHTML =
      '<header><div><b id="skChatT">Chat Global</b><small><i aria-hidden="true"></i><span class="on">0</span> lagi buka chat</small></div>' +
      '<button type="button" class="x" aria-label="Tutup chat">' + IC.x + '</button></header>' +
      '<div class="list" role="log" aria-live="polite" aria-label="Pesan chat global"><p class="empty">Belum ada pesan. Sapa yang lain duluan!</p></div>' +
      '<button type="button" class="newbar" hidden>Pesan baru ↓</button>' +
      '<form class="cmp" autocomplete="off"><input type="text" maxlength="300" placeholder="Tulis pesan…" aria-label="Tulis pesan" enterkeyhint="send">' +
      '<button type="submit" aria-label="Kirim pesan">' + IC.send + '</button></form>' +
      '<p class="err" role="status" aria-live="polite"></p>' +
      '<p class="typing" hidden><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="who"></span></p>' +
      '<p class="rule">Jaga omongan. Spam, link aneh, atau jualan bakal dihapus owner.</p>';
    document.body.appendChild(box);
    var list = box.querySelector('.list'), input = box.querySelector('input'), form = box.querySelector('form');
    var errEl = box.querySelector('.err'), newbar = box.querySelector('.newbar'), onEl = box.querySelector('.on');

    var state = { last: 0, me: null, owner: false, open: false, unread: 0, loaded: false, busy: false, dead: false };
    var allowed = function () {
      try { return typeof ME !== 'undefined' && ME && ME.logged_in && !(ME.gate && ME.gate.ok === false) && !ME.banned; } catch (e) { return false; }
    };
    setInterval(function () {
      var ok = allowed() && !state.dead;
      btn.hidden = !ok;
      if (navBtn) navBtn.hidden = !ok;
      if (!ok && state.open) closeChat();
    }, 1000);

    var fmt = function (t) {
      var d = new Date(t), n = new Date();
      var hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      return d.toDateString() === n.toDateString() ? hm : d.getDate() + '/' + (d.getMonth() + 1) + ' ' + hm;
    };
    var nearBottom = function () { return list.scrollHeight - list.scrollTop - list.clientHeight < 80; };
    var toBottom = function () { list.scrollTop = list.scrollHeight; newbar.hidden = true; };

    function row(m) {
      var el = document.createElement('div');
      el.className = 'msg' + (m.uid === state.me ? ' me' : '');
      el.dataset.id = m.id;
      var av = document.createElement('span');
      av.className = 'av';
      if (m.avatar && /^https:\/\/cdn\.discordapp\.com\//.test(m.avatar)) {
        var img = document.createElement('img'); img.src = m.avatar; img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
        av.appendChild(img);
      } else av.textContent = String(m.name || '?').charAt(0).toUpperCase();
      var bd = document.createElement('div'); bd.className = 'bd';
      var hd = document.createElement('div'); hd.className = 'hd';
      var nm = document.createElement('b'); nm.textContent = m.name || 'User'; hd.appendChild(nm);
      if (m.role === 'owner' || m.role === 'vip') { var r = document.createElement('span'); r.className = 'role ' + m.role; r.textContent = m.role === 'owner' ? 'OWNER' : 'VIP'; hd.appendChild(r); }
      var tm = document.createElement('time'); tm.dateTime = new Date(m.t).toISOString(); tm.textContent = fmt(m.t); hd.appendChild(tm);
      if (m.uid === state.me || state.owner) {
        var del = document.createElement('button'); del.type = 'button'; del.className = 'del'; del.innerHTML = IC.del;
        del.setAttribute('aria-label', 'Hapus pesan dari ' + (m.name || 'User'));
        del.onclick = function () { remove(m.id, del); };
        hd.appendChild(del);
      }
      var tx = document.createElement('p'); tx.className = 'tx'; tx.textContent = m.text;
      bd.appendChild(hd); bd.appendChild(tx);
      el.appendChild(av); el.appendChild(bd);
      return el;
    }
    function add(msgs, animate) {
      if (!msgs || !msgs.length) return;
      var stick = nearBottom() || !state.loaded;
      var empty = list.querySelector('.empty'); if (empty) empty.remove();
      var els = [];
      msgs.forEach(function (m) {
        if (list.querySelector('.msg[data-id="' + m.id + '"]')) return;
        var el = row(m); list.appendChild(el); els.push(el);
        state.last = Math.max(state.last, m.id);
      });
      while (list.querySelectorAll('.msg').length > 200) list.querySelector('.msg').remove();
      if (animate && M && !reduce && els.length) M.animate(els, { opacity: [0, 1], y: [10, 0] }, { duration: 0.28 });
      if (stick) toBottom(); else if (els.length) newbar.hidden = false;
    }
    function drop(ids) { (ids || []).forEach(function (id) { var el = list.querySelector('.msg[data-id="' + id + '"]'); if (el) el.remove(); }); }
    function say(t) { errEl.textContent = t || ''; if (t) setTimeout(function () { if (errEl.textContent === t) errEl.textContent = ''; }, 4000); }
    // "X lagi ngetik…": kirim sinyal maks tiap 3 detik selama user mengetik
    var typingEl = box.querySelector('.typing'), whoEl = typingEl.querySelector('.who'), lastTyping = 0;
    form.before(typingEl); // tampil tepat di atas kolom ketik
    input.addEventListener('input', function () {
      var now = Date.now();
      if (!input.value.trim() || now - lastTyping < 3000) return;
      lastTyping = now;
      fetch('/api/chat/typing', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' }, body: '{}' }).catch(function () {});
    });
    function showTyping(names) {
      names = (names || []).filter(Boolean);
      var was = !typingEl.hidden;
      if (!names.length) { typingEl.hidden = true; return; }
      whoEl.textContent = names.length === 1 ? names[0] + ' lagi ngetik…'
        : names.length === 2 ? names[0] + ' & ' + names[1] + ' lagi ngetik…'
        : names.length + ' orang lagi ngetik…';
      typingEl.hidden = false;
      if (!was && M && !reduce) M.animate(typingEl, { opacity: [0, 1], y: [6, 0] }, { duration: 0.22 });
    }
    // tombol kirim: pesawat kertas melesat keluar lalu muncul lagi dari kiri
    function fly(b) {
      if (!M || reduce) return;
      var s = b.querySelector('svg');
      M.animate(s, { x: [0, 30], y: [0, -30], opacity: [1, 0], rotate: [0, -10] }, { duration: 0.32, ease: [0.5, 0, 0.75, 0] })
        .finished.then(function () {
          return M.animate(s, { x: [-22, 0], y: [22, 0], opacity: [0, 1], rotate: [0, 0] }, { type: 'spring', stiffness: 420, damping: 22 }).finished;
        }).catch(function () {}).then(function () { s.style.transform = ''; s.style.opacity = ''; });
      M.animate(b, { scale: [1, 0.9, 1.06, 1] }, { duration: 0.4 });
    }
    function badge(n) {
      var grew = n > state.unread;
      state.unread = n;
      if (grew && M && !reduce) {
        var bb = btn.querySelector('.bdg');
        setTimeout(function () {
          M.animate(bb, { rotate: [0, -16, 13, -9, 5, 0], scale: [0.6, 1.25, 1] }, { duration: 0.6 });
          M.animate(btn.querySelector('svg'), { rotate: [0, -12, 10, -6, 0] }, { duration: 0.55 });
        }, 0);
      }
      [btn.querySelector('.bdg'), navBtn && navBtn.querySelector('.bdg')].forEach(function (b) {
        if (!b) return; b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n);
      });
      btn.setAttribute('aria-label', n ? 'Buka chat global, ' + n + ' pesan baru' : 'Buka chat global');
    }

    function poll() {
      if (state.busy || !allowed() || state.dead || document.hidden) return;
      state.busy = true;
      var q = '/api/chat?since=' + (state.loaded ? state.last : 0) + (state.open ? '&open=1' : '');
      fetch(q, { credentials: 'same-origin', cache: 'no-store' })
        .then(function (r) { if (r.status === 401 || r.status === 403 || r.status === 404) { if (r.status === 404) state.dead = true; throw 0; } return r.json(); })
        .then(function (d) {
          if (!d || !d.ok) return;
          state.me = d.me; state.owner = !!d.owner;
          onEl.textContent = d.online || 0;
          showTyping(d.typing || []);
          var fresh = (d.messages || []).filter(function (m) { return m.id > state.last; });
          if (!state.loaded) { add(d.messages, false); state.loaded = true; }
          else {
            add(fresh, true);
            var others = fresh.filter(function (m) { return m.uid !== state.me; }).length;
            if (!state.open && others) badge(state.unread + others);
          }
          drop(d.removed);
          if (!state.last && d.last) state.last = d.last;
        })
        .catch(function () {})
        .then(function () { state.busy = false; });
    }
    var timer = null;
    function schedule() { clearInterval(timer); timer = setInterval(poll, state.open ? 2500 : 20000); }
    schedule();
    setTimeout(poll, 1500);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });

    function openChat() {
      if (!allowed()) return;
      state.open = true; box.hidden = false; document.body.classList.add('sk-chat-open');
      badge(0); schedule(); poll();
      if (M && !reduce) M.animate(box, { opacity: [0, 1], x: [24, 0] }, { type: 'spring', stiffness: 320, damping: 30 });
      setTimeout(function () { toBottom(); try { input.focus({ preventScroll: true }); } catch (e) {} }, 60);
    }
    function closeChat() {
      state.open = false; box.hidden = true; document.body.classList.remove('sk-chat-open');
      schedule(); try { btn.focus({ preventScroll: true }); } catch (e) {}
    }
    btn.onclick = function () { state.open ? closeChat() : openChat(); };
    box.querySelector('.x').onclick = closeChat;
    newbar.onclick = toBottom;
    list.addEventListener('scroll', function () { if (nearBottom()) newbar.hidden = true; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.open) closeChat(); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = input.value.replace(/\s+/g, ' ').trim();
      if (!text || state.sending) return;
      state.sending = true;
      var sb = form.querySelector('button'); sb.setAttribute('aria-busy', 'true');
      fetch('/api/chat', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' }, body: JSON.stringify({ text: text }) })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (d) {
          if (d && d.ok) { input.value = ''; say(''); add([d.message], true); toBottom(); fly(sb); lastTyping = 0; }
          else say((d && d.error) || 'Gagal kirim, coba lagi.');
        })
        .catch(function () { say('Koneksi putus, coba lagi.'); })
        .then(function () { state.sending = false; sb.removeAttribute('aria-busy'); });
    });
    function remove(id, b) {
      b.setAttribute('aria-busy', 'true');
      fetch('/api/chat/delete', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' }, body: JSON.stringify({ id: id }) })
        .then(function (r) { return r.json(); })
        .then(function (d) { if (d && d.ok) drop([id]); else say((d && d.error) || 'Gagal hapus.'); })
        .catch(function () { say('Gagal hapus.'); })
        .then(function () { b.removeAttribute('aria-busy'); });
    }
  } catch (err) { if (window.console) console.warn('[skin] chat global dilewati:', err); }
})();

/* ── 8. Animasi ekstra: stabilo judul, mockup hidup + kursor, miring ikut mouse, tombol ditekan,
   penanda menu meluncur, confetti saat berhasil. Semua mati kalau "kurangi gerakan" aktif. ── */
(function () {
  'use strict';
  try {
    var M = window.Motion;
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var root = document.documentElement;
    var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;

    /* 1. Stabilo lime di "tanpa ribet." (judul tamu) */
    (function hl() {
      var h = document.getElementById('heroT');
      var tries = 0;
      (function wait() {
        if (!h) return;
        var ws = h.querySelectorAll('.sk-w');
        var txt = (h.getAttribute('aria-label') || h.textContent || '').toLowerCase();
        if (!/tanpa ribet/.test(txt)) { if (++tries < 40) setTimeout(wait, 250); return; }
        if (!ws.length && !reduce && M && ++tries < 40) { setTimeout(wait, 150); return; }
        if (!ws.length) {
          // tanpa animasi: bungkus 2 kata terakhir langsung
          var t = h.textContent.trim(), i = t.toLowerCase().lastIndexOf('tanpa ribet');
          h.setAttribute('aria-label', t);
          h.innerHTML = '';
          var a = document.createElement('span'); a.setAttribute('aria-hidden', 'true'); a.textContent = t.slice(0, i);
          var b = document.createElement('span'); b.className = 'sk-hl on'; b.setAttribute('aria-hidden', 'true'); b.textContent = t.slice(i);
          h.append(a, b);
          return;
        }
        var last = Array.prototype.slice.call(ws, -2);
        last.forEach(function (w) { w.classList.add('sk-hl'); });
        setTimeout(function () {
          last.forEach(function (w, k) {
            w.animate([{ backgroundSize: '0% 36%' }, { backgroundSize: '100% 36%' }],
              { duration: 420, delay: k * 300, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' });
          });
        }, 900);
      })();
    })();

    if (!M || !M.animate || reduce) return;
    var animate = M.animate;
    var SPRING = { type: 'spring', stiffness: 380, damping: 26 };

    /* 2. Mockup hidup: bar pemakaian terisi + kursor palsu klik "Spoof sekarang" */
    (function mockLife() {
      var mock = document.querySelector('.sk-mock');
      if (!mock) return;
      var bars = mock.querySelectorAll('.mn s em');
      var go = mock.querySelector('.mn s.w .bt i');
      var fill = function (delay) {
        bars.forEach(function (e, i) {
          var w = getComputedStyle(e).getPropertyValue('--w').trim() || '80%';
          e.animate([{ width: '0%' }, { width: w }], { duration: 900, delay: (delay || 0) + i * 120, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
        });
      };
      var cur = document.createElement('span');
      cur.className = 'sk-cur';
      cur.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 3l14 8-6 1.5L10 19z" fill="#fff" stroke="#111" stroke-width="1.8" stroke-linejoin="round"/></svg>';
      mock.appendChild(cur);
      var started = false;
      var loop = function () {
        if (document.hidden || !mock.offsetParent || !go) return;
        var mr = mock.getBoundingClientRect(), br = go.getBoundingClientRect();
        if (!mr.width) return;
        var sx = mr.width / mock.offsetWidth || 1; // jaga-jaga kalau diskalakan
        var tx = (br.left - mr.left + br.width * 0.55) / sx, ty = (br.top - mr.top + br.height * 0.5) / sx;
        var fx = mock.offsetWidth * 0.82, fy = mock.offsetHeight * 0.92;
        animate(cur, { x: [fx, tx], y: [fy, ty], opacity: [0, 1] }, { duration: 1.1, ease: [0.45, 0, 0.2, 1] }).finished
          .then(function () {
            animate(cur, { scale: [1, 0.8, 1] }, { duration: 0.28 });
            animate(go, { x: [0, 2, 0], y: [0, 2, 0] }, { duration: 0.28 });
            var rp = document.createElement('i'); rp.className = 'sk-rip';
            rp.style.left = tx + 'px'; rp.style.top = ty + 'px'; mock.appendChild(rp);
            animate(rp, { scale: [0, 4], opacity: [0.7, 0] }, { duration: 0.55 }).finished.then(function () { rp.remove(); });
            setTimeout(function () { fill(0); }, 250);
            return animate(cur, { x: [tx, tx + 30], y: [ty, ty + 40], opacity: [1, 0] }, { duration: 0.8, delay: 0.9 }).finished;
          }).catch(function () {});
      };
      M.inView(mock, function () {
        if (started) return;
        started = true;
        fill(500);
        setTimeout(loop, 2200);
        setInterval(loop, 7000);
      }, { amount: 0.4 });
    })();

    /* 3. Mockup miring ikut mouse (desktop saja) + bayangan ikut geser */
    (function tilt() {
      var mock = document.querySelector('.sk-mock'), hero = document.querySelector('#p-home .hero');
      if (!mock || !hero || !fine) return;
      var raf = 0, px = 0.5, py = 0.5;
      var apply = function () {
        raf = 0;
        var ry = (px - 0.5) * 12, rx = -(py - 0.5) * 9;
        animate(mock, { rotateY: ry, rotateX: rx }, { type: 'spring', stiffness: 160, damping: 18 });
        mock.style.boxShadow = (8 - ry * 0.6).toFixed(1) + 'px ' + (8 + rx * 0.6).toFixed(1) + 'px 0 var(--shc)';
      };
      hero.addEventListener('pointermove', function (e) {
        if (!document.body.classList.contains('out') || innerWidth < 900) return;
        var r = mock.getBoundingClientRect();
        px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        if (!raf) raf = requestAnimationFrame(apply);
      });
      hero.addEventListener('pointerleave', function () { px = py = 0.5; if (!raf) raf = requestAnimationFrame(apply); });
    })();

    /* 4. Tombol "ditekan": turun menutup bayangan (CSS :active), lepas -> mantul */
    root.classList.add('sk-press');
    var PRESS = '.btn, #heroBtn, .sk-hbtn button, .sk-plan, .sk-chat .cmp button, .tile, .stat-c';
    document.addEventListener('pointerup', function (e) {
      var el = e.target.closest && e.target.closest(PRESS);
      if (!el || el.disabled) return;
      el.animate([{ scale: '0.97' }, { scale: '1.025' }, { scale: '1' }], { duration: 340, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    }, { passive: true });

    /* 5. Penanda menu aktif meluncur ke menu yang diklik */
    (function navInd() {
      var list = document.getElementById('sbList');
      if (!list) return;
      var ind = document.createElement('span');
      ind.className = 'sk-ind'; ind.setAttribute('aria-hidden', 'true');
      list.prepend(ind);
      var first = true, lastBtn = null;
      var place = function () {
        var b = list.querySelector('button[data-go].on');
        var ok = b && b.offsetParent && b.style.display !== 'none' && !b.classList.contains('hide');
        if (!ok) { ind.style.opacity = '0'; root.classList.remove('sk-ind-on'); return; }
        // tiru warna tombol aktif asli (ikut tema & palet warna)
        // baca warnanya tanpa transisi (kalau tidak, yang terbaca warna setengah jalan)
        b.style.transition = 'none';
        root.classList.remove('sk-ind-on');
        var cs = getComputedStyle(b);
        var bg = cs.backgroundColor, bgi = cs.backgroundImage;
        ind.style.background = bgi && bgi !== 'none' ? bgi : bg;
        ind.style.borderColor = cs.borderTopColor;
        ind.style.borderRadius = cs.borderTopLeftRadius;
        ind.style.boxShadow = cs.boxShadow === 'none' ? '' : cs.boxShadow;
        root.classList.add('sk-ind-on');
        void b.offsetWidth;
        b.style.transition = '';
        ind.style.opacity = '1';
        var y = b.offsetTop, h = b.offsetHeight;
        ind.style.left = b.offsetLeft + 'px'; ind.style.width = b.offsetWidth + 'px';
        var from = { transform: ind.style.transform || 'translateY(' + y + 'px)', height: ind.style.height || h + 'px' };
        var to = { transform: 'translateY(' + y + 'px)', height: h + 'px' };
        ind.style.transform = to.transform; ind.style.height = to.height;
        if (!first && lastBtn && lastBtn !== b && from.transform !== to.transform) {
          ind.animate([from, to], { duration: 420, easing: 'cubic-bezier(.34,1.35,.64,1)' });
          b.animate([{ translate: '-4px 0' }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.34,1.56,.64,1)' });
        }
        first = false;
        lastBtn = b;
        moList.takeRecords(); // abaikan perubahan style buatan sendiri (biar tidak berulang terus)
      };
      var moList = new MutationObserver(function (recs) {
        if (recs.every(function (r) { return r.target === ind; })) return;
        requestAnimationFrame(place);
      });
      moList.observe(list, { subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
      // ganti tema / palet: warna penanda disalin ulang (kelas <html> sengaja tidak dipantau, place() sendiri mengubahnya)
      new MutationObserver(function () { first = true; requestAnimationFrame(place); })
        .observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-pal'] });
      addEventListener('resize', function () { first = true; place(); });
      setTimeout(place, 300);
      // jaga-jaga: kalau menu berubah susunan (cari menu, sidebar diciutkan), samakan lagi tanpa animasi
      setInterval(function () {
        if (document.hidden) return;
        var b = list.querySelector('button[data-go].on');
        if (b && ind.style.transform !== 'translateY(' + b.offsetTop + 'px)' && !ind.getAnimations().length) { first = true; place(); }
      }, 1500);
    })();

    /* 6. Confetti kecil lime saat ada notifikasi berhasil (spoof selesai, upload, grant, dll.) */
    (function confetti() {
      var t = document.getElementById('toast');
      if (!t) return;
      var lastAt = 0;
      var burst = function () {
        var now = Date.now(); if (now - lastAt < 1200) return; lastAt = now;
        var r = t.getBoundingClientRect();
        var cx = r.width ? r.left + r.width / 2 : innerWidth / 2, cy = r.height ? r.top + r.height / 2 : innerHeight - 90;
        var acc = getComputedStyle(root).getPropertyValue('--acc').trim() || '#c6f432';
        var cols = [acc, acc, '#111111', '#ff7a1a', '#ffffff'];
        var wrap = document.createElement('div'); wrap.className = 'sk-confetti'; wrap.setAttribute('aria-hidden', 'true');
        document.body.appendChild(wrap);
        var n = innerWidth < 600 ? 22 : 34;
        for (var i = 0; i < n; i++) {
          var p = document.createElement('i');
          p.style.left = cx + 'px'; p.style.top = cy + 'px';
          p.style.background = cols[i % cols.length];
          if (i % 3 === 0) p.style.borderRadius = '50%';
          wrap.appendChild(p);
          var ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1, sp = 120 + Math.random() * 190;
          var dx = Math.cos(ang) * sp, dy = Math.sin(ang) * sp;
          animate(p, { x: [0, dx, dx * 1.15], y: [0, dy, dy + 160 + Math.random() * 80], rotate: [0, (Math.random() - 0.5) * 720], opacity: [1, 1, 0] },
            { duration: 1.1 + Math.random() * 0.5, ease: [0.2, 0.7, 0.4, 1] });
        }
        setTimeout(function () { wrap.remove(); }, 1900);
      };
      new MutationObserver(function () {
        var s = t.textContent || '';
        if (!t.classList.contains('on')) return;
        if (/gagal|error|dihentikan|^selesai: 0\//i.test(s)) return;
        if (/berhasil|✅|sukses/i.test(s)) burst();
      }).observe(t, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
      window.skConfetti = burst; // buat tes
    })();
  } catch (err) { if (window.console) console.warn('[skin] animasi ekstra dilewati:', err); }
})();
