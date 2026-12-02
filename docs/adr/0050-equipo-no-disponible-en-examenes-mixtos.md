# ADR-0050 · «Equipo no disponible» en exámenes con cuestionario

Sustituida por ADR-0051.

Aceptada el 2 de diciembre de 2026. Sustituye el punto 2 de ADR-0048; el
resto de ADR-0048 sigue vigente.

## Contexto

ADR-0048 marcaba a un alumno como «equipo no disponible» solo si todas sus
comprobaciones estaban sin evaluar por `CONNECT_FAILED`. En la prueba de la
2.2.0 instalada, con 15 alumnos ficticios y dos máquinas apagadas, el aviso no
salió: el examen mezclaba comprobaciones en la máquina con respuestas de
cuestionario (`value:`), y esas respuestas se corrigen sin conectar. Ninguno de
los dos alumnos cumplía «todas».

El artefacto ya distingue los dos tipos: una respuesta leída de la clase lleva
`transport: "inventory"` (04-MODELO-RESULTADO.md §2).

## Decisión

1. Para decidir `unreachable` solo cuentan las comprobaciones que necesitan la
   máquina: las que no tienen `transport: "inventory"`.
2. `unreachable` es verdadero si hay al menos una de esas comprobaciones y
   todas están sin evaluar con causa `CONNECT_FAILED`. Las respuestas del
   cuestionario, bien o mal, no lo impiden ni lo provocan.
3. Un examen solo de cuestionario nunca marca a nadie.

## Consecuencias

- El aviso aparece también en exámenes mixtos, que es el caso de las prácticas
  con preguntas.
- No cambia lo que viaja: sigue siendo un booleano, sin causa.
