# ADR-0045 · Proyección de la matriz en otro equipo de la red

Aceptada el 1 de diciembre de 2026. No sustituye ninguna decisión.

## Contexto

El profesor corrige en su portátil y quiere enseñar la matriz en el PC del
aula, que solo abre un navegador y no tiene Heimdall instalado. El modo
proyector actual oculta datos en la propia ventana, pero exige mover la
ventana a la pantalla del aula.

## Decisión

1. La GUI abre, solo cuando el profesor enciende «Proyectar en otro equipo»,
   un servidor HTTP en el puerto 8473 de todas las interfaces. Apagado por
   defecto; al apagarlo se cierran el servidor, las conexiones abiertas, las
   peticiones pendientes y los permisos no recordados.
2. Nada se ve sin permiso. Cada navegador recibe una cookie opaca (32 bytes
   aleatorios, `HttpOnly`, `SameSite=Strict`). El portátil pregunta «Un equipo
   (IP, navegador) quiere ver la proyección» con Permitir, Rechazar y
   «Recordar este equipo». Un equipo recordado se guarda como el SHA-256 de su
   cookie en el directorio de datos de la aplicación; el profesor puede
   olvidarlo.
3. Como mucho 3 peticiones pendientes y una por IP; caducan a los 2 minutos.
   Lo demás recibe 429 sin avisar al profesor.
4. Lo que sale del portátil es una instantánea de lista blanca construida en
   la GUI antes de enviarla: nombres cortos, descripción y peso de cada
   comprobación, estado académico de cada celda y nota mostrada (la mejor de
   la sesión cuando la hay). Los alumnos ocultos no se incluyen. Nunca viajan
   IPs, nombres de máquina, usuarios, comandos, salidas, causas técnicas ni
   avisos. Las descripciones pasan por el mismo enmascarado de máquinas que el
   modo proyector. El proceso principal vuelve a validar la forma y los
   tamaños antes de servirla.
5. La pantalla remota consulta cada 2 segundos. Sin WebSocket ni SSE.
6. Se rechaza toda petición cuya cabecera `Host` no sea la dirección
   anunciada (defensa frente a DNS rebinding). Solo hay rutas `GET`: ninguna
   escribe nada en el portátil.

## Consecuencias

- HTTP sin cifrar: quien escuche la wifi puede leer la matriz que se proyecta,
  igual que puede verla en la pared. No viajan secretos ni datos de máquinas.
- Sin dependencias nuevas: `node:http` y `node:crypto`.
- El cortafuegos del portátil puede bloquear el puerto; la GUI lo dice si no
  puede abrirlo, pero no lo configura.
