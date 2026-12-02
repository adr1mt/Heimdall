# ADR-0049 · Progreso de la vuelta en la proyección remota

Aceptada el 2 de diciembre de 2026. Completa ADR-0045 sin sustituirlo.

## Contexto

Mientras corre una vuelta, la proyección remota solo dice «Corrigiendo vuelta
3…». La clase no sabe cuánto falta y pregunta al profesor. La auditoría de
interfaz del 1 de diciembre lo señaló. La GUI ya cuenta los alumnos
terminados, pero la lista blanca de ADR-0045 no tiene sitio para ese dato.

## Decisión

1. El reloj proyectado lleva `progress`: dos enteros, alumnos terminados y
   total. Nada más: ni nombres, ni orden, ni qué alumno falta.
2. Solo viaja con el reloj en «corrigiendo». En espera, en pausa o fuera del
   modo examen va vacío.
3. Cuentan los alumnos que la proyección enseña. Los excluidos y los ocultos
   no entran en ningún lado: un total que los incluyera diría que existen.
4. El proceso principal lo revalida: enteros, 0 ≤ terminados ≤ total y
   1 ≤ total ≤ 200 (el límite de alumnos de la instantánea). Cualquier otra
   cosa se descarta y el reloj sale sin progreso.
5. La página lo enseña en el hueco de la cuenta atrás: «8 de 15».

## Consecuencias

- Quien vea la pantalla o escuche la wifi sabe cuántos alumnos van
  terminados. Ya lo deducía de las columnas que se llenan.
- La nota no cambia: el dato sale del progreso de la ejecución y no vuelve a él.
- Sin dependencias ni rutas nuevas.
