# Turno Cero · 0.7.0

FPS táctico de oficina para partidas de 1 contra 1 hasta 5 contra 5 en Dársena y Azotea. Cada jugador necesita Chrome o Edge de escritorio con WebGL 2. Solo la PC que aloja la partida necesita Node.js 22 o posterior.

[Ver los operadores y las cinco armas en movimiento](capturas/p5/Turno-Cero.mp4) · [Abrir el paquete de oficina](dist/Turno-Cero-LAN-0.7.0.zip)

![Pantalla de inicio](capturas/menu.jpg)

## Practicar en esta PC

Abrí [Turno-Cero.html](dist/Turno-Cero.html), elegí **Práctica**, mapa y **Jugar ahora**. En **Controles** podés ajustar la dificultad de los cinco bots y activar la baliza. **Mantené juntos los archivos de la carpeta `dist`** para que funcione sin conexión. Si copiás únicamente el HTML, faltarán el motor, los estilos y el juego. Los materiales detallados y el modelo de baliza se cargan desde el servidor cuando jugás por HTTP o HTTPS. La práctica usa geometría y materiales locales de reemplazo si faltan esos recursos.

En la [galería de tiro](capturas/galeria.jpg) elegí dos armas y alterná las series con las dos teclas físicas a la derecha de P. Enter repite la serie. El [vestuario](capturas/vestuario.jpg) permite ver cada facción, elegir uniforme, guantes y acabado. El equipo puede imponer una apariencia estándar. Ninguna variante cambia la zona de impacto.

## Armar una partida en la oficina

1. Extraé el [ZIP del anfitrión](dist/Turno-Cero-LAN-0.7.0.zip) completo en una PC con Node.js. El ZIP incluye la dependencia del servidor. Los invitados solo necesitan su navegador.
2. Ejecutá `Iniciar-LAN.cmd` y verificá la dirección de red que imprime. Si hay varias redes, copiá `host.example.json` a `host.json` y guardá la IPv4 de la oficina en `BIND`. El lanzador lee ese archivo y verifica los hashes al iniciar. También podés ejecutar `node diagnose.js --check` en la carpeta extraída.
3. Abrí la URL **Solo anfitrión**. Mantenela privada porque el fragmento `#host` da acceso a la administración. En **Abrir salas LAN** completá tu alias, nombre de sala, mapa, formato y equipos. Para diez personas elegí **5 vs 5** en lugar del valor inicial de tres por lado. Elegí si querés completar con bots y pulsá **Crear partida**.
4. Pasá al grupo la URL de **Copiar enlace**. La invitación lleva solo el código de ocho caracteres. Si el navegador bloquea el portapapeles, pulsá Ctrl+C con la dirección seleccionada. También podés abrir `/LAN.html` en el servidor y escribir el código. La raíz `/` mantiene las invitaciones anteriores y la entrada del anfitrión.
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

[Operadores en Dársena](capturas/escenarios/0-0-1280-base.webp) · [Azotea al anochecer](capturas/escenarios/1-1-1280-base.webp) · [Galería del arsenal](capturas/armas)

En primer plano se distinguen las ópticas, el metal, la corredera, la inserción de cartuchos y el cerrojo. En tercera persona cambian la postura del brazo de apoyo, la protección y los uniformes. Las superficies de las cajas, los paneles de las fachadas y las rejillas se generan localmente. Las texturas adicionales de la versión LAN se cargan desde la PC anfitriona.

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
| `npm run pressure` | Medir pausas reproducibles y la escena de diez puestos frente a la referencia 0.5 |
| `npm run bench` | Medir seis conexiones locales por mapa, ocho segundos de muestra |
| `npm run soak` | Probar dos salas de 5 contra 5 con 30 minutos simulados y dos minutos de conexiones reales locales |
| `utilero verificar` | Verificar los recursos locales con el CLI de Dicsys |

## Comparar dos versiones en la oficina

