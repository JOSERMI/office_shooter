# Turno Cero · 0.6.0

FPS táctico de oficina para partidas de 1 contra 1 hasta 5 contra 5 en Dársena y Azotea. Cada jugador necesita Chrome o Edge de escritorio con WebGL 2. Solo la PC que aloja la partida necesita Node.js 22 o posterior.

![Pantalla de inicio](capturas/menu.jpg)

## Practicar en esta PC

Abrí [Turno-Cero.html](dist/Turno-Cero.html), elegí **Práctica**, mapa y **Jugar ahora**. En **Controles** podés ajustar la dificultad de los cinco bots y activar la baliza. El archivo funciona sin conexión. Los materiales detallados y el modelo de baliza se cargan desde el servidor cuando jugás por HTTP o HTTPS. El HTML usa geometría y materiales locales de reemplazo si faltan esos recursos.

En la [galería de tiro](capturas/galeria.jpg) elegí dos armas y alterná las series con las dos teclas físicas a la derecha de P. Enter repite la serie. El [vestuario](capturas/vestuario.jpg) permite ver cada facción, elegir uniforme, guantes y acabado. El equipo puede imponer una apariencia estándar. Ninguna variante cambia la zona de impacto.

## Armar una partida en la oficina

1. Extraé el [ZIP del anfitrión](dist/Turno-Cero-LAN-0.6.0.zip) completo en una PC con Node.js. El ZIP incluye la dependencia del servidor. Los invitados solo necesitan su navegador.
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

Abrí [Prueba-LAN.html](scripts/Prueba-LAN.html) desde la carpeta extraída en una pestaña aparte. Usá los datos reales de la referencia 0.2.0 o extraé su [ZIP](dist/Turno-Cero-LAN-0.2.0.zip) en otra carpeta y probalo antes de la candidata. Si partís de un clon, la referencia se puede compilar desde el commit `b4f3677` en una copia separada. Seleccioná en la ficha la candidata probada, 0.3.0, 0.4.0, 0.5.0 o 0.6.0. Detené cada servidor antes de iniciar el siguiente en la misma IP y puerto.

Registrá la experiencia de cada lado y los FPS mínimos de la notebook más lenta. Con dos o más PCs físicas, jugá como mínimo diez minutos de la candidata por mapa y anotá el ping cada 30 segundos. Si alcanza el grupo, repetí con dos salas. Usá una ficha nueva para cada configuración. El formulario calcula el percentil 95 de las lecturas manuales y las diferencias entre versiones. Descargá el JSON antes de cerrar la pestaña. La ficha no persiste ni transmite datos. Un borrador o una prueba automática no acreditan una sesión física.

## Rendimiento de 0.6.0 en 5v5

Elegí **5 vs 5** al crear la sala. El formato inicial sigue siendo 3 vs 3. Los puestos se pueden completar con bots. La selección gráfica afecta la presentación y mantiene las mismas colisiones, detección de impactos y reglas en los tres perfiles. Para evitar que las pestañas compitan por recursos, usá una ventana de juego por PC.

El servidor procesa 60 pasos por segundo y publica 20 estados por segundo durante la partida. Cada puesto recibe cambios de su vista privada, con refresco completo al entrar, al reconectar, al cambiar de ronda y una vez por segundo. Cuando hay una pausa del proceso, el servidor simula los pasos de recuperación y evita publicar en ráfaga los estados intermedios. En pausa y al terminar publica un estado cada segundo.

Si al recibir un lote con referencia de tiempo todavía quedan varias órdenes del anterior, se recortan los movimientos atrasados. El servidor conserva cambios de disparo, salto y uso y las acciones de recarga, equipo y utilidad. Esto reduce el retraso sostenido a cambio de posibles correcciones de posición después de una pausa. Un lote completo de un cliente de baja frecuencia sigue procesándose si no hay solapamiento.

El HUD muestra la bajada del juego en **kB/s ↓**, el tiempo de ida y vuelta **p95** de las últimas 20 muestras y la variación media **Δ** entre la separación observada y la simulada de los estados. El p95 es el valor que el 95 % de las muestras no supera.

### Medición local con diez clientes

| Muestra | Dársena | Azotea |
|---|---:|---:|
| Estados por segundo | 19,97 | 19,93 |
| Bajada por jugador sin voz | 16,10 kB/s | 15,12 kB/s |
| Tiempo de ida y vuelta p95 | 1,71 ms | 1,84 ms |
| Tiempo de ida y vuelta máximo | 2,27 ms | 2,76 ms |
| CPU del servidor en un núcleo | 7,0 % | 4,7 % |

El [ensayo continuo](reports/0.6.0-capacity.json) usa WebSocket entre dos procesos locales, ocho segundos de movimiento y disparo por combinación, seis, ocho y diez clientes por mapa y entradas con el paso de simulación visto por el cliente. Las cifras de tráfico excluyen cabeceras y voz. Estos tiempos incluyen la planificación del sistema operativo. No permiten anticipar el ping entre equipos físicos.

### Recuperación tras pausas

Se enfrentaron ambos servidores al mismo patrón de movimiento y disparo. Cada dos segundos se retuvieron seis órdenes por cliente antes de enviarlas juntas. Se midió al recibir cada estado la edad de la última orden que el servidor había confirmado. Esta medida incluye espera de procesamiento y comunicación. El ping WebSocket se mide aparte.

| Antigüedad de orden p95 | Dársena 0.5 → 0.6 | Azotea 0.5 → 0.6 |
|---|---:|---:|
| [Primera serie](reports/0.6.0-compare.json) | 131,8 → 106,3 ms | 130,5 → 51,4 ms |
| [Orden inverso](reports/0.6.0-compare-reverse.json) | 136,7 → 44,2 ms | 128,4 → 41,3 ms |

