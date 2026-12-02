## Actualizar desde 2.1.0

Heimdall solo comprueba máquinas. Las comprobaciones sin comando, que comparaban una respuesta escrita en la clase (`value:`), ya no existen. Un examen que todavía las tenga no se corrige: el editor dice el fichero y la línea de cada una. Pásalas a un comando que mire la máquina o quítalas.

Los exámenes que solo tienen comandos, los inventarios y las clases no cambian, y las sesiones a medias siguen juntando sus vueltas. Las notas guardadas con preguntas de cuestionario se siguen abriendo.

## Proyectar en otro equipo

- Si la máquina de un alumno está apagada o fuera de la red, la pizarra pone «Equipo no disponible» debajo de su nombre y apaga sus «?». Antes salía toda su columna en naranja. Sale cuando no se ha podido conectar para ninguna comprobación. Si la máquina responde pero rechaza la contraseña, no sale el aviso.
- Mientras corrige una vuelta, el hueco del reloj dice cuántos alumnos van, por ejemplo «8 de 15».
- Si el PC del aula pierde la conexión con el portátil, la tabla se sigue leyendo, arriba aparece la hora de los últimos datos y la cuenta atrás se para hasta que vuelve la conexión.
- Debajo de cada nota ya no se repite «Provisional». El título de la fila lo dice una vez: «Nota provisional sobre 10».

Para Linux x64 se incluyen AppImage, paquete Debian y SHA256SUMS. [Guía de uso](https://github.com/adr1mt/Heimdall/blob/v2.2.0/docs/GUIA.md).
