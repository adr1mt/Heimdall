# T241 · Proyección en red desde Heimdall

Se abrió la interfaz compilada de Electron con un perfil temporal, un
proyecto y una clase ficticios. El motor nativo corrigió dos veces a 15
alumnos con 30 comprobaciones. Los equipos ficticios respondían por SSH
desde un contenedor local desechable.

Un navegador separado solicitó acceso por HTTP a un puerto local temporal.
Se comprobó que la matriz quedaba oculta antes de aprobar el navegador con
«Permitir» en Heimdall. En la primera corrección se observó progreso antes
de recibir la matriz. En la segunda se observaron 13 de 15 corregidos (87 %)
con los resultados de la vuelta anterior visibles.

A 1920 × 1080 se vieron las 30 filas de 28 px al terminar la corrección.
Una comprobación agotó su tiempo y quedó en ámbar con nota provisional.
El alumno sin conexión tuvo un solo aviso de equipo no disponible. El
resto conservó sus 372 aciertos y 47 fallos académicos.

Se verificó en la respuesta HTTP que ocultar las notas elimina su valor,
rótulo y color. También se verificaron el reloj, los cambios destacados,
el filtro de máximos, los ajustes de vista, su persistencia en ese
navegador y el aviso al desconectar el servidor.

Las capturas `proyeccion-en-red.png` y `proyeccion-corrigiendo.png` se
guardaron en `var/capturas-proyeccion/` de la copia de trabajo. Queda por
probar la legibilidad y el navegador de la PDI física.

Verificaciones correctas: `make check`, `make docs-check`,
`make tools-check`, `npm run build`, `npm run typecheck` y `npm test`
(727 pruebas).

## Reproducir

Desde la raíz, compila el motor y la aplicación con `make gui-build` y
`make build`. Ejecuta una instancia desechable de la imagen de
[pruebas SSH](../../../DESARROLLO.md) con un puerto libre de
`127.1.2.3` publicado hacia su puerto 22 y monta
[`probe`](../../../../testdata/proyeccion/probe) en solo lectura en
`/usr/local/bin/pdi-probe`. Guarda el puerto publicado en `pdi_puerto`.
Desde `gui/`, compila y ejecuta el arnés de prueba.

```bash
node_modules/.bin/esbuild scripts/projection-lab.ts --bundle --platform=node \
  --format=esm --outfile=../var/projection-lab.mjs --external:electron
PDI_SSH_PORT="$pdi_puerto" node_modules/electron/dist/electron ../var/projection-lab.mjs \
  --no-sandbox --ozone-platform=headless --ozone-override-screen-size=1920,1080
```