El p95 bajó en los cuatro pares de muestras. Persisten picos. En la primera serie de Dársena 0.6 hubo un intervalo de 428 ms entre estados y un ping máximo de 275 ms. En la repetición instrumentada, el intervalo máximo de 0.6 fue de 67 ms y las pausas de proceso rondaron como máximo los 23 ms. No se pudo atribuir el primer pico a una causa concreta. Cada muestra dura ocho segundos por mapa y versión.

En la prueba aislada de colas sin sockets el p95 entre crear la orden y consumirla se redujo de 100 a 16,7 ms. La simulación recibió los 150 saltos y descartó 745 movimientos redundantes. El p99 y el máximo se mantuvieron en 100 ms por las pausas impuestas.

### Carga gráfica

El perfil elegido limita la resolución interna. Con menos de 45 FPS sostenidos se reduce por etapas hasta el 75 % por dimensión. Tras varios segundos por encima de 57 FPS recupera una etapa. El HUD conserva su tamaño y el zoom conserva detalle a mayor distancia. El radar se actualiza hasta 30 veces por segundo y el marcador abierto, hasta diez. Los controles y el apuntado se leen en cada cuadro.

| Grupo de diez a 720p, Equilibrado | Dársena 0.5 → 0.6 | Azotea 0.5 → 0.6 |
|---|---:|---:|
| FPS observados | 60 → 60 | 60 → 60 |
| Llamadas de dibujo p95 | 114 → 99 | 114 → 98 |
| Triángulos p95 | 86.756 → 87.746 | 85.162 → 85.452 |
| Envío de trabajo gráfico desde JavaScript p95 | 2,6 → 1,8 ms | 2,0 → 1,9 ms |

[Escena 0.5](capturas/p3/grupo-0.webp) · [Escena 0.6](capturas/p4/grupo-0.webp) · [Datos 0.5](reports/0.5.0-pressure.json) · [Datos 0.6](reports/0.6.0-pressure.json)

Se midieron 180 cuadros tras 30 de preparación, con nueve operadores en escena, cámara en movimiento y recursos incluidos en el HTML. La frecuencia se mantuvo en 60 FPS. Bajó el trabajo de preparación por cuadro y aumentó levemente la geometría. El tiempo de envío desde JavaScript excluye la espera de la GPU.

El [perfil gráfico](reports/perfiles.json) cubre 12 combinaciones con seis personajes, humo, 720p y 1080p en Integrado, Equilibrado y Alto. En esta PC con RTX 3060 Laptop las medias quedaron entre 59,95 y 61,34 FPS. La [prueba del marcador con intercambio](reports/0.6.0-capacity-render.json) utiliza una sola vista en Chrome y el resto de los puestos por WebSocket. En 5v5 ambos mapas dieron unos 60 FPS a 720p. La [repetición de una ronda](reports/corte.json) terminó con el mismo daño, objetivo y tanteo en Integrado y Alto.

### Comprobaciones de la candidata

El [ensayo de dos salas](reports/0.6.0-soak.json) cubrió 30 minutos simulados y dos minutos con 20 conexiones locales. Se recibieron 47.886 estados y se completaron seis reconexiones sin errores. Parte de este ensayo coincidió con otras pruebas. La [matriz de opciones](reports/matriz.json) cubre 40 combinaciones de formato, mapa, bots, baliza y compra.

La comparación, las capturas de carga y el ensayo de salas corresponden a la primera compilación de la candidata. Antes de cerrar el ZIP se corrigió la capacidad anunciada en el menú LAN, se reinició el contador del radar al entrar y se indicó al navegador que la textura de los paneles se lee varias veces al crearla. El protocolo y la simulación son los mismos. El [presupuesto final](reports/0.6.0-budget.json) mide 997.004 bytes de HTML, 369.608 con gzip y descargas en frío de 776 kB para Dársena y 585 kB para Azotea con texturas y baliza. El ZIP se probó extraído en Chrome y Edge.

Queda por verificar el rendimiento de la red de oficina entre distintas PCs, con el certificado interno, teclados físicos y una notebook con gráfica integrada. La voz se probó con pistas silenciosas locales.

Para repetir la comparación hay que conservar la [edición anterior](dist/Turno-Cero-LAN-0.5.0.zip) y extraerla en `.tmp/p4-reference`. Usá la copia propia verificada con SHA-256 `4c7a63395161ea504fa8ec758f20d4226d88762b5fab7f013b67b6dac72a1636`. Desde el repo compilado ejecutá `node test/compare.js` y luego `node test/compare.js --repeat`. Para los demás ensayos ejecutá por separado `npm run pressure`, `npm run capacity`, `npm run capacity:render`, `node test/views.js perfiles`, `node test/views.js corte`, `npm run budget` y `npm run soak`.

[Prueba de Chrome](reports/0.6.0-chrome.json) · [Prueba de Edge](reports/0.6.0-msedge.json) · [Marcador 5v5](capturas/lan-5v5.jpg) · [Historial](capturas/historial.jpg) · [Conexión de equipo](capturas/voz.jpg)

El [informe inicial](INVESTIGACION.md) compara motores y describe la 0.1. El HTML incluye los avisos de Three.js y Barlow. El ZIP conserva la licencia de ws. Escenarios, personajes y armas usan geometría original. Los efectos se prepararon con Sound. [Créditos de recursos locales](assets/CREDITOS.md).
