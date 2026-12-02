# ADR-0051 · Heimdall solo comprueba máquinas

Aceptada el 2 de diciembre de 2026. Retira M-11 de `02-FORMATO.md` y la
primitiva `valor:`/`value:` de ADR-0003, ADR-0042 y ADR-0044. Sustituye
ADR-0050 entero; vuelve a regir el punto 2 de ADR-0048.

## Contexto

`value:` entró en septiembre, al diseñar el formato, para traducir la demo
«Cuestionario de redes» de teuton-gui: compara un campo de la clase con la
aserción sin conectarse a ninguna máquina. Nunca fue una decisión de Adrià.

En la prueba de la 2.2.0, con 15 alumnos ficticios, un examen que mezclaba
comandos y `value:` dio a un alumno con la máquina apagada un 10 provisional,
y obligó a filtrar `transport: inventory` para el aviso «Equipo no
disponible» (ADR-0050). Adrià decide que Heimdall es para comprobar máquinas.

## Decisión

1. Cada comprobación ejecuta un comando (`cmd:`) en un host declarado
   (`on:`). Una comprobación sin `cmd:` es error de PLAN con fichero y línea.
2. La clave `value:` es error de PLAN (exit 2) con un mensaje propio que dice
   que se retiró y cómo sustituirla. No hay alias ni conversión.
3. `${student.campo}` sigue valiendo en argumentos y valores esperados (M-12).
4. La huella del PLAN no cambia para los exámenes que solo usan comandos: el
   campo `value` vacío se queda en lo que se resume. Las sesiones en curso no
   se separan.
5. El motor ya no escribe `transport: "inventory"`. Los artefactos antiguos que
   lo llevan se siguen leyendo; el campo no tiene lista cerrada de valores.
6. «Equipo no disponible» vuelve a la regla de ADR-0048: todas las
   comprobaciones del alumno sin evaluar por `CONNECT_FAILED`.
7. Entra en la 2.2.0, que aún no se ha publicado.

## Consecuencias

- Un examen con `value:` deja de corregirse hasta que el profesor lo pase a
  un comando o lo quite. El motor y el editor dicen dónde.
- Se retiran `testdata/cuestionario` y el grupo de cuestionario del ejemplo
  de formato. La demo de 15 alumnos pasa a usar el laboratorio (`make lab`),
  con dos alumnos en un puerto sin máquina.
- Las pruebas que corrían exámenes sin máquina usan una máquina simulada.
