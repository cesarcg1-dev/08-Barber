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