Abrí [Prueba-LAN.html](scripts/Prueba-LAN.html) desde la carpeta extraída en una pestaña aparte. Usá los datos reales de la referencia 0.2.0 o extraé su [ZIP](dist/Turno-Cero-LAN-0.2.0.zip) en otra carpeta y probalo antes de la candidata. Si partís de un clon, la referencia se puede compilar desde el commit `b4f3677` en una copia separada. Seleccioná en la ficha la candidata probada, 0.3.0, 0.4.0, 0.5.0, 0.6.0 o 0.7.0. Detené cada servidor antes de iniciar el siguiente en la misma IP y puerto.

Registrá la experiencia de cada lado y los FPS mínimos de la notebook más lenta. Con dos o más PCs físicas, jugá como mínimo diez minutos de la candidata por mapa y anotá el ping cada 30 segundos. Si alcanza el grupo, repetí con dos salas. Usá una ficha nueva para cada configuración. El formulario calcula el percentil 95 de las lecturas manuales y las diferencias entre versiones. Descargá el JSON antes de cerrar la pestaña. La ficha no persiste ni transmite datos. Un borrador o una prueba automática no acreditan una sesión física.

## Rendimiento de 0.7.0 en 5v5

En **Crear partida** elegí **5 vs 5**. El formato inicial es de tres por lado. Podés completar los puestos con bots. Para medir en la oficina usá una pestaña de juego por PC y la [ficha de prueba](scripts/Prueba-LAN.html).

### Qué se descarga

Las dos páginas comparten el motor, el cliente y la hoja de estilos. El servidor identifica los recursos por su contenido y permite guardarlos en la caché privada. Al cambiar una pieza cambia su URL. El servidor lee los modelos y texturas opcionales de forma asíncrona y reutiliza el resultado al entrar más jugadores.

| Transferencia con gzip | Bytes de cuerpo HTTP |
|---|---:|
| Página de práctica o LAN | 4.237 |
| Motor Three.js compartido | 164.334 |
| Lógica del juego y miniaturas | 67.987 |
| Estilos y tipografías | 52.592 |
| **Primer acceso sin audio ni detalle del mapa** | **289.150** |
| Sonidos al activarlos | 72.680 |
| Cambio de página con recursos en caché | 4.237 |

El primer acceso bajó un 21,8 % frente a los 369.608 bytes de la versión 0.6.0. El [presupuesto de transferencia](reports/0.7.0-budget.json) incluye también el caso en frío con audio, texturas y baliza, de 768.224 bytes en Dársena y 577.294 en Azotea. Los encabezados, la partida y la voz se miden aparte. En el ensayo de navegación, Chrome solicitó el motor, la lógica y los estilos una sola vez al abrir práctica, LAN e invitación en la misma pestaña.

### Latencia y pausas

Los ensayos de red usan diez conexiones WebSocket en esta computadora, divididas entre dos procesos. La simulación avanza 60 pasos por segundo y el servidor apunta a publicar 20 estados por segundo. El ping mide la ida y vuelta de un mensaje. El intervalo entre estados mide cuánto tiempo espera la vista remota. La edad de la entrada se mide desde que se generó el comando hasta recibir un estado que lo reconoce.

El HUD informa la bajada en **kB/s ↓**, el RTT p95 de las últimas veinte muestras y la variación media **Δ** respecto del intervalo simulado. El 95 % de las mediciones no supera el p95. La vista privada se actualiza por diferencias y recibe una base completa al entrar, reconectar, cambiar de ronda y aproximadamente una vez por segundo. En pausa o al terminar la partida se envía un estado por segundo.

