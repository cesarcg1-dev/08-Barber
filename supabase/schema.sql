-- BARBERÍA · tablas con prefijo bb_ (otros proyectos del mismo Supabase usan crm_, tf_, etc.)
-- Pégalo completo en Supabase → SQL Editor → Run.
create extension if not exists btree_gist;

create table bb_settings (
  id int primary key default 1 check (id = 1),
  shop_name text not null default 'Navaja & Sombra',
  phone text, address text,
  timezone text not null default 'America/Monterrey',
  slot_minutes int not null default 30,
  min_notice_minutes int not null default 60,
  max_days_ahead int not null default 14
);
create table bb_barbers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  name text not null, title text, bio text, photo_url text,
  is_admin boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 0
);
create table bb_services (
  id uuid primary key default gen_random_uuid(),
  name text not null, description text,
  duration_min int not null check (duration_min > 0),
  price numeric(10,2) not null default 0,
  is_active boolean not null default true,
  sort_order int not null default 0
);
create table bb_schedules ( -- weekday: 0 = domingo ... 6 = sábado
  id uuid primary key default gen_random_uuid(),
  barber_id uuid not null references bb_barbers(id) on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  start_time time not null, end_time time not null check (end_time > start_time)
);
create table bb_time_off (
  id uuid primary key default gen_random_uuid(),
  barber_id uuid not null references bb_barbers(id) on delete cascade,
  starts_on date not null, ends_on date not null check (ends_on >= starts_on), reason text
);
create table bb_appointments (
  id uuid primary key default gen_random_uuid(),
  barber_id uuid not null references bb_barbers(id),
  service_id uuid not null references bb_services(id),
  client_name text not null, client_phone text not null,
  starts_at timestamptz not null, ends_at timestamptz not null check (ends_at > starts_at),
  status text not null default 'confirmed' check (status in ('confirmed','completed','no_show','cancelled')),
  created_at timestamptz not null default now(),
  constraint bb_no_overlap exclude using gist (barber_id with =, tstzrange(starts_at, ends_at) with &&) where (status <> 'cancelled')
);

-- Permisos: solo los barberos ligados a un usuario de Auth son "staff".
create function bb_is_staff() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from bb_barbers where user_id = auth.uid() and is_active) $$;
create function bb_is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from bb_barbers where user_id = auth.uid() and is_active and is_admin) $$;

alter table bb_settings enable row level security;  alter table bb_barbers enable row level security;
alter table bb_services enable row level security;  alter table bb_schedules enable row level security;
alter table bb_time_off enable row level security;  alter table bb_appointments enable row level security;

create policy "público lee ajustes" on bb_settings for select to anon, authenticated using (true);
create policy "público lee barberos activos" on bb_barbers for select to anon, authenticated using (is_active);
create policy "staff lee todos los barberos" on bb_barbers for select to authenticated using (bb_is_staff());
create policy "público lee servicios activos" on bb_services for select to anon, authenticated using (is_active);
create policy "público lee horarios" on bb_schedules for select to anon, authenticated using (true);
create policy "público lee días libres" on bb_time_off for select to anon, authenticated using (true);
create policy "admin gestiona ajustes" on bb_settings for all to authenticated using (bb_is_admin()) with check (bb_is_admin());
create policy "admin gestiona barberos" on bb_barbers for all to authenticated using (bb_is_admin()) with check (bb_is_admin());
create policy "admin gestiona servicios" on bb_services for all to authenticated using (bb_is_admin()) with check (bb_is_admin());
create policy "admin gestiona horarios" on bb_schedules for all to authenticated using (bb_is_admin()) with check (bb_is_admin());
create policy "admin gestiona días libres" on bb_time_off for all to authenticated using (bb_is_admin()) with check (bb_is_admin());
create policy "staff ve citas" on bb_appointments for select to authenticated using (bb_is_staff());
create policy "staff crea citas" on bb_appointments for insert to authenticated with check (bb_is_staff());
create policy "staff edita citas" on bb_appointments for update to authenticated using (bb_is_staff()) with check (bb_is_staff());
create policy "admin borra citas" on bb_appointments for delete to authenticated using (bb_is_admin());

