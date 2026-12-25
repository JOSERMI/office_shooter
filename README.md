# Turno Cero · 0.8.0

FPS táctico de oficina para partidas de 1 contra 1 hasta 5 contra 5 en Dársena y Azotea. Cada jugador necesita Chrome o Edge de escritorio con WebGL 2. Solo la PC que aloja la partida necesita Node.js 22 o posterior.

[Ver los operadores y las cinco armas en movimiento](capturas/p6/Turno-Cero.mp4) · [Abrir el paquete de oficina](dist/Turno-Cero-LAN-0.8.0.zip)

![Pantalla de inicio](capturas/menu.jpg)

## Practicar en esta PC

Abrí [Turno-Cero.html](dist/Turno-Cero.html), elegí **Práctica**, mapa y **Jugar ahora**. En **Controles** podés ajustar la dificultad de los cinco bots y activar la baliza. **Mantené juntos los archivos de la carpeta `dist`** para que funcione sin conexión. Si copiás únicamente el HTML, faltarán el motor, los estilos y el juego. En modo local, el archivo offline de la misma carpeta contiene los modelos comprimidos del operador y las armas. Las texturas detalladas de los mapas y el modelo de baliza se cargan desde el servidor cuando jugás por HTTP o HTTPS. La práctica usa geometría y materiales locales de reemplazo si faltan esos recursos.

En la [galería de tiro](capturas/galeria.jpg) elegí dos armas y alterná las series con las dos teclas físicas a la derecha de P. Enter repite la serie. El [vestuario](capturas/vestuario.jpg) permite ver cada facción, elegir uniforme, guantes y acabado. El equipo puede imponer una apariencia estándar. Ninguna variante cambia la zona de impacto.

## Armar una partida en la oficina

Usá la versión **0.8.0** en el servidor y en todos los navegadores. Cerrá las pestañas anteriores y abrí el enlace del nuevo servidor. El protocolo de apuntado cambió desde 0.7.0.

1. Extraé el [ZIP del anfitrión](dist/Turno-Cero-LAN-0.8.0.zip) completo en una PC con Node.js. El ZIP incluye la dependencia del servidor. Los invitados solo necesitan su navegador.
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

## Modelos y calidad gráfica

![Operador con Pulso en Dársena](capturas/p6/operador.jpg)

El [operador Guardia](assets/rig/guardia.glb) mide aproximadamente 1,85 m. El uniforme, las protecciones, el equipo y las lentes se articulan sobre un esqueleto de 24 huesos. Las dos facciones comparten la silueta y usan colores y acabados distintos. Los 17 clips permiten caminar, correr, desplazarse de costado, agacharse, saltar, aterrizar y caer. Se combinan con posturas de espera, apuntado, disparo, cambio de arma, recarga, uso de la baliza y reacción a impactos.

Las [cinco armas](assets/rig) tienen tres clips cada una para equipar, accionar el mecanismo y recargar. El mismo GLB se monta en el hueso de agarre del operador o frente a la cámara, que añade las manos en primera persona. La recarga por cartucho de Trueno y el cerrojo de Faro tienen recorridos propios. La vista LAN muestra el apuntado de un rival mientras es visible y descarta esa información al perderlo de vista.

Los [generadores](scripts/rig) producen geometría y animaciones originales. Los GLB llevan materiales base. El cliente crea [mapas PBR](src/outfitting.js) de color, normales, oclusión, rugosidad y metalizado, más un entorno de reflejos. Un visor externo de GLB muestra los materiales base. Para ver el acabado final y las variantes de uniforme, usá el vestuario del juego.

Elegí **Controles → Calidad gráfica** antes de entrar y volvé a abrir la página. La calidad se guarda en ese navegador.

| Perfil | Tope 16∶9 | Operadores en detalle | Sombras |
|---|---:|---|---|
| Integrado | 540p | Modelos ligeros sin descargar el catálogo GLB | Contacto |
| Equilibrado, inicial | 900p | Hasta unos 5 m | Fijas de 1024 px |
| Alto | 1080p | Hasta unos 11 m | Móviles de 2048 px a 15 Hz |
| Ultra | 1440p | Hasta unos 20 m | Móviles de 2048 px a 30 Hz |

Al apuntar con aumento se amplía la distancia de detalle. Ultra intenta supermuestreo de 1,25× con un límite de píxeles. La resolución efectiva depende de la ventana, la pantalla y la carga. **Ajustar resolución según los FPS** se puede cambiar durante la partida. Si la tasa sostenida cae por debajo de 45 FPS, reduce gradualmente ambas dimensiones hasta un mínimo del 75 %. Con margen sostenido por encima de 57 FPS recupera resolución. El texto conserva el tamaño.

