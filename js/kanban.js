const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COL = ['#cf3a3a','#2b5fa3','#b98a3d','#2f8f6b','#8a4fb3','#d9733a','#3a8fa8'], DAYS = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'], H0 = 10, H1 = 20;
const monday = d => { d = new Date(d); d.setHours(0,0,0,0); d.setDate(d.getDate() - (d.getDay()+6)%7); return d; };
const hora = d => d.toLocaleTimeString('es-MX', { hour:'numeric', minute:'2-digit' });
const ini = n => String(n||'').trim().slice(0,1).toUpperCase();
let barbers = [], appts = [], sel = 'all', mon = monday(new Date()), editing = null, msg = '';
let hidden = new Set(JSON.parse(localStorage.kbHidden || '[]'));
let view = 'semana', editAppt = null, dragging = false, compact = false;
let dark = localStorage.theme === 'dark';
let z = Number(localStorage.zoom);
let zoom = Number.isFinite(z) ? Math.max(60, Math.min(160, z)) : 100;
let services = [], schedules = [], shop = null;
const money = n => '$' + Number(n).toLocaleString('es-MX') + ' MXN';
const dateStr = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const formDate = v => { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d); };
const color = id => COL[Math.max(0, barbers.findIndex(b => b.id === id)) % COL.length];

async function load() {
  try {
    barbers = (await api.allBarbers()).map(b => (b.is_active === undefined ? { ...b, is_active: true } : b));
    appts = await api.agenda(mon.toISOString(), new Date(mon.getTime() + 7*864e5).toISOString());
    services = await api.services();
    schedules = await api.schedules();
    shop = await api.shop();
  } catch (e) { msg = e.message; }
  render();
}

function availSlots(barberId, date, dur) {
  const step = Math.max(5, (shop && shop.slot_minutes) || 30), out = [];
  schedules.filter(x => x.barber_id === barberId && x.weekday === date.getDay()).forEach(b => {
    const [h1, m1] = String(b.start_time).split(':').map(Number), [h2, m2] = String(b.end_time).split(':').map(Number);
    const end = new Date(date.getFullYear(), date.getMonth(), date.getDate(), h2, m2);
    for (let t = new Date(date.getFullYear(), date.getMonth(), date.getDate(), h1, m1); t.getTime() + dur*6e4 <= end; t = new Date(t.getTime() + step*6e4)) {
      const e = new Date(t.getTime() + dur*6e4);
      if (!appts.some(a => { const s = new Date(a.starts_at), en = new Date(a.ends_at || a.starts_at); return a.id !== editAppt?.id && a.barber_id === barberId && a.status !== 'cancelled' && s < e && en > t; })) out.push(t);
    }
  });
  return out.sort((x, y) => x - y);
}

function refreshForm() {
  $('#fbar').innerHTML = barbers.filter(b => b.is_active).map(b => `<option value="${esc(b.id)}">${esc(b.name)}${b.title ? ' · ' + esc(b.title) : ''}</option>`).join('');
  $('#fsvc').innerHTML = services.map(s => `<option value="${esc(s.id)}">${esc(s.name)} · ${s.duration_min} min · ${money(s.price)}</option>`).join('');
  if (!$('#fdate').value) $('#fdate').value = dateStr(new Date());
  refreshHours();
}

function refreshHours() {
  const barber = barbers.find(b => b.id === $('#fbar').value), svc = services.find(s => s.id === $('#fsvc').value);
  const opts = barber && svc && $('#fdate').value ? availSlots(barber.id, formDate($('#fdate').value), svc.duration_min).map(t => `<option value="${t.toISOString()}">${hora(t)}</option>`) : [];
  $('#fhour').innerHTML = opts.length ? opts.join('') : (barber && svc ? '<option disabled value="">Sin horarios para esa fecha y barbero</option>' : '');
}

function openEdit(a) {
  editAppt = a;
  $('#fmsg').textContent = '';
  $('#fdate').value = dateStr(new Date(a.starts_at));
  refreshForm();
  $('#fbar').value = a.barber_id;
  $('#fsvc').value = a.service_id;
  refreshHours();
  const t = new Date(a.starts_at), opt = Array.from($('#fhour').options).find(o => o.value && new Date(o.value).getTime() === t.getTime());
  if (opt) $('#fhour').value = opt.value;
  $('#fname').value = a.client_name || '';
  $('#fphone').value = a.client_phone || '';
  $('#newappt h2').textContent = 'Editar cita';
  $('#fcit').textContent = 'Guardar';
  $('#newappt').hidden = false;
}

