const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COL = ['#cf3a3a','#2b5fa3','#b98a3d','#2f8f6b','#8a4fb3','#d9733a','#3a8fa8'], DAYS = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'], H0 = 10, H1 = 20;
const monday = d => { d = new Date(d); d.setHours(0,0,0,0); d.setDate(d.getDate() - (d.getDay()+6)%7); return d; };
const hora = d => d.toLocaleTimeString('es-MX', { hour:'numeric', minute:'2-digit' });
let barbers = [], appts = [], sel = 'all', mon = monday(new Date()), editing = null, msg = '';
let hidden = new Set(JSON.parse(localStorage.kbHidden || '[]'));
const color = id => COL[Math.max(0, barbers.findIndex(b => b.id === id)) % COL.length];

async function load() {
  try { barbers = await api.allBarbers(); appts = await api.agenda(mon.toISOString(), new Date(mon.getTime() + 7*864e5).toISOString()); }
  catch (e) { msg = e.message; }
  render();
}

function rowHTML(b) {
  const nm = editing === b.id ? `<input class="ed" value="${esc(b.name)}" aria-label="Nombre">` : `<span class="nm" data-act="name" title="Clic para editar">${esc(b.name)}</span>`;
  return `<li class="b ${sel===b.id?'on':''} ${b.is_active?'':'arch'}" data-id="${b.id}" style="--c:${color(b.id)}"><i class="dot"></i>${nm}
    <button data-act="edit" title="Editar nombre">✏️</button>
    <button data-act="hide" class="${hidden.has(b.id)?'off':''}" title="${hidden.has(b.id)?'Mostrar':'Ocultar'} en el tablero total">👁️</button>
    <button data-act="arch" title="${b.is_active?'Archivar':'Restaurar'}">📦</button>
    <button data-act="del" title="Borrar">🗑️</button></li>`;
}

function render() {
  const act = barbers.filter(b => b.is_active), arc = barbers.filter(b => !b.is_active);
  $('#side').innerHTML = `<li class="b ${sel==='all'?'on':''}" data-id="all"><i class="dot" style="background:var(--ink)"></i><span class="nm all">Tablero total</span></li>` + act.map(rowHTML).join('') + (arc.length ? '<li class="sep">Archivados</li>' + arc.map(rowHTML).join('') : '');
  const inp = $('.ed');
  if (inp) {
    inp.focus(); inp.select();
    const done = async save => { const id = editing, v = inp.value.trim(); if (!id) return; editing = null;
      try { if (save && v) await api.updateBarber(id, { name: v }); } catch (e) { msg = e.message; } load(); };
    inp.onkeydown = e => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); };
    inp.onblur = () => done(true);
  }
  const cur = barbers.find(b => b.id === sel), end = new Date(mon.getTime() + 6*864e5);
  $('#title').textContent = `${sel==='all' ? 'Tablero total' : cur ? cur.name : ''} · ${mon.toLocaleDateString('es-MX',{day:'numeric',month:'short'})} – ${end.toLocaleDateString('es-MX',{day:'numeric',month:'short'})}`;
  $('#msg').textContent = msg;
  const shown = appts.filter(a => a.status !== 'cancelled' && (sel === 'all' ? (barbers.find(b => b.id === a.barber_id)?.is_active && !hidden.has(a.barber_id)) : a.barber_id === sel));
  const today = new Date().toDateString();
  let h = '<div class="gh"></div>' + DAYS.map((n,i) => { const d = new Date(mon.getTime() + i*864e5); return `<div class="gh ${d.toDateString()===today?'today':''}">${n} ${d.getDate()}</div>`; }).join('');
  for (let hr = H0; hr < H1; hr++) {
    h += `<div class="hr">${hr}:00</div>`;
    for (let i = 0; i < 7; i++) {
      const cards = shown.filter(a => { const s = new Date(a.starts_at); return Math.round((new Date(s).setHours(0,0,0,0) - mon) / 864e5) === i && s.getHours() === hr; })
        .sort((a,b) => a.starts_at.localeCompare(b.starts_at))
        .map(a => `<div class="ap" draggable="true" data-id="${a.id}" style="--c:${color(a.barber_id)}"><b>${hora(new Date(a.starts_at))} ${esc(a.client_name)}</b><small>${esc(a.bb_services?.name||'')}${sel==='all' ? ' · ' + esc(a.bb_barbers?.name||'') : ''}</small></div>`).join('');
      h += `<div class="cell" data-d="${i}" data-h="${hr}">${cards}</div>`;
    }
  }
  $('#grid').innerHTML = h;
}

$('#side').addEventListener('click', async e => {
  const li = e.target.closest('li[data-id]'); if (!li || e.target.closest('.ed')) return;
  const id = li.dataset.id, a = e.target.closest('[data-act]')?.dataset.act, b = barbers.find(x => x.id === id); msg = '';
  try {
    if (a === 'name' || a === 'edit') { editing = id; render(); return; }
    if (a === 'hide') { hidden.has(id) ? hidden.delete(id) : hidden.add(id); localStorage.kbHidden = JSON.stringify([...hidden]); }
    else if (a === 'arch') { await api.updateBarber(id, { is_active: !b.is_active }); return load(); }
    else if (a === 'del') { if (confirm(`¿Borrar a ${b.name}? Esta acción no se puede deshacer.`)) { await api.deleteBarber(id); if (sel === id) sel = 'all'; return load(); } }
    else sel = id;
  } catch (err) { msg = err.message; }
  render();
});

$('#add').onsubmit = async e => { e.preventDefault(); const v = $('#newb').value.trim(); if (!v) return;
  try { await api.addBarber(v, barbers.length + 1); $('#newb').value = ''; msg = ''; } catch (err) { msg = err.message; } load(); };
const go = d => { mon = d ? new Date(mon.getTime() + d*7*864e5) : monday(new Date()); load(); };
$('#prev').onclick = () => go(-1); $('#next').onclick = () => go(1); $('#today').onclick = () => go(0);

const grid = $('#grid');
grid.addEventListener('dragstart', e => { const c = e.target.closest('.ap'); if (c) e.dataTransfer.setData('text/plain', c.dataset.id); });
grid.addEventListener('dragover', e => { const c = e.target.closest('.cell'); if (c) { e.preventDefault(); document.querySelectorAll('.over').forEach(x => x.classList.remove('over')); c.classList.add('over'); } });
grid.addEventListener('drop', async e => {
  const c = e.target.closest('.cell'); if (!c) return; e.preventDefault();
  const a = appts.find(x => x.id === e.dataTransfer.getData('text/plain')); if (!a) return;
  const old = new Date(a.starts_at), dur = new Date(a.ends_at) - old, ns = new Date(mon.getTime() + (+c.dataset.d)*864e5);
  ns.setHours(+c.dataset.h, old.getMinutes(), 0, 0); msg = '';
  try { await api.moveAppt(a.id, ns.toISOString(), new Date(+ns + dur).toISOString()); } catch (err) { msg = err.message; }
  load();
});
api.session().then(ok => ok ? load() : location.href = 'admin.html');
