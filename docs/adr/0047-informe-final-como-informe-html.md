# ADR-0047 · El informe final se entrega como `informe.html`

Aceptada el 1 de diciembre de 2026. Sustituye la parte de ADR-0039 sobre el
nombre del informe final y su escritura sin reemplazo.

## Contexto

ADR-0039 entregaba el informe final como `informe-final-<id>.html`, con el
identificador de la sesión en el nombre. En el aula, el alumnado recibió un
fichero con un nombre largo lleno de cifras. El profesor pide que el informe
final se llame siempre `informe.html`, como el de cada vuelta.

## Decisión

1. La GUI entrega el informe final con el nombre `informe.html`.
2. Se escribe como el informe normal: reemplaza el `informe.html` anterior
   del alumno, con permisos `0600`.
3. `deliver --source-dir` deja de exigir el prefijo `informe-final-`. Sigue
   exigiendo reconstruir exactamente el `plan_hash` del artefacto de origen y
   la identidad SSH anotada en esa corrección.
4. El motor conserva la escritura sin reemplazo para nombres
   `informe-final-…`, que solo se usan desde la línea de órdenes.

## Consecuencias

- El alumno encuentra siempre un único `informe.html`; el último envío manda.
- Un reintento tras un envío incierto reescribe el mismo contenido: sigue
  siendo seguro porque la escala y la vuelta quedan fijadas en el recibo.
- Se pierde la protección contra sobrescribir el informe final de otra
  sesión en la misma cuenta. El profesor conserva los resultados en la GUI.
