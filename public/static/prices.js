/* Panel Owner -> Harga VIP */
(() => {
  const rows = $('prRows');
  if (!rows) return;
  const API = '/api/admin/vip-prices';
  const digits = v => parseInt(String(v).replace(/\D/g, ''), 10) || 0;

  function field(text, value, ph) {
    const box = document.createElement('div'), l = document.createElement('label'), i = document.createElement('input');
    l.className = 'l'; l.textContent = text; l.style.marginTop = '0';
    i.inputMode = 'numeric'; i.autocomplete = 'off'; i.placeholder = ph; i.value = value;
    l.append(i); box.append(l);
    box.style.cssText = 'flex:1;min-width:120px';
    return [box, i];
  }
  function addRow(p) {
    const row = document.createElement('div');
    row.className = 'pr-row';
    row.style.cssText = 'display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:12px';
    const [a, day] = field('Jumlah hari', p ? String(p.d) : '', 'Contoh: 14');
    const [b, price] = field('Harga (Rp)', p ? p.price.toLocaleString('id-ID') : '', 'Contoh: 45.000');
    price.addEventListener('input', () => { const n = digits(price.value); price.value = n ? n.toLocaleString('id-ID') : ''; });
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'btn'; del.textContent = 'Hapus';
    del.addEventListener('click', () => row.remove());
    row.append(a, b, del);
    row._read = () => ({ d: /^\d+$/.test(day.value.trim()) ? Number(day.value) : 0, price: digits(price.value) });
    rows.append(row);
  }
  function fill(list) { rows.replaceChildren(); list.forEach(addRow); }

  async function load() {
    msg('prMsg', 'Memuat harga...');
    try {
      const d = await api(API);
      fill(d.plans);
      msg('prMsg', '');
    } catch (e) { msg('prMsg', 'Gagal memuat harga: ' + e.message, 'err'); }
  }
  async function save() {
    const plans = [...rows.children].map(r => r._read());
    const btn = $('prSave');
    btn.disabled = true;
    try {
      const d = await api(API, { plans });
      fill(d.plans);
      msg('prMsg', 'Harga tersimpan. Web dan bot langsung memakai harga baru.');
      toast('✅ Harga VIP disimpan');
      statsAt = 0; loadStats();
    } catch (e) { msg('prMsg', e.message, 'err'); }
    btn.disabled = false;
  }
  $('prAdd').addEventListener('click', () => addRow());
  $('prSave').addEventListener('click', save);
  $('admOwnerSeg').querySelector('[data-otab="prices"]').addEventListener('click', load);
})();
