'use strict';
/* ── Cloudflare Turnstile Verify ── */
(function(){
  // Cek apakah sudah verified dalam session ini
  const KEY = 'ts_verified';
  if (sessionStorage.getItem(KEY) === '1') {
    // Sudah verify - langsung hide screen
    const sc = document.getElementById('ts-screen');
    if (sc) sc.classList.add('hide');
  }
})();

function onTurnstileSuccess(token) {
  if (!token) return;
  // Simpan ke session storage agar tidak perlu verify ulang di halaman sama
  sessionStorage.setItem('ts_verified', '1');
  const sc = document.getElementById('ts-screen');
  if (sc) {
    sc.style.transition = 'opacity 0.4s';
    sc.style.opacity = '0';
    setTimeout(() => sc.classList.add('hide'), 400);
  }
}
/* ── End Turnstile ── */


const $=id=>document.getElementById(id);
const api=async(u,b)=>{const r=await fetch(u,b===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-Requested-With':'fetch'},body:JSON.stringify(b)});let d={};try{d=await r.json()}catch(e){}if(!r.ok)apiFail(r,d);return d};
const show=(e,on)=>e.classList.toggle('hide',!on);
const h=(t,p,...c)=>{const e=document.createElement(t);if(p)for(const k in p){if(k==='class')e.className=p[k];else if(k.startsWith('on'))e[k]=p[k];else e.setAttribute(k,p[k])}for(const x of c.flat())if(x!=null&&x!==false)e.append(x.nodeType?x:document.createTextNode(x));return e};
const ico=n=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg'),u=document.createElementNS('http://www.w3.org/2000/svg','use');s.setAttribute('class','i');u.setAttribute('href','#i-'+n);s.append(u);return s};
const row=(p,t,c)=>{const d=h('div',{class:'res '+(c||'')},t);p.appendChild(d);return d};
function apiFail(r,d){if(d.maintenance)showMaint(d.error);else if(d.banned)refreshMe();throw new Error(d.error||'HTTP '+r.status)}
let ME={logged_in:false};

/* ───────── util ───────── */
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2400)}
function copy(txt,msg){const ok=()=>toast(msg||'Disalin');
  if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(txt).then(ok,()=>fb());fb();
  function fb(){const t=h('textarea',{style:'position:fixed;opacity:0'});t.value=txt;document.body.append(t);t.select();try{document.execCommand('copy');ok()}catch(e){toast('Gagal menyalin')}t.remove()}}
function save(name,text,type){const u=URL.createObjectURL(new Blob([text],{type}));const a=h('a',{href:u,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
const pad=n=>String(n).padStart(2,'0');
const hhmmss=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds())};

/* ───────── tema ───────── */
const metaTheme=()=>{const m=document.querySelector('meta[name=theme-color]');if(m)m.content=document.documentElement.dataset.theme==='light'?'#fafafa':'#0a0a0a'};
$('tg').onclick=()=>{const r=document.documentElement,n=r.dataset.theme==='light'?'dark':'light';r.classList.add('tt');r.dataset.theme=n;try{localStorage.setItem('theme',n)}catch(e){}metaTheme();setTimeout(()=>r.classList.remove('tt'),500)};
metaTheme();

/* ───────── navigasi ───────── */
const PAGES=['home','spoof','upload','history','grant','toolbox','avaid','freeassets','setup','buy','vip','owner'];
function go(p,push=true){
  if(!PAGES.includes(p))p='home';
  if(p==='grant'&&ME.logged_in&&!ME.vip&&!ME.owner){toast('Fitur Grant Animasi & Audio khusus member VIP! Silakan upgrade VIP.');}
  if(p!=='home'&&!ME.logged_in){$('gate').classList.remove('hide');return}
  if(p==='owner'&&!ME.owner)p='home';
  PAGES.forEach(x=>{const e=$('p-'+x);if(!e)return;show(e,x===p);if(x===p){e.classList.remove('page');void e.offsetWidth;e.classList.add('page')}});
  document.querySelectorAll('.side-drawer button[data-go],.tabbar button[data-go]').forEach(b=>b.classList.toggle('on',b.dataset.go===p));
  if(push)history.replaceState(null,'','#'+p);scrollTo(0,0);if(p==='home'||p==='buy')loadStats();if(p==='owner'){loadAdminVIPs().catch(()=>{});if(typeof initOwnerPanelEvents==='function')initOwnerPanelEvents();}if(p==='freeassets'&&typeof window.loadFreeAssets==='function')window.loadFreeAssets();if(p==='history'&&typeof window.loadUploadHistory==='function')window.loadUploadHistory();if(p==='avaid'&&typeof window.loadAvaSearch==='function')window.loadAvaSearch(false);show($('menu'),false);if(typeof setNavOpen==='function')setNavOpen(false);
}
window.go=go;
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>window.go(b.dataset.go));
/* ───────── animated side navigation ───────── */
const navDrawer=$('nav'),navShade=$('navShade'),navToggle=$('navToggle');
function setNavOpen(open){
  if(!navDrawer||!navShade||!navToggle)return;
  navDrawer.classList.toggle('open',open);
  navShade.classList.toggle('open',open);
  navToggle.classList.toggle('open',open);
  navToggle.setAttribute('aria-expanded',String(open));
  navShade.setAttribute('aria-hidden',String(!open));
  document.body.classList.toggle('nav-open',open);
}
navToggle?.addEventListener('click',()=>setNavOpen(!navDrawer.classList.contains('open')));
navShade?.addEventListener('click',()=>setNavOpen(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape')setNavOpen(false)});
$('navClose')?.addEventListener('click',()=>setNavOpen(false));
$('tbMenu')?.addEventListener('click',()=>setNavOpen(!navDrawer.classList.contains('open')));
$('navAcc')?.addEventListener('click',()=>{if(ME.logged_in)go('setup');else location.href='/auth/discord'});
const _render=render;render=function(){_render();const on=!!ME.logged_in,av=$('navAv');
  $('navName').textContent=on?ME.name:'Belum terhubung';$('navSub').textContent=on?(ME.api_key?'Roblox terhubung':'Hubungkan Roblox di Setup'):'Ketuk untuk masuk';
  av.replaceChildren();if(on&&ME.avatar)av.append(h('img',{src:ME.avatar,alt:''}));else if(on)av.textContent=(ME.name||'?').trim().charAt(0).toUpperCase();else av.append(ico('user'));limitUI();contactUpdate();gateUI();spoofGate();loadStats()};

$('gateX').onclick=()=>$('gate').classList.add('hide');
$('gate').onclick=e=>{if(e.target===$('gate'))$('gate').classList.add('hide')};
$('avbtn').onclick=e=>{e.stopPropagation();$('menu').classList.toggle('hide')};
document.addEventListener('click',e=>{if(!$('menu').contains(e.target))show($('menu'),false)});
$('logout').onclick=async()=>{try{await api('/api/logout',{})}catch(e){}location.href='/'};

/* ───────── data akun ───────── */
async function loadMe(){try{ME=await api('/api/me')}catch(e){ME={logged_in:false}}}
const maxIds=()=>ME.vip?999999:Math.max(0,(ME.limit||10)-(ME.used||0));
function render(){
  const on=!!ME.logged_in;document.body.classList.toggle('out',!on);
  show($('signin'),!on);show($('avbtn'),on);show($('ownBtn'),on&&ME.owner);show($('ownTile'),on&&ME.owner);
  const heroBtn=$('heroBtn');show(heroBtn,!on);
  const wav=$('wav');wav.replaceChildren();
  if(!on){wav.append(ico('user'));$('hello').textContent='Selamat datang';$('heroT').textContent='Spoof asset Roblox, tanpa ribet.';$('heroP').textContent='Sign in dengan Discord untuk membuka semua tools. Tanpa sign in, halaman lain terkunci.';
    $('arc').style.strokeDashoffset=264;$('rt').textContent='—';$('planPill').textContent='TAMU';$('planPill').className='chip big';$('planT').textContent='Belum sign in';$('planTxt').textContent='Sign in untuk melihat jatah harianmu.';$('cfgSmall').textContent='API key & target';return}
  const initial=(ME.name||'?').trim().charAt(0).toUpperCase();
  const av=$('avbtn');av.replaceChildren();wav.replaceChildren();
  if(ME.avatar){av.append(h('img',{src:ME.avatar,alt:''}));wav.append(h('img',{src:ME.avatar,alt:''}))}else{av.textContent=initial;wav.textContent=initial}
  $('hello').textContent=ME.name;$('heroT').textContent='Halo, '+ME.name+'.';$('heroP').textContent=!ME.vip?(ME.api_key?'Akun Roblox sudah terhubung. Buka Spoof dan tempel Asset ID, atau buka Upload untuk audio.':'Hubungkan akun Roblox di Setup, lalu mulai spoof atau upload asset.'):ME.api_key?'Akun Roblox sudah terhubung. Buka Spoof dan tempel Asset ID.':'Hubungkan akun Roblox di Setup, lalu mulai spoof asset.';
  const vip=ME.vip,left=Math.max(0,ME.limit-ME.used);
  $('planPill').textContent=ME.owner?'OWNER':vip?'VIP':'FREE';$('planPill').className='chip big'+(vip?' ok':'');
  $('planT').textContent=ME.owner?'Owner':vip?'Paket VIP':'Paket Gratis';
  if(vip){$('arc').style.strokeDashoffset=0;$('rt').textContent='∞';$('planTxt').textContent=ME.owner?'Unlimited tanpa batas':ME.vip_days===null?'VIP permanen':'Aktif · sisa '+ME.vip_days+' hari'}
  else{$('arc').style.strokeDashoffset=264*(1-left/ME.limit);$('rt').textContent=left;$('planTxt').textContent=`${left} dari ${ME.limit} jatah gratis`}
  $('mName').textContent=ME.name;$('mPlan').textContent=ME.owner?'Owner':vip?'VIP':'Paket gratis';
  $('cfgNow').textContent=ME.api_key?'':'Belum ada konfigurasi.';
  $('cfgSmall').textContent=ME.api_key?'Terhubung ✓':'Belum terhubung';
  $('vipPill').textContent=ME.owner?'OWNER':vip?'VIP':'FREE';$('vipPill').className='chip big'+(vip?' ok':'');$('vipTxt').textContent=ME.owner?'Owner · unlimited':vip?(ME.vip_days===null?'VIP permanen':'Sisa '+ME.vip_days+' hari'):'Belum VIP';
  limitNote();sumUpdate();upNote();
}

/* ───────── spoof: input ───────── */
const parseIds=t=>(String(t).match(/\d+/g)||[]).filter(x=>x.length>=5&&x.length<=19);
const parseNameMap=t=>{
  const map={};
  String(t).split(/[\r\n]+/).forEach(l=>{
    const tr=l.trim();if(!tr)return;
    const m=tr.match(/^(\d{5,19})\s*[:\-|,=]?\s*(.*)$/);
    if(m&&m[2].trim())map[m[1]]=m[2].trim();
  });
  return map;
};
function limitNote(){if(!ME.logged_in)return;const left=Math.max(0,ME.limit-ME.used);
  $('limitNote').textContent=ME.vip?'VIP: unlimited ID per proses, tanpa batas harian.':`Akun gratis: ${left} dari ${ME.limit} jatah tersisa (1 jatah per Asset ID, reset tiap 24 jam).`}
function sumUpdate(){const all=parseIds($('ids').value),u=new Set(all);$('sT').textContent=all.length;$('sU').textContent=u.size;$('sDn').textContent=all.length-u.size;$('sD').disabled=all.length===u.size}
$('ids').oninput=sumUpdate;
/* pilihan tipe asset yang di-spoof: upload ke tipe yang sama */
const TYPES=[['auto','Otomatis (deteksi)'],['Animation','Animasi'],['Audio','Lagu / Audio'],['Decal','Gambar / Decal'],['Model','Model']];
const typeSel={value:'auto'};
const typeBtns=TYPES.map(([v,t])=>h('button',{type:'button',class:'btn sm',onclick:()=>{setType(v);try{localStorage.setItem('spoofType',v)}catch(e){}}},t));
function setType(v){typeSel.value=v;typeBtns.forEach((b,i)=>{const on=TYPES[i][0]===v;b.classList.toggle('pri',on);b.setAttribute('aria-pressed',on?'true':'false')})}
(()=>{let v='auto';try{const sv=localStorage.getItem('spoofType');if(sv&&TYPES.some(x=>x[0]===sv))v=sv}catch(e){}setType(v)})();
(()=>{const box=$('up').closest('label')||$('up').parentNode;box.after(h('div',{class:'mut',style:'margin-top:10px;font-size:13px'},'Tipe asset yang di-spoof (upload ke tipe ini)',h('div',{role:'group','aria-label':'Tipe asset',style:'display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 14px'},typeBtns)))})();

$('sD').onclick=()=>{$('ids').value=[...new Set(parseIds($('ids').value))].join('\n');sumUpdate();toast('Duplikat dihapus')};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('on',x===b));show($('tab-paste'),b.dataset.tab==='paste');show($('tab-file'),b.dataset.tab==='file')});
let lastUploadedFile=null,lastRawFile=null,pendingFileScanMode=null;
async function extractFromRaw(raw,mode,appendMode=true){
  const d=await api('/api/spoofer/extract-file',{fileName:raw.name,base64:raw.b64,assetType:mode||'auto'});
  const ids=(d&&Array.isArray(d.ids))?d.ids:[];
  if(!ids.length){toast(`Tidak ada Asset ID (${mode==='auto'?'Semua':mode}) di file ini`);return}
  if(mode&&mode!=='auto')setType(mode);else setType('auto');
  const cur=appendMode?$('ids').value.trim():'';
  $('ids').value=(cur?cur+'\n':'')+ids.join('\n');sumUpdate();
  let fst=$('fileScanInfo');
  if(!fst){fst=h('div',{id:'fileScanInfo',class:'mut',style:'margin-top:8px;font-size:12px;color:#4ade80;font-weight:600'});$('tab-file').append(fst);}
  fst.textContent=`✅ ${raw.name}: ${ids.length} ID (${mode==='auto'?'Semua':mode}) dimuat & siap diproses!`;
  toast(`${ids.length} ID (${mode==='auto'?'Semua':mode}) dimuat dari ${raw.name}`);
  log(`File "${raw.name}" [${mode}]: ${ids.length} ID dimuat.`);
}
function readFile(f){if(!f)return;if(f.size>25e6){toast('File terlalu besar (maks 25 MB)');return}
  const r=new FileReader();r.onload=async()=>{
    try{
      const buf=new Uint8Array(r.result);
      let bin='';const chunk=0x8000;
      for(let i=0;i<buf.length;i+=chunk){bin+=String.fromCharCode.apply(null,buf.subarray(i,i+chunk))}
      const b64=btoa(bin);
      lastRawFile={name:f.name,b64};
      lastUploadedFile={name:f.name,text:/\.(rbxm|rbxl)$/i.test(f.name)?null:new TextDecoder().decode(buf)};
      const mode=pendingFileScanMode||typeSel.value||'auto';
      pendingFileScanMode=null;
      await extractFromRaw(lastRawFile,mode,true);
    }catch(e){pendingFileScanMode=null;toast(e.message||'Gagal membaca file');log(`File "${f.name}" gagal: ${e.message}`,'err')}
  };r.readAsArrayBuffer(f)}
