# Cero Tickets | Elección de tecnología para un FPS de oficina

> Este informe corresponde al prototipo 0.1. Consultá la [guía de la edición 0.2](README.md) para el arranque del servidor, las invitaciones por sala y las mediciones actuales.

**Recomiendo una aplicación web propia con Three.js, un servidor Node.js y WebSocket.** Con dos a seis compañeros, el factor decisivo es el tiempo entre invitar al grupo y estar jugando. Una sola PC aloja la partida. Los demás abren un enlace. Es posible practicar sin servidor. Un cliente nativo con Godot y ENet sería mi alternativa si se acepta distribuir ejecutables y las pruebas en la red real muestran que TCP perjudica el juego.

Supuse teclado y mouse, PCs de escritorio o notebooks con WebGL 2, una red privada con acceso entre equipos y partidas breves entre personas de confianza. Los resultados locales se obtuvieron en Windows con Node 24.12.0. El tamaño de descarga, el trabajo de la GPU y el retardo de los controles son tres problemas distintos.

[Guía y controles](README.md) · [Práctica sin conexión](dist/Cero-Tickets.html) · [Paquete para el anfitrión](dist/Cero-Tickets-LAN.zip)

## Evidencia del prototipo

| Magnitud | Medida local | Interpretación |
|---|---:|---|
| HTML autónomo | 672.724 bytes | Incluye motor, interfaz, simulación, dos escenarios, fuentes y un efecto de sonido |
| HTTP con gzip nivel 9 | 210.701 bytes | Transferencia inicial para cada navegador que negocia gzip |
| ZIP del anfitrión | 263.940 bytes | Incluye servidor, cliente y ws. Node se instala por separado |
| Tráfico descendente por cliente | ≈26 kB/s | Seis conexiones y unas 20 actualizaciones por segundo |
| Tráfico ascendente por cliente | ≈0,63 kB/s | Controles enviados cada 25 ms nominales |
| Salida agregada del host | ≈1,24 Mbit/s | Una sala con los seis clientes conectados, sin cabeceras ni retransmisiones |

El [ensayo de red](test/bench.js) abre seis WebSockets reales sobre loopback, espera la preparación, mueve y hace disparar a los seis durante 8 segundos por mapa. Divide los bytes de mensajes por tiempo y clientes. Las instantáneas llevan el estado de todos, unos 1.290 bytes cada una. La cuenta de diseño da 1.290 × 20 × 6 × 8 ≈ 1,24 Mbit/s. Los resultados varían con los nombres, las bajas y los temporizadores. El tráfico agregado crece aproximadamente con el cuadrado de los jugadores si cada uno recibe la lista completa.

**Límite de la evidencia.** Las diez [pruebas automáticas](test/game.test.js) cubren aparición, rutas, colisiones, línea de tiro, cadencia, recarga, equipos, rondas y límites de la conexión. La [prueba en Chrome](test/browser.js) abrió el archivo local, jugó en los dos mapas, disparó, recargó y conectó dos páginas a una misma sala. Se extrajo el ZIP y se comparó byte por byte el HTML del servidor con el compilado. No se midieron FPS de una GPU de oficina, seis navegadores simultáneos, estabilidad durante una jornada ni pérdida en Wi-Fi. El ping de loopback no representa la LAN.

## Motores y distribución

