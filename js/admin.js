const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ST = { confirmed:'Confirmada', completed:'Completada', no_show:'No llegó', cancelled:'Cancelada' };

async function show() { const ok = await api.session(); $('#login').hidden = ok; $('#panel').hidden = !ok; if (ok) load(); }
async function load() {
  const from = new Date(); from.setHours(0,0,0,0);
  try {
    const rows = await api.agenda(from.toISOString(), new Date(from.getTime() + 7*864e5).toISOString());
    $('#list').innerHTML = rows.length ? rows.map(r => { const d = new Date(r.starts_at); return `<li class="${r.status}">
      <time>${d.toLocaleDateString('es-MX',{weekday:'short',day:'numeric',month:'short'})}<br><b>${d.toLocaleTimeString('es-MX',{hour:'numeric',minute:'2-digit'})}</b></time>
      <span><b>${esc(r.client_name)}</b> · ${esc(r.bb_services.name)}<br><small>con ${esc(r.bb_barbers.name)} · ${esc(r.client_phone)}</small></span>
      <select data-id="${r.id}">${Object.entries(ST).map(([k,v]) => `<option value="${k}" ${k===r.status?'selected':''}>${v}</option>`).join('')}</select></li>`; }).join('')
      : '<li class="muted">No hay citas en los próximos 7 días.</li>';
  } catch (e) { $('#list').innerHTML = `<li class="err">${esc(e.message)}</li>`; }
}
$('#enter').onclick = async () => { try { await api.login($('#email').value, $('#pw').value); $('#err').textContent = ''; show(); } catch (e) { $('#err').textContent = e.message; } };
$('#out').onclick = async () => { await api.logout(); show(); };
$('#list').onchange = async e => { if (e.target.dataset.id) { await api.setStatus(e.target.dataset.id, e.target.value); load(); } };
show();