-- El público no ve datos de clientes: solo horas ocupadas, y reserva por función.
revoke all on bb_barbers from anon;
grant select (id, name, title, bio, photo_url, sort_order, is_active) on bb_barbers to anon;

create function bb_booked_slots(p_barber uuid, p_from timestamptz, p_to timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz) language sql stable security definer set search_path = public as
$$ select a.starts_at, a.ends_at from bb_appointments a
   where a.barber_id = p_barber and a.status <> 'cancelled' and a.starts_at < p_to and a.ends_at > p_from $$;

create function bb_create_appointment(p_barber uuid, p_service uuid, p_starts_at timestamptz, p_name text, p_phone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s bb_settings; dur int; v_end timestamptz; ls timestamp; le timestamp; v_id uuid;
begin
  select * into s from bb_settings where id = 1;
  select duration_min into dur from bb_services where id = p_service and is_active;
  if dur is null then raise exception 'Servicio no disponible.'; end if;
  if not exists (select 1 from bb_barbers where id = p_barber and is_active) then raise exception 'Barbero no disponible.'; end if;
  if length(trim(coalesce(p_name,''))) < 2 or length(trim(coalesce(p_phone,''))) < 7 then raise exception 'Escribe tu nombre y un teléfono válido.'; end if;
  v_end := p_starts_at + make_interval(mins => dur);
  if p_starts_at < now() + make_interval(mins => s.min_notice_minutes) or p_starts_at > now() + make_interval(days => s.max_days_ahead + 1) then
    raise exception 'Ese horario ya no está disponible.'; end if;
  ls := p_starts_at at time zone s.timezone; le := v_end at time zone s.timezone;
  if not exists (select 1 from bb_schedules c where c.barber_id = p_barber and c.weekday = extract(dow from ls)::int
                 and ls::date = le::date and c.start_time <= ls::time and c.end_time >= le::time) then
    raise exception 'Ese horario está fuera del horario del barbero.'; end if;
  if exists (select 1 from bb_time_off t where t.barber_id = p_barber and ls::date between t.starts_on and t.ends_on) then
    raise exception 'El barbero no trabaja ese día.'; end if;
  insert into bb_appointments (barber_id, service_id, client_name, client_phone, starts_at, ends_at)
  values (p_barber, p_service, trim(p_name), trim(p_phone), p_starts_at, v_end) returning id into v_id;
  return v_id;
exception when exclusion_violation then raise exception 'Ese horario acaba de ser reservado.';
end $$;
grant execute on function bb_booked_slots(uuid,timestamptz,timestamptz), bb_create_appointment(uuid,uuid,timestamptz,text,text) to anon, authenticated;

-- Datos de ejemplo
insert into bb_settings (id) values (1);
insert into bb_barbers (name, title, sort_order, is_admin) values
 ('Carlos Ramírez','Maestro barbero',1,true),('Miguel Torres','Especialista en fade',2,false),
 ('Andrés Salinas','Barba y navaja',3,false),('Luis Garza','Corte clásico',4,false),('Diego Cantú','Diseño y color',5,false);
insert into bb_services (name, duration_min, price, sort_order) values
 ('Corte clásico',30,180,1),('Fade / degradado',45,220,2),('Barba',30,140,3),('Corte + barba',60,320,4),('Afeitado con toalla caliente',30,160,5);
insert into bb_schedules (barber_id, weekday, start_time, end_time)
 select b.id, d, t.s, t.e from bb_barbers b, generate_series(1,6) d, (values ('10:00'::time,'14:00'::time),('15:00'::time,'20:00'::time)) t(s,e);
