/* MCHLERN STUDIO - halaman Video ke Animasi (preview gratis, unduh & upload VIP). Memakai helper global dari app.js.
   Berkas ini hanya kerangka halaman. Aplikasinya diambil dari /api/anim/app.js, yang hanya diberikan server ke pengguna yang login. */
(function () {
'use strict';
if (typeof PAGES === 'undefined' || PAGES.includes('anim')) return;
const css = document.createElement('style');
css.textContent = `
.am-wrap{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
@media(min-width:1000px){.am-wrap{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start}}
.am-view{position:relative;height:min(58vh,460px);min-height:300px;border:1px solid var(--bd);border-radius:20px;overflow:hidden;background:#141518}
.am-view canvas,.am-view video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
#amPv{touch-action:pan-y;cursor:grab}
.am-view .drop{position:absolute;inset:0;margin:0;border-radius:20px;display:grid;place-content:center;justify-items:center;text-align:center}
.am-view .drop{background:transparent;border-color:#ffffff24;color:#f4f4f5;box-shadow:none}
.am-view .drop b{color:#f4f4f5}.am-view .drop small,.am-view .drop .mut{color:#a1a1aa}
.am-view .drop.over{background:#ffffff10}
.am-view .drop .i{background:#ffffff14;border-color:#ffffff30;color:#f4f4f5}`;
/* kotak video selalu berlatar gelap: teksnya dibuat terang di semua tema */
css.textContent += `
.am-tag{position:absolute;left:12px;top:12px;z-index:2;padding:5px 12px;border-radius:99px;background:#000b;border:1px solid #fff2;color:#eee;font:600 12px var(--f)}
.am-f{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-top:12px}
.am-f label{font-size:13px;color:var(--mut);display:grid;gap:4px}
.am-chk{display:flex;flex-wrap:wrap;gap:6px 16px;margin:12px 0}.am-chk label{display:flex;gap:7px;align-items:center;font-size:13.5px;cursor:pointer}
.am-chk input{width:17px;height:17px;accent-color:var(--fg);padding:0}
.am-lock{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.am-lock>.i{width:22px;height:22px;flex:none}.am-lock>div{flex:1;min-width:180px;font-size:14px}`;
document.head.append(css);

const sec = document.createElement('section');
sec.id = 'p-anim'; sec.className = 'page hide';
sec.innerHTML = `
<div class="ph"><span class="eyebrow">Roblox R15</span><h1>Video ke Animasi</h1><p class="mut">Ubah video satu orang jadi animasi R15, lalu upload ke Roblox. Video diproses di browser dan tidak diunggah.</p></div>
<div class="card hide am-lock" id="amLock"><svg class="i"><use href="#i-lock"/></svg><div><b>Mode preview</b><div class="mut">Kamu bisa pasang video dan lihat hasil animasinya gratis. Unduh dan upload ke Roblox khusus VIP.</div></div><button class="btn pri sm" id="amBuy"><svg class="i"><use href="#i-gem"/></svg>Beli VIP</button></div>
<div class="card hide" id="amLoad"><div class="msg" id="amLoadMsg"></div><button class="btn sm hide" id="amRetry">Coba lagi</button></div>
<div id="amBody" class="hide"></div>`;
document.querySelector('main').append(sec);
PAGES.push('anim');

const nav = $('nav'), ref = nav.querySelector('[data-go="toolbox"]');
const nb = h('button', { 'data-go': 'anim', onclick: () => go('anim') }, ico('play'), h('span', null, 'Video ke Animasi'));
ref ? ref.before(nb) : nav.append(nb);
const tl = document.querySelector('#p-home .qa [data-go="toolbox"]');
const tileSm = h('small', null, 'Video jadi animasi R15');
if (tl) tl.before(h('button', { class: 'tile', 'data-go': 'anim', onclick: () => go('anim') }, (() => { const i = ico('lock'); i.setAttribute('class', 'i lk'); return i; })(), h('span', { class: 'ti' }, ico('play')), h('span', null, h('b', null, 'Video ke Animasi'), tileSm)));
$('amBuy').onclick = () => go('buy');

const allowed = () => !!(ME.logged_in && !ME.banned);
  const isVip = () => !!(ME.vip || ME.owner);
const here = () => !sec.classList.contains('hide');
let state = 0; // 0 belum, 1 memuat, 2 siap
function load() {
  if (state || !allowed()) return;
  state = 1;
  show($('amLoad'), true); show($('amRetry'), false); msg('amLoadMsg', 'Memuat...');
  const s = document.createElement('script');
  s.src = '/api/anim/app.js?v=4';
  s.onload = () => {
    if (!window.AnimApp) return fail();
    state = 2; show($('amLoad'), false); window.AnimApp.mount($('amBody')); gate();
  };
  s.onerror = fail;
  function fail() { s.remove(); state = 0; msg('amLoadMsg', 'Gagal memuat. Pastikan kamu masih login, lalu coba lagi.', 1); show($('amRetry'), true); }
  document.head.append(s);
}
$('amRetry').onclick = load;
function gate() {
  const ok = allowed(), lock = ok && !isVip();
  show($('amLock'), lock);
  show($('amBody'), ok && state === 2);
  if (!ok) show($('amLoad'), false);
  tileSm.textContent = lock ? 'Preview gratis' : 'Video jadi animasi R15';
  let b = nb.querySelector('.sb-bdg');
  if (!b) { b = h('span', { class: 'sb-bdg vip' }); nb.append(b); }
  // label VIP di menu samping untuk user gratis (sama seperti Decal to Mesh)
  b.textContent = lock && !ME.owner ? 'VIP' : ''; nb.classList.toggle('has-b', !!b.textContent);
  if (here() && state === 0 && $('amRetry').classList.contains('hide')) load();
}
const oldRender = render; render = function () { oldRender(); gate(); };
const oldGo = go; go = function (p, push = true) { oldGo(p, push); if (p === 'anim') gate(); };
gate();
if (location.hash === '#anim') go('anim', false);
})();
