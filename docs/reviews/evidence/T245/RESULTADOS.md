# T245 · Corte de conexión legible en la proyección remota

Fecha: 2026-12-02. Sale de la auditoría UX/UI del 1 de diciembre. El progreso
de la vuelta se separó a T247 porque exige un dato nuevo en lo proyectado.

## Pruebas automáticas

- `gui/tests/projection-page.test.ts`: con el corte, la cabecera dice
  «Sin conexión con el portátil · datos de las HH:MM:SS · reintentando» con la
  hora de la última respuesta; la matriz se atenúa entre 0,8 y 1 de opacidad;
  la cuenta atrás se queda en el valor de la última respuesta y, al volver la
  conexión, retoma el tiempo real del portátil. A los 30 s sin contacto la
  página sigue retirando la matriz, como antes.
- GUI completa: 50 ficheros, 728 pruebas correctas. `npm run typecheck`
  correcto.

## Chromium a 1920 × 1080

Página real con 15 alumnos y 20 comprobaciones ficticios y un servidor que
corta a los 6 s. Matriz a opacidad 0,85, cabecera con la hora de los últimos
datos y reloj parado en 04:29 durante más de 5 s.

Sin probar aún en la app instalada ni en la pizarra digital del aula (T246).
