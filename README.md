# Turno Cero · 0.2

FPS táctico para partidas cortas de 1 contra 1, 2 contra 2 o 3 contra 3. Incluye dos escenarios originales, un fusil, controles configurables y bots opcionales. El cliente de escritorio funciona con WebGL 2 en Chrome o Edge. Solo el servidor necesita Node.js 22 o posterior.

![Pantalla de inicio](capturas/menu.jpg)

## Practicar en esta PC

Abrí [Turno-Cero.html](dist/Turno-Cero.html), seleccioná **Práctica**, elegí Dársena o Azotea y pulsá **Jugar ahora**. El HTML incluye los modelos, la fuente y el efecto de sonido. Funciona sin conexión. Si partís del código, generá el HTML y el ZIP con las instrucciones de compilación al pie.

## Armar una partida en la oficina

1. Extraé el [ZIP del anfitrión](dist/Turno-Cero-LAN.zip) completo en una PC con Node.js. El ZIP incluye la dependencia del servidor. Los invitados solo necesitan su navegador.
2. Ejecutá `Iniciar-LAN.cmd` y verificá la dirección de red que imprime. El programa elige la primera IPv4 externa a loopback. Para elegir otra, usá los comandos de configuración de abajo.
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

## Cómo se gana

Gana el primer equipo en sumar cuatro rondas. Hay tres segundos de preparación, 75 segundos de juego y una vida por ronda. Los aliados bloquean el disparo sin recibir daño. Gana quien elimina al rival o conserva más jugadores. En igualdad cuenta la vida restante. Un empate total se repite sin puntuar. Después de dos empates se juega un desempate de 25 segundos con una zona central. Acumulá tres segundos de control sin rivales en la zona para ganar. Si se acaba el tiempo y ambos equipos siguen vivos, tiene prioridad el mayor tiempo de control.

Tras tres rondas con ganador, los equipos cambian de lado y mantienen nombres y puntaje. Una baja vale 100 puntos, una asistencia con al menos 25 de daño vale 40 y la captura del centro vale 150. Estos puntos ordenan a los jugadores en el marcador. La victoria se define por rondas.

| Control inicial | Acción |
|---|---|
| WASD y mouse o flechas | Moverse y mirar |
| Clic izquierdo o F | Disparar |
| Clic derecho | Apuntar |
| Shift | Caminar |
| Ctrl izquierdo o C, espacio | Agacharse, saltar |
| R | Recargar |
| Tab | Ver equipos, bajas, asistencias, muertes, daño, objetivos, puntos y latencia |
| M | Alternar sonido, inicialmente apagado |
| Esc | Abrir menú. La práctica se pausa y la LAN sigue |

En **Controles** podés elegir perfil diestro o zurdo, asignar dos entradas por acción, invertir el eje vertical y calibrar sensibilidad, apuntado, mira y campo visual. Las preferencias se guardan en el navegador si permite almacenamiento local.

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

## Mediciones locales

El servidor simula 60 pasos y publica 20 estados por segundo. El cliente predice su movimiento y suaviza el del resto. Los [resultados de Chrome](reports/0.2.0-chrome.json) incluyen la práctica en ambos mapas a 960 × 600 y el marcador para seis jugadores a 1280 × 720. Las mediciones de red usan clientes WebSocket locales, sin renderizado.

| Muestra con seis jugadores | [Prototipo 0.1](reports/0.1.0-sockets.json) | [Versión 0.2](reports/0.2.0-sockets.json) |
|---|---:|---:|
| HTML comprimido | 211 kB | 221 kB |
| Bajada por jugador, Dársena | 25,8 kB/s | 38,1 kB/s |
| Bajada por jugador, Azotea | 25,9 kB/s | 38,3 kB/s |

La 0.2 transmite más datos por jugador. Los mensajes y el envío de controles cambiaron entre versiones. Para dimensionar una sala de seis, la muestra de la 0.2 dio unos 1,84 Mbit/s de salida del servidor en datos de aplicación. La latencia entre máquinas y el rendimiento de cada GPU se deben medir en la oficina.

La [prueba de dos salas](reports/0.2.0-soak.json) combina 30 minutos de juego acelerado con una segunda prueba de 120 segundos reales usando doce conexiones locales. El [informe inicial](INVESTIGACION.md) compara motores y documenta el prototipo 0.1.

El HTML incluye los avisos de [Three.js](https://github.com/mrdoob/three.js) y Barlow. El paquete conserva la licencia de [ws](https://github.com/websockets/ws). Los escenarios, personajes y el arma son geometría original. El disparo usa un recorte de Sound. [Créditos de recursos locales](assets/CREDITOS.md).