const bindScanBtn=(id,mode)=>{const el=$(id);if(!el)return;el.onclick=()=>{if(lastRawFile){extractFromRaw(lastRawFile,mode,false).catch(e=>toast(e.message||'Gagal scan'));}else{pendingFileScanMode=mode;setType(mode);$('file').click();}}};
bindScanBtn('scanAudio','Audio');bindScanBtn('scanAnim','Animation');bindScanBtn('scanDecal','Decal');bindScanBtn('scanAll','auto');
$('file').onchange=e=>{readFile(e.target.files[0]);e.target.value=''};
const dr=$('drop');['dragenter','dragover'].forEach(v=>dr.addEventListener(v,e=>{e.preventDefault();dr.classList.add('over')}));
['dragleave','drop'].forEach(v=>dr.addEventListener(v,e=>{e.preventDefault();dr.classList.remove('over')}));
dr.addEventListener('drop',e=>readFile(e.dataTransfer.files[0]));

/* ───────── spoof: log, antrian, proses ───────── */
let Q=[],running=false,stopReq=false;
function log(m,k){const l=$('log');l.append(h('div',{class:k==='err'?'err':k==='w'?'w':''},h('span',{class:'t'},hhmmss()),m));while(l.children.length>200)l.firstChild.remove();l.scrollTop=l.scrollHeight}
$('clrL').onclick=()=>$('log').replaceChildren();
const ST={wait:'MENUNGGU',run:'MEMPROSES',ok:'SELESAI',fail:'GAGAL',stop:'DIHENTIKAN'};
function paintRow(it){const e=it.el;if(!e)return;
  e.st.textContent=ST[it.status];e.st.className='chip '+(it.status==='run'?'run':it.status==='ok'?'ok':it.status==='fail'?'fail':'');
  e.bar.style.width=(it.status==='ok'||it.status==='fail'?100:it.pct)+'%';e.bar.parentNode.classList.toggle('run',it.status==='run');
  if(it.name){e.nm.replaceChildren(h('span',{style:'color:#c4b5fd;font-weight:600;'},String(it.name)),' ',h('span',{class:'mut',style:'font-size:12px;'},'( '+(it.type||'Asset')+' )'));}else{e.nm.textContent=(it.status==='wait'?'Menunggu giliran...':it.status==='run'?'Mengunduh & mengunggah...':'');}
  e.res.replaceChildren();
  if(it.status==='ok'){e.res.append(h('span',{class:'mut'},it.newId?'ID baru':'Diunduh'));
    if(it.newId)e.res.append(h('code',null,it.newId),h('button',{class:'btn sm',onclick:()=>copy(it.newId,'ID baru disalin')},ico('copy'),'Salin'));
    if(it.file)e.res.append(h('a',{class:'btn sm',href:'/api/files/'+encodeURIComponent(it.file)},ico('down'),'File'))}
  if(it.status==='fail')e.res.append(h('span',{class:'err'},it.err||'Gagal'));
  show(e.res,e.res.childNodes.length>0)}
function renderQueue(){const q=$('queue');q.replaceChildren();
  if(!Q.length){q.append(h('div',{class:'empty'},'Antrian kosong.'));paintProg();return}
  Q.forEach((it,i)=>{const st=h('span',{class:'chip'}),bar=h('i'),nm=h('div',{class:'qn mut'}),res=h('div',{class:'qr hide'});
    it.el={st,bar,nm,res};q.append(h('div',{class:'q'},h('div',{class:'qt'},h('span',{class:'qi mono'},pad(i+1)),h('b',{class:'mono'},it.id),st),nm,h('div',{class:'pbar sm'},bar),res));paintRow(it)});paintProg()}
function paintProg2(done,total,ok,fail){
  const pct=total?Math.round(done/total*100):0;
  $('cT').textContent=total;$('cD').textContent=ok;$('cF').textContent=fail;$('cR').textContent=total-done;
  $('pPct').textContent=pct+'%';
  $('pBar').firstElementChild.style.width=pct+'%';
  $('pBar').classList.toggle('run',running);$('prog').classList.toggle('run',running);
  $('pTxt').textContent=!total?'Siap. Belum ada proses.':running?`Memproses (${done}/${total})…`:`Selesai · ${ok} berhasil, ${fail} gagal`;
  const has=ok>0;['cpAll','exTxt','exCsv','exJson'].forEach(i=>$(i).disabled=!has);
}
function paintProg(){const T=Q.length,D=Q.filter(x=>x.status==='ok').length,F=Q.filter(x=>x.status==='fail').length,S=Q.filter(x=>x.status==='stop').length,R=T-D-F-S;
  const cur=Q.find(x=>x.status==='run'),pct=T?Math.round((D+F+S+(cur?cur.pct/100:0))/T*100):0;
  $('cT').textContent=T;$('cD').textContent=D;$('cF').textContent=F;$('cR').textContent=T-D-F;$('pPct').textContent=pct+'%';
  $('pBar').firstElementChild.style.width=pct+'%';$('pBar').classList.toggle('run',running);$('prog').classList.toggle('run',running);
  $('pTxt').textContent=!T?'Siap. Belum ada proses.':running?`Memproses (${D+F+1}/${T})…`:`Selesai · ${D} berhasil, ${F} gagal${S?`, ${S} dihentikan`:''}`;
  const has=Q.some(x=>x.status==='ok');['cpAll','exTxt','exCsv','exJson'].forEach(i=>$(i).disabled=!has);$('exTxt').disabled=running||!resultList().length}
$('clrQ').onclick=()=>{if(running){toast('Tunggu proses selesai');return}Q=[];renderQueue()};
const setRun=on=>{running=on;$('go').disabled=on;$('stop').disabled=!on};

async function start(){
  if(running)return;
  const uniq=[...new Set(parseIds($('ids').value))];
  if(!uniq.length){toast('Masukkan minimal satu Asset ID');return}
  const up=$('up').checked;
  if(up&&!ME.api_key){log('Isi API key & target dulu di menu Setup.','err');toast('Isi dulu Setup Roblox');return}
  if(up&&!ME.vip&&ME.used>=ME.limit){log(`Jatah gratis ${ME.limit}x per 24 jam habis. Tunggu reset atau upgrade VIP.`,'err');toast('Jatah gratis habis');return}
  if (!ME.vip) {
    const leftQuota = Math.max(0, (ME.limit || 10) - (ME.used || 0));
    if (uniq.length > leftQuota) {
      log('Kuota mu tidak mencukupi, silahkan beli VIP untuk fitur unlimited!', 'err');
      toast('Kuota mu tidak mencukupi, silahkan beli VIP untuk fitur unlimited!');
      return;
    }
  }
  const mx=maxIds(),ids=uniq;
  // unlimited: tidak ada potong ID
  // Simpan semua ID, tidak render antrian
  const allIds=ids;
  const nameMap=parseNameMap($('ids').value);
  let allResults=[];
  stopReq=false;setRun(true);
  // Reset progress dengan nama kustom jika ada
  Q=allIds.map(id=>({id,name:nameMap[id]||'',status:'wait',pct:0}));
  paintProg2(0,allIds.length,0,0);
  log(`Memulai proses untuk ${allIds.length} asset…`);
  const name=allIds.length===1?$('nm').value.trim():'';
  const CHUNK=30;
  const chunks=[];
  for(let i=0;i<allIds.length;i+=CHUNK)chunks.push(allIds.slice(i,i+CHUNK));

  // Tunggu upload 1 batch (30 ID) sampai semua dapat ID baru / gagal, baru lanjut batch berikutnya
  const waitBatch=async(ids,label)=>{
    const set=new Set(ids.map(String));
    const pend=()=>allResults.filter(r=>set.has(String(r.id))&&r.ok&&r.new_id==='pending'&&r.op);
    if(!up||!pend().length)return;
    log(`${label}: ${pend().length} asset masih diproses Roblox, menunggu ID baru…`,'w');
    const t0=Date.now();let wait=3000;
    while(pend().length&&!stopReq&&Date.now()-t0<600000){
      await new Promise(r=>setTimeout(r,wait));wait=Math.min(wait+1500,8000);
      const list=pend();
      try{
        const d=await api('/api/resolve',{items:list.map(r=>({id:String(r.id),op:r.op}))});
        (d.results||[]).forEach(x=>{
          const r=list.find(p=>String(p.id)===String(x.id));if(!r)return;
          if(x.state==='done'){r.new_id=String(x.new_id);log(`ID ${r.id} selesai → ID baru ${x.new_id}`)}
          else if(x.state==='fail'){r.ok=false;r.new_id='';r.error=x.error||'Gagal diproses Roblox';log(`ID ${r.id} gagal: ${r.error}`,'err')}
        });
      }catch(e){log('Cek status error: '+e.message,'err')}
      const ok2=allResults.filter(r=>r.ok&&r.new_id!=='pending').length,f2=allResults.filter(r=>!r.ok).length;
      paintProg2(ok2+f2,allIds.length,ok2,f2);
    }
    pend().forEach(r=>{r.ok=false;r.new_id='';r.error=stopReq?'Dihentikan sebelum ID baru keluar.':'Masih diproses Roblox >10 menit. Cek Creator Hub → Creations nanti.'});
  };
  for(let ci=0;ci<chunks.length;ci++){
    if(stopReq)break;
    const chunk=chunks[ci];
    const doneNow=allResults.filter(r=>r.ok).length;
    const failNow=allResults.filter(r=>!r.ok).length;
    log(`Batch ${ci+1}/${chunks.length}: ${chunk.length} ID…`);
    paintProg2(doneNow+failNow,allIds.length,doneNow,failNow);
    try{
      const d=await api('/api/process',{asset_ids:chunk.join(' '),upload:up,name,asset_type:typeSel.value});
      const results=d.results||[];
      results.forEach(r=>{
        const it=Q.find(x=>x.id===String(r.id));
        if(it){
          it.newId=r.new_id?String(r.new_id):'';
          const noNew=!!r.ok&&up&&!/^\d+$/.test(it.newId)&&it.newId!=='pending';
          it.status=r.ok&&!noNew?'ok':'fail';
          it.name=nameMap[it.id]||r.name||it.name||'Roblox Asset';
          it.type=r.type||it.type||'Asset';
          it.err=r.error||'';
        }
        if(nameMap[r.id])r.name=nameMap[r.id];
        allResults.push(r);
      });
    }catch(e){
      log(`Batch ${ci+1} error: ${e.message}`,'err');
      chunk.forEach(id=>allResults.push({id,ok:false,error:e.message}));
    }
    await waitBatch(chunk,`Batch ${ci+1}/${chunks.length}`);
    if(!stopReq&&ci<chunks.length-1)log(`Batch ${ci+1}/${chunks.length} selesai, lanjut batch berikutnya…`);
    const D2=allResults.filter(r=>r.ok).length;
    const F2=allResults.filter(r=>!r.ok).length;
    paintProg2(D2+F2,allIds.length,D2,F2);
  }

  setRun(false);
  const D=allResults.filter(r=>r.ok).length;
  const F=allResults.filter(r=>!r.ok).length;
  paintProg2(allIds.length,allIds.length,D,F);
  log(stopReq?'Proses dihentikan.':`Selesai: ${D}/${allIds.length} berhasil.`,stopReq?'w':'');
  toast(stopReq?'Dihentikan':`Selesai: ${D}/${allIds.length} berhasil`);

  // Render antrian hanya hasil akhir dengan nama aset
  Q=allResults.map(r=>({
    id:String(r.id),status:r.ok?'ok':'fail',
    name:nameMap[r.id]||r.name||'Roblox Asset',
    type:r.type||'Asset',
    newId:r.new_id?String(r.new_id):'',
    err:r.error||'',creator:r.creator||'',pct:100,el:null
  }));
  renderQueue();

  const rl=resultList();
  if(up&&rl.length)autoTxt(rl);
  await loadMe();render();
}
$('go').onclick=start;
$('stop').onclick=()=>{stopReq=true;$('stop').disabled=true;log('Berhenti setelah asset yang sedang berjalan…','w')};
$('info').onclick=async()=>{const id=parseIds($('ids').value)[0];if(!id){toast('Isi Asset ID dulu');return}
  try{const d=await api('/api/assetinfo?id='+id);log(`INFO ${id}: ${d.name} · ${d.type} · oleh ${d.creator}`)}catch(e){log(`INFO ${id}: ${e.message}`,'err')}};
const done=()=>Q.filter(x=>x.status==='ok');
/* pasangan ID lama -> ID baru: selalu dari item antrian yang sama (id & newId satu objek), hanya yang sukses dan punya ID baru berupa angka */
const pairList=()=>Q.filter(x=>x.status==='ok'&&/^\d+$/.test(String(x.newId||''))).map(x=>({old:x.id,neu:String(x.newId),name:x.name||'Roblox Asset',type:x.type||'Asset'}));
/* isi TXT: format sama dengan hasil_spoof.txt di bot Discord, termasuk yang gagal */
function hasNew(x){return x.status==="ok"&&/^[0-9]+$/.test(String(x.newId||""))}
function resultList(){return Q.filter(x=>x.status==="ok"||x.status==="fail")}
function spoofTxt(list){
const line=v=>String(v||"").replace(/[\r\n]+/g," ").trim();
const ok=list.filter(hasNew).length,eq="=".repeat(55);
let t=eq+"\nQUANTUM SPOOFER - HASIL SPOOF ASSET ROBLOX\n"+eq+"\n";
t+="Total Aset    : "+list.length+"\nBerhasil      : "+ok+"\nGagal         : "+(list.length-ok)+"\nTanggal       : "+new Date().toLocaleString("id-ID")+"\n"+"-".repeat(55)+"\n\n";
list.forEach((x,i)=>{
t+="["+(i+1)+"] Judul: "+(line(x.name)||"Asset")+"\n    ID Asli        : "+x.id+"\n";
if(hasNew(x)){t+="    ID Hasil Spoof : "+x.newId+"\n";if(x.creator)t+="    Creator Asli   : "+line(x.creator)+"\n"}
else t+="    Status         : GAGAL ("+(line(x.err)||"Gagal diproses")+")\n";
t+="\n"});
return t+eq+"\n";
}
const stamp=()=>{const d=new Date();return `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`};
function autoTxt(list){save(`hasil_spoof_${stamp()}.txt`,spoofTxt(list),"text/plain");
const ok=list.filter(hasNew).length;log(`File TXT otomatis diunduh: ${ok} berhasil, ${list.length-ok} gagal.`);toast("File TXT hasil spoof diunduh")}
$('cpAll').onclick=()=>{const l=done().filter(x=>x.newId).map(x=>x.newId);if(!l.length){toast('Belum ada ID baru');return}copy(l.join('\n'),`${l.length} ID baru disalin`)};
$('exTxt').onclick=()=>{const l=resultList();if(!l.length){toast('Belum ada hasil');return}save('hasil_spoof.txt',spoofTxt(l),'text/plain')};
const csvc=v=>{v=String(v==null?'':v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
$('exCsv').onclick=()=>save('hasil-spoof.csv',['id_lama,id_baru,nama,tipe'].concat(done().map(x=>[x.id,x.newId,x.name,x.type].map(csvc).join(','))).join('\n'),'text/csv');
$('exJson').onclick=()=>save('hasil-spoof.json',JSON.stringify(done().map(x=>({id_lama:x.id,id_baru:x.newId||null,nama:x.name||null,tipe:x.type||null})),null,2),'application/json');


/* ───────── upload: audio & decal ───────── */
const fdApi=async(u,fd)=>{const r=await fetch(u,{method:'POST',headers:{'X-Requested-With':'fetch'},body:fd});let d={};try{d=await r.json()}catch(e){}if(!r.ok)apiFail(r,d);return d};
const fmtT=s=>{s=Math.round(s);return Math.floor(s/60)+':'+pad(s%60)};
const msg=(id,t,bad)=>{const m=$(id);m.textContent=t||'';m.className='msg'+(bad?' err':'')};
document.querySelectorAll('[data-ut]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-ut]').forEach(x=>x.classList.toggle('on',x===b));show($('ut-audio'),b.dataset.ut==='audio');show($('ut-decal'),b.dataset.ut==='decal');show($('ut-model'),b.dataset.ut==='model')});
document.querySelectorAll('[data-as]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-as]').forEach(x=>x.classList.toggle('on',x===b));show($('as-link'),b.dataset.as==='link');show($('as-file'),b.dataset.as==='file');show($('aFileActions'),b.dataset.as==='file')});
const srcMode=()=>document.querySelector('[data-as].on').dataset.as;
function upNote(){const t=ME.tools||{};const w=[];if(!t.ffmpeg)w.push('ffmpeg belum terpasang di server (audio tidak bisa diproses).');if(!t.ytdlp)w.push('yt-dlp belum terpasang (link YouTube/TikTok tidak bisa dipakai).');
  $('upNote').textContent=w.join(' ')||(ME.vip?'VIP: upload tanpa batas harian.':`Tiap upload ke Roblox memakai 1 jatah (sisa ${Math.max(0,ME.limit-ME.used)}/${ME.limit}; habis = tunggu 24 jam). Proses convert tidak memakai jatah.`)}
