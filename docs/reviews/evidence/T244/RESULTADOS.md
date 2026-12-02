# T244 · «Equipo no disponible» en la proyección remota

Fecha: 2026-12-02. Decisión: [ADR-0048](../../../adr/0048-equipo-no-disponible-en-la-proyeccion.md).

## Pruebas automáticas

- `gui/tests/remote-projection.test.ts`: el aviso solo sale si todas las
  comprobaciones fallan por `CONNECT_FAILED`; con credenciales rechazadas,
  tiempo agotado, corte a mitad o sin ejecutar, no. Una comprobación conectada
  basta para descartarlo. La causa, el detalle y la IP no viajan; el alumno
  proyectado tiene exactamente seis campos. El proceso principal solo acepta
  `true` literal.
- `gui/tests/projection-page.test.ts`: aviso bajo el nombre, celdas de esa
  columna atenuadas y todavía con «?», texto propio en la ayuda emergente;
  los «?» de otro alumno conservan el texto de siempre.
- GUI completa: 50 ficheros, 726 pruebas correctas. `npm run typecheck`
  correcto.

## Chromium a 1920 × 1080

Página real servida con datos ficticios: 15 alumnos, 35 comprobaciones, uno
sin conexión. Sin desplazamiento vertical ni horizontal; aviso a 16 px, entero,
sin cortarse; 35 celdas atenuadas a opacidad 0,45.

Sin probar aún en la app instalada ni en la pizarra digital del aula (T246).
