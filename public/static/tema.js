/* Pemilih tema warna di menu samping (di bawah tombol Mode gelap). Pilihan disimpan di browser. */
(function () {
  'use strict';
  const LIST = [
    ['mono', 'Monokrom', 'linear-gradient(135deg,#fafafa 50%,#18181b 50%)'],
    ['lavender', 'Lavender', 'linear-gradient(135deg,#f472b6,#a855f7 55%,#818cf8)'],
    ['ocean', 'Ocean', 'linear-gradient(135deg,#22d3ee,#0ea5e9 55%,#6366f1)'],
    ['mint', 'Mint', 'linear-gradient(135deg,#5eead4,#10b981 55%,#38bdf8)'],
    ['sunset', 'Sunset', 'linear-gradient(135deg,#fbbf24,#f97316 50%,#f43f5e)']
  ];
  const root = document.documentElement, th = document.getElementById('navTheme');
  if (!th) return;
  const cur = () => root.dataset.pal || 'mono';
  function meta() {
    const m = document.querySelector('meta[name=theme-color]');
    if (m) m.content = getComputedStyle(root).getPropertyValue('--bg').trim() || (root.dataset.theme === 'light' ? '#fafafa' : '#0a0a0a');
  }
  const box = document.createElement('div');
  box.className = 'sb-pal-l';
  box.setAttribute('role', 'radiogroup');
  box.setAttribute('aria-label', 'Tema warna');
  function paint() {
    box.querySelectorAll('.sb-dot').forEach(b => { const on = b.dataset.pal === cur(); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    meta();
  }
  function set(k) {
    root.classList.add('tt');
    if (k === 'mono') delete root.dataset.pal; else root.dataset.pal = k;
    try { localStorage.setItem('pal', k); } catch (e) {}
    paint();
    setTimeout(() => root.classList.remove('tt'), 500);
  }
  LIST.forEach(([k, n, g]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sb-dot'; b.dataset.pal = k; b.title = n;
    b.setAttribute('role', 'radio'); b.setAttribute('aria-label', 'Tema ' + n);
    b.style.setProperty('--sw', g);
    b.onclick = () => set(k);
    box.append(b);
  });
  const lbl = document.createElement('div');
  lbl.className = 'dr-lbl'; lbl.textContent = 'Tema warna';
  const row = document.createElement('div');
  row.className = 'sb-pal';
  row.append(lbl, box);
  th.after(row);
  // mode gelap/terang ikut mengubah warna bar browser HP
  const tg = document.getElementById('tg');
  if (tg) tg.addEventListener('click', () => setTimeout(meta, 0));
  paint();
})();
