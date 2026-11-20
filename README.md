# Navaja & Sombra · demo de citas para barbería
HTML + CSS + JavaScript, sin compilar. Backend: Supabase.

## Probar ya (modo demo)
Abre la carpeta en VS Code → clic derecho en `index.html` → **Open with Live Server**. Con `js/config.js` vacío, las citas se guardan solo en tu navegador. Panel: `admin.html`, contraseña `demo`.

## Conectar Supabase
1. SQL Editor → pega `supabase/schema.sql` → Run (crea 6 tablas `bb_*`, permisos y datos de ejemplo).
2. Authentication → Users → crea un usuario con correo y contraseña, y desactiva el registro público (Sign In / Providers → Allow new users to sign up).
3. Liga el usuario al barbero administrador:
   `update bb_barbers set user_id = (select id from auth.users where email = 'TU@CORREO.COM') where name = 'Carlos Ramírez';`
4. Project Settings → API: copia **Project URL** y la clave **anon** en `js/config.js`.

## Varios frontends en un Supabase
Cada demo usa su prefijo (`bb_`, `crm_`, `tf_`) y sus propias políticas RLS. Los usuarios de Auth se comparten entre proyectos, por eso los permisos del panel salen de `bb_is_staff()` y no de "estar logueado". Cuando vendas uno: `pg_dump -t 'public.bb_*'` hacia el proyecto nuevo, cambia `config.js` y listo.
**Ojo:** en el plan Free, Supabase pausa el proyecto tras 1 semana de poca actividad. Abre tus demos cada semana, o los clientes verán un error.

## Notas
- Las horas se calculan con la zona horaria de quien abre la página; la base valida contra `America/Monterrey` (tabla `bb_settings`).
- Para fotos de barberos, llena `photo_url` en `bb_barbers`.

## Tablero Kanban (`kanban.html`)
Entra desde el panel. Barra lateral: **Tablero total** (todos los barberos, cada uno con su color) o un barbero (solo su semana). Arrastra una cita a otra hora o día; conserva los minutos y la duración, y si ese barbero ya tiene una cita ahí, la base la rechaza.
Iconos por barbero: ✏️ editar nombre (también con clic en el nombre) · 👁️ ocultar de este tablero total (se guarda solo en este navegador) · 📦 archivar (deja de salir en la página de reservas; se restaura desde "Archivados") · 🗑️ borrar (solo si no tiene citas).
Las filas van de 10:00 a 20:00; cámbialo con `H0` y `H1` en `js/kanban.js`.