## Compilar y verificar

En la raíz del repo ejecutá `npm ci` y `npm run build`. Para generar el ZIP en Windows ejecutá `./scripts/pack.ps1` después de compilar. Los archivos generados quedan en `dist/` y se excluyen de Git.

| Comando | Función |
|---|---|
| `npm run models` | Regenerar los seis GLB antes de compilar si cambian las mallas o las animaciones |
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

Abrí [Prueba-LAN.html](scripts/Prueba-LAN.html) desde la carpeta extraída en una pestaña aparte. Usá los datos reales de la referencia 0.2.0 o extraé su [ZIP](dist/Turno-Cero-LAN-0.2.0.zip) en otra carpeta y probalo antes de la candidata. Si partís de un clon, la referencia se puede compilar desde el commit `b4f3677` en una copia separada. Seleccioná en la ficha la candidata probada, 0.3.0, 0.4.0, 0.5.0, 0.6.0, 0.7.0 o 0.8.0. Detené cada servidor antes de iniciar el siguiente en la misma IP y puerto.

Registrá la experiencia de cada lado y los FPS mínimos de la notebook más lenta. Con dos o más PCs físicas, jugá como mínimo diez minutos de la candidata por mapa y anotá el ping cada 30 segundos. Si alcanza el grupo, repetí con dos salas. Usá una ficha nueva para cada configuración. El formulario calcula el percentil 95 de las lecturas manuales y las diferencias entre versiones. Descargá el JSON antes de cerrar la pestaña. La ficha no persiste ni transmite datos. Un borrador o una prueba automática no acreditan una sesión física.

## Mediciones de 0.8.0 en 5v5

### Descarga por LAN

Las páginas de práctica y LAN comparten el motor, el cliente, los estilos y los modelos. Cada recurso tiene una URL derivada de su contenido. El navegador puede reutilizarlo al cambiar de página. El [presupuesto](reports/0.8.0-budget.json) cuenta los bytes de cuerpo HTTP con gzip, sin cabeceras ni voz.

| Recurso | Bytes |
|---|---:|
| HTML de práctica | 4.302 |
| motor | 168.297 |
| juego | 71.705 |
| estilos | 52.592 |
| **Página y recursos compartidos** | **296.896** |
| Catálogo y seis GLB | 729.808 |
| **Inicio de Equilibrado con GLB** | **1.026.704** |
| Audio al activarlo | 72.680 |
| Dársena en frío con mapa, baliza y audio | 1.505.778 |
| Azotea en frío con mapa, baliza y audio | 1.314.848 |

Al entrar en la sala se piden las texturas del mapa. El cliente intenta preparar los materiales de primera persona cuando el navegador queda libre. El archivo de modelos para práctica local se queda en el ZIP y el navegador lo usa solo desde disco. Ante un fallo del catálogo se puede jugar con la versión ligera. La prueba de páginas verifica el cambio entre los dos HTML, el modo local, la caché y la recuperación.

### Rendimiento local

En la [prueba de dibujo](reports/0.8.0-pressure.json) hay nueve operadores delante de una cámara a 1280 × 720 en Equilibrado. Se miden 180 cuadros luego de 30 de preparación. La [prueba de red](reports/0.8.0-capacity.json) mide por separado diez clientes WebSocket en la misma máquina durante ocho segundos por mapa. El percentil 95 (p95) deja por encima el 5 % de las muestras. Los tiempos de ida y vuelta no incluyen el renderizado.

| Medición | Dársena | Azotea |
|---|---:|---:|
| FPS | 60,0 | 60,0 |
| Cuadro p95 (ms) | 16,8 | 16,8 |
| Operadores GLB cercanos | 4 | 4 |
| Llamadas de dibujo p95 | 109 | 105 |
| Triángulos p95 | 127.454 | 125.120 |
| Estados por segundo | 19,7 | 19,8 |
| Bajada por jugador (kB/s) | 15,9 | 15,1 |
| RTT p95 (ms) | 3,64 | 3,48 |
| RTT p99 (ms) | 6,45 | 4,30 |
| RTT máximo (ms) | 6,50 | 4,37 |

El [ensayo de perfiles](reports/perfiles.json) registra 16 vistas cortas con seis puestos y humo en una GeForce RTX 3060 Laptop. Cada celda indica **FPS medios / p95 del cuadro en ms**. Las columnas son tamaños de ventana. La resolución 3D efectiva se consulta en el informe.