function rowHTML(b) {
  const nm = editing === b.id ? `<input class="ed" value="${esc(b.name)}" aria-label="Nombre">` : `<span class="nm" data-act="name" title="Clic para editar">${esc(b.name)}</span>`;
  return `<li class="b ${sel===b.id?'on':''} ${b.is_active?'':'arch'}" data-id="${b.id}" style="--c:${color(b.id)}"><i class="dot"></i>${nm}
    <button data-act="newappt" title="Hacer cita">📅</button>
    <button data-act="edit" title="Editar nombre">✏️</button>
    <button data-act="hide" class="${hidden.has(b.id)?'off':''}" title="${hidden.has(b.id)?'Mostrar':'Ocultar'} en el tablero total">👁️</button>
    <button data-act="arch" title="${b.is_active?'Archivar':'Restaurar'}">📦</button>
    <button data-act="del" title="Borrar">🗑️</button></li>`;
}

function renderToday() {
  const today0 = new Date(); today0.setHours(0,0,0,0);
  const act = barbers.filter(b => b.is_active), dOff = Math.round((today0 - mon) / 864e5);
  $('#title').textContent = `Hoy · ${today0.toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'})}`;
  $('#msg').textContent = msg;
  $('#grid').classList.add('hoy');
  $('#grid').style.gridTemplateColumns = `54px repeat(${Math.max(1, act.length)}, minmax(128px,1fr))`;
  let h = '<div class="gh"></div>' + act.map(b => `<div class="gh" style="--c:${color(b.id)}">${esc(b.name)}</div>`).join('');
  for (let hr = H0; hr < H1; hr++) {
    h += `<div class="hr">${hr}:00</div>`;
    act.forEach(b => {
      const cards = appts.filter(a => {
        const st = new Date(a.starts_at);
        return a.barber_id === b.id && a.status !== 'cancelled' && st.getHours() === hr && Math.round((st.setHours(0,0,0,0) - today0)/864e5) === 0;
      }).map(a => compact ? `<div class="ap mini" draggable="true" data-id="${a.id}" data-d="${dOff}" data-h="${hr}" style="--c:${color(a.barber_id)}">${hora(new Date(a.starts_at))} ${ini(a.client_name)} ${ini(a.bb_barbers?.name)}</div>` : `<div class="ap" draggable="true" data-id="${a.id}" data-d="${dOff}" data-h="${hr}" style="--c:${color(a.barber_id)}"><b>${hora(new Date(a.starts_at))} ${esc(a.client_name)}</b><small>${esc(a.bb_services?.name||'')}</small></div>`).join('');
      h += `<div class="cell" data-d="${dOff}" data-h="${hr}" data-b="${b.id}">${cards}</div>`;
    });
  }
  $('#grid').innerHTML = h;
}

