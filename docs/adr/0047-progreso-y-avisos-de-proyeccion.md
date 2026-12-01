# ADR-0047 · Progreso y avisos en la proyección en red

Aceptada el 1 de diciembre de 2026. Amplía la lista blanca del punto 4 de
[ADR-0045](0045-proyeccion-remota.md). El resto de esa decisión sigue vigente.

## Contexto

El aula necesita saber cuántas correcciones terminaron y distinguir una
incidencia que afecta a todo el equipo de una comprobación sin evaluar.
El profesor puede decidir si comparte las calificaciones y el reloj.

## Decisión

- La proyección recibe solo dos contadores para la corrección activa,
  alumnos que terminaron y alumnos previstos. Ambos se derivan de la vuelta
  en curso, sin alumnos excluidos ni ocultos. El visor calcula el porcentaje.
- Se comparte un aviso genérico «Equipo no disponible» si todas las
  comprobaciones de un alumno quedaron sin evaluar por fallo al conectar.
  Los detalles técnicos, la causa concreta y los datos de las máquinas se
  quedan en el portátil. La incidencia parcial permanece en su celda.
- Al ocultar calificaciones se vacían sus textos y estados visuales antes de
  transmitirlos. Al ocultar el reloj se omite la cuenta atrás. El progreso
  sigue disponible durante la corrección.
- Tamaño de texto, ancho de la primera columna, ajuste vertical y contraste
  son preferencias del navegador del visor. Su uso no envía cambios al portátil.
