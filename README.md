# Turno Cero · 0.5.0

FPS táctico de oficina para partidas de 1 contra 1 hasta 5 contra 5 en Dársena y Azotea. Cada jugador necesita Chrome o Edge de escritorio con WebGL 2. Solo la PC que aloja la partida necesita Node.js 22 o posterior.

![Pantalla de inicio](capturas/menu.jpg)

## Practicar en esta PC

Abrí [Turno-Cero.html](dist/Turno-Cero.html), elegí **Práctica**, mapa y **Jugar ahora**. En **Controles** podés ajustar la dificultad de los cinco bots y activar la baliza. El archivo funciona sin conexión. Los materiales detallados y el modelo de baliza se cargan desde el servidor cuando jugás por HTTP o HTTPS. El HTML usa geometría y materiales locales de reemplazo si faltan esos recursos.

En la [galería de tiro](capturas/galeria.jpg) elegí dos armas y alterná las series con las dos teclas físicas a la derecha de P. Enter repite la serie. El [vestuario](capturas/vestuario.jpg) permite ver cada facción, elegir uniforme, guantes y acabado. El equipo puede imponer una apariencia estándar. Ninguna variante cambia la zona de impacto.

## Armar una partida en la oficina

1. Extraé el [ZIP del anfitrión](dist/Turno-Cero-LAN.zip) completo en una PC con Node.js. El ZIP incluye la dependencia del servidor. Los invitados solo necesitan su navegador.
2. Ejecutá `Iniciar-LAN.cmd` y verificá la dirección de red que imprime. Si hay varias redes, copiá `host.example.json` a `host.json` y guardá la IPv4 de la oficina en `BIND`. El lanzador lee ese archivo y verifica los hashes al iniciar. También podés ejecutar `node diagnose.js --check` en la carpeta extraída.
3. Abrí la URL **Solo anfitrión**. Mantenela privada porque el fragmento `#host` da acceso a la administración. En **Abrir salas LAN** completá tu alias, nombre de sala, mapa, formato y equipos. Para diez personas elegí **5 vs 5** en lugar del valor inicial de tres por lado. Elegí si querés completar con bots y pulsá **Crear partida**.
4. Pasá al grupo la URL de **Copiar enlace**. La invitación lleva solo el código de ocho caracteres. Si el navegador bloquea el portapapeles, pulsá Ctrl+C con la dirección seleccionada. También se puede abrir la URL **Jugadores**, elegir **Red LAN** y escribir el código.
5. Cada invitado elige **Abrir salas LAN**, completa el alias y pulsa **Entrar**. Los nombres repetidos reciben un número. Se puede elegir equipo si hay lugar. Cuando la sala está llena, el anfitrión puede intercambiar dos puestos. Revisen el equipo, la voz y la confirmación de cada jugador después del intercambio. El anfitrión puede **Editar nombres de equipos** antes de iniciar. Todos, incluido el anfitrión, pulsan **Estoy listo**. El anfitrión pulsa **Iniciar**. Sin bots deben ocuparse todas las plazas.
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

Con [Faro](capturas/mira.jpg) mantené clic derecho para ampliar la vista. Con Trueno, cada cartucho entra por separado. Podés interrumpir la recarga para disparar si ya hay munición. Cada arma tiene su propia dispersión y recuperación. Agachate o frená antes de apuntar y hacé pausas entre ráfagas.

La marca del primer proyectil distingue metal, madera y concreto. Solamente la ve quien dispara. El perfil Integrado limita la cantidad de partículas y prescinde de la luz puntual. Reducí el movimiento a cero para suprimir el balanceo, las vainas y el destello del arma.

