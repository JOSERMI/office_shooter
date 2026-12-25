# Turno Cero · 0.4.0

FPS táctico de oficina para partidas de 1 contra 1, 2 contra 2 o 3 contra 3 en Dársena y Azotea. Cada jugador necesita Chrome o Edge de escritorio con WebGL 2. Solo la PC que aloja la partida necesita Node.js 22 o posterior.

![Pantalla de inicio](capturas/menu.jpg)

## Practicar en esta PC

Abrí [Turno-Cero.html](dist/Turno-Cero.html), elegí **Práctica**, mapa y **Jugar ahora**. En **Controles** podés ajustar la dificultad de los cinco bots y activar la baliza. El archivo funciona sin conexión. Los materiales detallados y el modelo de baliza se cargan desde el servidor cuando jugás por HTTP o HTTPS. El HTML usa geometría y materiales locales de reemplazo si faltan esos recursos.

En la [galería de tiro](capturas/galeria.jpg) elegí dos armas y alterná las series con las dos teclas físicas a la derecha de P. Enter repite la serie. El [vestuario](capturas/vestuario.jpg) permite ver cada facción, elegir uniforme, guantes y acabado. El equipo puede imponer una apariencia estándar. Ninguna variante cambia la zona de impacto.

## Armar una partida en la oficina

1. Extraé el [ZIP del anfitrión](dist/Turno-Cero-LAN.zip) completo en una PC con Node.js. El ZIP incluye la dependencia del servidor. Los invitados solo necesitan su navegador.
2. Ejecutá `Iniciar-LAN.cmd` y verificá la dirección de red que imprime. Si hay varias redes, copiá `host.example.json` a `host.json` y guardá la IPv4 de la oficina en `BIND`. El lanzador lee ese archivo y verifica los hashes al iniciar. También podés ejecutar `node diagnose.js --check` en la carpeta extraída.
3. Abrí la URL **Solo anfitrión**. Mantenela privada porque el fragmento `#host` da acceso a la administración. En **Abrir salas LAN** completá tu alias, nombre de sala, mapa, formato y equipos. Elegí si querés completar con bots y pulsá **Crear partida**.
4. Pasá al grupo la URL de **Copiar enlace**. La invitación lleva solo el código de ocho caracteres. Si el navegador bloquea el portapapeles, pulsá Ctrl+C con la dirección seleccionada. También se puede abrir la URL **Jugadores**, elegir **Red LAN** y escribir el código.
5. Cada invitado elige **Abrir salas LAN**, completa el alias y pulsa **Entrar**. Los nombres repetidos reciben un número. Se puede elegir equipo si hay lugar. El anfitrión puede **Editar nombres de equipos** antes de iniciar. Todos, incluido el anfitrión, pulsan **Estoy listo**. El anfitrión pulsa **Iniciar**. Sin bots deben ocuparse todas las plazas.
6. Hacé clic en el juego para capturar el mouse. Con **Esc → Ver sala** se puede volver a la invitación. El anfitrión puede bloquear ingresos, liberar plazas y pausar durante la preparación o entre rondas. Al final vuelvan a marcar **Estoy listo** para la **Revancha**. Cambiar el mapa pide volver a confirmar.
7. Usá **Cerrar sala** y después Ctrl+C en la consola del servidor para terminar.

![Dos jugadores listos para empezar](capturas/listos.jpg)

Si se corta la conexión, mantené esa pestaña abierta. El cliente reintenta y el servidor reserva la plaza por 30 segundos desde la detección del corte. El ticket queda en memoria y se renueva en cada regreso. Recargar la página pierde el ticket. Salir voluntariamente libera la plaza. Quien entra como jugador nuevo con una ronda en marcha observa hasta la próxima. El servidor descarta las salas vacías tras un minuto de inactividad.

### Interfaz, puerto y cifrado

Usá una red privada autorizada. Evitá publicar el puerto en Internet. Las salas usan invitaciones y un enlace privado de administración, sin cuentas. El script no modifica el firewall. Si las PCs están aisladas, consultá a TI.