| Diez jugadores, ocho segundos por mapa y serie | Dársena | Azotea |
|---|---:|---:|
| Estados por segundo | 19,60 | 19,49 |
| Bajada por jugador sin voz | 15,76 kB/s | 14,74 kB/s |
| RTT p95 con el ensayo aislado | 3,09 ms | 3,30 ms |
| RTT máximo con el ensayo aislado | 3,98 ms | 4,46 ms |
| Intervalo máximo entre estados | 67,04 ms | 68,32 ms |
| RTT p95 en la serie con carga adicional | 25,58 ms | 27,62 ms |
| RTT máximo en la serie con carga adicional | 47,65 ms | 37,15 ms |

La [serie aislada](reports/0.7.0-capacity.json) se ejecutó después de cerrar las otras pruebas. Una [serie anterior](reports/0.7.0-capacity-busy.json) coincidió en parte con otras pruebas en la misma máquina. El proceso servidor registró intervalos de hasta 71,5 y 80,6 ms en esa serie. La diferencia muestra variabilidad local, sin aislar una única causa. También se conserva la [medición previa al cambio de páginas](reports/0.7.0-capacity-pre-split.json). El [ensayo original de 0.6.0](reports/0.6.0-capacity.json) había dado 1,71 y 1,84 ms de RTT p95. La mejora reproducible de 0.7.0 está en la recuperación del control.

El [ensayo con entradas retenidas](reports/0.7.0-compare.json) y su [repetición en orden inverso](reports/0.7.0-compare-reverse.json) retienen seis entradas cada dos segundos por jugador. La edad p99 de la última entrada confirmada de 0.7.0 estuvo entre 101,4 y 111,6 ms. En 0.6.0 estuvo entre 110,1 y 116,0 ms. Tres de las cuatro parejas mejoraron. La otra pasó de 111,2 a 111,6 ms. Los máximos llegaron a 132,9 ms en la candidata. El RTT tampoco bajó en todas las parejas.

El [bloqueo deliberado de 428 ms](reports/0.7.0-stall.json) se inyectó en el proceso de prueba del servidor. Al volver se reciben los datos pendientes y se publica el último paso recuperado. La vista descarta la interpolación atrasada y el cliente limita la deuda de movimiento tras una pausa. El primer estado recibido por los diez jugadores en cada mapa ya confirmaba entradas de menos de 60 ms. En 0.6.0 llegar a ese umbral llevó hasta 112,6 ms adicionales en Dársena y 108,7 en Azotea. **La pausa sigue siendo visible**. Hubo huecos de 462,9 y 471,0 ms durante el bloqueo. Este ensayo reproduce una clase de problema y no identifica la causa del máximo histórico de 428 ms.

La [prueba de cola](reports/0.7.0-pressure.json) aísla la espera entre recibir y aplicar controles sin contar los pasos vacíos ni la red. Las pausas de seis pasos dejaron un p99 de cero pasos adicionales frente a seis en [0.6.0](reports/0.6.0-pressure.json). El máximo fue de cinco pasos (83,3 ms) y se ejecutaron los 150 saltos. Se conservan las acciones, la dirección de disparo y las liberaciones necesarias. Los lotes regulares de clientes lentos se procesan completos.

La comparación entre versiones y la prueba de bloqueo se hicieron antes de separar los HTML. La prueba de bloqueo precede además al cambio gráfico. Ambas usan el mismo código de simulación y colas. El [ensayo de dos salas](reports/0.7.0-soak.json) completó 30 minutos simulados, dos minutos con 20 conexiones locales, 47.255 estados y seis reconexiones sin errores. El ensayo comenzó antes de la separación de páginas y coincidió en parte con otras pruebas. La [matriz de opciones](reports/matriz.json) cubrió 40 combinaciones.

### Gráficos y límites

Seis uniformes usan una textura propia compartida de 256 × 256 con tinte y trama. Las lentes, las piezas metálicas, los brazos y los cascos tienen acabados distintos. Los cambios de postura afectan la presentación y conservan las zonas de impacto. El movimiento del arma usa el número de disparo y el tiempo de recarga. Con la opción de movimiento en cero se mantiene la manipulación del arma para indicar su estado.

