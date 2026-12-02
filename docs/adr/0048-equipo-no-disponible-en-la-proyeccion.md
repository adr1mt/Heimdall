# ADR-0048 · «Equipo no disponible» en la proyección remota

Aceptada el 2 de diciembre de 2026. Completa ADR-0045 sin sustituirlo.
Punto 2 sustituido por ADR-0050, que ADR-0051 retiró: vuelve a regir.

## Contexto

En la proyección remota, un alumno con la máquina apagada o fuera de la red
aparece con toda su columna en «?» naranja. Desde el fondo del aula parece una
lluvia de incidencias técnicas, y el alumno no sabe si le falla una
comprobación o no le llega nada. La auditoría de interfaz del 1 de diciembre
lo señaló al ver la proyección en la pizarra digital.

La lista blanca de ADR-0045 prohíbe que viajen causas técnicas. Distinguir
«no se pudo conectar» de cualquier otro «sin evaluar» exige un dato nuevo.

## Decisión

1. Cada alumno de la instantánea lleva `unreachable`, un booleano. No viaja
   la causa, ni su texto, ni el detalle, ni ningún dato de la máquina.
2. `unreachable` es verdadero solo si el alumno tiene al menos una
   comprobación en esta ejecución y todas están sin evaluar con causa
   `CONNECT_FAILED`. Credenciales rechazadas, tiempos agotados o conexiones
   cortadas a mitad no cuentan: la máquina respondía y el aviso mentiría.
3. El portátil lo calcula al construir la instantánea; el proceso principal
   solo acepta `true` literal y pone `false` en cualquier otro caso.
4. La página enseña «Equipo no disponible» bajo el nombre y atenúa los «?» de
   esa columna, que siguen visibles: el alumno sigue sin evaluar, no
   suspendido.

## Consecuencias

- Quien vea la pantalla o escuche la wifi sabe qué alumnos tienen la máquina
  inaccesible. Ya lo deducía de la columna entera en «?»; ahora lo lee.
- La nota no cambia: el dato sale de los resultados y no vuelve a ellos.
- Sin dependencias ni rutas nuevas.