- Para HTTPS y WSS, configurá `TC_CERT` y `TC_KEY` con las rutas a archivos PEM del certificado y la clave privada. El certificado debe ser válido para la IP y de confianza en los equipos. Ejecutá `node server.js --lan --bind IP` reemplazando IP por la IPv4 del anfitrión.
- En un laboratorio aislado, sin certificado, el lanzador de Windows pide confirmar el uso de HTTP y WebSocket sin cifrado. El comando equivalente es `node server.js --lan --lab --bind IP`. Los códigos y el acceso del anfitrión viajan sin cifrar en ese modo.
- Se escucha en una sola interfaz. `PORT` cambia el puerto TCP predeterminado 8787 y `ROOMS` permite de 1 a 16 salas, con 4 por defecto.

## Hablar con el equipo

La voz viene apagada. Para usarla iniciá el servidor con TLS y abrí la URL HTTPS con un certificado de confianza en todas las PCs. Al crear la sala, marcá **Permitir voz opcional por equipo**. Cada persona decide si pulsa **Aceptar y conectar micrófono** y concede permiso en su navegador. No se solicita acceso durante la práctica ni al entrar a una sala.

- Durante la ronda, mantené **Z** para hablar. Podés reasignar la tecla en Controles. El aviso de voz indica quién tiene pulsado el botón. Usá auriculares. El volumen del juego y la voz son independientes.
- En **Esc → Ver sala** podés silenciar a un compañero, incluidos sus mensajes de radio, o desconectar el micrófono. Soltar la tecla, perder el foco, quedar eliminado y abrir el menú cortan la transmisión. Al cambiar de equipo, perder la conexión o salir, se libera el dispositivo. Volvé a aceptar para reconectar.
- La señalización usa el mismo WSS de la sala. El audio viaja directamente entre compañeros mediante WebRTC. Los pares pueden conocer la dirección local del otro. El juego no graba voz y no configura servidores STUN/TURN. Si la red de oficina aísla los equipos, la conexión directa puede fallar. Sin HTTPS, sin permisos o sin conexión de voz, seguí usando **T**.

