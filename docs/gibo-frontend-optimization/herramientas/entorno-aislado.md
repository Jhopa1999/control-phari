# Entorno aislado de la auditoría de UI

Entorno de desarrollo propio, separado de la base y de los servidores del usuario. Nada apunta a producción ni a AWS.

| Pieza | Valor |
| --- | --- |
| Base de datos | contenedor `gibo-audit-db` (`postgres:17-alpine`), `127.0.0.1:5434`, base `gibo_audit` |
| API | `http://localhost:3101`, `AUTH_MODE=dev-header` |
| Web | `http://localhost:3100`, `NEXT_PUBLIC_AUTH_MODE=dev-header`, `NEXT_PUBLIC_API_BASE_URL=http://localhost:3101` |
| No se toca | Postgres de desarrollo (5433), servidores del usuario (3000/3001), `npm run db:up` |

## Scripts

Desde la raíz del worktree, en PowerShell:

```
powershell -NoProfile -File docs/gibo-frontend-optimization/herramientas/arrancar-entorno.ps1
powershell -NoProfile -File docs/gibo-frontend-optimization/herramientas/detener-entorno.ps1 [-BorrarBd]
```

- `arrancar-entorno.ps1` limpia las variables de entorno del shell, crea o reanuda el contenedor, aplica las migraciones y el seed del repositorio (solo si la base es nueva), compila el cliente tipado, arranca la API y la web, y carga los datos de prueba. Las variables se pasan a cada proceso con `cmd /c set`, de modo que no quedan en el shell.
  - `-Webpack`: fuerza webpack en la web. Sin la opción usa Turbopack y, si la web no responde, reintenta con webpack.
  - `-SinDatosPrueba`: no carga datos.
  - `-Reiniciar`: elimina el contenedor y empieza con una base nueva.
- `detener-entorno.ps1` mata el árbol de procesos de la API y la web (PIDs guardados en `.agents/tasks/ui-audit/pids.json`, y respaldo por puertos 3100/3101) y detiene el contenedor. Con `-BorrarBd` lo elimina junto con sus datos.
- Los registros quedan en `.agents/tasks/ui-audit/` (`api.log`, `api.err.log`, `web.log`, `web.err.log`).
- Ejecutar los scripts con la salida redirigida a un archivo si se lanzan desde una herramienta que espera a que terminen los procesos hijos.

## Datos de prueba

`datos-prueba/cargar-datos.mjs` crea los datos solo a través de la API real (cabecera `X-Actor-Id` con el identificador del usuario). Rechaza cualquier URL que no sea `localhost:3101`. Si ya hay solicitudes, no vuelve a cargar y solo regenera el manifiesto (`--forzar` para repetir). Los conteos reales y las limitaciones están en [datos-prueba/MANIFIESTO.md](datos-prueba/MANIFIESTO.md).

Usuarios (modo `dev-header`, se elige con el selector de desarrollo): `admin@demo.local`, `jefe@demo.local`, `lider@demo.local`, `integrante@demo.local`. Además hay personas `*@demo.local` de apoyo y el equipo del seed.

## Limitaciones

- Almacenamiento S3 no conectado: no se suben archivos (evidencias, archivos de documentos, guías, adjuntos). `POST /documents/upload` responde 503. Los documentos de cierre y las evidencias son enlaces.
- Sin SMTP: no se envían correos (actas, invitaciones, restablecimientos).
- Asistente del portal no configurado: no hay conversaciones del asistente.
- Los detalles por entidad (solicitante sin correo, estado `RETIRADA`, ocurrencias vencidas) están en el manifiesto.
- Los programadores (cron) de actividades recurrentes y de avisos de compromisos están desactivados para que los datos no cambien solos.
- Turbopack cuenta con avisos de «frequent file updates» en el worktree; si falla, `-Webpack`.