/* PlaybackSpeed */
const SPD_PICKS=[0.25,0.3,0.35,0.4,0.43,0.5,0.6,0.75];
const spd=()=>{const v=parseFloat(String($('aSpd').value).replace(',','.'));return v>=0.1&&v<=1?Math.round(v*1000)/1000:0};
function spdHint(){const v=spd(),on=$('aConv').checked;show($('aSpeedBox'),on);
  document.querySelectorAll('.pk').forEach(b=>b.classList.toggle('on',+b.dataset.v===v));
  $('aHint').textContent=v?`Audio dipercepat ${(1/v).toFixed(2)}× (nada ikut naik). Di Roblox set Sound.PlaybackSpeed = ${v} supaya kembali normal.`:'Isi PlaybackSpeed antara 0.1 dan 1.0.'}
SPD_PICKS.forEach(v=>$('aPicks').append(h('button',{class:'pk',type:'button','data-v':v,onclick:()=>{$('aSpd').value=v;spdHint()}},String(v))));
$('aSpd').oninput=spdHint;$('aConv').onchange=spdHint;spdHint();
/* file audio */
let AF=null;
function pickAudio(f){if(!f)return;const mx=(ME.tools&&ME.tools.max_mb)||25;if(f.size>mx*1048576){toast(`File terlalu besar (maks ${mx} MB)`);return}AF=f;$('aFileName').textContent=f.name;$('aFileHint').textContent=(f.size/1048576).toFixed(1)+' MB · siap diproses';show($('aFileActions'),true)}
$('aFile').onchange=e=>{pickAudio(e.target.files[0]);e.target.value=''};
const adr=$('aDrop');['dragenter','dragover'].forEach(v=>adr.addEventListener(v,e=>{e.preventDefault();adr.classList.add('over')}));
['dragleave','drop'].forEach(v=>adr.addEventListener(v,e=>{e.preventDefault();adr.classList.remove('over')}));adr.addEventListener('drop',e=>pickAudio(e.dataTransfer.files[0]));
/* proses audio */
let AO=null,aBusy=false;
$('aGo').onclick=async()=>{
  if(aBusy)return;const conv=$('aConv').checked,v=spd(),link=$('aLink').value.trim();
  if(conv&&!v){msg('aMsg','PlaybackSpeed harus antara 0.1 dan 1.0.',1);return}
  if(srcMode()==='link'&&!link){msg('aMsg','Tempel link YouTube / TikTok dulu.',1);return}
  if(srcMode()==='file'&&!AF){msg('aMsg','Pilih file audio dulu.',1);return}
  const fd=new FormData();fd.append('convert',conv?'1':'0');fd.append('speed',v||'');fd.append('name',$('aName').value.trim());
  if(srcMode()==='link')fd.append('link',link);else fd.append('file',AF,AF.name);
  aBusy=true;$('aGo').disabled=true;show($('aBar'),true);show($('aRes'),false);show($('aDone'),false);msg('aMsg',srcMode()==='link'?'Mengunduh & mengonversi… (bisa 10–60 detik)':'Mengonversi audio…');
  try{const d=await fdApi('/api/upload/audio/prepare',fd);AO=d;
    msg('aMsg','Selesai diproses.');show($('aRes'),true);
    $('aInfo').textContent=`${d.name} · ${fmtT(d.dur_src)} → ${fmtT(d.dur_out)} · ${(d.size/1048576).toFixed(2)} MB`+(d.speed?` · dipercepat ${d.factor}× (PlaybackSpeed ${d.speed})`:' · tanpa percepatan');
    const pl=$('aPlayer');pl.src='/api/preview/'+encodeURIComponent(d.file);
    const r=d.speed||1;pl.defaultPlaybackRate=r;pl.playbackRate=r;pl.preservesPitch=false;pl.webkitPreservesPitch=false;pl.mozPreservesPitch=false;
    $('aPrevNote').textContent=(d.speed?`Pratinjau diputar pada ${d.speed}× — begini kira-kira bunyinya di Roblox.`:'')+(d.too_long?` ⚠  Durasi ${fmtT(d.dur_out)} melebihi ${fmtT(d.max_sec)}; Roblox mungkin menolak. Pakai PlaybackSpeed lebih besar atau potong audio.`:'');
    $('aDl').href='/api/files/'+encodeURIComponent(d.file);$('aSend').disabled=false;
  }catch(e){msg('aMsg',e.message,1)}
  aBusy=false;$('aGo').disabled=false;show($('aBar'),false)};
$('aSend').onclick=async()=>{
  if(!AO||aBusy)return;if(!ME.api_key){msg('aMsg','Isi API key & target dulu di menu Setup.',1);return}
  aBusy=true;$('aSend').disabled=true;show($('aBar'),true);msg('aMsg','Mengunggah ke Roblox… (moderasi audio bisa sampai 1–2 menit)');
  try{const d=await api('/api/upload/audio/send',{file:AO.file,name:$('aName').value.trim()||AO.name});
    msg('aMsg','Upload berhasil.');$('aId').textContent=d.asset_id;AUDIO_LAST={title:$('aName').value.trim()||AO.name,id:d.asset_id,speed:AO.speed||1};show($('aDone'),true);
    $('aSnip').textContent=`local s = Instance.new("Sound")\ns.SoundId = "rbxassetid://${d.asset_id}"\n`+(AO.speed?`s.PlaybackSpeed = ${AO.speed}\n`:'')+`s.Parent = workspace\ns:Play()`;
    toast('Audio berhasil diupload');await loadMe();render();upNote();
  }catch(e){msg('aMsg',e.message,1);$('aSend').disabled=false}
  aBusy=false;show($('aBar'),false)};
$('aCpId').onclick=()=>copy($('aId').textContent,'ID disalin');$('aCpSnip').onclick=()=>copy($('aSnip').textContent,'Script disalin');
/* TXT hasil audio: judul + ID + PlaybackSpeed */
const AUDIO_TXT_HEAD='=== MCHLERN STUDIO AUDIO BYPASS RESULTS ===\n\n';
let AUDIO_LAST=null;
function audioTxt(no,title,id,speed,err){const one=s=>String(s||'').replace(/\s+/g,' ').trim();
return no+'. Judul: '+(one(title)||'Audio')+'\n   ID: '+(id||('GAGAL'+(err?' ('+one(err).slice(0,150)+')':'')))+'\n   PlaybackSpeed: '+speed+'\n\n'}
$('aCpId').after(h('button',{class:'btn sm',type:'button',onclick:()=>{if(!AUDIO_LAST)return toast('Belum ada hasil upload');save('mchlern_audio_'+AUDIO_LAST.id+'.txt',AUDIO_TXT_HEAD+audioTxt(1,AUDIO_LAST.title,AUDIO_LAST.id,AUDIO_LAST.speed),'text/plain;charset=utf-8')}},'Download .txt'));

/* decal */
let DF=null;
function pickDecal(f){if(!f)return;const mx=(ME.tools&&ME.tools.max_mb)||25;if(!/^image\/(png|jpeg|bmp)$/.test(f.type)&&!/\.(png|jpe?g|bmp)$/i.test(f.name)){toast('Format harus PNG, JPG, atau BMP');return}
  if(f.size>mx*1048576){toast(`File terlalu besar (maks ${mx} MB)`);return}DF=f;$('dFileName').textContent=f.name;
  const old=$('dPrev').src;if(old&&old.startsWith('blob:'))URL.revokeObjectURL(old);$('dPrev').src=URL.createObjectURL(f);show($('dPrevBox'),true);show($('dDone'),false);msg('dMsg','')}
$('dFile').onchange=e=>{pickDecal(e.target.files[0]);e.target.value=''};
const ddr=$('dDrop');['dragenter','dragover'].forEach(v=>ddr.addEventListener(v,e=>{e.preventDefault();ddr.classList.add('over')}));
['dragleave','drop'].forEach(v=>ddr.addEventListener(v,e=>{e.preventDefault();ddr.classList.remove('over')}));ddr.addEventListener('drop',e=>pickDecal(e.dataTransfer.files[0]));
let dBusy=false;
$('dGo').onclick=async()=>{
  if(dBusy)return;if(!DF){msg('dMsg','Pilih gambar dulu.',1);return}if(!ME.api_key){msg('dMsg','Isi API key & target dulu di menu Setup.',1);return}
  const fd=new FormData();fd.append('name',$('dName').value.trim());fd.append('file',DF,DF.name);
  dBusy=true;$('dGo').disabled=true;show($('dBar'),true);show($('dDone'),false);msg('dMsg','Mengunggah ke Roblox…');
  try{const d=await fdApi('/api/upload/decal',fd);msg('dMsg','Upload berhasil.');$('dId').textContent=d.asset_id;show($('dDone'),true);toast('Decal berhasil diupload');await loadMe();render();upNote()}
  catch(e){msg('dMsg',e.message,1)}
  dBusy=false;$('dGo').disabled=false;show($('dBar'),false)};
$('dCpId').onclick=()=>copy($('dId').textContent,'ID disalin');$('dCpUri').onclick=()=>copy('rbxassetid://'+$('dId').textContent,'Disalin');

/* model (.rbxm) */
let MF=null;
function pickModel(f){if(!f)return;const mx=(ME.tools&&ME.tools.max_model_mb)||20;
  if(!/\.rbxmx?$/i.test(f.name)){toast('Format harus .rbxm');return}
  if(f.size>mx*1048576){toast(`File terlalu besar (maks ${mx} MB)`);return}
  MF=f;$('mFileName').textContent=f.name;$('mFileHint').textContent=(f.size/1048576).toFixed(2)+' MB · siap diupload';show($('mDone'),false);msg('mMsg','')}
$('mFile').onchange=e=>{pickModel(e.target.files[0]);e.target.value=''};
const mdr=$('mDrop');['dragenter','dragover'].forEach(v=>mdr.addEventListener(v,e=>{e.preventDefault();mdr.classList.add('over')}));
['dragleave','drop'].forEach(v=>mdr.addEventListener(v,e=>{e.preventDefault();mdr.classList.remove('over')}));mdr.addEventListener('drop',e=>pickModel(e.dataTransfer.files[0]));
let mBusy=false;
$('mGo').onclick=async()=>{
  if(mBusy)return;if(!MF){msg('mMsg','Pilih file .rbxm dulu.',1);return}if(!ME.api_key){msg('mMsg','Isi API key & target dulu di menu Setup.',1);return}
  const fd=new FormData();fd.append('name',$('mdName').value.trim());fd.append('file',MF,MF.name);
  mBusy=true;$('mGo').disabled=true;show($('mBar'),true);show($('mDone'),false);msg('mMsg','Mengunggah ke Roblox… (bisa sampai 1–2 menit)');
  try{const d=await fdApi('/api/upload/model',fd);msg('mMsg','Upload berhasil.');$('mId').textContent=d.asset_id;
    $('mSnip').textContent=`local InsertService = game:GetService("InsertService")\nlocal model = InsertService:LoadAsset(${d.asset_id})\nmodel.Parent = workspace`;
    show($('mDone'),true);toast('Model berhasil diupload');await loadMe();render();upNote()}
  catch(e){msg('mMsg',e.message,1)}
  mBusy=false;$('mGo').disabled=false;show($('mBar'),false)};
$('mCpId').onclick=()=>copy($('mId').textContent,'ID disalin');$('mCpUri').onclick=()=>copy('rbxassetid://'+$('mId').textContent,'Disalin');$('mCpSnip').onclick=()=>copy($('mSnip').textContent,'Script disalin');

/* ───────── setup, vip, owner ───────── */
$('save').onclick=async()=>{const m=$('cmsg');try{await api('/api/setup',{api_key:$('ak').value,target_id:$('ti').value,target_type:$('tt').value});$('ak').value='';m.className='msg';m.textContent='Tersimpan.';await loadMe();render()}catch(e){m.className='msg err';m.textContent=e.message}};
$('rst').onclick=async()=>{if(!confirm('Hapus API key dan Target ID dari akun ini?'))return;const m=$('cmsg');try{await api('/api/reset',{});$('ak').value='';$('ti').value='';await loadMe();render();m.className='msg';m.textContent='API key dan Target ID sudah dihapus.'}catch(e){m.className='msg err';m.textContent=e.message}};


/* ───────── V10: spoof terbuka untuk free (pakai limit), grant khusus VIP ───────── */
function spoofGate(){const lock=!!ME.logged_in&&!ME.vip&&!ME.banned;
  show($('spoofLock'),false);show($('spoofBody'),true);document.body.classList.toggle('novip',lock);
  $('spoofTileSm').textContent=lock?`Gratis ${ME.limit}x / 24 jam`:'Tempel ID, unduh & unggah ulang';
  const grSm=$('grantTileSm');if(grSm)grSm.textContent=lock?'Khusus VIP':'Izin Animasi & Audio ke game target';
  if($('grantLock')&&$('grantContent')){ show($('grantLock'),lock); show($('grantContent'),!lock); }}

/* ───────── V8: layar maintenance & ban ───────── */
let mtT=null;
async function refreshMe(){try{ME=await api('/api/me');render()}catch(e){}}
function showMaint(m){ME.maintenance={on:true,msg:m};gateUI()}
function gateUI(){const mt=ME.maintenance||{},ban=!!ME.banned,lock=!!mt.on&&!ME.owner&&!ban;
  show($('maint'),lock);show($('banned'),ban);show($('ownBar'),!!(ME.owner&&mt.on));
  document.body.classList.toggle('locked',lock||ban);
  if(mt.msg)$('maintMsg').textContent=mt.msg;
  show($('maintOwn'),!ME.logged_in);
  if(ban){$('banReason').textContent=ME.ban_reason?'Alasan: '+ME.ban_reason:'';banContact()}
  clearInterval(mtT);if(lock)mtT=setInterval(refreshMe,15000)}
function banContact(){const t=`Halo Med Studio, akun saya di-ban dan saya mau mengajukan banding.\nNama: ${ME.name||'-'}\nDiscord ID: ${ME.id||'-'}`;$('banWa').href=`https://wa.me/${WA}?text=${encodeURIComponent(t)}`}
if($('maintReload'))$('maintReload').onclick=()=>location.reload();
if($('banOut'))$('banOut').onclick=async()=>{try{await api('/api/logout',{})}catch(e){}location.href='/'};