Para revisar el funcionamiento del navegador, consultá las referencias de [permiso de micrófono en MDN](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) y [conexiones entre pares de WebRTC](https://webrtc.org/getting-started/peer-connections).

Para probar sin capturar audio físico, `node test/voice.js` crea un certificado temporal en `.tmp` y usa dos páginas de Chrome con pistas silenciosas. Requiere OpenSSL (se puede indicar la ruta en `OPENSSL`). La confianza de prueba solo se aplica a ese certificado dentro del navegador de prueba. Para Edge, usá `BROWSER=msedge`.

## Consultar una revancha

En **Esc → Ver sala → Historial de la sala**, el anfitrión puede consultar las últimas diez partidas terminadas. Cada entrada incluye mapa, modo, tanteo, tiempo de juego sin pausas y contribuciones por equipo. El historial vive en memoria, se conserva entre revanchas y cambios de mapa y se borra al cerrar la sala. **Vaciar historial** pide confirmación. El resultado de la partida actual sigue visible hasta la revancha.

Para descargar un JSON, activá la exportación local al crear la sala. Por defecto se sustituyen los alias y nombres de equipo por etiquetas genéricas. La descarga es manual y permanece en el equipo incluso si se vacía la sala.

## Cómo se gana

Gana el primer equipo que sume cuatro rondas. Cada jugador tiene una vida por ronda y los aliados bloquean los disparos sin recibir daño. Tras tres rondas con ganador, los equipos cambian de lado y mantienen nombres y puntaje. Una baja vale 100 puntos, una asistencia con al menos 25 de daño vale 40 y un objetivo vale 150. Estos puntos ordenan el marcador individual.

- **Eliminación.** Hay 75 segundos para eliminar al rival. Al terminar cuentan los supervivientes y luego la vida restante. El empate total se repite. Tras dos empates hay 25 segundos para controlar el centro. Ganá acumulando tres segundos sin rivales en la zona. Si quedan jugadores de ambos equipos al final, tiene prioridad el mayor tiempo de control.
- **Baliza.** El ataque alterna en cada ronda. Mantené E junto al objetivo durante dos segundos para activarlo antes de que termine el reloj. La defensa tendrá 25 segundos para detenerlo manteniendo E durante tres segundos. Una vez activo, eliminar al último atacante ya no alcanza. Si cae toda la defensa, gana el ataque.

## Elegir equipo y jugar

Durante los tres segundos de preparación, 1 elige el fusil automático Pulso, 2 el subfusil Rayo de ráfagas con chaleco ligero y 3 la escopeta Trueno con chaleco pesado. El chaleco reduce daño en el torso a cambio de velocidad.

Si el anfitrión activa la compra, hay 12 segundos para elegir entre Bruma, Rayo, Pulso, Trueno y Faro con 1 a 5. Bruma es la pistola y Faro es el rifle de precisión. Arrancás con 1200 créditos y sumás 650 por ronda más 100 por victoria, hasta 1800. Podés cambiar de selección durante la preparación. Solo pagás la última compra aceptada.

| Control inicial | Acción |
|---|---|
| WASD y mouse o flechas | Moverse y mirar |
| Clic izquierdo o F, clic derecho | Disparar, apuntar |
| Shift, Ctrl izquierdo o C, espacio | Caminar, agacharse, saltar |
| R, Q, G | Recargar, cambiar de arma, recoger un arma cercana |
| H, V, B | Humo de ocho segundos, destello, señuelo. Un uso de cada uno por ronda |
| E sostenida | Activar o detener la baliza |
| T | Avisos de equipo por sector en LAN. Vivos y eliminados tienen canales separados |
| Tab | Ver equipos, bajas, asistencias, muertes, daño, objetivos, puntos y latencia |
| Z sostenida | Hablar con el equipo si se habilitó la voz |
| M | Alternar efectos del juego, inicialmente apagados |
| Esc | Abrir menú. La práctica se pausa y la LAN sigue |

En **Controles** podés elegir perfil diestro o zurdo, reasignar acciones, invertir el eje vertical y calibrar sensibilidad, apuntado, mira y campo visual. Hay ajustes de movimiento, contraste, destello oscuro, subtítulos y volumen por canal. El navegador guarda preferencias si permite almacenamiento local. Cambiá la calidad antes de entrar a la sala y volvé a abrir el juego para aplicarla.

La radio usa mensajes breves y efectos sin capturar el micrófono. El perfil Oficina viene por defecto. En LAN, el perfil Táctico para adultos requiere habilitación del anfitrión y del jugador. Cada persona decide si activa sangre breve, respiración y lenguaje fuerte en pantalla.

[Vista de Dársena](capturas/juego-darsena.jpg) · [Vista de Azotea](capturas/juego-azotea.jpg) · [Marcador](capturas/tab.jpg)

## Compilar y verificar

En la raíz del repo ejecutá `npm ci` y `npm run build`. Para generar el ZIP en Windows ejecutá `./scripts/pack.ps1` después de compilar. Los archivos generados quedan en `dist/` y se excluyen de Git.

| Comando | Función |
|---|---|
| `npm start` | Servir en [esta PC](http://127.0.0.1:8787) |
| `npm run lan -- --bind IP` | Iniciar con TLS en la interfaz elegida |
| `npm run lan:lab -- --bind IP` | Permitir una prueba HTTP en una red aislada |
| `npm test` | Verificar simulación, red y partidos con 2, 4 y 6 clientes WebSocket de reloj controlado |
| `npm run smoke` | Probar práctica, invitación y reconexión en Chrome instalado. CHROME_PATH admite otra ruta y CAPTURES elige el destino de capturas |
| `npm run bench` | Medir seis conexiones locales por mapa, ocho segundos de muestra |
| `npm run soak` | Probar dos salas de 3 contra 3 con 30 minutos simulados y dos minutos de conexiones reales locales |
| `utilero verificar` | Verificar los recursos locales con el CLI de Dicsys |

## Comparar dos versiones en la oficina

Abrí [Prueba-LAN.html](scripts/Prueba-LAN.html) desde la carpeta extraída en una pestaña aparte. Usá los datos reales de la referencia 0.2.0 o extraé su [ZIP](dist/Turno-Cero-LAN-0.2.0.zip) en otra carpeta y probalo antes de la candidata. Si partís de un clon, la referencia se puede compilar desde el commit `b4f3677` en una copia separada. Seleccioná en la ficha la candidata probada, 0.3.0 o 0.4.0. Detené cada servidor antes de iniciar el siguiente en la misma IP y puerto.

Registrá la experiencia de cada lado y los FPS mínimos de la notebook más lenta. Con dos o más PCs físicas, jugá como mínimo diez minutos de la candidata por mapa y anotá el ping cada 30 segundos. Si alcanza el grupo, repetí con dos salas. Usá una ficha nueva para cada configuración. El formulario calcula el percentil 95 de las lecturas manuales y las diferencias entre versiones. Descargá el JSON antes de cerrar la pestaña. La ficha no persiste ni transmite datos. Un borrador o una prueba automática no acreditan una sesión física.

## Capacidad de la sala en 0.4.0

**Usá hasta 3v3 en la oficina.** La variante de laboratorio permite comparar dos equipos de tres, cuatro y cinco. El servidor de oficina limita las salas a seis plazas. Ningún campo enviado por un jugador amplía ese límite.

| Bajada por jugador sin voz | 3v3 | 4v4 | 5v5 |
|---|---:|---:|---:|
| Dársena | 47,0 | 59,8 | 74,5 |
| Azotea | 47,0 | 60,7 | 74,9 |

Las cifras son kB/s de datos de aplicación, con 60 entradas y 20 estados por segundo. El [ensayo local](reports/0.4.0-capacity.json) usa un proceso de servidor separado y conexiones WebSocket durante ocho segundos efectivos por combinación. Las seis configuraciones usan el mismo patrón de movimiento y disparo y las mismas reglas. Con ocho o diez clientes la bajada excede el objetivo de 50 kB/s por jugador. El [primer ensayo](reports/0.4.0-capacity-concurrent.json) coincidió con otras verificaciones y tuvo mayor variación de latencia. En la repetición aislada el RTT p95 estuvo entre 10,1 y 33,9 ms. En una prueba aparte de dos ventanas de Edge se observó una lectura de 387 ms al entrar a la partida. Los dos escenarios se midieron en una sola PC. Antes de ampliar las salas conviene verificar en equipos separados la demora al entrar, la estabilidad y el margen de la red real.

En Dársena y Azotea se probaron dos posiciones extra por lado, sin visión directa del equipo rival al aparecer. Todos los puestos tienen camino a la baliza tras el cambio de lado. La superficie bruta por jugador en Dársena baja de 192 a 115 m² entre 3v3 y 5v5. En Azotea baja de 170 a 102 m². Hay menos margen para separarse en los pasillos. En [72 rondas simuladas](reports/0.4.0-capacity-bots.json) también hubo más atascos transitorios por bot en 5v5 que en 3v3 en ambos mapas.

El [ensayo visual](reports/0.4.0-capacity-render.json) usa un navegador a 1280 × 720 y el resto de puestos por WebSocket. Incluye radar con etiquetas separadas y [marcador de diez jugadores](capturas/laboratorio-5v5.jpg). Los FPS corresponden a una vista local.

- `npm run capacity` compara tráfico, latencia, CPU del servidor y bots en los dos mapas.
- `npm run capacity:render` verifica las seis combinaciones en Chrome después de compilar.
- `npm run capacity:local` abre el laboratorio en 127.0.0.1. Abrí la URL privada del anfitrión para probar los formatos grandes con bots en esta PC. El laboratorio queda fuera del ZIP.

[Historial de una revancha](capturas/historial.jpg) · [Conexión de equipo](capturas/voz.jpg) · [Prueba de Chrome](reports/0.4.0-chrome.json) · [Prueba de Edge](reports/0.4.0-msedge.json)

## Mediciones de la referencia 0.3.0

El [informe de rendimiento](reports/0.3.0-budget.json) usa kB y MB decimales. El HTML pesa 957.102 bytes y el servidor lo entrega en 353.070 bytes con gzip. El servidor simula 60 pasos y publica 20 estados por segundo. Cada cliente predice su movimiento y suaviza el del resto.

| Medición local con seis jugadores | Dársena | Azotea |
|---|---:|---:|
| Primer mapa con baliza y materiales en frío | 759 kB | 569 kB |
| Recarga con opcionales en caché | 353 kB | 353 kB |
| Bajada por jugador en 0.2 | 38,1 kB/s | 38,3 kB/s |
| Bajada por jugador en 0.3 | 46,8 kB/s | 46,7 kB/s |
| RTT p95 en la misma máquina | 2,9 ms | 2,8 ms |
| CPU del servidor como porcentaje de un núcleo | 7,8 % | 6,8 % |
| Pico de memoria residente del servidor | 77,7 MB | 78,5 MB |
| Cuadro p95, perfil Integrado a 720p | 17,5 ms | 17,2 ms |

El presupuesto de descarga suma cuerpos HTTP por mapa. Incluye un GLB de 124 kB y los WebP de cada mapa. Permite reutilizar los recursos opcionales hasta una hora. Abrir ambos mapas o visualizar otro mapa en el menú puede cargar recursos extra. Todo el catálogo de detalle suma 531 kB. El HTML se vuelve a descargar. Los [seis clientes](reports/0.3.0-sockets.json) envían movimiento y disparos durante ocho segundos por mapa. La muestra excluye voz y cabeceras de transporte. El proceso del servidor registra memoria cada 100 ms. Los [datos de 0.2](reports/0.2.0-sockets.json) sirven de referencia local.

Las [12 vistas de rendimiento](reports/perfiles.json) se midieron con Chrome y una RTX 3060 Laptop, seis personajes y humo. Cada combinación tiene 72 cuadros y consultas de tiempo a la GPU cuando están disponibles. El pico del heap corresponde a JavaScript. La memoria de video total queda fuera de la medición. El perfil Integrado ronda 60 FPS y limita el render a 960 × 540 incluso con salida a 720p. Alto llegó a un cuadro de 36,5 ms en Azotea a 720p. Si hay tirones, usá Equilibrado o Integrado a costa de nitidez y sombras. La gráfica integrada real y el objetivo de RTT p95 inferior a 50 ms entre PCs requieren una prueba física.

La [prueba de dos salas](reports/0.3.0-soak.json) combinó 30 minutos acelerados y 120 segundos reales de doce conexiones locales, con seis reconexiones sin errores. La [matriz](reports/matriz.json) detalla las 24 combinaciones y los casos sin ejecutar. Consultá las pruebas de [Chrome](reports/0.3.0-chrome.json), [Edge](reports/0.3.0-msedge.json) y [la misma ronda en dos perfiles](reports/corte.json).

Para reproducir las mediciones desde el repo compilado, ejecutá en orden `npm run bench`, `node test/views.js perfiles`, `node test/views.js corte`, `npm run budget` y `npm run soak`. Para verificar el ZIP, asigná la ruta extraída a `ZIP_ROOT` y ejecutá `npm run smoke` con `BROWSER=chrome` y luego con `BROWSER=msedge`.

El [informe inicial](INVESTIGACION.md) compara motores y describe la 0.1. El HTML incluye los avisos de Three.js y Barlow. El ZIP conserva la licencia de ws. Escenarios, personajes y armas usan geometría original. Los efectos se prepararon con Sound. [Créditos de recursos locales](assets/CREDITOS.md).
