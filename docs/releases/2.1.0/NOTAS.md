## Actualizar desde 2.0.0

No hay que cambiar exámenes, inventarios ni clases. Los proyectos de 2.0.0 se abren tal cual.

## Proyectar en otro equipo

- En **Resultados**, **Proyectar** abre la matriz de notas en el navegador de otro equipo de la misma red, por ejemplo el PC del aula, sin instalar nada en él. Cada equipo que se conecta necesita tu permiso, y puedes recordarlo para la próxima vez.
- Solo salen del portátil los nombres del alumnado, las comprobaciones, los estados y las notas. No viajan IP, usuarios, comandos ni salidas, y los alumnos ocultos no aparecen.
- La página se ajusta a la pantalla del proyector con 5 alumnos o con 35, lleva el nombre del proyecto y de la clase, y en modo examen enseña el reloj de la próxima corrección. Aguanta cortes de red cortos sin quedarse en blanco.
- El examen admite un `label` opcional en cada comprobación: un nombre corto, de 40 caracteres como máximo, que el aula ve en lugar de la descripción. Sirve cuando la descripción da pistas de la respuesta.

## Informe final

El informe final que recibe cada alumno se llama `informe.html`, igual que el de cada vuelta, y sustituye al anterior. Antes tenía un nombre largo con cifras.

Para Linux x64 se incluyen AppImage, paquete Debian y SHA256SUMS. El portátil debe dejar pasar el puerto 8473 si tiene cortafuegos. [Guía de uso](https://github.com/adr1mt/Heimdall/blob/v2.1.0/docs/GUIA.md).