/* ───────── loading screen ───────── */
const ld=$('ld'),T0=performance.now();let lp=0,lt=88,fin=false;const MSG=['MENYIAPKAN','MEMERIKSA SESI','MEMUAT TAMPILAN','HAMPIR SELESAI'];
const lti=setInterval(()=>{lp+=(lt-lp)*(fin?.22:.045);const v=Math.min(100,Math.round(lp));$('ldn').textContent=v;$('ldb').style.width=lp+'%';
  $('ldt').textContent=MSG[fin?3:lp<30?0:lp<60?1:2];
  if(fin&&lp>=99.4){clearInterval(lti);$('ldn').textContent=100;$('ldb').style.width='100%';setTimeout(()=>ld.classList.add('go'),260);setTimeout(()=>ld.remove(),1500)}},32);
function finishLoader(){if(fin)return;fin=true;lt=100}
setTimeout(finishLoader,6500);

/* ───────── boot ───────── */
(async()=>{
  const minWait=new Promise(r=>setTimeout(r,Math.max(0,1900-(performance.now()-T0))));
  await Promise.all([loadMe(),minWait]);render();
  if(/[?&]err/.test(location.search)){toast('Login Discord gagal, coba lagi.');history.replaceState(null,'','/')}
  go(location.hash.slice(1)||'home',false);
  finishLoader();
})();


/* ───────── V6: statistik beranda, hitung mundur limit, Buy VIP ───────── */
let PLANS=[],PROMO=null;
const rp=n=>'Rp'+n.toLocaleString('id-ID');
let WA='6282174905591',selPlan=null,cdT=null;
function countTo(el,n){const from=+el.dataset.v||0;el.dataset.v=n;if(from===n){el.textContent=n.toLocaleString('id-ID');return}
  const t0=performance.now(),D=800;(function f(t){const k=Math.min(1,(t-t0)/D),e=1-Math.pow(1-k,3);el.textContent=Math.round(from+(n-from)*e).toLocaleString('id-ID');if(k<1)requestAnimationFrame(f)})(t0)}
let statsAt=0,statsD=null;
async function loadStats(){try{if(Date.now()-statsAt>8000||!statsD){statsAt=Date.now();statsD=api('/api/stats').catch(e=>{statsD=null;throw e})}const d=await statsD;countTo($('stV'),d.visitors);countTo($('stVip'),d.vip);if($('stSp'))countTo($('stSp'),d.spoof_total||0);if($('stUp'))countTo($('stUp'),d.upload_total||0);if(d.wa)WA=d.wa;PLANS=(d.plans&&d.plans.length)?d.plans:[{d:3,label:'3 Hari',price:15000,final:15000},{d:7,label:'1 Minggu',price:30000,final:30000},{d:30,label:'1 Bulan',price:60000,final:60000},{d:60,label:'2 Bulan',price:100000,final:100000}];PROMO=d.promo||null;if(selPlan)selPlan=PLANS.find(x=>x.d===selPlan.d)||null;buildPlans();promoUI();buyUpdate();contactUpdate();
    if (!$('p-buy') || $('p-buy').classList.contains('hide')) return; // QRIS hanya dimuat saat halaman beli dibuka
    const qv = d.qris_version || Date.now();
    const qUrl = '/static/qris.jpg?v=' + qv;
    if ($('qrisImg')) $('qrisImg').src = qUrl;
    if ($('qrisLink')) $('qrisLink').href = qUrl;
    if ($('qrisDl')) $('qrisDl').href = qUrl;
}catch(e){}}
function fmtDur(s){s=s||0;const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);return d?`${d} hari ${h} jam`:h?`${h} jam ${m} menit`:`${Math.max(1,m)} menit`}
const fmtClock=s=>pad(Math.floor(s/3600))+':'+pad(Math.floor(s%3600/60))+':'+pad(s%60);
function limitUI(){clearInterval(cdT);
  if(!ME.logged_in){$('stLim').textContent='10x';$('stLimT').textContent='Jatah gratis / 24 jam';return}
  if(ME.vip){$('stLim').textContent='∞';$('stLimT').textContent=ME.owner?'Limit · Owner':'Limit · VIP';if(ME.vip_secs!=null)$('planTxt').textContent='Aktif · sisa '+fmtDur(ME.vip_secs);return}
  const left=Math.max(0,ME.limit-ME.used);$('stLim').textContent=left+'/'+ME.limit;$('stLimT').textContent='Sisa limit';
  if(left===0&&ME.reset_in>0){const end=Date.now()+ME.reset_in*1000;
    const tick=()=>{const r=Math.max(0,Math.round((end-Date.now())/1000));$('planTxt').textContent='Limit habis · reset dalam '+fmtClock(r);$('stLimT').textContent='Reset '+fmtClock(r);
      if(r<=0){clearInterval(cdT);loadMe().then(render)}};tick();cdT=setInterval(tick,1000)}}
function buildPlans(){const w=$('plans');if(!w)return;w.replaceChildren();
  PLANS.forEach(p=>{const disc=p.final<p.price;w.append(h('button',{class:'plan-c',type:'button','data-d':p.d,onclick:()=>{selPlan=p;buyUpdate()}},
    p.d===30?h('span',{class:'ribbon'},'Paling hemat'):null,disc&&PROMO?h('span',{class:'ptag'},'-'+PROMO.percent+'%'):null,h('small',{class:'pd'},p.label),
    disc?h('s',{class:'old'},rp(p.price)):null,h('b',{},rp(p.final)),h('small',{class:'mut'},p.d>=9999?'Selamanya':'≈ '+rp(Math.round(p.final/p.d))+' / hari')))})}
function buyUpdate(){document.querySelectorAll('.plan-c').forEach(b=>b.classList.toggle('on',!!selPlan&&+b.dataset.d===selPlan.d));
  const a=$('bWa');if(!a)return;const disc=!!selPlan&&selPlan.final<selPlan.price&&!!PROMO;
  $('bSel').textContent=selPlan?`Paket ${selPlan.label} · ${rp(selPlan.final)}${disc?' (promo -'+PROMO.percent+'%)':''}`:'Belum dipilih.';$('bAmt').textContent=selPlan?rp(selPlan.final):'—';
  a.classList.toggle('off',!selPlan);
  if(selPlan){const t=`Halo Admin MCHLERN STUDIO,\n\nSAYA SUDAH MELAKUKAN PEMBAYARAN SEBESAR ${rp(selPlan.final)} (${selPlan.label.toUpperCase()}) VIA QRIS.\n\nINI ID DISCORD SAYA: ${ME.id||'-'}\nUsername: ${ME.name||'-'}`+(disc?`\nPromo: ${PROMO.name} (-${PROMO.percent}%)`:'')+`\n\nMohon segera diproses dan diaktifkan status VIP akun saya. Bukti transfer sudah saya lampirkan di chat ini. Terima kasih!`;a.href=`https://wa.me/${WA}?text=${encodeURIComponent(t)}`}else a.href='#'}
$('bWa').onclick=e=>{
  if(!selPlan){e.preventDefault();toast('Pilih paket dulu');return}
  if(ME.id){copy(String(ME.id),'ID Discord disalin ke clipboard!')}
};
$('bCopy').onclick=()=>copy(String(ME.id||''),'ID Discord disalin');
function contactUpdate(){if(ME.banned)banContact();const a=$('vWa');if(!a)return;$('vId').textContent=ME.id||'—';
  if(ME.logged_in){const t=`Halo Admin MCHLERN STUDIO, saya mau order / konfirmasi VIP.\nNama: ${ME.name||'-'}\nDiscord ID: ${ME.id}\nTolong aktifkan VIP ke akun Discord saya.`;a.href=`https://wa.me/${WA}?text=${encodeURIComponent(t)}`}else a.href='#'}
function promoUI(){const sub=PROMO?(PROMO.secs_left==null?'Berlaku sampai promo dimatikan.':'Berakhir dalam '+fmtDur(PROMO.secs_left)+'.'):'';
  show($('promoBar'),!!PROMO);show($('buyPromo'),!!PROMO);
  if(PROMO){const t=`${PROMO.name} · diskon ${PROMO.percent}%`;$('pbT').textContent=t;$('pbS').textContent=sub;$('bpT').textContent=t;$('bpS').textContent=sub}
  const m=PLANS.length?Math.min(...PLANS.map(p=>p.final)):0;$('buySmall').textContent=m?`Mulai ${rp(m)} · bayar via QRIS`:'Bayar via QRIS'}
$('vCp').onclick=()=>copy(String(ME.id||''),'ID Discord disalin');
$('vRef').onclick=async()=>{await loadMe();render();toast(ME.vip?'VIP aktif':'Belum VIP')};

buildPlans();loadStats();


/* ══════════════════════════════════════════════════════════
   FEATURE 1: SPOOFER SCRIPT AUTO-REPLACE (LUA/LUAU)
   ══════════════════════════════════════════════════════════ */
document.querySelectorAll('[data-tab]').forEach(b => {
  b.addEventListener('click', () => {
    const isScript = b.dataset.tab === 'script';
    const isPaste = b.dataset.tab === 'paste';
    const isFile = b.dataset.tab === 'file';
    const tabScript = $('tab-script');
    if (tabScript) show(tabScript, isScript);
  });
});

const sampleScript = `-- MCHLERN STUDIO Example Script
local SoundService = game:GetService("SoundService")
local sound = Instance.new("Sound")
sound.SoundId = "rbxassetid://18435214221"
sound.PlaybackSpeed = 1.0
sound.Parent = SoundService
sound:Play()

local decal = Instance.new("Decal")
decal.Texture = "rbxassetid://142823291"
decal.Parent = workspace
`;

$('btnSampleScript')?.addEventListener('click', () => {
  $('luaScriptInput').value = sampleScript;
  toast('Contoh script dimuat');
});

