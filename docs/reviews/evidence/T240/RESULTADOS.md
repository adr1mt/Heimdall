# T240 · Proyección remota para la PDI

Verificación con alumnos y notas ficticios en un navegador de escritorio.
La prueba usa la misma página y el mismo script que sirve la aplicación.

| Ventana | Grupo | Resultado |
|---|---|---|
| 1920 × 1080 | 6 alumnos y 30 comprobaciones | Las 30 filas de 28 px son visibles. Nombres horizontales, reloj de 64 px e indicadores de 144 px de ancho. |
| 1920 × 1080 | 15 alumnos y 30 comprobaciones | Las 30 filas son visibles. Nombres horizontales e indicadores de 85 px de ancho. |
| 1280 × 720 | 15 alumnos y 30 comprobaciones | Todas las columnas caben. La última fila se alcanza desplazando la matriz con nombres y notas fijos. |

El botón permite entrar y salir de pantalla completa en el navegador de
prueba. Las pruebas automáticas cubren rechazo de pantalla completa,
resaltado temporal de cambios, corte breve con reloj congelado y borrado
por desconexión prolongada o por pérdida de permiso. También verifican
el contraste mínimo de 4,5:1 para los textos de estado.

Verificaciones correctas: `make check`, `make tools-check`, `make docs-check`,
`npm test` (720 pruebas), `npm run typecheck` y `npm run build`.
Queda por comprobar desde la última fila en la PDI física si el
contraste y el tamaño son suficientes y si su navegador admite pantalla completa.
