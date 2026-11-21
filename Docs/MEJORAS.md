# MEJORAS — Navaja & Sombra

Lista de mejoras y cambios realizados en el app.

## Botón para cerrar el formulario modal de "Nueva cita"
- **Estatus:** hecho
- **Qué hace:** el botón **✕ (Cerrar)** en la esquina superior derecha del formulario cierra el modal (pone `hidden` a `#newappt`). "Cancelar" cierra igual.
- **Dónde:** `kanban.html` (botón `#fczc`), `js/kanban.js` (controlador), `css/styles.css` (estilos de `.mod .fcx`).

## Formulario modal de "Nueva cita": ajustar tamaño y mover de posición
- **Estatus:** hecho
- **Qué hace:** el formulario se redimensiona (`resize: both` en `.mod .card`, entre 320px y 95vw) y se puede mover arrastrándolo (drag sobre el card, salvo en botones/inputs/selects) para cambiar su posición.
- **Dónde:** `css/styles.css` (`.mod .card`), `js/kanban.js` (controlador de drag).

## Icono de barbero para hacer cita (lado)
- **Estatus:** hecho
- **Qué hace:** en el lateral (`#side`), cada fila de barbero (activos y archivados) tiene un icono 📅 **Hacer cita**; al clicarlo, abre el formulario de "Nueva cita" con ese barbero ya elegido.
- **Dónde:** `js/kanban.js` (`rowHTML` — nuevo botón `data-act="newappt"`; controlador en el manejador de `#side`).

## Tablero Kanban de hoy (solo el día de hoy)
- **Estatus:** hecho
- **Qué hace:** el tablero tiene un modo de "hoy": se ve solo el día de hoy; las columnas son los barberos y las filas son las horas del día; las citas de hoy se muestran en la celda del barbero correspondiente y se pueden arrastrar (cambiar de barbero/hora).
- **Cómo se entra:** botón **Hoy**/**Semana** en la barra del tablero (`#tog`).
- **Dónde:** `kanban.html` (botón `#tog`), `js/kanban.js` (`view`, `renderToday`), `css/styles.css` (`.grid.hoy`).

## Se pueden editar las citas desde los tableros Kanban
- **Estatus:** hecho
- **Qué hace:** en los tableros Kanban (semana y hoy) se pueden editar las citas: arrastrar una cita (`.ap`) a otra celda la mueve — cambia la hora y/o el barbero; se conservan los minutos y la duración; si el barbero ya tiene una cita ahí, el cambio se rechaza (`api.moveAppt`; en Supabase, por la restricción `bb_no_overlap`).
- **Dónde:** `js/kanban.js` (controladores de drag en `#grid`: `dragstart`/`dragover`/`drop`), `js/api.js` (`moveAppt`), `supabase/schema.sql` (`bb_appointments`, `bb_no_overlap`).

## Editar las citas desde los tableros Kanban
- **Estatus:** hecho
- **Qué hace:** hacer clic en una cita (`.ap`) en los tableros (semana y hoy) abre el formulario de "Nueva cita" con los datos de la cita (barbero, servicio, fecha, hora, nombre, teléfono); se pueden editar (por ejemplo el nombre) y guardar con "Guardar" — `api.editAppt` (demo: actualiza `bb_appts` en localStorage; Supabase: actualiza `bb_appointments`).
- **Dónde:** `kanban.html` (controlador de clics en `#grid`), `js/kanban.js` (`openEdit`; la cita en edición se excluye en `availSlots`), `js/api.js` (`editAppt`), `supabase/schema.sql` (`bb_appointments`).

## Botón en la barra global: modo compacto del Kanban
- **Estatus:** hecho
- **Qué hace:** el botón en la barra global (`header.top`, `#compact`) alterna el modo compacto del Kanban: en la semana se muestran las citas de todos los barberos y las tarjetas solo muestran las iniciales del cliente y del barbero (una línea: hora + iniciales), para ver más citas sin saturar el tablero.
- **Dónde:** `kanban.html` (botón `#compact`), `js/kanban.js` (`compact`, `setCompactBtn`, `render`, `renderToday`), `css/styles.css` (`.top .gb`, `.top .gb.on`, `.ap.mini`).

## Barra global: modo oscuro, modo claro y zoom de tamaño
- **Estatus:** hecho
- **Qué hace:** en la barra global (`header.top` de `kanban.html`) hay un botón para seleccionar el **modo oscuro y modo claro** (memorado en `localStorage`, clave `theme`) y los botones `<<->`/`<<+` para **reducir/aumentar el tamaño** de la página por pasos (5%, rango 60%–160%) — igual que hace Ctrl+/Ctrl-; el nivel de zoom también se memoriza en `localStorage` (clave `zoom`).
- **Dónde:** `kanban.html` (botones `#theme`, `#zout`, `#zin`), `js/kanban.js` (`dark`, `zoom`, `setThemeBtn`, `setZoom`), `css/styles.css` (`body.dark`, `body.dark .top`).

## En el Kanban del día se puede cambiar de barbero
- **Estatus:** hecho
- **Qué hace:** en el tablero del día (`view === 'hoy'`) las columnas son barberos: arrastrar una cita a otra columna cambia el barbero de la cita (ejemplo: de Barbero A a Barbero B, misma fecha/hora).
- **Dónde:** `js/kanban.js` (`renderToday` — `data-b` en las celdas; controlador de `#grid` `drop`), `js/api.js` (`moveAppt` — acepta el barbero objetivo).