En Chrome con una RTX 3060 Laptop, Equilibrado a 720p y nueve operadores visibles, se midieron 180 cuadros por mapa después de 30 de preparación.

| Métrica | Dársena | Azotea |
|---|---:|---:|
| FPS medios | 59,99 | 60,00 |
| Tiempo entre cuadros p95 | 16,8 ms | 16,8 ms |
| Llamadas de dibujo p95 en 0.6 → 0.7 | 99 → 112 | 98 → 111 |
| Triángulos p95 en 0.6 → 0.7 | 87.746 → 109.574 | 85.452 → 107.280 |

Los nuevos detalles aumentan la carga de dibujo. El [ensayo de doce perfiles](reports/perfiles.json) cubre 720p y 1080p con seis personajes y humo. La [prueba del marcador](reports/0.7.0-capacity-render.json) usa una vista renderizada y el resto de puestos por WebSocket. La [repetición de una ronda](reports/corte.json) terminó con el mismo resultado en Integrado y Alto.

| Límite vigente | Efecto |
|---|---|
| WebGL 2 y navegador de escritorio | Se probó el ZIP en [Chrome](reports/0.7.0-chrome.json) y [Edge](reports/0.7.0-msedge.json). |
| Integrado, Equilibrado y Alto | Presupuesto interno de píxeles equivalente a 960 × 540, 1600 × 900 y 1920 × 1080. El HUD conserva su tamaño. |
| Resolución adaptativa | Por debajo de 45 FPS se reduce gradualmente hasta el 75 % por dimensión. Se recupera al sostener más de 57 FPS. |
| Detalle de personajes | El cambio de nivel comienza en torno a 3,8, 5 y 11 metros según el perfil. Apuntar prolonga el detalle. |
| Capacidad | Hasta 5 por lado, 4 salas de forma predeterminada y 100 conexiones simultáneas por servidor. Configurar 16 salas no garantiza 160 puestos. |
| Transporte | WebSocket ordenado, 2.048 bytes por mensaje entrante, 100 mensajes por segundo por conexión y freno a partir de 8.192 bytes pendientes. Un corte físico puede demorar paquetes posteriores. |

Falta comprobar la LAN de oficina con diez PCs reales, una notebook de gráfica integrada y el certificado interno. La voz se probó con pistas locales silenciosas.

### Repetir las mediciones

Para comparar versiones, extraé la [referencia 0.6.0](dist/Turno-Cero-LAN-0.6.0.zip) en `.tmp/p5-reference`. Su SHA-256 es `5d2df87e6d1736f69a1fcb3227f450adf429a2ea711a21736095f5d55553b027`. Ejecutá por separado `npm run compare`, `npm run compare -- --repeat` y `npm run compare -- --stall`. El bloqueo se aplica únicamente al proceso de prueba.

Para el presupuesto ejecutá `npm run capacity`, `node test/views.js perfiles` y `npm run budget` en ese orden. Para repetir las verificaciones complementarias usá `node test/pages.js`, `npm run pressure`, `npm run capacity:render`, `node test/views.js corte` y `npm run soak`. La [vista previa](capturas/p5/Turno-Cero.mp4) se genera con `node test/showcase.js`, Chrome y FFmpeg locales. El video dura 18 segundos y usa poses programadas en el motor del juego. Está fuera del ZIP.

[Grupo en Dársena](capturas/p5/grupo-0.webp) · [Grupo en Azotea](capturas/p5/grupo-1.webp) · [Marcador 5v5](capturas/lan-5v5.jpg) · [Historial](capturas/historial.jpg) · [Conexión de equipo](capturas/voz.jpg)

El [informe inicial](INVESTIGACION.md) compara motores y describe la 0.1. El HTML incluye los avisos de Three.js y Barlow. El ZIP conserva la licencia de ws. Escenarios, personajes y armas usan geometría original. Los efectos se prepararon con Sound. [Créditos de recursos locales](assets/CREDITOS.md).
