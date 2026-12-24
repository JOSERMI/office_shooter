# Turno Cero

FPS táctico 3 contra 3 para una partida corta en una red local. Recomendación técnica, comparación de motores y resultados en el [informe de investigación](INVESTIGACION.md).

![Menú de Turno Cero](capturas/menu.jpg)

## Jugar sin instalar paquetes

- **Práctica**. Abrí [Turno-Cero.html](dist/Turno-Cero.html) con Chrome o Edge de escritorio, seleccioná un mapa y pulsá **Jugar ahora**. El HTML es autónomo y también funciona desconectado.
- **Oficina**. Extraé [Turno-Cero-LAN.zip](dist/Turno-Cero-LAN.zip) en la PC anfitriona con Node.js 22 o 24. En Windows ejecutá `Iniciar-LAN.cmd`. También sirve `node server.js --lan` en la carpeta extraída. El ZIP incluye la dependencia del servidor.
- El anfitrión y los compañeros abren en el navegador la **misma URL del mapa** impresa en la terminal. Elegí la IP de la interfaz de la oficina. Usá `/?lan=0` para Dársena o `/?lan=1` para Azotea. Ingresá un alias y pulsá **Unirme a la partida**. El enlace a la raíz permite elegir entre red y práctica.
- Usá una LAN privada de confianza con permiso. El modo LAN escucha en todas las interfaces IPv4 en TCP 8787 y utiliza HTTP y WebSocket sin cifrar. No hay autenticación. Cualquiera que llegue al puerto puede unirse. Evitá publicar el puerto en Internet. Si los equipos están aislados por la red de la oficina, consultá a TI. Detené el host con Ctrl+C.

## Partida

Una sala por mapa, hasta seis personas. Las plazas libres se completan con bots. La segunda persona reinicia el encuentro para arrancar juntos. Quienes entran después toman la plaza y la vida de un bot. Si ya fue eliminado, observan hasta la siguiente ronda. Al salir una persona vuelve un bot. La sala se descarta al quedar vacía.

Cada ronda tiene 3 segundos de preparación y 75 de juego. Hay una vida por ronda. Gana el equipo que elimina al adversario o conserva más jugadores al terminar el tiempo. El empate no suma. Gana la partida el primero en llegar a 4. Los aliados tienen una marca sobre el casco y se ven en el radar. Los disparos de equipo se bloquean sin hacer daño.

| Control | Acción |
|---|---|
| WASD y mouse | Movimiento y cámara |
| Clic izquierdo o F | Disparo automático |
| Clic derecho o Shift | Apuntar o caminar con precisión |
| R | Recargar |
| Tab | Ver bajas, muertes y bots |
| M | Alternar efecto de disparo, apagado al entrar |
| Esc | Abrir el menú. La práctica se pausa y la LAN sigue |

Si el navegador bloquea la captura del mouse, hacé clic en el juego o usá las flechas y F. El indicador bajo el radar muestra FPS y, en LAN, la última medición de ida y vuelta al servidor.

## Desde el código

Con Node 22 o 24, desde esta carpeta, ejecutá `npm ci` y después `npm run build`. El proyecto incluye las fuentes y el efecto de sonido. Una vez instalado, el juego funciona sin descargar recursos externos.

| Comando | Función |
|---|---|
| `npm start` | Servir el HTML y WebSocket en [loopback](http://127.0.0.1:8787), solo en esta PC |
| `npm run lan` | Servir en la red. La variable PORT permite cambiar el puerto |
| `npm test` | Pruebas de mapas, combate, rondas y servidor |
| `npm run smoke` | Prueba en Chrome instalado con Playwright. CHROME_PATH admite otra ruta. Guarda capturas en .tmp o en CAPTURES |
| `npm run bench` | Seis clientes WebSocket por mapa en loopback, ocho segundos medidos por mapa |
| `./scripts/pack.ps1` | Crear el ZIP en PowerShell después de compilar |
| `utilero verificar` | Comparar manifest, lock y archivos locales con el CLI de Dicsys |

El cliente usa [Three.js](https://github.com/mrdoob/three.js) y el servidor [ws](https://github.com/websockets/ws). La página incluye el aviso de Three.js y la licencia OFL de Barlow. El ZIP conserva la licencia de ws. Recursos locales en [créditos](assets/CREDITOS.md). Los escenarios, personajes y el arma son geometría propia. El efecto es un recorte de Sound.

[Vista de Dársena](capturas/juego-darsena.jpg) · [Vista de Azotea](capturas/juego-azotea.jpg)
