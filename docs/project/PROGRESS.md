# Estado del proyecto

**Actualizado**: 2026-12-02 · **Fase**: 9 — Endurecimiento y publicación

## Última sesión
**T250:** Heimdall solo comprueba máquinas. Un examen con `value:` (preguntas sin máquina) ya no se corrige: motor y editor dicen fichero y línea. Las sesiones con comandos conservan su huella. Demo de 15 alumnos rehecha contra `make lab`, con Diego y Marcos sin máquina. [Decisión](../adr/0051-solo-comprobaciones-en-maquinas.md). Entra en la 2.2.0, ya instalada (copia previa en `.antes-T250`).
**T247:** mientras corrige una vuelta, la proyección dice cuántos alumnos van terminados: «8 de 15» en el hueco del reloj. Solo viajan esos dos números. [Decisión](../adr/0049-progreso-de-la-vuelta-en-la-proyeccion.md). [Evidencia](../reviews/evidence/T247/RESULTADOS.md). Sin probar en la app instalada.
**T249:** filtro de cuestionario para «Equipo no disponible»; retirado por T250.
**T248:** la proyección ya no repite «Provisional» bajo cada nota; lo dice una vez el título de la fila.
**T245:** si la pizarra pierde la conexión con el portátil, la matriz se sigue leyendo, la cabecera dice la hora de los últimos datos y el reloj se para. [Evidencia](../reviews/evidence/T245/RESULTADOS.md).
**T244:** en la proyección, un alumno con la máquina apagada sale con «Equipo no disponible» bajo su nombre y sus «?» atenuados, sin columna naranja. Solo viaja un sí/no, nunca la causa. [Decisión](../adr/0048-equipo-no-disponible-en-la-proyeccion.md). [Evidencia](../reviews/evidence/T244/RESULTADOS.md). Sin probar en la app instalada.
**T084/T070:** Heimdall ya corrige exámenes reales en el aula: RA1 (DHCP con Kea) y RA2 (DNS, dos clases, 1 de diciembre), sin fallos ni pasos a mano. El resto de exámenes del curso pasa a T243.
**Informe final:** se entrega como `informe.html`, sin cifras en el nombre, y reemplaza el anterior. [Decisión](../adr/0047-informe-final-como-informe-html.md).
**T240/T241:** proyección remota con cabecera clara, cuenta atrás e iconos de fondo suave. Con pocos alumnos la letra crece hasta llenar la pantalla; los nombres y «Provisional» se reducen antes de cortarse, y el «×2» ya no se pierde. Chromium: 5×15 y 15×35 a 1920 × 1080 sin desplazamiento. [Pruebas](../../gui/tests/projection-page.test.ts).
**T238:** cada comprobación puede llevar un nombre corto (`label`, máx. 40 caracteres) que la proyección enseña en lugar de la descripción. [Decisión](../adr/0046-nombre-corto-de-comprobacion.md).
**T236:** proyectar la matriz en el navegador de otro equipo de la wifi, con permiso del profesor y lista blanca de datos. [Decisión](../adr/0045-proyeccion-remota.md). Probada en un PC real de la red; sin probar aún en la app instalada.
**T237:** página de proyección para proyector: encaja en pantalla, colores sólidos, nota arriba, indicador en directo, aguanta cortes de 30 s, leyenda y título proyecto · clase. Aspecto de Heimdall GUI con resaltado al pasar el ratón. **T239:** reloj de próxima vuelta del modo examen.
**Aplicación genérica:** exámenes YAML con comandos y aserciones. [Decisión](../adr/0044-examen-declarativo.md).
**T229:** YAML de examen e inventario en inglés. Las clases antiguas conservan sus columnas propias. El editor permite renombrar las que coinciden con claves del aula antes de corregir.
[Formato y decisión](../adr/0042-yaml-en-ingles.md). Compilado, pendiente de instalación.
**T227 terminado:** controles de aula simplificados, ocultación compartida y preparación de otro examen con histórico conservado; pendiente de instalación.
**T226 instalado y abierto desde el menú de Zorin:** T225 con motor embebido.
Rutas y clase conservadas. Demo de 15 alumnos ficticios (hoy contra el laboratorio, T250). [Evidencia](../reviews/evidence/T226/RESULTADOS.md).
**T225 terminado:** dependencias y empaquetado Linux actualizados, sin avisos npm; 643 pruebas GUI, motor/SSH y editor real correctos. [Evidencia](../reviews/evidence/T225/RESULTADOS.md).

**T221 instalado:** Pausar conserva una sesión abierta
recuperable; Reanudar mantiene su identidad, vueltas y mejores notas compatibles.
Cambiar criterios separa registros automáticamente. Finalizar espera la activa,
fija las notas válidas y abre una lista limpia de alumno/mejor nota, también
al reabrir. Histórico por sesiones; informes confirmados y reintentos con estado
por alumno, sin afectar notas por SSH. Exportación CSV/Moodle conservada.
[Evidencia](../reviews/evidence/T221/RESULTADOS.md). [Decisión](../adr/0040-pausa-explicita-y-lista-final.md).

## Problemas conocidos y límites

- No se infieren sesiones anteriores sin manifiesto. Compatibilidad conservadora:
  un cambio textual también puede separar registros. Artefactos originales
  necesarios para reconstruir; no protege frente a pérdida del disco.
- Informes finales privados por sesión; Desktop los recupera por SFTP/SSH.
  La privacidad entre alumnos exige credenciales propias; contraseña común no aísla.
- Si faltan eventos, el resultado se recupera mediante la intención guardada.
- Copias de notas: 128 MB es heap V8 probado, no RSS ni cualquier examen.
- Fuentes: 50 versiones/origen, 4 MiB, privadas. Clases guardan contraseña.
- Laboratorio en 127.1.2.3; arneses SSH/secretos secuenciales. Sin sudo: 2298.
- Reintentos: mismo PLAN, 50 eslabones. Examen: mínimo 5 min.
- Hasta 2000 celdas, 1 MiB de metadatos e inventario de 65536 bytes.
- Cierre normal espera resultado/copia; cierre forzado puede interrumpirlo.
- Linux x64. AppImage/.deb. Editor conserva texto; Monaco diferido local.
- Informe normal exige fuentes vigentes; final usa fuentes conservadas verificadas.
- Un informe con la contraseña de la clase no se envía.
- Electron 45.1.0 incorpora Node 24.22.1; herramientas Node 26.13.0/npm 12.2.1.
- Go: aviso OpenPGP del módulo SSH, sin importar ni incluir ese paquete.
- Dependencias internas respetan las versiones compatibles fijadas upstream.

## Siguiente trabajo

T246 (prueba en la pizarra, la hace Adrià) READY, de la auditoría UX del 1 de diciembre. Nombres anónimos descartados.
T231 y T234 READY; T023 y T186 siguen READY. T243 espera la lista de exámenes que faltan.
T223/T224/T225 instalados (T226); T227, T229 y T235 compilados, pendientes de instalación.
2.2.0 preparada y compilada el 2 de diciembre (T244, T245, T247, T248): instalada en el portátil de Adrià (copia previa en ~/Aplicaciones/Heimdall); reinstalada con T250 y publicada el mismo día (tag v2.2.0, README al día); CI y Release validation en verde.
