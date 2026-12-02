# T247 · Progreso de la vuelta en la proyección remota

Fecha: 2026-12-02. Sale de la auditoría UX/UI del 1 de diciembre; se separó de
T245. Decisión: [ADR-0049](../../../adr/0049-progreso-de-la-vuelta-en-la-proyeccion.md).

## Criterios

| Criterio | Resultado |
|---|---|
| 15 alumnos ficticios, 8 terminados: la cabecera dice «8 de 15» mientras corrige | Correcto: prueba de la página y Chromium |
| Fuera de una vuelta en curso no aparece | Correcto: en espera sale la cuenta atrás, en pausa y sin reloj no sale nada |
| Solo viajan dos enteros acotados; lista blanca y revalidación | Correcto: campos extra descartados; fuera de rango, decimales, texto, NaN o total 0 dan reloj sin progreso |

## Pruebas automáticas

- `gui/tests/remote-projection.test.ts`: recuento (8 de 15; excluidos y
  ocultos no cuentan), solo con el reloj en «corrigiendo», lista blanca de
  `progress` con exactamente `done` y `total`, revalidación de límites
  (0 ≤ terminados ≤ total, 1 ≤ total ≤ 200) y entrega por el servidor.
- `gui/tests/projection-page.test.ts`: «Corrigiendo vuelta 3…» con «8 de 15»
  en el hueco del reloj; desaparece en pausa, en espera vuelve la cuenta atrás
  y sin progreso el hueco queda vacío.
- GUI completa: 50 ficheros, 735 pruebas correctas. `npm run typecheck`
  correcto.

## Chromium a 1920 × 1080

Página real servida con 15 alumnos y 20 comprobaciones ficticios, Chrome sin
ventana. Con el reloj corrigiendo: «Corrigiendo vuelta 3…» y debajo
«8 de 15» en el tamaño de la cuenta atrás, sin desplazamiento. Con el reloj
en espera: «Próxima corrección 04:31», sin progreso.

Sin probar aún en la app instalada ni en la pizarra digital del aula (T246).