| Perfil | Dársena 720p | Azotea 720p | Dársena 1080p | Azotea 1080p |
|---|---:|---:|---:|---:|
| Integrado | 61,2 / 18,3 | 60,3 / 18,6 | 59,2 / 17,9 | 60,0 / 17,5 |
| Equilibrado | 60,9 / 17,9 | 59,8 / 17,9 | 60,3 / 18,1 | 59,9 / 17,7 |
| Alto | 60,6 / 17,9 | 59,7 / 17,9 | 60,4 / 17,6 | 60,0 / 18,2 |
| Ultra | 60,7 / 18,9 | 60,0 / 18,0 | 60,1 / 18,0 | 60,3 / 18,4 |

### Alcance y límites

- El [ZIP](dist/Turno-Cero-LAN-0.8.0.zip) se probó extraído en [Chrome](reports/0.8.0-chrome.json) y [Edge](reports/0.8.0-msedge.json) con práctica local, ambos mapas, vestuario, galería, invitación, marcador y reconexión. El SHA-256 de esa copia es `AB3652933F5AE1F375DA476F485D22C20516738EA3F4EBEDE08F5D64B6B612E2`.
- La [matriz](reports/matriz.json) cubre 40 combinaciones. La [prueba del marcador](reports/0.8.0-capacity-render.json) usa un navegador y el resto de puestos por WebSocket. La [repetición de una ronda](reports/corte.json) da el mismo resultado con Integrado y Alto. También se simularon [72 rondas de bots](reports/0.8.0-capacity-bots.json).
- El [ensayo de dos salas 5v5](reports/0.8.0-soak.json) cubrió 30 minutos simulados y dos minutos con 20 conexiones locales, 45.073 estados y seis reconexiones sin errores. En el [ensayo de bloqueo](reports/0.8.0-stall.json) se detuvo el proceso del servidor de prueba durante 428 ms. El bloqueo sí interrumpe la imagen. Tras recibir el primer estado posterior, los diez clientes de cada mapa tardaron como máximo 50,3 ms adicionales en ver una entrada confirmada de menos de 60 ms. Estas dos pruebas de servidor se realizaron antes de los últimos ajustes de presentación y precarga del cliente.
- En pruebas simultáneas con grabación de video y la suite activa se observaron lecturas iniciales de 219 ms en Chrome y 244 ms en Edge. En la repetición con precarga y sin esas tareas paralelas, el anfitrión mostró 1 ms en Chrome y 2 ms en Edge. Son lecturas del navegador al entrar y pueden incluir esperas del propio cliente. Al cambiar dos condiciones a la vez no es posible atribuir la diferencia a la precarga. La tabla de RTT corresponde a otra prueba con los procesos de red aislados.
- Falta medir diez PCs físicas en la oficina, incluida una notebook de gráfica integrada, y usar el certificado interno. La prueba de voz usa pistas silenciosas en dos páginas locales con HTTPS y WSS.

### Repetir las mediciones

Ejecutá `npm run capacity`, `node test/views.js perfiles` y `npm run budget` en ese orden. Para verificar el resto usá `node test/pages.js`, `npm run pressure`, `npm run capacity:render`, `node test/views.js corte` y `npm run soak`. Para repetir el bloqueo, extraé la [referencia 0.7.0](dist/Turno-Cero-LAN-0.7.0.zip) en `.tmp/p6-reference` y ejecutá `npm run compare -- --stall`. El SHA-256 de la referencia es `6653EE1A9657A59D8707714947FEB8C6476E288EE335E8382CD2C1C8A6F4234C`.

La [vista previa](capturas/p6/Turno-Cero.mp4) se genera con `node test/showcase.js`, Chrome y FFmpeg locales. Dura 21 segundos, usa poses programadas en el motor y se guarda fuera del ZIP.

[Grupo en Dársena](capturas/p6/grupo-0.webp) · [Grupo en Azotea](capturas/p6/grupo-1.webp) · [Marcador 5v5](capturas/lan-5v5.jpg) · [Historial](capturas/historial.jpg) · [Conexión de equipo](capturas/voz.jpg)

El [informe inicial](INVESTIGACION.md) compara motores y describe la 0.1. El HTML incluye los avisos de Three.js y Barlow. El ZIP conserva la licencia de ws. Escenarios, personajes y armas usan geometría original. Los efectos se prepararon con Sound. [Créditos de recursos locales](assets/CREDITOS.md).
