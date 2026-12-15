# Fuentes del acta en PDF

Las usa `pdfmake` al generar el acta de reunión (`minutes-pdf.ts`). pdfmake no
admite fuentes variables, por eso van archivos estáticos.

| Archivo | Familia | Uso en el PDF |
|---|---|---|
| `Inter-Regular.woff` | Inter 400 | Texto normal (y «cursiva», para no depender de otro archivo) |
| `Inter-Medium.woff` | Inter 500 | Títulos de compromisos |
| `Inter-SemiBold.woff` | Inter 600 | Etiquetas, cabeceras de tabla e insignias (`bold`) |
| `Montserrat-Bold.woff` | Montserrat 700 | Título del acta y encabezados de sección |

Origen: subconjunto latino de [Fontsource](https://fontsource.org/), que cubre
tildes, ñ, ü, ¿, ¡, comillas tipográficas, raya y punto medio. La prueba `minutes-render.spec.ts` comprueba esos caracteres en el PDF.

## Licencia

Ambas familias se distribuyen con la SIL Open Font License 1.1, que permite
usarlas, incrustarlas y redistribuirlas con el software. El texto completo está en
[`OFL.txt`](./OFL.txt).

- Inter: Copyright (c) 2016 The Inter Project Authors (https://github.com/rsms/inter).
- Montserrat: Copyright 2011 The Montserrat Project Authors (https://github.com/JulietaUla/Montserrat).
