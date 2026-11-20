# PRD — Navaja & Sombra: demo de citas para barbería

## Objetivo
Que los clientes reserve citas de barbería en línea: eligen barbero, servicio, día y hora; el barbero las ve en un panel para confirmar, completar, marcar no llegó o cancelar.

## Actores
- **Cliente:** usa la página de reservas.
- **Barbero:** entra al panel y gestiona las citas.
- **Público general:** ve barberos y servicios activos y horarios, sin datos de clientes.

## Flujo de reserva (cliente)
1. La página muestra barberos activos, servicios activos y días.
2. Se elige barbero → se elige servicio (nombre, duración en min, precio) → se elige día → se elige hora libre.
3. Las horas ocupadas se muestran deshabilitadas; no se puede reservar encima de una cita.
4. Se escribe nombre y teléfono; se confirma la cita.
5. Resultado: pantalla de cita confirmada con detalles.

## Flujo del panel (barbero)
1. Entrar con correo y contraseña (modo demo: contraseña `demo`).
2. Agenda de los próximos 7 días: fecha, hora, cliente, servicio, barbero y teléfono.
3. Cambiar el estado de cita: confirmada / completada / no llegó / cancelada.

## Backend (Supabase)
- Tablas con prefijo `bb_`: `bb_settings`, `bb_barbers`, `bb_services`, `bb_schedules`, `bb_time_off`, `bb_appointments`.
- Políticas RLS: el público lee solo barberos/servicios activos y horarios; anon ve los datos públicos de barberos (sin clientes); staff ve todo y crea/edita citas; admin gestiona ajustes, barberos, servicios, horarios y citas.
- Funciones RPC: `bb_booked_slots` (horas ocupadas) y `bb_create_appointment` (valida servicio y barbero activos, nombre ≥ 2 caracteres, teléfono ≥ 7, hora dentro de la ventana de aviso y días máximos, dentro del horario del barbero, sin días de vacación, excluye superposición).
- Restricción sin superposición en citas (`bb_no_overlap`) para estados ≠ cancelada.
- Datos de ejemplo: 5 barberos (Carlos Ramírez es admin), 5 servicios, horarios de lunes a sábado de 10:00–14:00 y 15:00–20:00.

## Modo demo
- Sin `config.js` (sin URL y sin anon key), el sitio corre sin backend: las citas se guardan en `localStorage` del navegador; el panel lee las mismas citas de ahí.

## Restricciones
- Espacio de cita: `slot_minutes` = 30; aviso mínimo: 60 min (`min_notice_minutes`); máximo de días adelantados: `max_days_ahead` = 14.
- Zona horaria: en Supabase se valida contra `bb_settings.timezone` (`America/Monterrey` por defecto).
- Idioma: español (`es-MX`).