[Operadores en Dársena](capturas/realismo/0-0-1280-base.webp) · [Azotea al anochecer](capturas/realismo/1-1-1280-base.webp) · [Impacto sobre metal](capturas/impactos/0-0-1280-base.webp)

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
| `npm test` | Verificar simulación, red y partidos con 2, 4, 6, 8 y 10 clientes WebSocket de reloj controlado |
| `npm run smoke` | Probar práctica, invitación y reconexión en Chrome instalado. CHROME_PATH admite otra ruta y CAPTURES elige el destino de capturas |
| `npm run capacity` | Comparar 6, 8 y 10 jugadores por mapa y simular 72 rondas de bots |
| `npm run capacity:render` | Probar marcador y radar de las seis configuraciones a 720p |
| `npm run bench` | Medir seis conexiones locales por mapa, ocho segundos de muestra |
| `npm run soak` | Probar dos salas de 5 contra 5 con 30 minutos simulados y dos minutos de conexiones reales locales |
| `utilero verificar` | Verificar los recursos locales con el CLI de Dicsys |

## Comparar dos versiones en la oficina

Abrí [Prueba-LAN.html](scripts/Prueba-LAN.html) desde la carpeta extraída en una pestaña aparte. Usá los datos reales de la referencia 0.2.0 o extraé su [ZIP](dist/Turno-Cero-LAN-0.2.0.zip) en otra carpeta y probalo antes de la candidata. Si partís de un clon, la referencia se puede compilar desde el commit `b4f3677` en una copia separada. Seleccioná en la ficha la candidata probada, 0.3.0, 0.4.0 o 0.5.0. Detené cada servidor antes de iniciar el siguiente en la misma IP y puerto.

Registrá la experiencia de cada lado y los FPS mínimos de la notebook más lenta. Con dos o más PCs físicas, jugá como mínimo diez minutos de la candidata por mapa y anotá el ping cada 30 segundos. Si alcanza el grupo, repetí con dos salas. Usá una ficha nueva para cada configuración. El formulario calcula el percentil 95 de las lecturas manuales y las diferencias entre versiones. Descargá el JSON antes de cerrar la pestaña. La ficha no persiste ni transmite datos. Un borrador o una prueba automática no acreditan una sesión física.

## Red y rendimiento de la versión 0.5.0

El servidor admite dos equipos de hasta cinco en el modo LAN normal. Usá el HTML que sirve el anfitrión. El protocolo cambió y exige que todos entren con la misma versión. Para practicar sin red se mantienen cinco bots y un jugador.

El servidor procesa 60 pasos por segundo. Durante la partida envía 20 estados por segundo y baja a un estado por segundo en pausa y al terminar. Arma una vista privada para cada puesto antes de calcular los cambios. Una posición que se pierde de vista se borra en la siguiente actualización. Al entrar, reconectar, cambiar de ronda y cada segundo de juego activo llega un estado completo. Un cliente que pierde la referencia descarta cambios hasta poder reconstruir el estado.

En el HUD, **kB/s ↓** mide la bajada del juego. **p95** resume las últimas 20 mediciones de ida y vuelta. **Δ** mide en milisegundos cuánto varía la llegada de los estados respecto del tiempo simulado. Un valor alto sostenido puede coincidir con tirones.

### Tráfico por jugador sin voz

| Mapa y versión | 3v3 | 4v4 | 5v5 |
|---|---:|---:|---:|
| Dársena 0.4 | 46,99 | 59,80 | 74,54 |
| Dársena 0.5 | 11,93 | 13,41 | 16,07 |
| Azotea 0.4 | 47,02 | 60,66 | 74,87 |
| Azotea 0.5 | 11,53 | 12,93 | 15,27 |

Los números son kB/s decimales de mensajes de aplicación, sin cabeceras ni audio. Se usaron un servidor en un proceso separado y clientes WebSocket en la misma PC, con ocho segundos de movimiento y disparos por configuración. La [referencia 0.4](reports/0.4.0-capacity.json) medía 4v4 y 5v5 solo en laboratorio. Tanto la [primera serie 0.5](reports/0.5.0-capacity-first.json) como la [repetición instrumentada](reports/0.5.0-capacity.json) usan el servidor normal.

La tabla usa la segunda serie de 0.5. En 5v5 el ahorro de bajada fue de 78,4 % en Dársena y 79,6 % en Azotea. Se recibieron entre 19,86 y 20,35 estados por segundo en las seis configuraciones. En 5v5 la CPU del servidor usó menos del 10 % de un núcleo.

