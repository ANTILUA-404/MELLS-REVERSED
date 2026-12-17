'use strict';
/* Replace script: pindai ID Audio atau Dance menurut posisinya, spoof per batch, lalu ganti hanya di posisi itu. */
(function () {
  const AUDIO_KEY = /^(?:sound|audio|music|song|track|bgm)_?(?:asset_?)?ids?$/i;
  const DANCE_KEY = /^(?:anim|animation|dance|emote)s?_?(?:asset_?)?ids?$/i;
  const AUDIO_TAG = /^(?:audio|sound|music|song|lagu)$/i;
  const DANCE_TAG = /^(?:dance|emote|animation|anim|animasi)$/i;
  const PLAIN_KEY = /^(?:asset_?)?id$/i;
  const TYPE_KEY = /^(?:asset_?)?(?:type|category|kind|tipe)$/i;
  const NAME_KEY = /^(?:(?:song|sound|audio|music|track|dance|emote|anim|animation|display)_?)?(?:name|title)$|^(?:judul|nama)$/i;
  const STR_ID = /^\s*(?:rbxassetid:\/\/|(?:https?:\/\/)?(?:www\.)?roblox\.com\/(?:asset\/?\?(?:[^"']*&)?id=|library\/))?(\d{5,19})\s*$/i;

  /* komentar dan isi string dikosongkan (panjang tetap) supaya posisi sama dengan aslinya */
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
    /* nama kunci tepat sebelum nilai: Key = | ["Key"] = | obj.Key = */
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
          /* { "JUDUL", ID, "OLD" } atau { "JUDUL", ID } di table umum / table Dance/Audio */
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

  /* judul, jumlah, dan semua teks selain ID target wajib sama dengan script asli */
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

  if (typeof module !== 'undefined' && module.exports) { module.exports = { scan, replaceIds, verify }; return; }

  /* ───────── tampilan ───────── */
  const input = $('luaScriptInput'), outBox = $('luaScriptOutput');
  const scanBtn = $('rsScan'), runBtn = $('rsRun'), stopBtn = $('rsStop'), info = $('rsInfo'), fileIn = $('rsFile');
  const modeBtns = [...document.querySelectorAll('[data-rs]')];
  if (!input || !scanBtn) return;
  const LABEL = { audio: 'Audio', dance: 'Dance' };
  let mode = 'audio', st = null, busy = false, stop = false;
  try { if (localStorage.getItem('rsMode') === 'dance') mode = 'dance'; } catch (e) {}

  const plain = t => String(t || '').replace(/\\(["'\\])/g, '$1');
  const setInfo = (...n) => info.replaceChildren(...n);
  const line = (t, c) => h('div', c ? { class: c } : null, t);
  function reset() { st = null; runBtn.disabled = true; setInfo(); show($('scriptResultBox'), false); outBox.value = ''; }
  function paintMode() {
    modeBtns.forEach(b => { const on = b.dataset.rs === mode; b.classList.toggle('pri', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    scanBtn.textContent = 'Scan ID ' + LABEL[mode];
  }
  function setBusy(on) {
    busy = on;
    [scanBtn, input, fileIn, ...modeBtns].forEach(x => { x.disabled = on; });
    runBtn.disabled = on || !st || !st.uniq.length;
    stopBtn.disabled = !on;
  }
  modeBtns.forEach(b => { b.onclick = () => { if (busy || mode === b.dataset.rs) return; mode = b.dataset.rs; try { localStorage.setItem('rsMode', mode); } catch (e) {} paintMode(); reset(); }; });
  input.addEventListener('input', () => { if (!busy && st) reset(); });
  $('btnSampleScript')?.addEventListener('click', () => setTimeout(reset, 0));
  fileIn.onchange = async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f || busy) return;
    if (f.size > 5e6) { toast('File terlalu besar (maks 5 MB)'); return; }
    const buf = await f.arrayBuffer();
    let t;
    try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (err) { t = new TextDecoder('windows-1252').decode(buf); }
    input.value = t;
    reset();
    toast('File ' + f.name + ' dimuat');
  };

  scanBtn.onclick = () => {
    if (busy) return;
    reset();
    const src = input.value;
    if (!src.trim()) { toast('Harap masukkan script terlebih dahulu!'); return; }
    const r = scan(src, mode);
    if (!r.items.length) {
      setInfo(line(`Tidak ada ID ${LABEL[mode]} yang dikenali di script ini.`, 'err'),
        line(mode === 'audio' ? 'Yang dikenali: SoundId, SoundIds, AudioId, MusicId, atau { "Judul", ID, "Audio" }.' : 'Yang dikenali: AnimationId, DanceId, EmoteId, atau { "Judul", ID, "Dance" / "Emote" }.', 'mut'));
      return;
    }
    st = { src, mode, ...r, map: {}, fail: {}, creator: {} };
    const tags = {};
    r.items.forEach(x => { if (x.tag) tags[x.tag] = (tags[x.tag] || 0) + 1; });
    const tagTxt = Object.entries(tags).map(([k, v]) => `${k} ${v}`).join(', ');
    const list = h('div', { class: 'mono', style: 'max-height:220px;overflow:auto;margin-top:8px;font-size:12px;line-height:1.7' });
    r.items.forEach((x, i) => list.append(h('div', null, `${i + 1}. ${plain(x.title) || 'Tanpa judul'} — ${x.id}`)));
    setInfo(line(`Ditemukan ${r.items.length} ID ${LABEL[mode]} (${r.uniq.length} unik)${tagTxt ? ': ' + tagTxt : ''}.`),
      line(`${r.others} ID / angka lain (gambar dan lainnya) tidak akan disentuh.`, 'mut'), list);
    setBusy(false);
  };

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function waitPending(rows) {
    const pend = () => rows.filter(r => r.ok && r.new_id === 'pending' && r.op);
    const t0 = Date.now();
    let wait = 3000;
    while (pend().length && !stop && Date.now() - t0 < 600000) {
      await sleep(wait);
      wait = Math.min(wait + 1500, 8000);
      const ask = pend();
      try {
        const d = await api('/api/resolve', { items: ask.map(r => ({ id: String(r.id), op: r.op })) });
        (d.results || []).forEach(x => {
          const r = ask.find(p => String(p.id) === String(x.id));
          if (!r) return;
          if (x.state === 'done') r.new_id = String(x.new_id);
          else if (x.state === 'fail') { r.ok = false; r.error = x.error || 'Gagal diproses Roblox'; }
        });
      } catch (e) { /* dicoba lagi */ }
    }
    pend().forEach(r => { r.ok = false; r.error = 'Masih diproses Roblox. Cek Creator Hub nanti.'; });
  }

  function finish() {
    const titleOf = {};
    st.items.forEach(x => { if (!titleOf[x.id]) titleOf[x.id] = plain(x.title); });
    /* satu ID baru tidak boleh dipakai dua ID lama */
    const seen = {};
    Object.entries(st.map).forEach(([o, n]) => { (seen[n] = seen[n] || []).push(o); });
    Object.values(seen).filter(a => a.length > 1).forEach(a => a.forEach(o => { delete st.map[o]; st.fail[o] = 'ID baru ganda, tidak dipakai'; }));
    const out = replaceIds(st.src, st.items, st.map);
    if (!verify(st.src, st.items, st.map, out, st.mode)) throw new Error('Pemeriksaan judul/ID tidak cocok, script tidak diubah.');
    outBox.value = out;
    show($('scriptResultBox'), true);
    const ok = st.uniq.filter(id => st.map[id]).length, bad = st.uniq.length - ok;
    $('replaceBadges').replaceChildren(h('span', null, `Total ID ${LABEL[st.mode]}: ${st.uniq.length}`),
      h('span', { style: 'color:#10b981;' }, `Berhasil diganti: ${ok}`),
      h('span', bad ? { style: 'color:#ef4444;' } : null, `Belum diganti: ${bad}`));
    autoTxt(st.uniq.map(id => ({ id, name: titleOf[id] || (LABEL[st.mode] + ' ' + id), status: st.map[id] ? 'ok' : 'fail', newId: st.map[id] || '', err: st.map[id] ? '' : (st.fail[id] || 'Belum diproses'), creator: st.creator[id] || '' })));
    return [ok, bad];
  }

  runBtn.onclick = async () => {
    if (busy || !st) return;
    if (input.value !== st.src) { reset(); toast('Script berubah, scan ulang dulu'); return; }
    if (!ME.logged_in) { $('gate').classList.remove('hide'); return; }
    if (!ME.api_key) { toast('Isi dulu Setup Roblox'); return; }
    if (running) { toast('Tunggu proses spoof selesai'); return; }
    const todo = st.uniq.filter(id => !st.map[id]);
    if (!todo.length) { toast('Semua ID sudah diganti'); return; }
    if (!ME.vip && todo.length > Math.max(0, (ME.limit || 10) - (ME.used || 0))) { toast('Kuota mu tidak mencukupi, silahkan beli VIP untuk fitur unlimited!'); return; }
    stop = false;
    setBusy(true);
    const prog = line('');
    setInfo(prog);
    let quota = '';
    try {
      for (let i = 0; i < todo.length && !stop && !quota; i += 5) {
        const chunk = todo.slice(i, i + 5), set = new Set(chunk);
        const count = () => `${st.uniq.filter(id => st.map[id]).length}/${st.uniq.length} ID diganti`;
        prog.textContent = `Memproses batch ${Math.floor(i / 5) + 1}/${Math.ceil(todo.length / 5)} · ${count()}…`;
        let rows;
        try {
          let d = await api('/api/process', { asset_ids: chunk.join(' '), upload: true, name: '', asset_type: st.mode === 'audio' ? 'Audio' : 'Animation', async: true });
          if (d && d.async && d.jobId) {
            for (;;) {
              await sleep(1800);
              const js = await api('/api/job/status?id=' + encodeURIComponent(d.jobId));
              if (js.status === 'done' && js.result) { d = js.result; break; }
              if (js.status === 'error') throw new Error(js.error || 'Gagal memproses spoof');
              if (stop) break;
            }
          }
          rows = (d.results || []).filter(r => set.has(String(r.id)));
          if (rows.some(r => r.ok && r.new_id === 'pending')) prog.textContent += ' menunggu ID baru dari Roblox…';
          await waitPending(rows);
        } catch (e) { rows = chunk.map(id => ({ id, ok: false, error: e.message })); }
        const got = new Set();
        rows.forEach(r => {
          const id = String(r.id);
          got.add(id);
          if (r.ok && /^\d{5,19}$/.test(String(r.new_id || ''))) { st.map[id] = String(r.new_id); delete st.fail[id]; if (r.creator) st.creator[id] = r.creator; }
          else { st.fail[id] = r.error || 'Gagal diunggah ke Roblox'; if (/^Kuota upload/.test(st.fail[id])) quota = st.fail[id]; }
        });
        chunk.forEach(id => { if (!got.has(id)) st.fail[id] = 'Tidak ada hasil dari server'; });
      }
      const [ok, bad] = finish();
      const msgs = [line(`${stop ? 'Dihentikan' : 'Selesai'}: ${ok} ID diganti, ${bad} belum. Judul dan ID sudah diperiksa cocok.`)];
      if (quota) msgs.push(line(quota + ' Proses dihentikan supaya tidak mencoba sisanya.', 'err'));
      if (bad) msgs.push(line('ID yang belum diganti tetap memakai ID lama. Tekan tombol lagi untuk mencoba sisanya (jangan refresh halaman).', 'mut'));
      setInfo(...msgs);
      toast(`${ok} ID ${LABEL[st.mode]} diganti`);
      try { await loadMe(); render(); } catch (e) { /* tampilan akun menyusul */ }
    } catch (err) {
      setInfo(line('Gagal: ' + err.message, 'err'));
      toast('Gagal: ' + err.message);
    } finally { setBusy(false); }
  };
  stopBtn.onclick = () => { stop = true; stopBtn.disabled = true; toast('Berhenti setelah batch ini'); };
  window.addEventListener('beforeunload', e => { if (busy) { e.preventDefault(); e.returnValue = ''; } });
  window.__mchlernScanLua = scan;
  paintMode();
  setBusy(false);
})();