function render() {
  if (view === 'hoy') { renderToday(); return; }
  $('#grid').classList.remove('hoy');
  $('#grid').style.gridTemplateColumns = '';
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
  const shown = appts.filter(a => a.status !== 'cancelled' && (sel === 'all' ? (compact ? !hidden.has(a.barber_id) : barbers.find(b => b.id === a.barber_id)?.is_active && !hidden.has(a.barber_id)) : a.barber_id === sel));
  const today = new Date().toDateString();
  let h = '<div class="gh"></div>' + DAYS.map((n,i) => { const d = new Date(mon.getTime() + i*864e5); return `<div class="gh ${d.toDateString()===today?'today':''}">${n} ${d.getDate()}</div>`; }).join('');
  for (let hr = H0; hr < H1; hr++) {
    h += `<div class="hr">${hr}:00</div>`;
    for (let i = 0; i < 7; i++) {
      const cards = shown.filter(a => { const s = new Date(a.starts_at); return Math.round((new Date(s).setHours(0,0,0,0) - mon) / 864e5) === i && s.getHours() === hr; })
        .sort((a,b) => a.starts_at.localeCompare(b.starts_at))
        .map(a => compact ? `<div class="ap mini" draggable="true" data-id="${a.id}" style="--c:${color(a.barber_id)}">${hora(new Date(a.starts_at))} ${ini(a.client_name)} ${ini(a.bb_barbers?.name)}</div>` : `<div class="ap" draggable="true" data-id="${a.id}" style="--c:${color(a.barber_id)}"><b>${hora(new Date(a.starts_at))} ${esc(a.client_name)}</b><small>${esc(a.bb_services?.name||'')}${sel==='all' ? ' · ' + esc(a.bb_barbers?.name||'') : ''}</small></div>`).join('');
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
    if (a === 'newappt') { $('#fmsg').textContent = ''; refreshForm(); $('#fbar').value = b.id; refreshHours(); $('#newappt').hidden = false; return; }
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
grid.addEventListener('dragstart', e => { dragging = true; const c = e.target.closest('.ap'); if (c) e.dataTransfer.setData('text/plain', c.dataset.id); });
grid.addEventListener('dragend', () => { dragging = false; });
grid.addEventListener('click', e => { const c = e.target.closest('.ap'); if (!c || dragging) return; const found = appts.find(x => x.id === c.dataset.id); if (found) openEdit(found); });
grid.addEventListener('dragover', e => { const c = e.target.closest('.cell'); if (c) { e.preventDefault(); document.querySelectorAll('.over').forEach(x => x.classList.remove('over')); c.classList.add('over'); } });
grid.addEventListener('drop', async e => {
  const c = e.target.closest('.cell'); if (!c) return; e.preventDefault();
  const a = appts.find(x => x.id === e.dataTransfer.getData('text/plain')); if (!a) return;
  const old = new Date(a.starts_at), dur = new Date(a.ends_at) - old, ns = new Date(mon.getTime() + (+c.dataset.d)*864e5);
  ns.setHours(+c.dataset.h, old.getMinutes(), 0, 0); msg = '';
  try { await api.moveAppt(a.id, ns.toISOString(), new Date(+ns + dur).toISOString(), c.dataset.b || undefined); } catch (err) { msg = err.message; }
  load();
});
api.session().then(ok => ok ? load() : location.href = 'admin.html');

$('#newc').onclick = () => { $('#fmsg').textContent = ''; editAppt = null; refreshForm(); $('#newappt h2').textContent = 'Nueva cita'; $('#fcit').textContent = 'Citar'; $('#newappt').hidden = false; };
const setTog = () => { $('#tog').textContent = view === 'hoy' ? 'Semana' : 'Hoy'; $('#tog').title = view === 'hoy' ? 'Volver al tablero de la semana' : 'Ver solo el día de hoy'; };
$('#tog').onclick = () => { view = view === 'hoy' ? 'semana' : 'hoy'; setTog(); load(); };
const setCompactBtn = () => { $('#compact').textContent = compact ? 'Normal' : 'Compacto'; $('#compact').title = compact ? 'Modo normal' : 'Modo compacto'; $('#compact').classList.toggle('on', compact); };
$('#compact').onclick = () => { compact = !compact; setCompactBtn(); load(); };
setCompactBtn();
const setThemeBtn = () => { $('#theme').textContent = dark ? 'Modo claro' : 'Modo oscuro'; $('#theme').title = dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'; };
$('#theme').onclick = () => { dark = !dark; localStorage.theme = dark ? 'dark' : 'light'; document.body.classList.toggle('dark', dark); setThemeBtn(); };
document.body.classList.toggle('dark', dark);
setThemeBtn();
const setZoom = t => { zoom = Math.max(60, Math.min(160, Math.round(t))); localStorage.zoom = zoom; document.body.style.zoom = zoom + '%'; $('#zin').title = `Aumentar tamaño (${zoom}%)`; $('#zout').title = `Reducir tamaño (${zoom}%)`; };
$('#zin').onclick = () => setZoom(zoom + 5);
$('#zout').onclick = () => setZoom(zoom - 5);
setZoom(zoom);
$('#fcxl').onclick = () => { editAppt = null; $('#newappt').hidden = true; };
$('#fczc').onclick = () => { editAppt = null; $('#newappt').hidden = true; };
const mc = $('#newappt .card');
let fdx = 0, fdy = 0, mdrag = null;
mc.addEventListener('mousedown', e => { if (e.target.closest('button, input, select, textarea')) return; mdrag = { x: e.clientX, y: e.clientY }; });
document.addEventListener('mousemove', e => { if (!mdrag) return; fdx += e.clientX - mdrag.x; fdy += e.clientY - mdrag.y; mdrag.x = e.clientX; mdrag.y = e.clientY; mc.style.transform = `translate(${fdx}px,${fdy}px)`; });
document.addEventListener('mouseup', () => { mdrag = null; });
$('#fbar').onchange = () => refreshHours();
$('#fsvc').onchange = () => refreshHours();
$('#fdate').onchange = () => refreshHours();
$('#fcit').onclick = async () => {
  const barber = barbers.find(b => b.id === $('#fbar').value), svc = services.find(s => s.id === $('#fsvc').value);
  const name = $('#fname').value.trim(), phone = $('#fphone').value.trim(), h = $('#fhour').value;
  $('#fmsg').textContent = '';
  if (!barber || !svc) { $('#fmsg').textContent = 'Elige barbero y servicio.'; return; }
  if (!$('#fdate').value || !h) { $('#fmsg').textContent = 'Elige la fecha y una hora libre.'; return; }
  if (name.length < 2) { $('#fmsg').textContent = 'Escribe tu nombre.'; return; }
  if (phone.length < 7) { $('#fmsg').textContent = 'Escribe un teléfono válido.'; return; }
  const payload = { barber_id: barber.id, service_id: svc.id, starts_at: h, duration: svc.duration_min, name, phone };
  try {
    if (editAppt) {
      await api.editAppt({ id: editAppt.id, ...payload });
    } else {
      await api.book(payload);
    }
    editAppt = null;
    $('#newappt').hidden = true;
    msg = '';
    load();
  } catch (err) { $('#fmsg').textContent = err.message; }
};