$('btnRunScriptReplace')?.addEventListener('click', async () => {
  if (!ME.logged_in) {
    $('gate').classList.remove('hide');
    return;
  }
  const script = $('luaScriptInput').value.trim();
  if (!script) {
    toast('Harap masukkan script terlebih dahulu!');
    return;
  }
  const btn = $('btnRunScriptReplace');
  btn.disabled = true;
  btn.textContent = 'Memproses Script & Spoof ID...';
  
  try {
    const res = await api('/api/spoofer/script-replace', { script });
    if (!res.ok) {
      throw new Error(res.error || 'Gagal memproses script');
    }
    
    $('luaScriptOutput').value = res.replacedScript || '';
    show($('scriptResultBox'), true);
    
    // Render badges
    const badges = $('replaceBadges');
    badges.replaceChildren();
    badges.append(
      h('span', null, `Total ID Ditemukan: ${res.originalCount}`),
      h('span', { style: 'color:#10b981;' }, `✅ Berhasil Diganti: ${res.successCount}`),
      h('span', { style: res.failedCount ? 'color:#ef4444;' : '' }, `❌ Gagal: ${res.failedCount}`)
    );
    
    toast(`Berhasil mengganti ${res.successCount} Asset ID di script!`);
    await loadMe();
    render();
  } catch (err) {
    toast('Gagal: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = '🚀 Scan & Auto-Replace Semua ID';
  }
});

$('btnCopyReplacedScript')?.addEventListener('click', () => {
  const val = $('luaScriptOutput').value;
  if (!val) return toast('Belum ada script untuk disalin!');
  copy(val, 'Script hasil berhasil disalin ke clipboard!');
});

$('btnDownloadLua')?.addEventListener('click', () => {
  const val = $('luaScriptOutput').value;
  if (!val) return toast('Belum ada script untuk diunduh!');
  save('mchlern_spoofed_script.lua', val, 'text/plain');
  toast('File mchlern_spoofed_script.lua diunduh');
});

$('btnDownloadTxt')?.addEventListener('click', () => {
  const val = $('luaScriptOutput').value;
  if (!val) return toast('Belum ada script untuk diunduh!');
  save('mchlern_spoofed_script.txt', val, 'text/plain');
  toast('File mchlern_spoofed_script.txt diunduh');
});


/* ══════════════════════════════════════════════════════════
   FEATURE 2: AUDIO BYPASS STACKING (CARD STACKING)
   ══════════════════════════════════════════════════════════ */
let AUDIO_CARDS = [];

function renderAudioStack() {
  const container = $('audioStackContainer');
  container.replaceChildren();
  
  const count = AUDIO_CARDS.length;
  show($('batchAudioAction'), count > 0);
  if ($('batchAudioCount')) {
    $('batchAudioCount').textContent = `${count} Lagu dalam antrean`;
  }
  
  AUDIO_CARDS.forEach((item, idx) => {
    const card = h('div', { class: 'audio-card' });
    
    const thumb = h('img', {
      class: 'audio-card-thumb',
      src: item.thumbnail || '/static/logo.png',
      alt: 'Thumbnail'
    });
    
    const body = h('div', { class: 'audio-card-body' });
    
    const titleInput = h('input', {
      class: 'audio-card-title-input',
      value: item.title,
      placeholder: 'Judul Lagu (Bisa diedit)...'
    });
    titleInput.oninput = (e) => { item.title = e.target.value; };
    
    const meta = h('div', { class: 'mut', style: 'font-size:11.5px;' },
      `Durasi: ${item.durationFormatted || '-'} · ${item.url}`
    );
    
    body.append(titleInput, meta);
    
    const delBtn = h('button', {
      class: 'audio-card-del',
      type: 'button',
      onclick: () => {
        AUDIO_CARDS.splice(idx, 1);
        renderAudioStack();
        toast('Lagu dihapus dari antrean');
      }
    }, 'Hapus');
    
    card.append(thumb, body, delBtn);
    container.append(card);
  });
}

$('btnAddAudioCard')?.addEventListener('click', async () => {
  if (!ME.logged_in) {
    $('gate').classList.remove('hide');
    return;
  }
  const input = $('aLink');
  const url = input.value.trim();
  if (!url) {
    toast('Tempel link YouTube / video dulu!');
    return;
  }
  
  const btn = $('btnAddAudioCard');
  btn.disabled = true;
  btn.textContent = 'Mengambil...';
  
  try {
    const res = await api('/api/audio/fetch-info', { url });
    if (!res.ok) {
      throw new Error(res.error || 'Gagal mengambil info audio');
    }
    
    AUDIO_CARDS.push({
      url: res.url || url,
      title: res.title || 'Audio Roblox ' + (AUDIO_CARDS.length + 1),
      thumbnail: res.thumbnail,
      durationFormatted: res.durationFormatted || '-'
    });
    
    input.value = '';
    renderAudioStack();
    toast('Audio ditambahkan ke antrean stack!');
  } catch (err) {
    toast('Gagal: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Fetch Audio';
  }
});

$('btnUploadAllAudio')?.addEventListener('click', async () => {
  if (!AUDIO_CARDS.length) {
    toast('Antrean audio masih kosong!');
    return;
  }
  if (!ME.api_key) {
    toast('Isi API key Roblox di menu Setup dulu!');
    go('setup');
    return;
  }
  
  const btn = $('btnUploadAllAudio');
  btn.disabled = true;
  btn.textContent = 'Memproses Semua Audio...';
  show($('batchAudioBar'), true);
  show($('batchAudioResults'), false);
  
  try {
    const items = AUDIO_CARDS.map(c => ({
      url: c.url,
      customTitle: c.title
    }));
    
    const currentSpeed = (typeof spd === 'function' ? spd() : 0.43) || 0.43;
    const res = await api('/api/audio/process-batch', { items, speed: currentSpeed });
    if (!res.ok) {
      throw new Error(res.error || 'Gagal memproses audio batch');
    }
    
    let textOut = AUDIO_TXT_HEAD;
    (res.items || []).forEach((item, idx) => {
      textOut += audioTxt(idx + 1, item.title, item.assetId, currentSpeed, item.error);
    });
    
    $('batchAudioOutput').value = textOut;
    show($('batchAudioResults'), true);
    
    AUDIO_CARDS = [];
    renderAudioStack();
    
    toast('Semua audio berhasil di-bypass dan diupload!');
    await loadMe();
    render();
  } catch (err) {
    toast('Error: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Bypass & Upload Semua ke Roblox';
    show($('batchAudioBar'), false);
  }
});

$('btnCopyAudioResults')?.addEventListener('click', () => {
  const val = $('batchAudioOutput').value;
  if (!val) return toast('Belum ada output untuk disalin!');
  copy(val, 'Semua hasil audio disalin!');
});

$('btnDownloadAudioTxt')?.addEventListener('click', () => {
  const val = $('batchAudioOutput').value;
  if (!val) return toast('Belum ada output untuk diunduh!');
  save('mchlern_audio_bypassed.txt', val, 'text/plain;charset=utf-8');
  toast('File mchlern_audio_bypassed.txt diunduh');
});


/* ══════════════════════════════════════════════════════════
   FEATURE 3: TOOLBOX PC SHOPEE-STYLE GRID
   ══════════════════════════════════════════════════════════ */
let TB_STATE = {
  query: 'car',
  cat: 10,
  page: 0,
  limit: 18,
  total: 0
};

async function loadToolbox(page = 0) {
  TB_STATE.page = page;
  const grid = $('tbGrid');
  const loading = $('tbLoading');
  show(loading, true);
  grid.replaceChildren();
  
  const q = $('tbQuery')?.value.trim() || TB_STATE.query || 'car';
  TB_STATE.query = q;
  
  try {
    const res = await api(`/api/toolbox/search?query=${encodeURIComponent(q)}&category=${TB_STATE.cat}&page=${TB_STATE.page}&limit=${TB_STATE.limit}`);
    show(loading, false);
    
    if (!res || !res.items || !res.items.length) {
      grid.append(h('div', { class: 'empty', style: 'grid-column:1/-1;' }, 'Tidak ada asset yang ditemukan untuk kata kunci ini.'));
      return;
    }
    
    TB_STATE.total = res.total || res.items.length;
    $('tbPageLabel').textContent = `Halaman ${TB_STATE.page + 1}`;
    $('tbPrevBtn').disabled = TB_STATE.page <= 0;
    $('tbNextBtn').disabled = res.items.length < TB_STATE.limit;
    
    res.items.forEach(item => {
      const card = h('div', { class: 'shopee-card' });
      
      const thumb = h('img', {
        class: 'shopee-thumb',
        src: item.thumbnail || 'https://images.rbxcdn.com/f04c6778f5f68b3c3756a1ce0ff5c6d3.png',
        alt: item.name,
        loading: 'lazy'
      });
      
      const info = h('div', { class: 'shopee-info' });
      
      const title = h('div', { class: 'shopee-title', title: item.name }, item.name || 'Roblox Asset');
      
      const creator = h('div', { class: 'shopee-creator' },
        h('span', null, item.creator || 'Roblox'),
        item.verified ? h('span', { class: 'badge-v' }, '✓') : null
      );
      
      const meta = h('div', { class: 'shopee-meta' },
        h('span', null, item.votes || '👍 98%'),
        h('span', { class: 'mono', style: 'font-size:10px;' }, '#' + item.id)
      );
      
      const copyBtn = h('button', {
        class: 'btn pri shopee-copy-btn',
        type: 'button',
        onclick: (e) => {
          e.stopPropagation();
          copy(String(item.id), `ID ${item.id} disalin!`);
        }
      }, '📋 Salin ID');
      
      info.append(title, creator, meta, copyBtn);
      card.append(thumb, info);
      grid.append(card);
    });
  } catch (err) {
    show(loading, false);
    grid.append(h('div', { class: 'empty', style: 'grid-column:1/-1;color:var(--err);' }, 'Gagal memuat katalog: ' + err.message));
  }
}

// Bind Toolbox PC Search
$('tbSearchBtn')?.addEventListener('click', () => loadToolbox(0));
$('tbQuery')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') loadToolbox(0);
});

$('tbCatSeg')?.querySelectorAll('button').forEach(btn => {
  btn.addEventListener('click', () => {
    $('tbCatSeg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn));
    TB_STATE.cat = Number(btn.dataset.cat) || 10;
    loadToolbox(0);
  });
});

$('tbPrevBtn')?.addEventListener('click', () => {
  if (TB_STATE.page > 0) loadToolbox(TB_STATE.page - 1);
});

$('tbNextBtn')?.addEventListener('click', () => {
  loadToolbox(TB_STATE.page + 1);
});

// Auto-trigger loadToolbox on page go
const _oldGo = go;
go = function(p, push = true) {
  _oldGo(p, push);
  if (p === 'toolbox' && !$('tbGrid').children.length) {
    loadToolbox(0);
  }
};



/* ══════════════════════════════════════════════════════════════════
   Grant Animasi & Audio (Roblox Open Cloud)
   ══════════════════════════════════════════════════════════════════ */
let currentGrType = 'audio';

$('grTypeSeg')?.querySelectorAll('button').forEach(btn => {
  btn.addEventListener('click', () => {
    $('grTypeSeg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn));
    currentGrType = btn.dataset.type || 'audio';
    const typeLabel = currentGrType === 'animation' ? 'Animasi' : 'Audio';
    $('grIds')?.setAttribute('placeholder', `Tempel Asset ID ${typeLabel} di sini...\nContoh:\n1234567890\n9876543210\nAtau pisahkan dengan koma`);
  });
});

$('grClear')?.addEventListener('click', () => {
  if ($('grGame')) $('grGame').value = '';
  if ($('grIds')) $('grIds').value = '';
  if ($('grMsg')) $('grMsg').textContent = '';
  if($('grCommunity')) $('grCommunity').value = '';
  show($('grBar'), false);
  show($('grRes'), false);
});

$('grGo')?.addEventListener('click', async () => {
  const gameInput = ($('grGame')?.value || '').trim();
  const commInput = ($('grCommunity')?.value || '').trim();
  const game = gameInput || commInput;
  const asset_ids = ($('grIds')?.value || '').trim();
  const type = currentGrType || 'audio';
  const typeName = type === 'animation' ? 'Animasi' : 'Audio';

  if (!game) {
    msg('grMsg', 'Masukkan Place ID / Link Game atau ID / Link Komunitas target Roblox!', 'err');
    return;
  }
  if (!asset_ids) {
    msg('grMsg', `Masukkan minimal 1 Asset ID ${typeName}!`, 'err');
    return;
  }

  const goBtn = $('grGo');
  goBtn.disabled = true;
  show($('grBar'), true);
  show($('grRes'), false);
  msg('grMsg', `Sedang memproses izin permission ${typeName} ke Universe target via Open Cloud...`);

  try {
    const res = await api('/api/grant', { game: gameInput, community: commInput, asset_ids, type });

    show($('grBar'), false);
    goBtn.disabled = false;

    if (!res.ok) {
      msg('grMsg', res.error || 'Gagal memproses grant permission.', 'err');
      return;
    }

    msg('grMsg', res.message || `Berhasil memberikan izin ${res.totalSuccess}/${res.totalRequested} ${res.assetType}!`);
    toast('✅ Grant Permission Berhasil!');

    // Render result card
    if ($('grRes')) {
      show($('grRes'), true);
      if ($('grResGame')) $('grResGame').textContent = res.gameName || 'Roblox Game';
      if ($('grResSub')) $('grResSub').textContent = `Place ID: ${res.placeId} · Universe ID: ${res.universeId}`;
      if ($('grResDetail')) {
        $('grResDetail').textContent = `Status: Berhasil memberikan hak akses permission untuk ${res.totalSuccess} dari ${res.totalRequested} aset ${res.assetType}. Lagu / animasi sekarang dapat dimainkan di game ini!`;
      }
      if ($('grResIds') && res.targetIds) {
        $('grResIds').textContent = res.targetIds.join('\n');
      }
    }
  } catch (err) {
    show($('grBar'), false);
    goBtn.disabled = false;
    msg('grMsg', err.message || 'Terjadi kesalahan sistem saat menghubungi Roblox API.', 'err');
  }
});


/* ══════════════════════════════════════════════════════════════════
   OWNER CONTROL CENTER (Unified Admin Panel)
   ══════════════════════════════════════════════════════════════════ */

let ADM_VIPS = [];

// 1. Sub-Tab Switcher
document.addEventListener('DOMContentLoaded', () => {
  initOwnerPanelEvents();
});

let ownerEventsReady = false;
function initOwnerPanelEvents() {
  // cukup sekali: dipanggil tiap panel dibuka, kalau didaftarkan ulang 1 klik jadi berkali-kali kirim
  if (ownerEventsReady) return;
  ownerEventsReady = true;
  const seg = $('admOwnerSeg');
  if (seg) {
    seg.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn));
        const tab = btn.dataset.otab;
        document.querySelectorAll('.owner-panel').forEach(p => {
          p.classList.toggle('hide', p.id !== 'otab-' + tab);
        });
        if (tab === 'vips') loadAdminVIPs();
        if (tab === 'reminder') loadAdminReminder();
        if (tab === 'broadcast') updateAdminBcastPreview();
        if (tab === 'changelog') initDefaultChangelog();
      });
    });
  }

  // Durasi VIP Segmented Buttons
  $('admVipDaysSeg')?.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
      $('admVipDaysSeg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn));
      if ($('admVipDaysVal')) $('admVipDaysVal').value = btn.dataset.d || '30';
      const custom = btn.dataset.d === 'custom';
      show($('admVipCustom'), custom);
      if (custom) $('admVipCustomDays').focus();
    });
  });

  // Tombol Tambah VIP
  $('btnAdmVipSubmit')?.addEventListener('click', async () => {
    const id = ($('admVipInputId')?.value || '').trim();
    const pick = $('admVipDaysVal').value;
    const days = Number(pick === 'custom' ? $('admVipCustomDays').value.trim() : pick);
    if (!Number.isInteger(days) || days < 1 || days > 9999) {
      msg('admVipAddMsg', 'Jumlah hari harus angka 1 sampai 9999.', 'err');
      return;
    }
    if (!id || !/^\d{15,22}$/.test(id)) {
      msg('admVipAddMsg', 'Masukkan Discord User ID yang valid (17-20 digit angka).', 'err');
      return;
    }
    const btn = $('btnAdmVipSubmit');
    btn.disabled = true;
    msg('admVipAddMsg', 'Sedang mengambil username Discord & menambahkan VIP...');
    try {
      const res = await api('/api/vips/add', { discord_id: id, days });
      btn.disabled = false;
      if (res.ok) {
        const dName = res.user?.discord_name || res.user?.tag || id;
        toast('✅ VIP berhasil ditambahkan untuk ' + dName + '!');
        msg('admVipAddMsg', res.message || `Berhasil menambahkan VIP (${days} hari) untuk ${dName}.`);
        if ($('admVipInputId')) $('admVipInputId').value = '';
        await loadAdminVIPs();
      } else {
        msg('admVipAddMsg', res.error || 'Gagal menambahkan VIP.', 'err');
      }
    } catch (e) {
      btn.disabled = false;
      msg('admVipAddMsg', e.message || 'Terjadi kesalahan sistem.', 'err');
    }
  });

  // Tombol Refresh VIP Table
  $('btnAdmVipReload')?.addEventListener('click', () => loadAdminVIPs());

  // Search Filter Table VIP
  $('admVipFilter')?.addEventListener('input', () => filterAdminVipTable());

  // QRIS Upload
  $('btnAdmSaveQris')?.addEventListener('click', handleAdminQrisUpload);

  // Banner Verify & Invite Bot Upload
  $('btnAdmSaveVerifyBanner')?.addEventListener('click', handleAdminVerifyBannerUpload);
  $('btnAdmSaveInviteBanner')?.addEventListener('click', handleAdminInviteBannerUpload);
  loadAdminVerifyBanner();
  loadAdminInviteBanner();

  // Server Bot Tab
  $('btnAdmRefreshGuilds')?.addEventListener('click', () => loadAdminBotServers());
  $('admBotGuildSearch')?.addEventListener('input', () => filterAdminBotServers());
  $('btnAdmCopyInvite')?.addEventListener('click', () => {
    const u = $('admBotInviteUrl')?.value || '';
    if (!u) return toast('Link invite belum dimuat.');
    navigator.clipboard.writeText(u).then(() => toast('✅ Link invite bot disalin!'));
  });
  seg?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-otab="servers"]');
    if (b) loadAdminBotServers();
  });
  loadAdminBotServers();

  // Chat Bot DC Tab
  $('btnAdmRefreshDcChat')?.addEventListener('click', () => loadAdminDcChat());
  $('admDcChatFilter')?.addEventListener('change', () => renderAdminDcChat());
  seg?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-otab="dcchat"]');
    if (b) loadAdminDcChat();
  });

  // Sticky Reminder
  $('btnAdmSaveSticky')?.addEventListener('click', handleSaveStickyReminder);
  $('btnAdmReloadSticky')?.addEventListener('click', loadAdminReminder);
  $('admStickyText')?.addEventListener('input', updateAdminStickyPreview);

  // Broadcast Announcement
  $('btnAdmSendBroadcast')?.addEventListener('click', handleSendAdminAnnouncement);
  $('admBcastTitleInput')?.addEventListener('input', updateAdminBcastPreview);
  $('admBcastBodyInput')?.addEventListener('input', updateAdminBcastPreview);
  $('admBcastEveryoneCheck')?.addEventListener('change', updateAdminBcastPreview);

  // Announcement Templates
  $('btnTplMaint')?.addEventListener('click', () => applyBcastTemplate('maint'));
  $('btnTplPromo')?.addEventListener('click', () => applyBcastTemplate('promo'));
  $('btnTplRules')?.addEventListener('click', () => applyBcastTemplate('rules'));
  $('btnTplGeneral')?.addEventListener('click', () => applyBcastTemplate('general'));

  // Changelog Update
  $('btnAdmResetLogTemplate')?.addEventListener('click', () => initDefaultChangelog(true));
  $('btnAdmSendLogUpdate')?.addEventListener('click', handleSendAdminChangelog);

  // Lua Obfuscator & Cleaner
  $('btnAdmDoObfuscate')?.addEventListener('click', handleAdminLuaObfuscate);
  $('btnAdmDoBeautify')?.addEventListener('click', handleAdminLuaBeautify);
  $('btnAdmDoClearLua')?.addEventListener('click', () => {
    if ($('admLuaIn')) $('admLuaIn').value = '';
    if ($('admLuaOut')) $('admLuaOut').value = '';
    if ($('admLuaStatusMsg')) $('admLuaStatusMsg').textContent = '';
  });
  $('btnAdmDoCopyLua')?.addEventListener('click', () => {
    const val = $('admLuaOut')?.value || '';
    if (!val) return toast('Tidak ada script untuk disalin!');
    navigator.clipboard.writeText(val).then(() => toast('✅ Script disalin ke clipboard!'));
  });
}

// ─── VIP Table & Logic ─────────────────────────────────
async function loadAdminVIPs() {
  const tbody = $('admVipTableRows');
  if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:20px; color:var(--muted);">Memuat data VIP terkini...</td></tr>';
  try {
    const res = await fetch('/api/vips');
    const data = await res.json();
    if (data.ok && Array.isArray(data.vips)) {
      ADM_VIPS = data.vips;
      renderAdminVipTable(ADM_VIPS);
    } else {
      if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:20px; color:var(--muted);">Gagal memuat data VIP.</td></tr>';
    }
  } catch (e) {
    if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:20px; color:var(--muted);">Error: ' + e.message + '</td></tr>';
  }
}

