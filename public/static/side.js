/* Menu kiri (ciut / lebar, cari, tooltip, ikon membesar) + profil Roblox di Setup. Memakai helper app.js. */
(function () {
  'use strict';
  const nav = $('nav'), root = document.documentElement, list = $('sbList'), q = $('navQ');
  if (!nav || !list) return;
  const desk = matchMedia('(min-width:1024px)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const rail = () => root.classList.contains('mini');
  const sync = () => { root.classList.toggle('mini', desk.matches && root.classList.contains('rail')); label(); hideTip(); reset(); if (rail() && q.value) { q.value = ''; filter(); } };

  /* ciut / lebar */
  function setRail(on) {
    root.classList.toggle('rail', on);
    try { localStorage.setItem('rail', on ? '1' : '0'); } catch (e) {}
    sync();
  }
  const label = () => $('navClose').setAttribute('aria-label', !desk.matches ? 'Tutup menu' : rail() ? 'Lebarkan menu' : 'Ciutkan menu');
  $('navClose').addEventListener('click', () => { if (desk.matches) setRail(!root.classList.contains('rail')); });
  desk.addEventListener('change', () => { setNavOpen(false); sync(); });
  addEventListener('resize', sync);
  new MutationObserver(sync).observe(nav, { attributes: true, attributeFilter: ['class'] });

  /* tema */
  const th = $('navTheme'), thUI = () => { const d = root.dataset.theme !== 'light'; th.setAttribute('aria-checked', String(d)); };
  th.onclick = () => { $('tg').click(); thUI(); }; $('tg').addEventListener('click', thUI); thUI();

  /* cari */
  function filter() {
    const t = q.value.trim().toLowerCase(); let n = 0;
    list.querySelectorAll('button[data-go]').forEach(b => { const ok = !t || b.textContent.toLowerCase().includes(t); b.style.display = ok ? '' : 'none'; if (ok && !b.classList.contains('hide')) n++; });
    list.querySelectorAll('.dr-lbl').forEach(l => { l.style.display = t ? 'none' : ''; });
    show($('sbNone'), !n);
  }
  q.addEventListener('input', filter);
  q.addEventListener('keydown', e => {
    if (e.key === 'Enter') { const b = [...list.querySelectorAll('button[data-go]')].find(x => x.style.display !== 'none' && !x.classList.contains('hide')); if (b && q.value.trim()) { b.click(); q.value = ''; filter(); q.blur(); } }
    if (e.key === 'Escape') { q.value = ''; filter(); q.blur(); }
  });
  function openFind() { if (desk.matches) { if (rail()) setRail(false); } else setNavOpen(true); setTimeout(() => q.focus(), 120); }
  $('sbFind').addEventListener('click', () => { if (rail()) openFind(); });
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openFind(); } });

  /* tooltip + ikon membesar (mode ikon) */
  const tip = h('div', { id: 'sbTip', role: 'tooltip' }); document.body.append(tip);
  const hideTip = () => tip.classList.remove('on');
  const reset = () => list.querySelectorAll('button[data-go]').forEach(b => b.style.removeProperty('--mag'));
  const textOf = b => b.id === 'navAcc' ? $('navName').textContent : (b.querySelector('span') || {}).textContent || '';
  function tipFor(b) { if (!rail() || !b) { hideTip(); return; } const r = b.getBoundingClientRect(); tip.textContent = textOf(b); tip.style.left = nav.getBoundingClientRect().right + 12 + 'px'; tip.style.top = r.top + r.height / 2 + 'px'; tip.classList.add('on'); }
  let magQ = 0, magY = 0, magT = nav;
  nav.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || !rail()) return;
    magY = e.clientY; magT = e.target;
    if (!magQ) magQ = requestAnimationFrame(() => {
      magQ = 0; if (!rail()) return;
      tipFor(magT.closest('button[data-go],.sb-th,.dr-acc'));
      if (calm.matches) return;
      const bs = [...list.querySelectorAll('button[data-go]')], ys = bs.map(x => { const r = x.getBoundingClientRect(); return r.top + r.height / 2; }); // baca semua dulu, baru tulis
      bs.forEach((x, i) => x.style.setProperty('--mag', (1 + 0.5 * Math.max(0, 1 - Math.abs(magY - ys[i]) / 95)).toFixed(2)));
    });
  });
  nav.addEventListener('pointerleave', () => { if (magQ) { cancelAnimationFrame(magQ); magQ = 0; } hideTip(); reset(); });
  nav.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) tipFor(e.target.closest('button[data-go],.sb-th,.dr-acc')); });
  nav.addEventListener('focusout', hideTip);
  list.addEventListener('scroll', hideTip);

  /* lencana */
  function badge(p, t, vip) {
    const b = list.querySelector(`button[data-go="${p}"]`); if (!b) return;
    let s = b.querySelector('.sb-bdg'); if (!s) { s = h('span', { class: 'sb-bdg' }); b.append(s); }
    s.textContent = t; s.className = 'sb-bdg' + (vip ? ' vip' : ''); b.classList.toggle('has-b', !!t);
  }
  function badges() {
    const free = !!ME.logged_in && !ME.vip;
    badge('spoof', free ? String(Math.max(0, ME.limit - ME.used)) : '', false);
    badge('grant', free && !ME.owner ? 'VIP' : '', true);
    badge('mesh', free && !ME.owner ? 'VIP' : '', true);
  }

  /* profil Roblox / komunitas */
  let rpKey = '', rpSeq = 0;
  const box = $('rpBox');
  function paint(p, d) {
    box.replaceChildren(); show(box, true);
    const grp = (p ? p.type : d.type) === 'group', im = h('div', { class: 'rp-img' }), nm = p ? p.name : (grp ? 'Komunitas ' : 'Akun ') + d.id;
    const letter = () => im.replaceChildren(document.createTextNode((nm || '?').trim().charAt(0).toUpperCase()));
    if (p && p.image) { const i = h('img', { src: p.image, alt: '', referrerpolicy: 'no-referrer' }); i.onerror = letter; im.append(i); } else letter();
    const sub = p ? [p.sub, 'ID ' + p.id].filter(Boolean).join(' · ') : d.not_found ? 'ID tidak ditemukan di Roblox. Cek lagi Target ID dan tipenya.' : 'Profil belum bisa dimuat dari Roblox.';
    box.className = 'rp' + (grp ? ' group' : '');
    box.append(im, h('div', { class: 'rp-tx' }, h('b', null, nm), h('small', null, sub)), h('span', { class: 'chip' }, grp ? 'Komunitas' : 'Akun'));
    if (p) { $('navSub').textContent = p.name; $('cfgSmall').textContent = p.name; }
  }
  async function profile(force) {
    if (!ME.logged_in || !ME.api_key) { rpKey = ''; rpSeq++; show(box, false); return; }
    const k = ME.target_type + ':' + ME.target_id;
    if (!force && k === rpKey) { if (profile.last) paint(profile.last.profile, profile.last); return; }
    rpKey = k; profile.last = null; const s = ++rpSeq;
    $('tt').value = String(ME.target_type).toLowerCase() === 'group' ? 'group' : 'user'; if (!$('ti').value) $('ti').value = ME.target_id || '';
    box.className = 'rp'; box.replaceChildren(h('div', { class: 'rp-img' }), h('div', { class: 'rp-tx' }, h('b', null, 'Memuat profil…'), h('small', null, 'Mengambil data dari Roblox'))); show(box, true);
    try { const d = await api('/api/roblox/profile'); if (s !== rpSeq) return; profile.last = d; if (d.profile || d.id) paint(d.profile, d); else show(box, false); }
    catch (e) { if (s === rpSeq) { rpKey = ''; show(box, false); } }
  }
  const oldRender = render; render = function () { oldRender(); badges(); profile(false); };
  sync(); badges();
})();
