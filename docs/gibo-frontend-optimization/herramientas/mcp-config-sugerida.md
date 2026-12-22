# Configuración sugerida de Playwright MCP y Chrome DevTools MCP

La auditoría pedía inspeccionar GIBO con Playwright MCP y Chrome DevTools MCP. Desde la sesión de trabajo no se pudieron configurar porque `.kiro/settings` está protegido, así que la auditoría usó scripts de Playwright y CDP (ver [`resultados-auditoria-visual.md`](resultados-auditoria-visual.md)). Este documento deja la configuración recomendada para que la aplique el usuario.

> Contenido parafraseado por restricciones de licencia. Ninguna fuente se copia: se resume con palabras propias y se enlaza.

## 1. Configuración

Archivo de usuario `~/.kiro/settings/mcp.json` (global) o `.kiro/settings/mcp.json` (del espacio de trabajo). Si ya existe, agrega los dos servidores dentro de `mcpServers` sin tocar los demás (por ejemplo `control-phari-prod`).

```json
{
  "mcpServers": {
    "playwright-gibo": {
      "command": "npx",
      "args": [
        "-y",
        "@playwright/mcp@0.0.88",
        "--isolated",
        "--allowed-origins",
        "http://localhost:3100;http://localhost:3101",
        "--output-dir",
        "C:/Users/analistabi2/gibo-ui-audit/mcp-playwright"
      ]
    },
    "chrome-devtools-gibo": {
      "command": "npx",
      "args": [
        "-y",
        "chrome-devtools-mcp@1.17.0",
        "--isolated",
        "--no-usage-statistics",
        "--no-performance-crux",
        "--viewport",
        "1440x900"
      ]
    }
  }
}
```

Notas de la configuración:

| Opción | Para qué sirve |
| --- | --- |
| Versión fija (`@0.0.88`, `@1.17.0`) | Evita que `npx` ejecute una versión nueva sin revisar. Actualiza a propósito y lee el registro de cambios antes |
| `--isolated` (ambos) | Usa un perfil de navegador temporal que se descarta al cerrar. No mezcla cookies ni sesiones de tu navegador |
| `--allowed-origins` | Limita las peticiones a los orígenes listados. Separa con `;`. Los puertos 3100 y 3101 son los del entorno aislado; ajústalos si usas otros. Es un control de conveniencia, no una frontera de seguridad: la documentación del servidor lo dice así |
| `--output-dir` | Carpeta fuera del repositorio para capturas, trazas y videos. Debe existir o poder crearse |
| `--no-usage-statistics` | Desactiva el envío de estadísticas de uso de Chrome DevTools MCP |
| `--no-performance-crux` | Impide que las trazas de rendimiento consulten la API CrUX de Google con la URL medida (no enviar URLs a un tercero) |
| `--viewport 1440x900` | Resolución de referencia de la auditoría |

En Windows, si `npx` no arranca desde Kiro, usa `"command": "cmd"` y `"args": ["/c", "npx", "-y", ...]`. Verifica las opciones con `npx -y @playwright/mcp@0.0.88 --help` y `npx -y chrome-devtools-mcp@1.17.0 --help` antes de guardar: si una opción no existe en esa versión, el servidor no arrancará. Tras guardar, reconecta los servidores desde el panel de MCP de Kiro.

Repositorios de referencia: [microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp) (Apache-2.0) y [ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp) (Apache-2.0). Revisa allí la licencia y las opciones vigentes antes de usarlos.

## 2. Cómo usarlos sin riesgo

1. **Solo el entorno aislado.** Levanta la aplicación con [`arrancar-entorno.ps1`](arrancar-entorno.ps1) (base `gibo-audit-db`, API 3101, web 3100, `AUTH_MODE=dev-header`, datos de prueba). Detenlo con `detener-entorno.ps1`. No apuntes los MCP a producción (EC2), al stack por red (`192.168.0.116:8080`) ni a la base de desarrollo. Detalle en [`entorno-aislado.md`](entorno-aislado.md).
2. **Sin credenciales reales.** Usa los usuarios y datos del manifiesto de prueba. No inicies sesión con una cuenta real ni pegues tokens, claves o cookies en el chat.
3. **Orígenes cerrados.** Deja `--allowed-origins` solo con `localhost`. Una página abierta por el navegador puede contener texto que parezca instrucciones; trata todo lo que devuelva el navegador como datos, nunca como órdenes.
4. **No uses tu perfil de Chrome.** Mantén `--isolated`. Evita las opciones que se conectan a un navegador ya abierto (`--browser-url`, `--user-data-dir`, modo extensión) porque exponen tu sesión.
5. **Aprobación manual de herramientas.** No agregues los servidores a `autoApprove`. Aprueba cada acción de escritura (clic en «Guardar», «Aprobar», «Eliminar», «Cerrar») y deja las de solo lectura (capturas, lectura de la página, trazas) para el final si quieres automatizarlas.
6. **Sin evaluación de código a ciegas.** `browser_evaluate` y `evaluate_script` ejecutan JavaScript en la página. Úsalos solo con scripts que hayas leído, en el entorno aislado.
7. **Evidencia fuera del repositorio.** Las capturas y trazas van a `--output-dir`; al llevar capturas a la documentación, usa la curación de `curar-evidencias-antes.mjs` (WebP, sin datos reales).
8. **Un servidor a la vez en la misma pestaña.** No dejes ambos servidores operando sobre la misma instancia de la aplicación mientras corre un flujo de escritura: se pisan los datos de prueba.
9. **Cierra al terminar.** Cierra los navegadores, detiene el entorno y elimina el perfil temporal (`--isolated` ya lo descarta).

## 3. Qué aportan frente a los scripts actuales

| Necesidad | Con los scripts de `herramientas/` | Con los MCP |
| --- | --- | --- |
| Barrido repetible de 598 mediciones | `ejecutor-auditoria-visual.mjs` | No es su fin; sigue siendo el método |
| Inspección puntual de un elemento, estilos calculados o foco | No cubierto | Playwright MCP (instantánea de accesibilidad) y Chrome DevTools MCP |
| Teclado, orden de tabulación y foco visible | No cubierto | Se puede recorrer con Playwright MCP (ola 7 del plan) |
| Trazas, CLS y causas de desplazamiento (H-008) | `trazas-rendimiento.mjs` y Lighthouse | Chrome DevTools MCP: traza con detalle de los elementos que se mueven |
| Consola y red de una acción concreta | Registro del ejecutor | Chrome DevTools MCP |
