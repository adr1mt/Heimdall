# ADR-0046 · Nombre corto de una comprobación para proyectar

Aceptada el 1 de diciembre de 2026. Completa ADR-0045 sin sustituirlo.

## Contexto

La proyección (modo proyector y ADR-0045) enseña al aula la descripción de
cada comprobación. En un examen esa descripción suele dar la respuesta:
«BIND no escolta a puigcastellar1», «PTR de 10.X.2.25». El profesor necesita
la descripción completa para corregir, pero no quiere proyectarla.

El examen se lee en modo estricto: una clave nueva exige cambiar el formato y
el contrato motor ↔ GUI.

## Decisión

1. Cada comprobación admite la clave opcional `label`: el nombre corto que se
   proyecta. Texto de una línea, sin espacios al principio ni al final, no
   vacío y con 40 caracteres como máximo (caracteres, no bytes).
2. `label` no admite referencias `${...}`: se muestra tal cual y nunca se
   sustituye. Cualquier incumplimiento es error de PLAN, con fichero y línea,
   y exit 2.
3. `label` viaja en el PLAN resuelto, en cada resultado de comprobación del
   artefacto y en la consolidación, con `omitempty`. Un examen sin `label`
   produce exactamente el mismo artefacto que antes. No entra en `plan_hash`,
   igual que `description`, y no cambia `schema_version` ni
   `contract_version`: es un campo nuevo que un consumidor ignora.
4. En la proyección remota, si la comprobación tiene `label`, la fila muestra
   solo el `label` y la descripción no sale del portátil. El campo de la
   instantánea sigue llamándose `description`: lleva el texto de la fila.
5. En el modo proyector local, la matriz, la lista y el detalle muestran el
   `label` cuando existe. Fuera del proyector, el profesor ve siempre la
   descripción. El informe del alumno tampoco cambia.

## Consecuencias

- Una comprobación sin `label` se proyecta como hasta ahora, con su
  descripción enmascarada: escribir el nombre corto es decisión del profesor.
- El editor y el informe del alumno aceptan exámenes con `label` y lo
  conservan al reescribir el YAML.
- El `label` también pasa por el enmascarado de máquinas al proyectarse.