const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
function renderAdminVipTable(list) {
  const tbody = $('admVipTableRows');
  if (!tbody) return;
  const now = Date.now();
  const total = list.length;
  const active = list.filter(v => (v.days_left !== undefined && v.days_left > 0) || (v.vip_until && new Date(v.vip_until).getTime() > now)).length;

  if ($('admVipStatTotal')) $('admVipStatTotal').textContent = total;
  if ($('admVipStatActive')) $('admVipStatActive').textContent = active;

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--muted);">Belum ada member VIP terdaftar.</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(v => {
    const isAct = (v.days_left !== undefined && v.days_left > 0) || (v.vip_until && new Date(v.vip_until).getTime() > now);
    const sisaHari = v.days_left !== undefined ? v.days_left : (v.vip_until ? Math.max(0, Math.ceil((new Date(v.vip_until).getTime() - now) / 86400000)) : 0);
    const tglSampai = v.until || (v.vip_until ? new Date(v.vip_until).toLocaleDateString('id-ID', { day:'numeric', month:'short', year:'numeric' }) : '-');
    const safeId = String(v.discord_id || '').replace(/\D/g, '');
    const safeTag = escH(v.tag || v.discord_name || v.name || 'Member VIP');

    return `<tr>
      <td><strong style="color:var(--ink, #111);">${safeTag}</strong></td>
      <td><code style="background:rgba(255,255,255,0.06); padding:2px 6px; border-radius:4px; font-size:12px; cursor:pointer;" onclick="navigator.clipboard.writeText('${safeId}');toast('ID Disalin: ${safeId}')" title="Klik untuk salin">${safeId}</code></td>
      <td style="color:var(--muted);">${escH(tglSampai)}</td>
      <td><strong style="color:${isAct ? '#10b981' : '#ef4444'}">${Number(sisaHari) || 0} Hari</strong></td>
      <td><span class="${isAct ? 'owner-badge-active' : 'owner-badge-expired'}">${isAct ? '🟢 Aktif' : '🔴 Expired'}</span></td>
      <td style="text-align:right;">
        <div style="display:inline-flex; gap:6px;">
          <button class="btn" style="padding:4px 10px; font-size:11.5px;" onclick="quickExtendAdminVip('${safeId}', 30)" title="Tambah 30 Hari">+30H</button>
          <button class="btn" style="padding:4px 10px; font-size:11.5px;" onclick="customExtendAdminVip('${safeId}')" title="Tambah jumlah hari sendiri">+Custom</button>
          <button class="btn" style="padding:4px 10px; font-size:11.5px; border-color:rgba(239,68,68,0.4); color:#ef4444;" onclick="deleteAdminVip('${safeId}')">Hapus</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

function filterAdminVipTable() {
  const q = ($('admVipFilter')?.value || '').trim().toLowerCase();
  const filtered = ADM_VIPS.filter(v =>
    (v.tag && v.tag.toLowerCase().includes(q)) ||
    (v.discord_name && v.discord_name.toLowerCase().includes(q)) ||
    (v.discord_id && String(v.discord_id).includes(q))
  );
  renderAdminVipTable(filtered);
}

function customExtendAdminVip(discordId) {
  const v = prompt('Tambah berapa hari? (1 sampai 9999)');
  if (v === null) return;
  const days = Number(v.trim());
  if (!Number.isInteger(days) || days < 1 || days > 9999) return toast('Jumlah hari harus angka 1 sampai 9999.');
  quickExtendAdminVip(discordId, days);
}

async function quickExtendAdminVip(discordId, days) {
  if (!confirm(`Perpanjang VIP untuk User ID ${discordId} sebanyak +${days} hari?`)) return;
  try {
    const res = await api('/api/vips/add', { discord_id: discordId, days });
    if (res.ok) {
      toast(`✅ VIP User ${discordId} diperpanjang +${days} hari!`);
      await loadAdminVIPs();
    } else {
      toast(res.error || 'Gagal memperpanjang VIP.', 1);
    }
  } catch (e) {
    toast(e.message, 1);
  }
}

async function deleteAdminVip(discordId) {
  const tag = (ADM_VIPS.find(v => String(v.discord_id) === discordId) || {}).tag || 'Member VIP';
  if (!confirm(`Yakin ingin mencabut status VIP untuk ${tag} (${discordId})?`)) return;
  try {
    const res = await api('/api/vips/delete', { discord_id: discordId });
    if (res.ok) {
      toast('✅ Status VIP berhasil dicabut.');
      await loadAdminVIPs();
    } else {
      toast(res.error || 'Gagal mencabut VIP.', 1);
    }
  } catch (e) {
    toast(e.message, 1);
  }
}

// ─── QRIS Upload ───────────────────────────────────────
async function handleAdminQrisUpload() {
  const fileInput = $('admQrisFile');
  const file = fileInput?.files?.[0];
  if (!file) return msg('admQrisMsg', 'Pilih file gambar QRIS terlebih dahulu!', 'err');
  if (file.size > 5 * 1024 * 1024) return msg('admQrisMsg', 'Ukuran gambar maksimal 5 MB!', 'err');

  const btn = $('btnAdmSaveQris');
  btn.disabled = true;
  msg('admQrisMsg', '⏳ Mengunggah foto QRIS baru ke server...');

  const reader = new FileReader();
  reader.onload = async function() {
    try {
      const res = await fetch('/api/admin/qris/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: reader.result })
      });
      const d = await res.json();
      btn.disabled = false;
      if (d.ok) {
        toast('✅ Foto QRIS baru berhasil dipasang!');
        msg('admQrisMsg', '✅ Berhasil diperbarui! Gambar QRIS di halaman Buy VIP langsung berganti.');
        if ($('admQrisImgPreview')) $('admQrisImgPreview').src = '/static/qris.jpg?v=' + Date.now();
        if (fileInput) fileInput.value = '';
      } else {
        msg('admQrisMsg', d.error || 'Gagal mengunggah QRIS.', 'err');
      }
    } catch (e) {
      btn.disabled = false;
      msg('admQrisMsg', 'Error: ' + e.message, 'err');
    }
  };
  reader.readAsDataURL(file);
}

async function loadAdminVerifyBanner() {
  try {
    const r = await fetch('/api/verify/banner');
    const d = await r.json();
    if (d.ok && d.url) {
      if ($('admVerifyImgPreview')) $('admVerifyImgPreview').src = d.url;
      if ($('admVerifyUrl')) $('admVerifyUrl').value = d.url;
    }
  } catch {}
}

async function handleAdminVerifyBannerUpload() {
  const fileInput = $('admVerifyFile');
  const file = fileInput?.files?.[0];
  const urlVal = ($('admVerifyUrl')?.value || '').trim();
  if (!file && !/^https?:\/\//i.test(urlVal)) {
    return msg('admVerifyMsg', 'Pilih file GIF/gambar atau masukkan link URL yang valid!', 'err');
  }
  if (file && file.size > 8 * 1024 * 1024) {
    return msg('admVerifyMsg', 'Ukuran file maksimal 8 MB!', 'err');
  }
  const btn = $('btnAdmSaveVerifyBanner');
  btn.disabled = true;
  msg('admVerifyMsg', '⏳ Mengunggah & menyimpan banner Verify...');

  const sendPayload = async (payload) => {
    try {
      const res = await fetch('/api/admin/verify-banner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await res.json();
      btn.disabled = false;
      if (d.ok) {
        toast('✅ Banner Verify berhasil diperbarui!');
        msg('admVerifyMsg', '✅ Tersimpan! Bot Verify Discord otomatis ganti gambar/GIF dalam ~15 detik.');
        if ($('admVerifyImgPreview') && d.url) $('admVerifyImgPreview').src = d.url;
        if ($('admVerifyUrl') && d.url) $('admVerifyUrl').value = d.url;
        if (fileInput) fileInput.value = '';
      } else {
        msg('admVerifyMsg', d.error || 'Gagal menyimpan banner Verify.', 'err');
      }
    } catch (e) {
      btn.disabled = false;
      msg('admVerifyMsg', 'Error: ' + e.message, 'err');
    }
  };

  if (file) {
    const reader = new FileReader();
    reader.onload = () => sendPayload({ imageBase64: reader.result });
    reader.readAsDataURL(file);
  } else {
    await sendPayload({ imageUrl: urlVal });
  }
}

async function loadAdminInviteBanner() {
  try {
    const r = await fetch('/api/invite/banner');
    const d = await r.json();
    if (d.ok && d.url) {
      if ($('admInviteImgPreview')) $('admInviteImgPreview').src = d.url;
      if ($('admInviteUrl')) $('admInviteUrl').value = d.url;
    }
  } catch {}
}

async function handleAdminInviteBannerUpload() {
  const fileInput = $('admInviteFile');
  const file = fileInput?.files?.[0];
  const urlVal = ($('admInviteUrl')?.value || '').trim();
  if (!file && !/^https?:\/\//i.test(urlVal)) {
    return msg('admInviteMsg', 'Pilih file GIF/gambar atau masukkan link URL yang valid!', 'err');
  }
  if (file && file.size > 8 * 1024 * 1024) {
    return msg('admInviteMsg', 'Ukuran file maksimal 8 MB!', 'err');
  }
  const btn = $('btnAdmSaveInviteBanner');
  btn.disabled = true;
  msg('admInviteMsg', '⏳ Mengunggah & memperbarui panel invite bot di Discord...');

  const sendPayload = async (payload) => {
    try {
      const res = await fetch('/api/admin/invite-banner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await res.json();
      btn.disabled = false;
      if (d.ok) {
        toast('✅ Banner Panel Invite Bot berhasil diperbarui!');
        msg('admInviteMsg', '✅ Tersimpan & panel di Discord (#1582764308075651102) langsung diperbarui.');
        if ($('admInviteImgPreview') && d.url) $('admInviteImgPreview').src = d.url;
        if ($('admInviteUrl') && d.url) $('admInviteUrl').value = d.url;
        if (fileInput) fileInput.value = '';
      } else {
        msg('admInviteMsg', d.error || 'Gagal menyimpan banner invite bot.', 'err');
      }
    } catch (e) {
      btn.disabled = false;
      msg('admInviteMsg', 'Error: ' + e.message, 'err');
    }
  };

  if (file) {
    const reader = new FileReader();
    reader.onload = () => sendPayload({ imageBase64: reader.result });
    reader.readAsDataURL(file);
  } else {
    await sendPayload({ imageUrl: urlVal });
  }
}

let ADM_BOT_GUILDS = [];
async function loadAdminBotServers() {
  const tbody = $('admBotGuildRows');
  if (tbody) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:20px; color:var(--muted);">Memuat daftar server...</td></tr>';
  try {
    const r = await fetch('/api/admin/bot-servers');
    const d = await r.json();
    if (!d.ok) {
      if (tbody) tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:20px; color:var(--muted);">${escH(d.error || 'Gagal memuat server.')}</td></tr>`;
      return;
    }
    if ($('admBotStatGuilds')) $('admBotStatGuilds').textContent = d.totalGuilds ?? 0;
    if ($('admBotStatMembers')) $('admBotStatMembers').textContent = (d.totalMembers ?? 0).toLocaleString('id-ID');
    if ($('admBotStatTag')) $('admBotStatTag').textContent = d.botTag || '-';
    if ($('admBotInviteUrl')) $('admBotInviteUrl').value = d.inviteUrl || '';
    if ($('btnAdmOpenInvite') && d.inviteUrl) $('btnAdmOpenInvite').href = d.inviteUrl;
    ADM_BOT_GUILDS = Array.isArray(d.guilds) ? d.guilds : [];
    filterAdminBotServers();
  } catch (e) {
    if (tbody) tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:20px; color:var(--muted);">Error: ${escH(e.message)}</td></tr>`;
  }
}

function filterAdminBotServers() {
  const q = ($('admBotGuildSearch')?.value || '').trim().toLowerCase();
  const list = q ? ADM_BOT_GUILDS.filter(g => String(g.name).toLowerCase().includes(q) || String(g.id).includes(q)) : ADM_BOT_GUILDS;
  const tbody = $('admBotGuildRows');
  if (!tbody) return;
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:20px; color:var(--muted);">Tidak ada server ditemukan.</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(g => {
    const joined = g.joinedAt ? new Date(g.joinedAt).toLocaleDateString('id-ID') : '-';
    const linkHtml = g.inviteUrl
      ? `<a href="${escH(g.inviteUrl)}" target="_blank" rel="noopener" style="color:#3b82f6;font-weight:700;">Buka Link</a>`
      : '<span style="color:var(--muted);">-</span>';
    const actHtml = g.isMain
      ? '<span style="color:#10b981;font-weight:700;">Utama</span>'
      : `<button class="btn" style="padding:4px 10px;font-size:11.5px;border-color:rgba(239,68,68,.4);color:#ef4444;" onclick="leaveAdminBotGuild('${escH(g.id)}','${escH(g.name)}')">Keluar</button>`;
    return `<tr>
      <td><strong style="color:var(--ink,#111);">${escH(g.name)}</strong></td>
      <td><code style="font-size:12px;">${escH(g.id)}</code></td>
      <td>${Number(g.memberCount || 0).toLocaleString('id-ID')}</td>
      <td>${linkHtml}</td>
      <td><code style="font-size:12px;">${escH(g.ownerId || '-')}</code></td>
      <td style="color:var(--muted);">${escH(joined)}</td>
      <td style="text-align:right;">${actHtml}</td>
    </tr>`;
  }).join('');
}

async function leaveAdminBotGuild(guildId, name) {
  if (!confirm(`Keluarkan bot dari server "${name}" (${guildId})?`)) return;
  try {
    const res = await api('/api/admin/bot-servers/leave', { guildId });
    if (res.ok) { toast('✅ Bot keluar dari ' + name); loadAdminBotServers(); }
    else toast(res.error || 'Gagal keluar dari server.', 1);
  } catch (e) { toast(e.message, 1); }
}

async function scanAdminGuildRbxm(guildId, boxId) {
  const box = $(boxId);
  if (box) box.innerHTML = '<div class="mut" style="font-size:12px;">⏳ Men-scan semua channel untuk file .rbxm...</div>';
  try {
    const res = await api('/api/admin/dc-chat/scan-rbxm', { guildId });
    if (!res.ok) {
      if (box) box.innerHTML = `<div style="font-size:12px; color:#ef4444;">❌ ${escH(res.error || 'Gagal scan.')}</div>`;
      return;
    }
    const files = Array.isArray(res.files) ? res.files : [];
    if (!files.length) {
      if (box) box.innerHTML = `<div class="mut" style="font-size:12px;">ℹ️ ${res.scannedChannels} channel discan — belum ada file .rbxm ditemukan.</div>`;
      return;
    }
    box.innerHTML = `<div style="font-size:12px; font-weight:700; margin-bottom:6px; color:var(--ink,#111);">📦 Ditemukan ${files.length} file .rbxm (${res.scannedChannels} channel discan):</div>`
      + files.slice(0, 20).map(f => {
        const kb = f.sizeBytes >= 1048576 ? (f.sizeBytes / 1048576).toFixed(2) + ' MB' : (f.sizeBytes / 1024).toFixed(1) + ' KB';
        return `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 0; border-top:1px dashed var(--bd); font-size:12px;">
          <span>📄 <strong style="color:var(--ink,#111);">${escH(f.fileName)}</strong> (${kb}) · #${escH(f.channelName)} · ${escH(f.authorName)}</span>
          <button type="button" class="btn sm pri" onclick="shareOneRbxmToFree('${escH(f.channelId)}','${escH(f.messageId)}',this)">📤 Share ke Free Aset</button>
        </div>`;
      }).join('');
  } catch (e) {
    if (box) box.innerHTML = `<div style="font-size:12px; color:#ef4444;">❌ ${escH(e.message)}</div>`;
  }
}

