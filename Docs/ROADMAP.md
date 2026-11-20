# ROADMAP — Navaja & Sombra

Dirección del proyecto: demo de citas para barbería.

## Estado general

| Área | Estado |
|---|---|
| Página de reservas | Done |
| Panel del barbero | Done |
| Backend Supabase | Done (schema + RPCs + RLS) |
| Modo demo | Done |

## Hoja de ruta

| # | Ítem | Estado | Nota |
|---|------|--------|------|
| 1 | Página de reservas: elige barbero, servicio, día y hora | Done | `index.html`, `js/app.js` |
| 2 | Check de horarios libres y sin superposición | Done | `js/app.js` `slots()` |
| 3 | Validación del formulario (nombre ≥ 2, teléfono ≥ 7) | Done | `js/app.js` |
| 4 | Pantalla de cita confirmada | Done | `js/app.js` |
| 5 | Reserva en modo demo (localStorage) | Done | `js/api.js` |
| 6 | Reserva en Supabase (RPC `bb_create_appointment`) | Done | `js/api.js`, `supabase/schema.sql` |
| 7 | Panel del barbero: login y agenda de 7 días | Done | `admin.html`, `js/admin.js` |
| 8 | Cambiar estado de cita: confirmada / completada / no llegó / cancelada | Done | `js/admin.js` |
| 9 | Restricción sin superposición en citas (`bb_no_overlap`) | Done | `supabase/schema.sql` |
| 10 | Datos de ejemplo en Supabase | Done | `supabase/schema.sql` |

## Pendiente

- Panel de administración para editar barberos/servicios/horarios: existen políticas RLS para `bb_is_admin()`, pero `admin.html` solo muestra la agenda de citas.
