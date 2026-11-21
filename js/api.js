(() => {
  const C = window.CONFIG, demo = !C.SUPABASE_URL || !C.SUPABASE_ANON_KEY;
  const sb = demo ? null : supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
  const q = async p => { const { data, error } = await p; if (error) throw error; return data; };
  const ls = (k, d) => JSON.parse(localStorage.getItem(k) || JSON.stringify(d));
  const D = {
    shop: { shop_name: 'Navaja & Sombra', slot_minutes: 30, min_notice_minutes: 60, max_days_ahead: 14 },
    barbers: [['Carlos Ramírez','Maestro barbero'],['Miguel Torres','Especialista en fade'],['Andrés Salinas','Barba y navaja'],['Luis Garza','Corte clásico'],['Diego Cantú','Diseño y color']].map(([name,title],i)=>({id:'b'+i,name,title})),
    services: [['Corte clásico',30,180],['Fade / degradado',45,220],['Barba',30,140],['Corte + barba',60,320],['Afeitado con toalla caliente',30,160]].map(([name,duration_min,price],i)=>({id:'s'+i,name,duration_min,price}))
  };
  D.sched = bs => bs.flatMap(b => [1,2,3,4,5,6].flatMap(w => [['10:00','14:00'],['15:00','20:00']].map(([s,e]) => ({barber_id:b.id,weekday:w,start_time:s,end_time:e}))));

  window.api = {
    demo,
    shop: async () => demo ? D.shop : q(sb.from('bb_settings').select('shop_name,slot_minutes,min_notice_minutes,max_days_ahead').eq('id',1).single()),
    barbers: async () => demo ? ls('bb_barbers', D.barbers).filter(b => b.is_active !== false) : q(sb.from('bb_barbers').select('id,name,title,bio,photo_url').eq('is_active',true).order('sort_order')),
    services: async () => demo ? D.services : q(sb.from('bb_services').select('id,name,description,duration_min,price').eq('is_active',true).order('sort_order')),
    schedules: async () => demo ? D.sched(ls('bb_barbers', D.barbers)) : q(sb.from('bb_schedules').select('barber_id,weekday,start_time,end_time')),
    timeOff: async () => demo ? [] : q(sb.from('bb_time_off').select('barber_id,starts_on,ends_on')),
    booked: async (barber, from, to) => demo
      ? ls('bb_appts',[]).filter(a => a.barber_id===barber && a.status!=='cancelled' && a.starts_at<to && a.ends_at>from)
      : q(sb.rpc('bb_booked_slots', { p_barber: barber, p_from: from, p_to: to })),
    book: async b => {
      if (!demo) return q(sb.rpc('bb_create_appointment', { p_barber:b.barber_id, p_service:b.service_id, p_starts_at:b.starts_at, p_name:b.name, p_phone:b.phone }));
      const all = ls('bb_appts',[]), end = new Date(new Date(b.starts_at).getTime()+b.duration*6e4).toISOString();
      if (all.some(a => a.barber_id===b.barber_id && a.status!=='cancelled' && a.starts_at<end && a.ends_at>b.starts_at)) throw new Error('Ese horario acaba de ser reservado.');
      all.push({id:crypto.randomUUID(),barber_id:b.barber_id,service_id:b.service_id,client_name:b.name,client_phone:b.phone,starts_at:b.starts_at,ends_at:end,status:'confirmed'});
      localStorage.setItem('bb_appts', JSON.stringify(all));
    },
    login: async (email, pw) => {
      if (demo) { if (pw !== 'demo') throw new Error('En modo demo la contraseña es "demo".'); sessionStorage.bbAdmin = 1; return; }
      await q(sb.auth.signInWithPassword({ email, password: pw }));
    },
    session: async () => demo ? !!sessionStorage.bbAdmin : !!(await sb.auth.getSession()).data.session,
    logout: async () => { if (demo) sessionStorage.removeItem('bbAdmin'); else await sb.auth.signOut(); },
    agenda: async (from, to) => {
      if (!demo) return q(sb.from('bb_appointments').select('id,barber_id,client_name,client_phone,starts_at,ends_at,status,bb_barbers(name),bb_services(name)').gte('starts_at',from).lt('starts_at',to).order('starts_at'));
      return ls('bb_appts',[]).filter(a => a.starts_at>=from && a.starts_at<to).sort((a,b)=>a.starts_at.localeCompare(b.starts_at))
        .map(a => ({...a, bb_barbers:ls('bb_barbers',D.barbers).find(x=>x.id===a.barber_id), bb_services:D.services.find(x=>x.id===a.service_id)}));
    },
    allBarbers: async () => demo ? ls('bb_barbers', D.barbers) : q(sb.from('bb_barbers').select('id,name,is_active,sort_order').order('sort_order').order('name')),
    addBarber: async (name, order) => {
      if (demo) { const l = ls('bb_barbers', D.barbers); l.push({id:crypto.randomUUID(),name,title:'Barbero',is_active:true,sort_order:order}); localStorage.setItem('bb_barbers', JSON.stringify(l)); return; }
      const [b] = await q(sb.from('bb_barbers').insert({ name, title:'Barbero', sort_order:order }).select('id'));
      await q(sb.from('bb_schedules').insert(D.sched([b])));
    },
    updateBarber: async (id, patch) => {
      if (demo) return localStorage.setItem('bb_barbers', JSON.stringify(ls('bb_barbers', D.barbers).map(b => b.id===id ? {...b, ...patch} : b)));
      await q(sb.from('bb_barbers').update(patch).eq('id', id));
    },
    deleteBarber: async id => {
      const nope = new Error('No se puede borrar: tiene citas. Archívalo en su lugar.');
      if (demo) { if (ls('bb_appts',[]).some(a => a.barber_id===id)) throw nope; return localStorage.setItem('bb_barbers', JSON.stringify(ls('bb_barbers', D.barbers).filter(b => b.id!==id))); }
      const { error } = await sb.from('bb_barbers').delete().eq('id', id);
      if (error) throw (error.code === '23503' ? nope : error);
    },
    moveAppt: async (id, starts, ends, barberId) => {
      const busy = new Error('Ese horario ya está ocupado por otra cita de este barbero.');
      if (demo) {
        const all = ls('bb_appts',[]), me = all.find(a => a.id===id), bid = barberId || me.barber_id;
        if (all.some(a => a.id!==id && a.barber_id===bid && a.status!=='cancelled' && a.starts_at<ends && a.ends_at>starts)) throw busy;
        return localStorage.setItem('bb_appts', JSON.stringify(all.map(a => a.id===id ? {...a, starts_at:starts, ends_at:ends, ...(barberId ? {barber_id: barberId} : {})} : a)));
      }
      const { error } = await sb.from('bb_appointments').update({ starts_at:starts, ends_at:ends, ...(barberId ? {barber_id: barberId} : {}) }).eq('id', id);
      if (error) throw (error.code === '23P01' ? busy : error);
    },
    editAppt: async b => {
      const end = new Date(new Date(b.starts_at).getTime() + b.duration*6e4).toISOString();
      if (!demo) return q(sb.from('bb_appointments').update({ client_name: b.name, client_phone: b.phone, barber_id: b.barber_id, service_id: b.service_id, starts_at: b.starts_at, ends_at: end }).eq('id', b.id));
      const all = ls('bb_appts',[]), me = all.find(a => a.id===b.id);
      if (!me) throw new Error('Cita no encontrada.');
      if (all.some(a => a.id!==b.id && a.barber_id===b.barber_id && a.status!=='cancelled' && a.starts_at<end && a.ends_at>b.starts_at)) throw new Error('Ese horario acaba de ser reservado.');
      me.barber_id = b.barber_id; me.service_id = b.service_id; me.starts_at = b.starts_at; me.ends_at = end; me.client_name = b.name; me.client_phone = b.phone;
      localStorage.setItem('bb_appts', JSON.stringify(all));
    },
    setStatus: async (id, status) => {
      if (!demo) return q(sb.from('bb_appointments').update({ status }).eq('id', id));
      localStorage.setItem('bb_appts', JSON.stringify(ls('bb_appts',[]).map(a => a.id===id ? {...a, status} : a)));
    }
  };
})();