async function shareOneRbxmToFree(channelId, messageId, btn) {
  if (btn) { btn.disabled = true; btn.textContent = 'Mengirim...'; }
  try {
    const res = await api('/api/admin/dc-chat/share-rbxm', { channelId, messageId });
    if (res.ok) {
      toast('✅ File .rbxm dikirim ke #FREE-ASET!');
      if (btn) btn.textContent = '✅ Terkirim';
    } else {
      toast(res.error || 'Gagal share.', 1);
      if (btn) { btn.disabled = false; btn.textContent = '📤 Share ke Free Aset'; }
    }
  } catch (e) {
    toast(e.message, 1);
    if (btn) { btn.disabled = false; btn.textContent = '📤 Share ke Free Aset'; }
  }
}

async function shareAllGuildRbxm(guildId) {
  toast('⏳ Mengirim semua file .rbxm dari server ke #FREE-ASET...');
  try {
    const res = await api('/api/admin/dc-chat/share-rbxm', { guildId, all: true });
    if (res.ok) toast(`✅ Selesai! ${res.sharedCount} file .rbxm diteruskan ke #FREE-ASET.`);
    else toast(res.error || 'Gagal share.', 1);
  } catch (e) { toast(e.message, 1); }
}

async function scanAdminSenderRbxm(channelId, authorId, boxId) {
  const box = $(boxId);
  if (box) box.innerHTML = '<div class="mut" style="font-size:12px;">⏳ Men-scan semua file .rbxm dari pengirim ini...</div>';
  try {
    const res = await api('/api/admin/dc-chat/scan-rbxm', { channelId, authorId });
    if (!res.ok) {
      if (box) box.innerHTML = `<div style="font-size:12px; color:#ef4444;">❌ ${escH(res.error || 'Gagal scan.')}</div>`;
      return;
    }
    const files = Array.isArray(res.files) ? res.files : [];
    if (!files.length) {
      if (box) box.innerHTML = '<div class="mut" style="font-size:12px;">ℹ️ Belum ada file .rbxm ditemukan dari pengirim ini.</div>';
      return;
    }
    box.innerHTML = `<div style="font-size:12px; font-weight:700; margin-bottom:6px; color:var(--ink,#111);">📦 Ditemukan ${files.length} file .rbxm dari pengirim ini:</div>`
      + files.slice(0, 25).map(f => {
        const kb = f.sizeBytes >= 1048576 ? (f.sizeBytes / 1048576).toFixed(2) + ' MB' : (f.sizeBytes / 1024).toFixed(1) + ' KB';
        return `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 0; border-top:1px dashed var(--bd); font-size:12px;">
          <span>📄 <strong style="color:var(--ink,#111);">${escH(f.fileName)}</strong> (${kb})</span>
          <button type="button" class="btn sm pri" onclick="shareOneRbxmToFree('${escH(f.channelId)}','${escH(f.messageId)}',this)">📤 Share ke Free Aset</button>
        </div>`;
      }).join('');
  } catch (e) {
    if (box) box.innerHTML = `<div style="font-size:12px; color:#ef4444;">❌ ${escH(e.message)}</div>`;
  }
}

async function shareAllSenderRbxm(channelId, authorId) {
  toast('⏳ Mengirim semua file .rbxm dari pengirim ke #FREE-ASET...');
  try {
    const res = await api('/api/admin/dc-chat/share-rbxm', { channelId, authorId, all: true });
    if (res.ok) toast(`✅ Selesai! ${res.sharedCount} file .rbxm diteruskan ke #FREE-ASET.`);
    else toast(res.error || 'Gagal share.', 1);
  } catch (e) { toast(e.message, 1); }
}

let ADM_DC_CHATS = [];
let ADM_DC_BOT_INVITE = '';
async function loadAdminDcChat() {
  const box = $('admDcChatList');
  if (box) box.innerHTML = '<div class="mut" style="text-align:center; padding:24px;">Memuat chat masuk bot Discord...</div>';
  try {
    const r = await fetch('/api/admin/dc-chat');
    const d = await r.json();
    if (!d.ok) {
      if (box) box.innerHTML = `<div class="mut" style="text-align:center; padding:24px;">${escH(d.error || 'Gagal memuat chat.')}</div>`;
      return;
    }
    ADM_DC_CHATS = Array.isArray(d.messages) ? d.messages : [];
    ADM_DC_BOT_INVITE = d.botInviteUrl || '';
    renderAdminDcChat();
  } catch (e) {
    if (box) box.innerHTML = `<div class="mut" style="text-align:center; padding:24px;">Error: ${escH(e.message)}</div>`;
  }
}

function renderAdminDcChat() {
  const box = $('admDcChatList');
  if (!box) return;
  const f = $('admDcChatFilter')?.value || 'all';
  const list = ADM_DC_CHATS.filter(m => {
    if (f === 'dm') return !!m.isDm;
    if (f === 'invite') return Array.isArray(m.invites) && m.invites.length > 0;
    return true;
  });
  if (!list.length) {
    box.innerHTML = '<div class="mut" style="text-align:center; padding:24px;">Belum ada chat masuk ke bot Discord.</div>';
    return;
  }
  box.innerHTML = list.map((m, idx) => {
    const tStr = m.ts ? new Date(m.ts).toLocaleString('id-ID') : '-';
    const origin = m.isDm ? '📩 DM Pribadi' : `🌐 ${m.guildName || 'Server'} (#${m.channelName || 'chat'})`;
    const invHtml = (m.invites || []).map((inv, invIdx) => {
      const status = inv.alreadyIn ? '✅ Bot sudah di server' : (inv.valid ? `👥 ${inv.memberCount} member` : 'Link invite');
      const gid = escH(inv.guildId || '');
      const scanId = `dcScanRes_${idx}_${invIdx}`;
      return `<div style="margin-top:8px; padding:8px 10px; border-radius:10px; border:1px solid var(--bd);">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <div><strong style="color:var(--ink,#111);">🔗 ${escH(inv.guildName || inv.code)}</strong> <span class="mut" style="font-size:12px;">(${escH(status)})</span></div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <a href="${escH(inv.url)}" target="_blank" rel="noopener" class="btn sm pri">Buka Link Server</a>
            ${inv.guildId ? `<button type="button" class="btn sm" onclick="scanAdminGuildRbxm('${gid}','${scanId}')">🔍 Scan File .RBXM</button>` : ''}
            ${inv.guildId ? `<button type="button" class="btn sm" onclick="shareAllGuildRbxm('${gid}')">📤 Share ke Free Aset</button>` : ''}
            ${ADM_DC_BOT_INVITE ? `<button type="button" class="btn sm" onclick="navigator.clipboard.writeText('${escH(ADM_DC_BOT_INVITE)}');toast('✅ Link invite bot disalin! Kirim ke admin server itu.')">Salin Invite Bot</button>` : ''}
          </div>
        </div>
        <div id="${scanId}" style="margin-top:8px;"></div>
      </div>`;
    }).join('');
    const attHtml = (m.attachments || []).map(a => `<a href="${escH(a.url)}" target="_blank" rel="noopener" style="font-size:12px; color:#3b82f6; margin-right:8px;">📎 ${escH(a.name)}</a>`).join('');
    return `<div class="card" style="padding:12px 14px; margin:0;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <div><strong style="color:var(--ink,#111);">${escH(m.username)}</strong> <code style="font-size:11px;">${escH(m.userId)}</code> <span class="mut" style="font-size:12px;">· ${escH(origin)}</span></div>
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          ${m.channelId ? `<button type="button" class="btn sm" onclick="scanAdminSenderRbxm('${escH(m.channelId)}','${escH(m.userId)}','dcSenderScan_${idx}')">🔍 Scan .RBXM Pengirim</button>` : ''}
          ${m.channelId ? `<button type="button" class="btn sm pri" onclick="shareAllSenderRbxm('${escH(m.channelId)}','${escH(m.userId)}')">📤 Share All .RBXM</button>` : ''}
          <span class="mut" style="font-size:11.5px;">${escH(tStr)}</span>
        </div>
      </div>
      <div style="margin-top:6px; white-space:pre-wrap; word-break:break-word; color:var(--ink,#111);">${escH(m.content || '(file / forward)')}</div>
      ${attHtml ? `<div style="margin-top:6px;">${attHtml}</div>` : ''}
      <div id="dcSenderScan_${idx}" style="margin-top:6px;"></div>
      ${invHtml}
      <div style="display:flex; gap:6px; margin-top:8px;">
        <input id="dcReplyIn_${idx}" placeholder="Balas pesan ke ${escH(m.username)}..." style="flex:1; padding:6px 10px; font-size:12.5px;">
        <button type="button" class="btn sm pri" onclick="sendAdminDcReply(${idx})">Kirim Balas</button>
      </div>
    </div>`;
  }).join('');
}

async function sendAdminDcReply(idx) {
  const m = ADM_DC_CHATS.filter(x => {
    const f = $('admDcChatFilter')?.value || 'all';
    if (f === 'dm') return !!x.isDm;
    if (f === 'invite') return Array.isArray(x.invites) && x.invites.length > 0;
    return true;
  })[idx];
  const inp = $('dcReplyIn_' + idx);
  const content = (inp?.value || '').trim();
  if (!m || !content) return toast('Ketik balasan terlebih dahulu.');
  try {
    const res = await api('/api/admin/dc-chat/reply', { userId: m.userId, channelId: m.channelId, isDm: m.isDm, content });
    if (res.ok) { toast('✅ Balasan terkirim ke Discord!'); inp.value = ''; }
    else toast(res.error || 'Gagal mengirim balasan.', 1);
  } catch (e) { toast(e.message, 1); }
}

async function scanAdminGuildRbxm(guildId, boxId) {
  const box = $(boxId);
  if (box) box.innerHTML = '<div class="mut" style="font-size:12px;">⏳ Men-scan semua channel untuk file .rbxm...</div>';
  try {
    const res = await api('/api/admin/dc-chat/scan-rbxm', { guildId });
    if (!res.ok) {
      if (box) box.innerHTML = `<div style="font-size:12px; color:#ef4444;">❌ ${escH(res.error || 'Gagal scan.')}</div>`;
      return;
    }
    const files = Array.isArray(res.files) ? res.files : [];
    if (!files.length) {
      if (box) box.innerHTML = `<div class="mut" style="font-size:12px;">ℹ️ ${res.scannedChannels} channel discan — belum ada file .rbxm ditemukan.</div>`;
      return;
    }
    box.innerHTML = `<div style="font-size:12px; font-weight:700; margin-bottom:6px; color:var(--ink,#111);">📦 Ditemukan ${files.length} file .rbxm (${res.scannedChannels} channel discan):</div>`
      + files.slice(0, 20).map(f => {
        const kb = f.sizeBytes >= 1048576 ? (f.sizeBytes / 1048576).toFixed(2) + ' MB' : (f.sizeBytes / 1024).toFixed(1) + ' KB';
        return `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 0; border-top:1px dashed var(--bd); font-size:12px;">
          <span>📄 <strong style="color:var(--ink,#111);">${escH(f.fileName)}</strong> (${kb}) · #${escH(f.channelName)} · ${escH(f.authorName)}</span>
          <button type="button" class="btn sm pri" onclick="shareOneRbxmToFree('${escH(f.channelId)}','${escH(f.messageId)}',this)">📤 Share ke Free Aset</button>
        </div>`;
      }).join('');
  } catch (e) {
    if (box) box.innerHTML = `<div style="font-size:12px; color:#ef4444;">❌ ${escH(e.message)}</div>`;
  }
}

async function shareOneRbxmToFree(channelId, messageId, btn) {
  if (btn) { btn.disabled = true; btn.textContent = 'Mengirim...'; }
  try {
    const res = await api('/api/admin/dc-chat/share-rbxm', { channelId, messageId });
    if (res.ok) {
      toast('✅ File .rbxm dikirim ke #FREE-ASET!');
      if (btn) btn.textContent = '✅ Terkirim';
    } else {
      toast(res.error || 'Gagal share.', 1);
      if (btn) { btn.disabled = false; btn.textContent = '📤 Share ke Free Aset'; }
    }
  } catch (e) {
    toast(e.message, 1);
    if (btn) { btn.disabled = false; btn.textContent = '📤 Share ke Free Aset'; }
  }
}

async function shareAllGuildRbxm(guildId) {
  toast('⏳ Mengirim semua file .rbxm dari server ke #FREE-ASET...');
  try {
    const res = await api('/api/admin/dc-chat/share-rbxm', { guildId, all: true });
    if (res.ok) toast(`✅ Selesai! ${res.sharedCount} file .rbxm diteruskan ke #FREE-ASET.`);
    else toast(res.error || 'Gagal share.', 1);
  } catch (e) { toast(e.message, 1); }
}

async function scanAdminSenderRbxm(channelId, authorId, boxId) {
  const box = $(boxId);
  if (box) box.innerHTML = '<div class="mut" style="font-size:12px;">⏳ Men-scan semua file .rbxm dari pengirim ini...</div>';
  try {
    const res = await api('/api/admin/dc-chat/scan-rbxm', { channelId, authorId });
    if (!res.ok) {
      if (box) box.innerHTML = `<div style="font-size:12px; color:#ef4444;">❌ ${escH(res.error || 'Gagal scan.')}</div>`;
      return;
    }
    const files = Array.isArray(res.files) ? res.files : [];
    if (!files.length) {
      if (box) box.innerHTML = '<div class="mut" style="font-size:12px;">ℹ️ Belum ada file .rbxm ditemukan dari pengirim ini.</div>';
      return;
    }
    box.innerHTML = `<div style="font-size:12px; font-weight:700; margin-bottom:6px; color:var(--ink,#111);">📦 Ditemukan ${files.length} file .rbxm dari pengirim ini:</div>`
      + files.slice(0, 25).map(f => {
        const kb = f.sizeBytes >= 1048576 ? (f.sizeBytes / 1048576).toFixed(2) + ' MB' : (f.sizeBytes / 1024).toFixed(1) + ' KB';
        return `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 0; border-top:1px dashed var(--bd); font-size:12px;">
          <span>📄 <strong style="color:var(--ink,#111);">${escH(f.fileName)}</strong> (${kb})</span>
          <button type="button" class="btn sm pri" onclick="shareOneRbxmToFree('${escH(f.channelId)}','${escH(f.messageId)}',this)">📤 Share ke Free Aset</button>
        </div>`;
      }).join('');
  } catch (e) {
    if (box) box.innerHTML = `<div style="font-size:12px; color:#ef4444;">❌ ${escH(e.message)}</div>`;
  }
}

async function shareAllSenderRbxm(channelId, authorId) {
  toast('⏳ Mengirim semua file .rbxm dari pengirim ke #FREE-ASET...');
  try {
    const res = await api('/api/admin/dc-chat/share-rbxm', { channelId, authorId, all: true });
    if (res.ok) toast(`✅ Selesai! ${res.sharedCount} file .rbxm diteruskan ke #FREE-ASET.`);
    else toast(res.error || 'Gagal share.', 1);
  } catch (e) { toast(e.message, 1); }
}

// ─── Sticky Reminder ───────────────────────────────────
async function loadAdminReminder() {
  try {
    const res = await fetch('/api/reminder_settings');
    const d = await res.json();
    if (d.ok && d.data) {
      if ($('admStickyText')) $('admStickyText').value = d.data.text || '';
      updateAdminStickyPreview();
    }
  } catch (e) {}
}

function updateAdminStickyPreview() {
  const val = $('admStickyText')?.value || '';
  const prev = $('admStickyPreview');
  if (!prev) return;
  if (!val.trim()) {
    prev.textContent = '(Belum ada teks pengingat)';
    return;
  }
  let fmt = escH(val)
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/```([\s\S]*?)```/g, '<pre style="background:#12121e;padding:6px;border-radius:4px;overflow-x:auto;"><code>$1</code></pre>')
    .replace(/`(.*?)`/g, '<code style="background:#12121e;padding:2px 4px;border-radius:4px;color:#00e5ff;">$1</code>')
    .replace(/\n/g, '<br>');
  prev.innerHTML = fmt;
}

