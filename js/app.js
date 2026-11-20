const $ = s => document.querySelector(s), box = $('#book');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const hora = d => d.toLocaleTimeString('es-MX', { hour:'numeric', minute:'2-digit' });
const money = n => '$' + Number(n).toLocaleString('es-MX') + ' MXN';
const ini = n => n.split(' ').map(w => w[0]).slice(0,2).join('');
let shop, barbers, services, schedules, timeOff, S = {}, msg = '';

async function init() {
  try {
    [shop, barbers, services, schedules, timeOff] = await Promise.all([api.shop(), api.barbers(), api.services(), api.schedules(), api.timeOff()]);
    if (api.demo) $('#demo').hidden = false;
    S = { days: Array.from({length: Math.min(shop.max_days_ahead, 14)}, (_, i) => { const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()+i); return d; }) };
    render();
  } catch (e) { box.innerHTML = `<p class="err">No se pudo cargar la agenda: ${esc(e.message)}</p>`; }
}

function slots() {
  const d = S.day, dur = S.service.duration_min, now = Date.now() + shop.min_notice_minutes * 6e4, out = [];
  if (timeOff.some(t => t.barber_id === S.barber.id && key(d) >= t.starts_on && key(d) <= t.ends_on)) return out;
  schedules.filter(x => x.barber_id === S.barber.id && x.weekday === d.getDay()).forEach(b => {
    const [h1,m1] = b.start_time.split(':'), [h2,m2] = b.end_time.split(':');
    const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +h2, +m2);
    for (let t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +h1, +m1); t.getTime() + dur*6e4 <= end; t = new Date(t.getTime() + shop.slot_minutes*6e4)) {
      const e = t.getTime() + dur*6e4;
      out.push({ t, ok: t.getTime() >= now && !S.booked.some(a => new Date(a.starts_at) < e && new Date(a.ends_at) > t) });
    }
  });
  return out;
}

function render() {
  if (S.done) {
    const d = new Date(S.done.starts_at);
    box.innerHTML = `<div class="ok"><h2>Cita confirmada</h2><p><b>${esc(S.done.name)}</b>, te esperamos el ${d.toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'})} a las ${hora(d)} con ${esc(S.done.barber)}.</p><p>${esc(S.done.service)} · ${money(S.done.price)}</p><button class="go" data-act="again">Agendar otra cita</button></div>`;
    return;
  }
  const sl = S.day && S.barber && S.service ? slots() : [];
  box.innerHTML = `
  <h2>Barbero</h2><div class="barbers">${barbers.map((b,i) => `<button class="bar ${S.barber?.id===b.id?'on':''}" data-act="barber" data-i="${i}"><span class="av">${b.photo_url ? `<img src="${esc(b.photo_url)}" alt="">` : ini(b.name)}</span><b>${esc(b.name)}</b><small>${esc(b.title||'')}</small></button>`).join('')}</div>
  <h2>Servicio</h2><div class="svc">${services.map((s,i) => `<button class="${S.service?.id===s.id?'on':''}" data-act="service" data-i="${i}"><span>${esc(s.name)}<small>${s.duration_min} min</small></span><em>${money(s.price)}</em></button>`).join('')}</div>
  <h2>Día</h2><div class="days">${S.days.map((d,i) => `<button class="${S.day&&key(S.day)===key(d)?'on':''}" data-act="day" data-i="${i}"><small>${d.toLocaleDateString('es-MX',{weekday:'short'})}</small><b>${d.getDate()}</b></button>`).join('')}</div>
  ${S.day && S.barber && S.service ? `<h2>Hora</h2><div class="slots">${sl.length ? sl.map((x,i) => `<button ${x.ok?'':'disabled'} class="${S.slot&&+S.slot===+x.t?'on':''}" data-act="slot" data-i="${i}">${hora(x.t)}</button>`).join('') : '<p class="muted">Sin horarios este día. Prueba con otro.</p>'}</div>` : '<p class="muted">Elige barbero, servicio y día para ver horas libres.</p>'}
  ${S.slot ? `<h2>Tus datos</h2><div class="form"><label>Nombre<input id="n" autocomplete="name"></label><label>Teléfono<input id="p" type="tel" autocomplete="tel"></label><button class="go" data-act="book">Confirmar cita</button></div>` : ''}
  <p class="err">${esc(msg)}</p>`;
  S.list = sl;
}

box.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const i = +b.dataset.i; msg = '';
  switch (b.dataset.act) {
    case 'barber': S.barber = barbers[i]; S.slot = null; break;
    case 'service': S.service = services[i]; S.slot = null; break;
    case 'day': S.day = S.days[i]; S.slot = null; break;
    case 'slot': S.slot = S.list[i].t; break;
    case 'again': S = { days: S.days }; break;
    case 'book': {
      const name = $('#n').value.trim(), phone = $('#p').value.trim();
      if (name.length < 2 || phone.length < 7) { msg = 'Escribe tu nombre y un teléfono válido.'; break; }
      try {
        await api.book({ barber_id: S.barber.id, service_id: S.service.id, starts_at: S.slot.toISOString(), duration: S.service.duration_min, name, phone });
        S = { days: S.days, done: { name, starts_at: S.slot, barber: S.barber.name, service: S.service.name, price: S.service.price } };
      } catch (err) { msg = err.message; S.slot = null; }
    }
  }
  if (S.day && S.barber && S.service && !S.done) {
    const from = new Date(S.day), to = new Date(S.day.getTime() + 864e5);
    try { S.booked = await api.booked(S.barber.id, from.toISOString(), to.toISOString()); } catch (err) { msg = err.message; S.booked = []; }
  }
  render();
});
init();