La latencia fue variable. En 5v5 el RTT p95 de la primera serie fue de 54,5 y 16,6 ms. En la segunda dio 41,1 y 44,6 ms, en el mismo orden de mapas. Dársena 4v4 alcanzó 83,1 ms en la segunda. También hubo demoras en los bucles de eventos de ambos procesos. Estos valores incluyen el tiempo de la PC que ejecuta las pruebas. Para evaluar el objetivo de 50 ms de RTT p95 en la oficina hace falta medir entre equipos físicos.

### Juego y carga

En [72 rondas simuladas](reports/0.5.0-capacity-bots.json) los bloqueos transitorios por bot y ronda en 5v5 bajaron de 0,208 a 0,183 en Dársena y de 0,217 a 0,075 en Azotea frente a [0.4](reports/0.4.0-capacity-bots.json). Dársena 3v3 subió de 0,014 a 0,042 y Azotea 4v4 de 0,021 a 0,052. Son doce rondas por combinación. El resultado depende del mapa, el tamaño del equipo y las posiciones de los jugadores.

La [partida con diez jugadores](capturas/partida-5v5.jpg) y el [marcador 5v5](capturas/lan-5v5.jpg) se probaron a 1280 × 720 con el anfitrión en Chrome y otros nueve puestos por WebSocket. En ambos mapas se intercambiaron los puestos de dos rivales con la sala llena antes de iniciar. Las [seis muestras](reports/0.5.0-capacity-render.json) miden una sola vista. En otra prueba con dos ventanas de juego locales, al ingresar se observaron lecturas puntuales de 6 a 13 FPS y hasta 272 ms. Evitá usar dos ventanas en la misma PC como referencia de rendimiento de la red.

El [presupuesto de descarga](reports/0.5.0-budget.json) incluye el HTML de 985.727 bytes, 364.287 con gzip, más texturas opcionales y la baliza local. Con caché vacía son 771 y 580 kB. Las [doce mediciones gráficas](reports/perfiles.json) incluyen humo y seis personajes a 720p y 1080p en los tres perfiles. Con Chrome y AMD Radeon, el perfil Integrado a 720p rindió 161 y 149 FPS en muestras de 72 cuadros. Su resolución interna se limita a 960 × 540. La [misma secuencia de juego](reports/corte.json) se ejecuta en Integrado y Alto.

En el [ensayo de dos salas 5v5](reports/0.5.0-soak.json) se simularon 30 minutos por sala con 60 regresos en total. Luego se conectaron 20 clientes locales durante dos minutos, con seis reconexiones y 47.689 estados recibidos sin errores. Esta última prueba coincidió en parte con otras verificaciones. El p95 del bucle de eventos en ese proceso compartido fue de 66,9 ms.

La [matriz de opciones](reports/matriz.json) combina los cinco formatos con bots, baliza y créditos. La prueba física requiere otra PC en la red de oficina, un teclado español y una notebook con gráfica integrada. La ficha admite diez participantes en la candidata 0.5.0 y avisa si las condiciones difieren de la referencia.

Para reproducir las mediciones, ejecutá `npm run build`, `npm run capacity`, `npm run capacity:render`, `node test/views.js perfiles`, `node test/views.js corte`, `npm run budget` y `npm run soak` por separado. Para verificar el ZIP, asigná la ruta extraída a `ZIP_ROOT` y ejecutá `npm run smoke` con `BROWSER=chrome` y luego con `BROWSER=msedge`.

[Prueba de Chrome](reports/0.5.0-chrome.json) · [Prueba de Edge](reports/0.5.0-msedge.json) · [Historial de una revancha](capturas/historial.jpg) · [Conexión de equipo](capturas/voz.jpg) · [Mediciones de 0.3](reports/0.3.0-budget.json)

El [informe inicial](INVESTIGACION.md) compara motores y describe la 0.1. El HTML incluye los avisos de Three.js y Barlow. El ZIP conserva la licencia de ws. Escenarios, personajes y armas usan geometría original. Los efectos se prepararon con Sound. [Créditos de recursos locales](assets/CREDITOS.md).