async function handleSaveStickyReminder() {
  const text = ($('admStickyText')?.value || '').trim();
  if (!text) return msg('admStickyMsg', 'Teks pengingat tidak boleh kosong!', 'err');
  const btn = $('btnAdmSaveSticky');
  btn.disabled = true;
  msg('admStickyMsg', 'Sedang menyimpan perubahan...');
  try {
    const res = await api('/api/reminder_settings', { text, enabled: true });
    btn.disabled = false;
    if (res.ok) {
      toast('✅ Teks pengingat bot berhasil disimpan!');
      msg('admStickyMsg', 'Teks pengingat berhasil diperbarui di server bot Discord.');
    } else {
      msg('admStickyMsg', res.error || 'Gagal menyimpan.', 'err');
    }
  } catch (e) {
    btn.disabled = false;
    msg('admStickyMsg', e.message, 'err');
  }
}

// ─── Broadcast Announcement ────────────────────────────
function updateAdminBcastPreview() {
  const title = ($('admBcastTitleInput')?.value || '').trim() || 'Judul Pengumuman';
  const body = ($('admBcastBodyInput')?.value || '').trim() || '(Isi pengumuman akan tampil di sini...)';
  const tag = $('admBcastEveryoneCheck')?.checked;

  if ($('admBcastTitleView')) $('admBcastTitleView').textContent = title;
  if ($('admBcastBodyView')) $('admBcastBodyView').textContent = body;
  if ($('admBcastTagView')) {
    $('admBcastTagView').style.display = tag ? 'block' : 'none';
  }
}

function applyBcastTemplate(type) {
  if (type === 'maint') {
    if ($('admBcastTitleInput')) $('admBcastTitleInput').value = '🛠️ PEMELIHARAAN SERVER & JARINGAN • MCHLERN STUDIO';
    if ($('admBcastBodyInput')) $('admBcastBodyInput').value = '**PEMBERITAHUAN MAINTENANCE SEMENTARA**\n\nHalo member MCHLERN STUDIO!\nSaat ini sistem sedang dalam proses pemeliharaan rutin & pembaruan engine agar performa bypass makin stabil dan lancar.\n\n> ⏱️ **Estimasi Selesai**: Kurang lebih 15 - 30 Menit\n> ⚙️ **Status**: Sedang Berlangsung\n\nMohon tunggu sejenak ya bro, bot dan website akan kembali normal segera! Terima kasih atas kesabarannya 🙏';
  } else if (type === 'promo') {
    if ($('admBcastTitleInput')) $('admBcastTitleInput').value = '🎉 EVENT SPESIAL PROMO VIP ACCESS • MCHLERN STUDIO';
    if ($('admBcastBodyInput')) $('admBcastBodyInput').value = '**EVENT DISKON SPESIAL HARI INI!**\n\nDapatkan akses unlimited VIP Spoofer & Audio Bypass dengan harga promo terbatas!\n\n💎 **Paket Spesial Aktif:**\n' + PLANS.map(p => '> • **' + p.label + '**: ' + rp(p.final) + '\n').join('') + '\n🚀 Beli instan via web: https://mellstoolskit.my.id atau ketik `/vip` di server!\nJangan sampai kehabisan promonya bro! 🔥';
  } else if (type === 'rules') {
    if ($('admBcastTitleInput')) $('admBcastTitleInput').value = '📜 PANDUAN PENGGUNAAN & ATURAN SERVER';
    if ($('admBcastBodyInput')) $('admBcastBodyInput').value = '**INFORMASI & PANDUAN WAJIB MEMBER**\n\nPastikan kamu menggunakan fitur bot dan web dengan bijak:\n\n1. **Gunakan Channel yang Sesuai**: Lakukan spoof di channel spoof dan bypass audio di channel audio.\n2. **Ketik /tutorial** untuk melihat cara setup API Key Open Cloud Roblox kamu.\n3. **Jangan Spam Perintah** agar antrian proses tetap cepat.\n\nButuh bantuan? Silakan hubungi Owner atau DM Admin! Terimakasih. ✨';
  } else if (type === 'general') {
    if ($('admBcastTitleInput')) $('admBcastTitleInput').value = '📢 PENGUMUMAN RESMI • MCHLERN STUDIO';
    if ($('admBcastBodyInput')) $('admBcastBodyInput').value = 'Halo seluruh member MCHLERN STUDIO!\n\nKami baru saja memperbarui infrastruktur server agar kecepatan spoof dan upload bertambah pesat. Silakan nikmati fitur terbaru di web kami: https://mellstoolskit.my.id\n\nSelamat berkarya di Roblox! 🚀';
  }
  updateAdminBcastPreview();
}

async function handleSendAdminAnnouncement() {
  const title = ($('admBcastTitleInput')?.value || '').trim();
  const message = ($('admBcastBodyInput')?.value || '').trim();
  const tagEveryone = $('admBcastEveryoneCheck')?.checked;
  if (!title || !message) return msg('admBcastMsg', 'Judul dan isi pengumuman wajib diisi!', 'err');

  if (!confirm('Kirim pengumuman resmi ini ke channel #announcement sekarang?')) return;

  const btn = $('btnAdmSendBroadcast');
  btn.disabled = true;
  msg('admBcastMsg', 'Sedang menerbitkan pengumuman ke Discord...');
  try {
    const res = await api('/api/broadcast-announcement', { title, message, tag_everyone: tagEveryone });
    btn.disabled = false;
    if (res.ok) {
      toast('✅ Pengumuman resmi berhasil dikirim ke #announcement!');
      msg('admBcastMsg', 'Berhasil diterbitkan ke Discord!');
    } else {
      msg('admBcastMsg', res.error || 'Gagal mengirim pengumuman.', 'err');
    }
  } catch (e) {
    btn.disabled = false;
    msg('admBcastMsg', e.message, 'err');
  }
}

// ─── Update Log ────────────────────────────────────────
function initDefaultChangelog(force) {
  const el = $('admLogInput');
  if (!el || (el.value.trim() && !force)) return;
  el.value = [
    '**PEMBARUAN SISTEM RESMI MCHLERN STUDIO (QUANTUM SPOOFER)**',
    '',
    'Berikut rangkuman fitur baru, optimalisasi performa, dan pembaruan sistem yang telah aktif:',
    '',
    '👑 **1. Sinkronisasi Kuota & VIP Realtime Web <-> Discord**',
    '> • Sistem kuota 10x/24 jam dan status VIP kini 100% tersinkron antara website dan bot Discord.',
    '',
    '🎬 **2. Fitur Baru: Grant Animasi & Audio Roblox (Web & Bot)**',
    '> • Fitur baru untuk membuka izin (permission) aset animasi/emote & audio milik kamu agar bisa dimainkan di game Roblox target.',
    '',
    '🛡️ **3. Luau Script Obfuscator & Cleaner Engine**',
    '> • Fitur pengaman script Roblox Luau dengan enkripsi tingkat tinggi & Lua Beautifier.',
    '',
    '💳 **4. Sistem Pembayaran QRIS Otomatis & Template Konfirmasi WhatsApp**',
    '> • Pembelian VIP dengan auto-generate pesan WhatsApp lengkap ID Discord.'
  ].join('\n');
}

async function handleSendAdminChangelog() {
  const text = ($('admLogInput')?.value || '').trim();
  if (!text) return msg('admLogSendMsg', 'Teks update log tidak boleh kosong!', 'err');
  if (!confirm('Kirim log pembaruan ini ke channel update Discord (@everyone)?')) return;

  const btn = $('btnAdmSendLogUpdate');
  btn.disabled = true;
  msg('admLogSendMsg', 'Sedang mengirim log update ke Discord...');
  try {
    const res = await api('/api/broadcast-log', { text });
    btn.disabled = false;
    if (res.ok) {
      toast('✅ Log update terkirim ke channel Discord!');
      msg('admLogSendMsg', 'Log update berhasil dipublikasikan.');
    } else {
      msg('admLogSendMsg', res.error || 'Gagal mengirim log.', 'err');
    }
  } catch (e) {
    btn.disabled = false;
    msg('admLogSendMsg', e.message, 'err');
  }
}

// ─── Lua Obfuscator & Cleaner ──────────────────────────
async function handleAdminLuaObfuscate() {
  const script = ($('admLuaIn')?.value || '').trim();
  if (!script) return msg('admLuaStatusMsg', 'Tempel script Lua/Luau terlebih dahulu!', 'err');
  const btn = $('btnAdmDoObfuscate');
  btn.disabled = true;
  msg('admLuaStatusMsg', 'Sedang mengenkripsi script dengan MCHLERN Protection Engine...');
  try {
    const res = await api('/api/lua/obfuscate', { script, preset: 'aggressive' });
    btn.disabled = false;
    if (res.ok && res.code) {
      if ($('admLuaOut')) $('admLuaOut').value = res.code;
      msg('admLuaStatusMsg', `✅ Script berhasil diobfuscate (${res.code.length} karakter)!`);
      toast('✅ Script berhasil diobfuscate!');
    } else {
      msg('admLuaStatusMsg', res.error || 'Gagal obfuscate script.', 'err');
    }
  } catch (e) {
    btn.disabled = false;
    msg('admLuaStatusMsg', e.message, 'err');
  }
}

async function handleAdminLuaBeautify() {
  const script = ($('admLuaIn')?.value || '').trim();
  if (!script) return msg('admLuaStatusMsg', 'Tempel script Lua/Luau terlebih dahulu!', 'err');
  const btn = $('btnAdmDoBeautify');
  btn.disabled = true;
  msg('admLuaStatusMsg', 'Sedang merapikan sintaks script...');
  try {
    const res = await api('/api/lua/beautify', { script });
    btn.disabled = false;
    if (res.ok && res.code) {
      if ($('admLuaOut')) $('admLuaOut').value = res.code;
      msg('admLuaStatusMsg', '✅ Script berhasil dirapikan / dibeautify!');
      toast('✅ Script dirapikan!');
    } else {
      msg('admLuaStatusMsg', res.error || 'Gagal merapikan script.', 'err');
    }
  } catch (e) {
    btn.disabled = false;
    msg('admLuaStatusMsg', e.message, 'err');
  }
}

/* ───────── History Upload & AVA ID ───────── */
window.loadUploadHistory = async function () {
  const list = $('historyList'), cnt = $('historyCount');
  if (!list || !cnt) return;
  cnt.textContent = 'Memuat riwayat...';
  try {
    const d = await api('/api/audio/history');
    const entries = (d && Array.isArray(d.entries)) ? d.entries : [];
    cnt.textContent = `${entries.length} riwayat tersimpan`;
    list.replaceChildren();
    if (!entries.length) {
      list.append(h('div', { class: 'empty' }, 'Belum ada riwayat upload audio.'));
      return;
    }
    entries.forEach((en) => {
      const id = String(en.id || '');
      const title = en.title || en.name || en.fileName || ('Upload #' + id.slice(0, 6));
      const when = en.createdAt ? new Date(en.createdAt).toLocaleString('id-ID') : '';
      const assetId = en.assetId || en.asset_id || '';
      const target = en.targetName ? ` • Target: ${en.targetName}` : '';
      const card = h('div', { class: 'card', style: 'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap' },
        h('div', null,
          h('b', null, title),
          h('div', { class: 'mut', style: 'font-size:12px;margin-top:3px' }, `${when}${target}${assetId ? ' • ID: ' + assetId : ''}`)
        ),
        h('div', { class: 'row', style: 'gap:6px' },
          assetId ? h('button', { type: 'button', class: 'btn sm', onclick: () => copy(String(assetId), 'ID disalin') }, ico('copy'), 'Salin ID') : false,
          h('a', { class: 'btn sm', href: '/api/audio/history/download?id=' + encodeURIComponent(id) }, ico('down'), 'TXT'),
          h('button', { type: 'button', class: 'btn sm', onclick: async () => {
            try { await fetch('/api/audio/history?id=' + encodeURIComponent(id), { method: 'DELETE' }); window.loadUploadHistory(); toast('Riwayat dihapus'); } catch { toast('Gagal menghapus'); }
          } }, ico('trash'))
        )
      );
      list.append(card);
    });
  } catch (e) {
    cnt.textContent = 'Gagal memuat riwayat';
    list.replaceChildren(h('div', { class: 'empty' }, e.message || 'Gagal memuat riwayat.'));
  }
};
$('btnRefreshHistory')?.addEventListener('click', () => window.loadUploadHistory());

let avaCat = 'cewe', avaPage = 1, avaLoadedOnce = false;
window.loadAvaSearch = async function (force = true) {
  const grid = $('avaGrid'), load = $('avaLoading'), prev = $('avaPrevBtn'), next = $('avaNextBtn'), lbl = $('avaPageLabel');
  if (!grid) return;
  if (!force && avaLoadedOnce && grid.children.length) return;
  avaLoadedOnce = true;
  if (load) show(load, true);
  grid.replaceChildren();
  const q = ($('avaQuery')?.value || '').trim();
  try {
    const r = await fetch(`/api/ava/search?cat=${encodeURIComponent(avaCat)}&q=${encodeURIComponent(q)}&page=${avaPage}`);
    const d = await r.json();
    if (load) show(load, false);
    const items = (d && Array.isArray(d.items)) ? d.items : [];
    if (lbl) lbl.textContent = `Halaman ${avaPage}`;
    if (prev) prev.disabled = avaPage <= 1;
    if (next) next.disabled = items.length < 12;
    if (!items.length) {
      grid.append(h('div', { class: 'empty' }, 'Tidak ada avatar ditemukan.'));
      return;
    }
    items.forEach((it) => {
      const uid = String(it.id || '');
      const uname = it.username || it.displayName || ('User ' + uid);
      const card = h('div', { class: 'card', style: 'padding:10px;display:flex;flex-direction:column;gap:8px' },
        it.thumbnail ? h('img', { src: it.thumbnail, alt: uname, loading: 'lazy', style: 'width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:10px;background:#0b0f1c' }) : false,
        h('div', null,
          h('div', { style: 'font-weight:700;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, it.displayName || uname),
          h('div', { class: 'mut', style: 'font-size:11px' }, `@${uname} • ${uid}`)
        ),
        h('div', { class: 'row', style: 'gap:6px' },
          h('button', { type: 'button', class: 'btn sm', style: 'flex:1', onclick: () => copy(uname, 'Username disalin') }, 'Salin Usn'),
          h('button', { type: 'button', class: 'btn sm pri', style: 'flex:1', onclick: () => copy(uid, 'ID disalin') }, 'Salin ID')
        )
      );
      grid.append(card);
    });
  } catch (e) {
    if (load) show(load, false);
    grid.append(h('div', { class: 'empty' }, e.message || 'Gagal memuat AVA ID.'));
  }
};
$('avaCatSeg')?.querySelectorAll('button[data-acat]').forEach((b) => {
  b.addEventListener('click', () => {
    $('avaCatSeg').querySelectorAll('button[data-acat]').forEach((x) => x.classList.toggle('on', x === b));
    avaCat = b.dataset.acat || 'cewe';
    avaPage = 1;
    window.loadAvaSearch(true);
  });
});
$('avaSearchBtn')?.addEventListener('click', () => { avaPage = 1; window.loadAvaSearch(true); });
$('avaQuery')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { avaPage = 1; window.loadAvaSearch(true); } });
$('avaPrevBtn')?.addEventListener('click', () => { if (avaPage > 1) { avaPage--; window.loadAvaSearch(true); } });
$('avaNextBtn')?.addEventListener('click', () => { avaPage++; window.loadAvaSearch(true); });