| Opción | Ventaja para este caso | Costo y criterio de elección |
|---|---|---|
| [Three.js](https://github.com/mrdoob/three.js) · MIT | Motor de render flexible, cliente autónomo y la misma lógica de colisiones en JS para servidor y navegador. [WebGLRenderer requiere WebGL 2](https://threejs.org/docs/pages/WebGLRenderer.html). | Hay que crear el juego, los controles y la red. Es mi elección para dos mapas planos y pocos jugadores. |
| [Babylon.js](https://github.com/BabylonJS/Babylon.js/blob/master/license.md) · Apache 2.0 | [Cámaras, gravedad y colisiones](https://doc.babylonjs.com/features/featuresDeepDive/cameras/camera_collisions/) útiles para un FPS con más interacción física. | Conviene si esas funciones evitan mantener un controlador propio. También hay que validar movimiento e impactos en el servidor. |
| [Godot 4](https://godotengine.org/license/) · MIT | Editor 3D, escenas, animaciones, [ENet sobre UDP](https://docs.godotengine.org/en/stable/classes/class_enetmultiplayerpeer.html) y [servidor dedicado sin ventana](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_dedicated_servers.html). | Buena opción nativa si se distribuye un cliente por plataforma y se puede usar UDP. [La exportación web usa WebAssembly y WebGL 2](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html). [El navegador carece de acceso directo a UDP](https://docs.godotengine.org/en/stable/tutorials/networking/high_level_multiplayer.html). |
| [ioquake3](https://github.com/ioquake/ioq3) · GPL-2.0 | Base nativa clásica con cliente, servidor y formatos de niveles. | Implica trabajar con el motor y su cadena de herramientas, revisar la distribución del código y aportar contenido propio. Tiene sentido para un equipo que ya conoce ese entorno. |

### Prueba comparable de descarga

Usé esbuild 0.28.2 con salida IIFE, objetivo ES2022, minificación, avisos de licencia y gzip nivel 9. Cada entrada construye una escena con una caja, material iluminado, luz hemisférica, cámara de perspectiva y una llamada de render. En Babylon usé imports de módulos específicos. Se midió el archivo resultante, sin cargar texturas o demos.

| Versión | Minificado | Gzip |
|---|---:|---:|
| Three.js 0.188.0 | 545.030 B | 135.801 B |
| @babylonjs/core 9.40.0 | 1.556.058 B | 365.531 B |

Son 229.730 bytes de diferencia comprimida para esos imports. En una LAN esa diferencia por sí sola pesa poco. Lo que favorece a Three.js es que el juego completo ya entra en unos 211 kB transferidos y comparte una simulación pequeña con el servidor. El resultado puede variar al usar otros materiales, plugins o empaquetadores. No se ejecutó un benchmark de GPU entre motores ni se estimó el tamaño de una exportación de Godot.

Reproducción desde la raíz después de `npm ci`, con código en [test/engines.js](test/engines.js). Babylon queda aislado de las dependencias de la aplicación.

```powershell
npm install --prefix .tmp/engine --no-save --ignore-scripts @babylonjs/core@9.40.0
node test/engines.js
npm run build
npm test
npm run bench
npm run smoke
```

## Red y respuesta de los controles

La práctica ejecuta [la simulación](src/sim.js) dentro del navegador. En LAN, [el servidor](server.js) es la autoridad para la posición, los disparos, el daño y las rondas. El cliente transmite avance, desplazamiento lateral, ángulos, disparo, recarga y precisión. El servidor limita el movimiento, acepta solo números finitos y descarta entradas antiguas. Los impactos se resuelven con una línea instantánea contra coberturas y jugadores. No hay base de datos, cuentas ni servicios en la nube.

| Transporte | Qué aporta | Cuándo lo usaría |
|---|---|---|
| [WebSocket](https://www.rfc-editor.org/rfc/rfc6455.html) + [ws](https://github.com/websockets/ws) | HTTP y conexión persistente en el mismo puerto TCP. API nativa en navegador. | Primera elección en LAN estable. Al perder un segmento, TCP puede retener estados posteriores hasta recuperarlo. [El WebSocket del navegador no regula automáticamente la presión de entrada](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket). El servidor omite instantáneas cuando su cola supera 8 KiB. |
| WebRTC DataChannel | Permite configurar [orden](https://developer.mozilla.org/en-US/docs/Web/API/RTCDataChannel/ordered) y [retransmisiones](https://developer.mozilla.org/en-US/docs/Web/API/RTCDataChannel/maxRetransmits). | Interesante si se necesita entrega parcial en navegador. Añade [señalización e ICE](https://webrtc.org/getting-started/peer-connections). Una malla de seis tendría 15 pares y complica la autoridad. También podría usarse en estrella. |
| [WebTransport](https://developer.mozilla.org/en-US/docs/Web/API/WebTransport) | Streams y [datagramas](https://developer.mozilla.org/en-US/docs/Web/API/WebTransport/datagrams) en un contexto seguro. | Alternativa web cuando ya hay certificados, soporte de los navegadores de la empresa y un servidor compatible. |
| Godot + ENet | UDP y canales con políticas de entrega para distinguir movimiento de eventos de ronda. | Opción si un cliente nativo es aceptable y se demuestra que la red es el cuello de botella. |

La simulación avanza a 60 pasos/s y envía una foto del mundo cada tres pasos. La mira local gira de inmediato. Las posiciones de los jugadores, incluida la propia en LAN, se interpolan durante unos 50 ms entre estados recibidos. Esta simplicidad añade demora al desplazamiento incluso con un ping bajo. Un servidor de 60 pasos/s tampoco garantiza 60 FPS en pantalla.

Para distinguir causas de retardo, compararía la misma PC en práctica y en red. Si girar se siente bien pero caminar tarda, el primer candidato es [predicción local con entradas numeradas y reconciliación](https://www.gabrielgambetta.com/client-side-prediction-server-reconciliation.html). Para saltos de rivales, mediría la variación de llegada y ajustaría el [búfer de interpolación](https://gafferongames.com/post/snapshot_interpolation/). Para impactos que se pierden al cruzar una esquina, evaluaría [compensación de latencia](https://www.gabrielgambetta.com/lag-compensation.html) con historial breve y límites del servidor. El preview usa la posición actual del servidor al resolver el tiro.

**Seguridad y operación.** El modo local escucha solo en 127.0.0.1. El modo LAN escucha en todas las interfaces IPv4. El servidor verifica origen, ruta, tamaño y frecuencia, y no sirve archivos arbitrarios. La partida sigue siendo abierta y transmite las posiciones de ambos equipos. No hay cifrado, credenciales, protección contra clientes modificados ni reconexión que reserve la plaza. Para una red no confiable se justificarían HTTPS/WSS, autenticación y restricciones de acceso según la [guía de WebSocket de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html).

## Qué repositorios reutilizar

- **Juego propio sobre librerías pequeñas.** Mantendría [Three.js](https://github.com/mrdoob/three.js) y [ws](https://github.com/websockets/ws), ambos MIT, con versiones fijadas en [package-lock.json](package-lock.json). Para niveles con pendientes y escaleras, el [ejemplo FPS de Three.js](https://github.com/mrdoob/three.js/blob/dev/examples/games_fps.html) y su [Octree](https://threejs.org/docs/pages/Octree.html) muestran otro enfoque de colisión. Hoy hay rectángulos y altura, que se pueden probar en Node sin escena 3D.
- **Varios grupos simultáneos.** [Colyseus](https://github.com/colyseus/colyseus) es un framework autoritativo para Node con [salas](https://docs.colyseus.io/room), [sincronización de estado](https://docs.colyseus.io/state) y [ejemplos](https://github.com/colyseus/colyseus-examples). Lo elegiría si se necesitan salas privadas por código, reconexión y asignación de plazas. La lógica del disparo y la compensación de latencia siguen siendo responsabilidad del juego.
- **Alternativa nativa concreta.** [Kenney Starter Kit FPS](https://github.com/KenneyNL/Starter-Kit-FPS) tiene controles y cambio de armas, código MIT y modelos CC0 para Godot. Se puede estudiar junto al [ejemplo multijugador oficial](https://github.com/godotengine/godot-demo-projects/tree/master/networking/multiplayer_bomber). Integrarlos requiere programar el combate y sincronizar el estado.
- **Referencia de juego clásico.** [AssaultCube](https://github.com/assaultcube/AC) sirve para estudiar un FPS compacto. Su [documentación de licencias](https://assault.cubers.net/docs/license.html) diferencia el paquete original y los permisos de cada recurso. No tomaría el paquete completo como base redistribuible de un producto propio.

## Dos mapas y alcance jugable

| Dársena · 32 × 36 m | Azotea · 34 × 30 m |
|---|---|
| ![Vista de Dársena](capturas/juego-darsena.jpg) | ![Vista de Azotea](capturas/juego-azotea.jpg) |
| Contenedores largos, depósito lateral y parapetos bajos. Favorece el recorrido por flancos y las líneas largas. | Dos núcleos altos, climatización y entradas desplazadas. Los cruces requieren mirar hacia varios ángulos. |

[El mismo archivo](src/maps.js) define los obstáculos para imagen, radar, navegación de bots e impactos. Cada punto de partida tiene camino hasta las tres posiciones rivales y carece de línea de tiro directa hacia ellas. Las pruebas no garantizan equilibrio entre equipos. A 5,5 m/s, recorrer en línea recta la distancia entre salidas centrales tomaría unos 5,8 s y 4,7 s respectivamente. Las coberturas obligan a desviar el recorrido.

El preview valida eliminación, una vida por ronda, marcador, espectador, radar de aliados, apuntado y un rifle de 24 tiros con reserva. Un impacto alto de una persona elimina y tres de cuerpo suman daño suficiente. Caminar con precisión reduce la dispersión. Los bots usan navegación en cuadrícula y puntería simplificada. No hay salto, desniveles transitables, compra, granadas, objetivos de colocación, chat de voz ni ranking.

Para grupos de dos o tres, rellenar plazas evita esperar en una sala. Para seis, un objetivo único de activar o detener una baliza permitiría exigir rotaciones sin agrandar los escenarios. Entre añadir diez armas y comparar una segunda arma corta con el rifle, la segunda opción permitiría medir mejor si cada distancia favorece una elección distinta. Son hipótesis de diseño, no resultados del ensayo.

## Recursos y presupuesto visual

Los personajes, el rifle, las grúas y las dos arenas se generan en [models.js](src/models.js) y [world.js](src/world.js). Se agrupa la geometría estática por material, se reutilizan modelos y se calculan sombras estáticas. El cliente limita los píxeles internos a unos 2,07 millones. No carga un archivo de nivel ni texturas remotas. Los dos mapas se construyen al entrar al menú, lo que aumenta el uso inicial de memoria. Ante FPS bajos, mediría primero la resolución interna, el antialiasing y las sombras en la notebook afectada.

| Fuente | Uso sugerido | Criterio |
|---|---|---|
| [Kenney Prototype Kit](https://kenney.nl/assets/prototype-kit) | Bloquear pasillos, escala y coberturas | 145 archivos, CC0 |
| [Kenney City Kit Industrial](https://kenney.nl/assets/city-kit-industrial) | Siluetas de fábricas y exteriores | 40 archivos, CC0 |
| [Kenney Blaster Kit](https://kenney.nl/assets/blaster-kit) | Armas de estilo arcade | 40 archivos, CC0 |
| [Poly Haven](https://polyhaven.com/license) | Texturas de material y luz ambiental | Recursos CC0. Reducir resolución y evitar bajar bibliotecas enteras |

Estas fuentes son opciones evaluadas. El juego usa arte propio, las dos caras latinas de Barlow bajo OFL y un disparo de Sound de unos 3 kB recortado a mono. [Manifest](utilero.json), [lock](utilero.lock.json) y [créditos](assets/CREDITOS.md) registran los recursos. Para modelos importados preferiría GLB, una escala de un metro por unidad, materiales compartidos, texturas pequeñas y colisiones simplificadas independientes del detalle visual.

## Criterio de decisión en la oficina

Una prueba útil sería jugar 10 minutos por mapa con dos y luego seis personas, incluyendo la notebook más antigua y al menos un cliente Wi-Fi si esa es la red habitual. Compararía rondas con equipos intercambiados, tiempo al primer encuentro, caídas, sensación de control y quién gana desde cada lado. El HUD indica FPS recientes y último ping. Para percentiles harían falta muestras registradas a lo largo del ensayo.

Como objetivos tentativos usaría 60 FPS en 1280 × 720, un piso jugable de 30 FPS, ida y vuelta por debajo de 50 ms en el percentil 95 y cero desconexiones durante la sesión. Si el problema aparece también en práctica, investigaría GPU y complejidad visual. Si aparece solo en red, contrastaría Ethernet con Wi-Fi y mediría demoras de entrada antes de cambiar de motor. Para este grupo, mantener una URL única y una partida que arranque sin instalaciones en los puestos tiene más valor que adoptar infraestructura de escala pública.
