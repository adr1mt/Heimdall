# Prueba de Heimdall con laboratorio · 15 alumnos ficticios

Cinco comprobaciones sobre la máquina de pruebas de `make lab` (127.1.2.3,
puerto 2201): nombre del equipo, cuenta, cuenta de invitado, sistema y un
fichero. Lo que se pidió a cada alumno está en las columnas de la clase
(`equipo`, `cuenta`, `invitado`, `sistema`, `fichero`). Hay entre cero y cinco
aciertos, con porcentajes de 100, 80, 60, 40, 20 y 0 repartidos entre los
alumnos. La aplicación presenta las notas según la escala y el umbral
configurados en Ajustes.

Diego y Marcos apuntan al puerto 2299, donde no escucha nadie: salen como
«Equipo no disponible» en la proyección y sin nota, no con un 0.

La contraseña de la ficha es la del laboratorio, ficticia y pública
(`test/Containerfile`). No sirve para ninguna máquina real.

En la aplicación: levanta el laboratorio (`make lab`), abre la carpeta del
examen, selecciona «Prueba con laboratorio · 15 alumnos ficticios» y pulsa
«Corregir». Puedes cambiar las columnas desde Clases → Editar y volver a
corregir para ver cómo cambian las notas.
