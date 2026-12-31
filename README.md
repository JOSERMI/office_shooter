# Cero Tickets · 0.12.0

FPS táctico de oficina para partidas de 1 contra 1 hasta 5 contra 5 en Dársena y Azotea. Cada jugador necesita Chrome o Edge de escritorio con WebGL 2. Solo la PC que aloja la partida necesita Node.js 22 o posterior.

Dársena mide 41,6 × 46,8 m y Azotea, 44,2 × 39 m. Podés cruzar por ambos laterales, detrás de los edificios. Los contenedores de Dársena y los equipos de ventilación de Azotea cubren las salidas. Los puntos de aparición, el radar, la navegación de bots y el reparto de objetos usan los nuevos límites. Al actualizar el servidor, volvé a abrir el juego en todas las PC de la sala para que usen los mismos mapas.

[Escuchar la jugada](capturas/p10/locutor.mp3) · [Ver los controles](capturas/p11/controles.png) · [Ver el impacto](capturas/p8/impacto.jpg) · [Ver la caída](capturas/p8/caida.jpg) · [Descargar la candidata P20](dist/Cero-Tickets-LAN.zip)

![Tano hizo puré a Delta en Dársena](capturas/p10/baja.jpg)

## Inicio y resultado de partida · P23

Al empezar cada partida, la [presentación de los equipos](capturas/p23/equipos.jpg) dura 2,6 segundos. La barra sigue el tiempo de preparación y muestra el mapa, los alias y los retratos de ambos equipos. En [práctica](capturas/p23/practica.jpg) los bots usan conjuntos distintos. En LAN se respetan los atuendos elegidos en la sala.

La [cuenta de cine](capturas/p23/cuenta.jpg) ocupa los últimos tres segundos antes del combate. En pantalla ves el arma que te tocó. **GO!** aparece cuando el servidor habilita el movimiento. La presentación se salta en la galería de tiro, en las rondas posteriores y al entrar con el combate en marcha.

El [anuncio de victoria](assets/audio/locutor/victory.mp3) usa la voz argentina original de Sound y funciona sin conexión. Respeta el silencio y el volumen del locutor. Si se está narrando la última racha, espera a que termine. Las derrotas y los empates solo muestran el resultado visual.

## Rondas y Deathmatch por equipos · P20

Elegí el modo en [Práctica](capturas/p20/modo.jpg) o en la sala de espera de la LAN. **Deathmatch** es la opción inicial. En **Rondas** gana quien llegue a cuatro rondas de eliminación o baliza.

En **Deathmatch**, elegí **1, 3, 5, 7, 9 o 10 minutos**. El reloj de juego empieza al terminar la preparación. Hay una sola ronda y gana el equipo con más bajas. Si quedan iguales, se declara empate. Las bajas cuentan aunque el jugador se vaya.

- Al morir, el cuerpo permanece en el suelo 3,5 segundos. En Deathmatch volvés a los cuatro segundos con vida completa y otra arma sorteada. Se conservan las estadísticas. El servidor sortea puntos alejados de los jugadores vivos y prioriza los que tienen cobertura.
- La baliza se desactiva en Deathmatch. Los consumibles se reparten una sola vez. Un jugador que entra con la partida en curso puede reemplazar a un bot sin quedarse con sus puntos.
- Al terminar aparece [Victoria](capturas/p23/victoria.jpg), [Derrota](capturas/p23/derrota.jpg) o Empate. Esperá tres segundos o hacé clic para abrir las [estadísticas de ambos equipos](capturas/p20/stats-lan.jpg). **Volver a jugar** reinicia la práctica. En LAN te devuelve a la sala de espera.

### Pruebas de P20

La [medición local de Deathmatch 5v5](reports/0.12.0-p20-join-chrome.json) en Chrome usó un navegador a 1280 × 720 con perfil Automático y nueve clientes WebSocket. Ambos mapas promediaron 60 FPS durante 1.520 cuadros de juego normal. El máximo fue de 19,2 ms en Dársena y 19,6 ms en Azotea. Al entrar a Dársena hubo un cuadro de 116,1 ms. La separación máxima entre estados fue de 67,5 ms. La pausa artificial de 244 ms figura por separado. En la [prueba de práctica del ZIP](reports/0.12.0-p20-chrome.json) el cuadro más largo en Azotea fue de 49,9 ms. La LAN física requiere una prueba con equipos distintos.

Tras compilar con `npm run build`, ejecutá `node test/deathmatch-browser.js` para revisar la [caída](capturas/p20/suelo.jpg) y el resultado en práctica. Usá `node test/deathmatch-room-browser.js` para acelerar una partida de cinco minutos con bots y probar la vuelta a la sala y una segunda partida. Para medir el juego en tiempo real ejecutá `node test/join.js --p20 --check`.

## Consumibles por equipo · P19

![Lata, sándwich y pastilla reunidos en Dársena para mostrar los modelos](capturas/p19/darsena.jpg)

En Dársena y [Azotea](capturas/p19/azotea.jpg), cada equipo recibe tres objetos por ronda. Se sortean por carril y aparecen en posiciones equivalentes de cada lado. Solo ves los de tu equipo. **Pasá por encima para recogerlos** en práctica y LAN. La tecla G sigue reservada para las armas.

| Radar | Objeto | Efecto |
| --- | --- | --- |
| Cruz verde | 1 Coca-Cola | Hasta 20 de vida |
| Cruz verde | 1 sándwich | Hasta 20 de vida |
| Rayo azul | 1 pastilla | +10 % de velocidad y +15 % de daño durante 20 segundos |

Con 100 de vida la comida y la bebida quedan disponibles para otro compañero. Si llegan dos jugadores a la vez, el servidor elige al más cercano que pueda usar el objeto. Los bots también pueden recogerlos. La potencia no se acumula y termina al morir o cerrar la ronda. La curación efectiva y los segundos restantes aparecen sobre tu vida. La galería de tiro mantiene sus condiciones de prueba.

Para verificarlo, ejecutá `npm run build`, `node test/pickup-browser.js` y `node test/join.js --p19 --check`. La primera prueba de navegador prepara una vista de los tres modelos juntos y verifica la recogida en práctica. La segunda conecta diez clientes locales.

En [Chrome 5v5](reports/0.12.0-p19-join-chrome.json), con un navegador a 1280 × 720 en Automático y nueve clientes WebSocket en la misma PC, ambos mapas promediaron 60 FPS. El cuadro normal más largo fue de 22,8 ms en Dársena y 21,4 ms en Azotea. La separación máxima entre estados fue de 63 y 78,1 ms respectivamente. El bloqueo artificial de 244 ms se registra aparte de los cuadros normales. La [prueba funcional del ZIP](reports/0.12.0-p19-chrome.json) se ejecutó junto con la suite de pruebas y registró un cuadro de 66,6 ms en práctica en Azotea. Para medir la experiencia en la oficina hay que repetir la prueba con diez PC.

## Nombres del locutor en LAN

Para preparar el [ZIP de prueba con nombres automáticos](dist/Cero-Tickets-LAN-preview.zip), ejecutá `npm run build` y `./scripts/pack.ps1 -Preview` en PowerShell. El anfitrión puede usar `npm start`, `npm run lan` o el lanzador del paquete actualizado. Sound necesita Internet, el comando `codex` y la cuenta que tiene guardado el locutor original. La LAN funciona sin esos requisitos. El proceso de la partida se conecta directamente al complemento y no necesita que el probador esté abierto.

- El cupo por servidor es de 20 alias nuevos por día UTC. Cambiá `TC_NOMBRES` entre 0 y 100 en el entorno o en `host.json` del lanzador. Con 0 solo se reproducen grabaciones disponibles. Las solicitudes usan la cuota de Sound. Cada nombre se pide en una toma de 30 segundos con repeticiones y se recorta una sola lectura para jugar.
- Al entrar se usa el nombre que confirmó el servidor. Se unifican mayúsculas y separadores de palabras. Los nombres y dígitos que ya se pueden armar con las grabaciones incluidas se resuelven en el navegador.
- Conservá la carpeta privada `.locutor/` del anfitrión entre actualizaciones. Los clips y comprobantes se guardan allí, y las tomas originales en `.tmp/sound-studio/`. Quedan fuera de Git y del ZIP. Solo se publica el clip de una plaza activa o reservada. Las grabaciones generadas pueden variar en pronunciación. Una solicitud de resultado incierto queda registrada para evitar otra generación automática.
- Para probar la integración, ejecutá `node test/alias-browser.js` tras compilar. Usa dos jugadores y un proveedor simulado, sin gastar cuota de Sound.

## Probador de voces

Abrí [Voces.html](dist/Voces.html) con doble clic o visitá `/Voces.html` en el servidor compilado. La pestaña **Navegador** usa la síntesis del navegador para leer todo el texto. Podés escuchar la [muestra del locutor](assets/audio/locutor/demo.mp3) sin conexión en **Generar con Sound**. Las dos pruebas son independientes de la partida.

1. Elegí **Este equipo** para probar las voces locales. La opción **En línea** pide confirmación antes de enviar la frase al motor remoto.
2. Escribí una frase, elegí el idioma y la voz, y ajustá velocidad, tono y volumen. En **Más opciones** podés repetir la frase, cambiar las pausas o indicar un idioma de lectura.
3. Cambiá entre **A** y **B** para editar dos configuraciones. **Comparar A y B** lee el mismo texto con ambas. Los cambios duran hasta que cierres o recargues la página.

La sección **Compatibilidad** indica qué detectó el navegador. La lista de voces depende del equipo. Consultá [compatibilidad por versión](https://caniuse.com/speech-synthesis) y [parámetros de síntesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisUtterance).

### Generar con la voz del juego

Para producir audios nuevos en tu PC necesitás Internet, el comando `codex` con sesión iniciada y el complemento Sound con acceso a tu biblioteca. En la carpeta del repositorio, ejecutá `npm run build` y después `npm run voces`. Abrí el [generador local](http://127.0.0.1:8792/Voces.html#sound). El servicio escucha solo en `127.0.0.1`. Podés cambiar el puerto con `VOCES_PORT`. El servidor de la partida y el HTML abierto con doble clic permiten escuchar la muestra. La biblioteca privada queda en el servicio local.

En **Comparar locutores**, pulsá [Original](assets/audio/locutor/demo.mp3), [Seco](assets/audio/locutor/seco.mp3) o [Fútbol](assets/audio/locutor/futbol.mp3). Los tres leen la misma jugada de Rogelio y Fentanilo. Las muestras están incluidas en el HTML. Si la voz está en tu biblioteca, el botón también la selecciona para la próxima toma. Las pruebas no cambian el locutor original que usa la LAN.

1. Elegí una voz en tu biblioteca. Escribí la frase con los nombres completos. Elegí la interpretación y la duración estimada o manual, de 2 a 60 segundos. Podés agregar indicaciones de actuación.
2. Pulsá **Generar locución** y dejá la página abierta. Sound recibe el texto y las indicaciones, y puede consumir cuota. Cada toma se genera completa con la misma voz.
3. En **Historial**, cada toma muestra la voz y la interpretación elegidas. Al seleccionarla podés leer el guion, la descripción de la voz, la dirección y los segundos solicitados, con su modo automático o manual. **Usar ajustes** copia esa configuración al editor y conserva tu guion actual. En modo automático se vuelve a estimar su duración.
4. **Usar guion** carga el texto de la toma elegida. **Ajustes** descarga una copia de la ficha en JSON. Podés descargar el WAV y, si FFmpeg estaba disponible al generar, el MP3. Escuchar una toma o reutilizar sus campos no gasta cuota.

### Historial del servidor local

El servicio de `npm run voces` escucha en esta PC, separado del servidor de partidas. Al volver a abrir el [generador](http://127.0.0.1:8792/Voces.html#sound) se carga el historial del servidor. Para ver cambios de otra pestaña usá **Actualizar biblioteca**. Los audios se pueden reproducir y descargar aun sin conexión a Sound. Para generar o seleccionar una voz guardada hace falta que la biblioteca de Sound esté disponible.

El audio y la ficha de cada toma nueva quedan en `.voces/`, junto a la carpeta `scripts/`. El historial persiste al cerrar el navegador y al reiniciar el servidor. Después de reiniciar la PC, ejecutá `npm run voces` desde la misma carpeta. Para guardar una copia o cambiar de instalación, conservá completa la carpeta privada `.voces/`, incluidos los archivos de continuación. Queda fuera de Git, el ZIP y la LAN. Cualquier persona con acceso a la sesión local puede consultar las tomas. No compartas esa carpeta.

Al actualizar se copian los audios anteriores de `.tmp/sound-studio/`. Si seguís con una pestaña de la versión previa, recargala en la misma dirección antes de cerrarla para importar los ajustes que aún estén en esa sesión. Los audios sin información previa figuran como **Audio anterior**. Los ajustes que nunca se guardaron no se reconstruyen.

**Crear voz** permite describir una voz ficticia y escribir un guion de muestra. Al marcar la autorización y pulsar **Crear y guardar**, Sound guarda una voz nueva en tu biblioteca privada. Esta página no permite borrarla.

## Locutor argentino y nombres de jugadores

Abrí **Controles → Locutor**, escribí tu alias y el de un rival de prueba, elegí una de las 50 expresiones y pulsá **Probar voz**. La prueba activa el sonido del juego. En partida, usá **M** para silenciar o reactivar el audio. El volumen inicial del locutor es del 75 %. Llevá el control a cero para silenciar solo su voz.

- **Nombrar jugadores** viene activado. Probá «Tano» y «Nico» con «le picó el boleto a». El rival solo sirve para la prueba. Tu nombre queda guardado en el navegador para la próxima práctica y se ofrece al entrar en LAN, donde podés cambiarlo.
- La lista incluye **75 nombres y apodos** grabados con el locutor, entre ellos los diez bots. Las bajas comunes nombran a quien dispara y a quien cae. La primera baja, las rachas y los cierres de equipo destacan al autor. En un duelo se nombran ambos. Al desmarcar la opción se mantienen los avisos y los alias quedan en pantalla.
- Al entrar en la LAN, el servidor busca el alias en su caché. Si falta y la casilla **Locutor argentino** está marcada, envía el alias al complemento Sound del anfitrión y guarda la grabación para las próximas partidas. Desmarcala antes de entrar para evitar una generación nueva. El control **Nombrar jugadores** decide qué escuchás en tu PC.
- Podés jugar mientras se prepara el audio. **Escuchar mi alias** permite comprobarlo en la sala. Cuando está listo, todos los clientes de esa sala reciben el mismo clip para bajas y rachas. Durante la espera, en práctica o sin Sound, se usa la voz local española, el deletreo grabado o un aviso genérico.
- **Bajas y rachas** distingue tus jugadas, las de tus compañeros y las del rival. **Solo destacados** anuncia la primera baja de la ronda, las rachas de dos a cinco y la eliminación de un equipo.
- El locutor deja terminar la frase actual y prioriza la jugada más importante cuando coinciden varias bajas. Las bajas de antes de una reconexión quedan fuera de la locución.
- **Subtítulos de avisos** muestra la frase que está sonando. La música baja durante la locución y las grabaciones bajan cuando alguien habla por el canal del equipo. La voz del sistema toma el volumen al iniciar cada nombre.
- Los clips originales generados con Sound se reproducen en el navegador. El modo de avisos y el volumen se guardan en ese navegador.


## Sonido y avisos de combate

**Música opcional de partida.** En la PC anfitriona poné tus MP3 locales en `assets/audio/musica/ut/` y reiniciá el servidor. Usá nombres como `02-pista.mp3`, con dos cifras del 02 al 99, letras minúsculas sin tildes, números y guiones. La pista 01 queda excluida. Para jugar por doble clic en `dist/Cero-Tickets.html`, ejecutá `npm run build` tras cambiar los archivos.

El servidor recorre la lista en orden aleatorio. Todos sus jugadores oyen el mismo tema, que se repite hasta el final de la partida y cambia en la siguiente. No se reinicia al pasar de ronda, morir o abrir la pausa. La práctica tiene su propia rotación. Los MP3 se leen a demanda y quedan fuera de Git y del ZIP. Sin biblioteca o si falla una pista, sigue disponible la música original del juego.

El sonido está activo por defecto y empieza con el primer clic o tecla: los navegadores no dejan sonar nada antes. La pista del menú se carga por adelantado para arrancar en ese mismo momento, y al volver de una partida sigue donde había quedado. Para silenciarlo o reactivarlo usá el botón de la portada o **M** en partida. El navegador recuerda tu elección. La música de portada vuelve en la sala y al mostrar el resultado. En partida baja durante el combate y cede espacio a los disparos cercanos. Cada arma tiene un sonido propio. Al recibir un impacto se oye una de cuatro reacciones breves. Al acertar se oye una respuesta más suave. En **Controles** podés bajar a cero la música o los gritos y conservar los pasos, las armas y la radio.

El borde rojo se desvanece hacia la mira y se renueva con cada impacto. Al morir, la cámara baja desde tu altura y gira al tocar el piso. Después de la caída seguís en gris a un compañero vivo hasta reaparecer. Para quitar el giro, llevá **Balanceo y sacudidas** a cero.

A la derecha aparecen las tres bajas más recientes durante cinco segundos, con alias, color de equipo, arma y tiros a la cabeza. La primera baja de cada ronda, una racha de dos a cinco y la eliminación del equipo rival tienen avisos especiales. Por ejemplo, **Tano liquidó a Mora**. El servidor cuenta una racha si pasan hasta diez segundos entre bajas del mismo jugador. Se reinicia al cambiar de ronda. Los avisos se inspiran en las [reglas de bajas múltiples de League of Legends](https://wiki.leagueoflegends.com/en-us/Kill) y no cambian los puntos.

La prueba `node test/combat.js` reproduce esos eventos en una partida local 5v5 con bots. Usa un servidor de prueba con el reloj de la simulación controlado y verifica el audio en el navegador.


## Practicar en esta PC

Abrí [Cero-Tickets.html](dist/Cero-Tickets.html), elegí **Práctica**, mapa y **Jugar ahora**. En **Controles** podés ajustar la dificultad de los cinco bots y activar la baliza. **Mantené juntos los archivos de la carpeta `dist`** para que funcione sin conexión. Si copiás únicamente el HTML, faltarán el motor, los estilos y el juego. En modo local, el archivo offline de la misma carpeta contiene los modelos comprimidos del operador y las armas. Las texturas detalladas de los mapas y el modelo de baliza se cargan desde el servidor cuando jugás por HTTP o HTTPS. La práctica usa geometría y materiales locales de reemplazo si faltan esos recursos.

En la [galería de tiro](capturas/galeria.jpg) elegí dos armas y alterná las series con las dos teclas físicas a la derecha de P. Enter repite la serie. El [vestuario](capturas/p18/topo.jpg) permite ver cada facción, elegir uniforme, guantes y acabado. El equipo puede imponer una apariencia estándar. Ninguna variante cambia la zona de impacto.

## Vestuario y sala · P18

En **Vestuario** elegí un retrato, ajustá el uniforme, los guantes y el acabado y pulsá **Guardar vestuario**. La selección se guarda en este navegador para la próxima partida. Usá **Girar** para ver la espalda y **Acercar** para inspeccionar la cara. Podés comparar las cinco armas por daño base, alcance y capacidad del cargador. La facción, el arma de muestra y la animación solo afectan la vista previa.

En **Animación**, probá **Caminar**, **Correr**, **Paso lateral**, **Agacharse** y **Recargar**. Con **Girar** podés seguir el agarre y el movimiento de la capa desde otro ángulo. **Posar**, **Acercar** y **Probar capa** terminan la demostración. [Ver las cinco animaciones](capturas/p18/animaciones.mp4).

La vista de cuerpo entero permite revisar [el agarre y las botas de perfil](capturas/p18/perfil.jpg). En P18 se modelan las falanges de los guantes, la unión del torso con la pelvis, el volumen de las piernas, los bolsillos y las rodilleras. Probá la caminata y después agachate para ver cómo se dobla la tela y se apoya el pie. En [primera persona](capturas/p18/guantes.jpg) las manos siguen el movimiento de cada arma. El modelo lejano agrupa las piernas en una sola malla y conserva la articulación de los tobillos.

En partida, el torso acompaña los giros y las frenadas. El modelo con esqueleto combina el paso frontal y lateral en diagonal y suaviza la transición de caminata a carrera. A corta distancia se ven los [rasgos de la cara](capturas/p18/rostro.jpg), el parpadeo en los ojos descubiertos, los mechones de pelo y las mangas que se doblan con el codo. A distancia se simplifican las mallas de la cabeza y la ropa.

Entrás a la LAN con tu conjunto guardado. En la sala de espera, un clic en un retrato aplica una combinación completa. **Personalizar** abre los mismos ajustes y **Mi conjunto** recupera lo que guardaste. Con **Uniformes estándar obligatorios**, todos usan la misma apariencia. Los cambios de ropa son cosméticos.

Los 14 retratos incluyen Chaqueta, Faena, Táctico, Argentina, Belgrano, Sin remera, El Oso, Doctor Doom, Sistemas, Gerencia, Jesús, Zombi, Fentanilo y El Topo. Las camisetas toman los colores de [Argentina](https://www.adidas.com.ar/camiseta-titular-seleccion-argentina-26-messi/KA8118.html) y [Belgrano de Córdoba](https://belgrano.com.ar/2025/08/20/umbrocab2025/) y prescinden de escudos y patrocinadores. [Doctor Doom](capturas/p18/doom.jpg) lleva una máscara de metal, capucha verde y broches con cadena según la imagen aportada. [Gerencia](capturas/p18/gerencia.jpg) usa corsé bordó y gargantilla. [El Topo](capturas/p18/topo.jpg) es un lobo disfrazado de cordero.

El vestuario y la sala conservan los 14 íconos de P17. Trece salen de la ilustración de P14. El ícono de Doctor Doom usa el PNG aportado, encuadrado en el selector. Las caras de los catorce modelos tienen mallas y texturas propias tanto en el perfil ligero como en el modelo animado. El pelo, las capuchas y los cuellos tienen volumen. Las prendas de [Argentina](capturas/p18/argentina.jpg), Belgrano, Sistemas, Jesús, Doctor Doom, El Topo, Zombi y Fentanilo usan un atlas de tejidos que se carga por separado de las caras y los íconos. Mantené los archivos de `dist` juntos para jugar desde disco.

Elegí Doctor Doom, Jesús o El Topo y pulsá **Probar capa** para ver la prenda de espalda con viento. **Parar viento** vuelve al movimiento en reposo. Durante la partida la tela reacciona al movimiento y a los giros. Cada navegador calcula los pliegues y conserva el emblema del equipo sobre la tela. Al acercarte a una pared, una esquina o el límite del mapa, la tela se pliega y se vuelve a extender cuando te alejás. La parte de la capa que queda por encima de una caja baja puede pasar sobre ella. Se usan los sólidos de Dársena y Azotea con margen para las terminaciones. Los adornos sueltos del mapa no tienen colisión individual.

![La misma pose de Doctor Doom en espacio abierto y junto al contenedor en Dársena](capturas/p18/capas.jpg)

Después de compilar, ejecutá `node test/cape-browser.js` para reproducir esta comparación en Chrome. El ensayo mantiene la misma pose y el mismo viento en ambas posiciones. La prueba geométrica de `npm test` verifica las tres capas con los dos modelos y ambos mapas.

La prueba en [Chrome](reports/0.12.0-p18-sala-chrome.json) y [Edge](reports/0.12.0-p18-sala-msedge.json) usa dos jugadores de navegador y ocho conexiones WebSocket simuladas para intercambiar puestos e iniciar una partida 5v5. El [ensayo del ZIP en Chrome](reports/0.12.0-p18-chrome.json) cubre práctica, marcador y reconexión. Todos los ensayos corrieron en una sola PC.

### Rendimiento de los personajes en P18

La [escena 5v5](capturas/p18/5v5.jpg) muestra nueve personajes animados con tres capas. Alternamos dos pasadas de cada versión en Chrome a 1280 × 720, perfil Equilibrado fijo, con una RTX 3060 Laptop. El [ensayo de render](reports/0.12.0-p18-comparacion.json) carga el código y los seis archivos GLB de cada versión. El p95 es el tiempo que tardó como máximo el 95 % de los cuadros.

| Mapa | FPS P17 → P18 | Tiempo p95 P18 | Triángulos P17 → P18 | Llamadas de dibujo P17 → P18 |
| --- | ---: | ---: | ---: | ---: |
| Dársena | 60 → 60 | 16,8 ms | 180.082 → 180.474 | 121 → 103 |
| Azotea | 60 → 60 | 16,8 ms | 173.972 → 174.364 | 117 → 99 |

En esa escena el cuadro más largo de P18 tardó 16,9 ms. El tiempo p95 de preparación y envío de dibujo en CPU pasó de 5,35 a 6,25 ms en Dársena y de 5,50 a 5,90 ms en Azotea. Para repetir la comparación compilá con `npm run build` y ejecutá `node test/character-bench.js --p18 --pair` con el commit `4212d1c` disponible. Los informes originales identifican P17 como `ab8180b`. Ambas referencias tienen el mismo código de juego y los mismos GLB. El ensayo verifica también los íconos de P17.

El siguiente ensayo usa el perfil Automático con un objetivo de 60 FPS, una sala 5v5 con nueve clientes WebSocket, un navegador y un servidor en otro proceso. Las muestras de juego excluyen la entrada y la pausa artificial de 244 ms que la prueba introduce al final para verificar la red.

| Navegador y mapa | Peor cuadro al entrar | Cuadro p95 en juego | Peor cuadro en juego | FPS en juego |
| --- | ---: | ---: | ---: | ---: |
| [Chrome](reports/0.12.0-p18-join-chrome.json) · Dársena | 65,1 ms | 17,4 ms | 22,5 ms | 60 |
| Chrome · Azotea | 23,7 ms | 17,9 ms | 31 ms | 59,9 |
| [Edge](reports/0.12.0-p18-join-reverse-msedge.json) · Azotea | 64 ms | 17,7 ms | 29,3 ms | 60 |
| Edge · Dársena | 26,2 ms | 17 ms | 21 ms | 60 |

En 3022 cuadros de juego normal, ninguno superó los 33,5 ms. Esta vez el peor cuadro de entrada tardó 65,1 ms. En la medición anterior de P17 había tardado 34,5 ms. Las pruebas con tráfico se hicieron en sesiones distintas.

Dos ensayos de red de Edge en Azotea excedieron el umbral de 150 ms entre estados. En la [primera pasada](reports/0.12.0-p18-pausa-msedge.json) el intervalo llegó a 241,6 ms y en la [repetición](reports/0.12.0-p18-join-reverse-msedge.json) a 188 ms. En el servidor, esos envíos estuvieron separados por 241,34 y 185,81 ms y se solaparon con pausas del proceso. Los FPS del navegador, los intervalos de envío y el ping se miden por separado.

Repetimos el mismo ensayo en Edge con los dos paquetes extraídos y sin otra prueba en paralelo. Ambos mantuvieron 60 FPS. La separación máxima entre estados fue de 64,7 ms en el [ZIP de P17](reports/0.12.0-p18-control-p17.json) y de 66,7 ms en el [ZIP de P18](reports/0.12.0-p18-control-zip.json). El peor cuadro normal de este último tardó 18,2 ms y la entrada llegó a 18,7 ms. Las copias del servidor coinciden byte a byte. Estas mediciones no descartan pausas ocasionales del anfitrión.

Tras cargar el mapa, los perfiles con sombras dinámicas ensayan una vista de la salida con los conjuntos elegidos por los compañeros. Solo se copian los datos de vestuario al ensayo local. La simulación de la partida y el registro de impactos se mantienen independientes. El cálculo del apoyo de los pies de los seis ciclos GLB se hace al exportar los modelos. En 480 muestras el desvío máximo fue de unos 6 mm.

Para repetir la prueba de red usá `node test/join.js --p18 --check` en Chrome y, en PowerShell, `$env:BROWSER='msedge'` seguido de `node test/join.js --p18 --check --reverse`. El entorno de prueba llegó a 60 Hz. Para evaluar 90 o 120 FPS o diez equipos físicos hay que repetir la medición en la red de la oficina.

### Mediciones anteriores de P17

En la [comparación con P16](reports/0.12.0-p17-comparacion.json) alternamos las versiones en Chrome con una RTX 3060 Laptop a 1280 × 720, perfil Equilibrado fijo. En cada mapa se ven [nueve jugadores animados](capturas/p17/5v5.jpg), tres de cerca y seis con menos geometría. Tres llevan capa. Se midieron dos tandas de 150 cuadros por versión y mapa tras 48 cuadros de calentamiento. Esta prueba aísla el dibujo de la escena del tráfico de red.

| Mapa | FPS P16 → P17 | Tiempo por cuadro p95 de P17 | Triángulos P16 → P17 | Llamadas de dibujo P16 → P17 |
| --- | ---: | ---: | ---: | ---: |
| Dársena | 60 → 60 | 16,8 ms | 226.780 → 180.082 | 120 → 121 |
| Azotea | 60 → 60 | 16,8 ms | 220.670 → 173.972 | 116 → 117 |

El cuadro más largo de P17 en esta escena tardó 17,1 ms. El refresco observado fue de 60 Hz. Para evaluar objetivos mayores o equipos con gráficos integrados hay que medirlos en sus propias pantallas.

También probamos una partida 5v5 con un navegador y nueve clientes WebSocket en movimiento en la misma PC. Cada uno usó un conjunto distinto. [Antes de preparar los atuendos en la sala](reports/0.12.0-p17-join-antes.json), el cuadro más largo al ingresar tardaba 130 ms en Dársena y 149,7 ms en Azotea. Ahora la sala prepara una variante por cuadro y cancela las que ya no hacen falta.

| Prueba en Automático a 60 FPS | Peor cuadro al entrar | Peor cuadro de juego | FPS en juego |
| --- | ---: | ---: | ---: |
| [Chrome](reports/0.12.0-p17-join-chrome.json) · Dársena | 33,8 ms | 18,3 ms | 60 |
| Chrome · Azotea | 25,7 ms | 18,2 ms | 60 |
| [Edge](reports/0.12.0-p17-join-reverse-msedge.json) · Azotea | 34,5 ms | 18,6 ms | 60 |
| Edge · Dársena | 26,4 ms | 18 ms | 60 |

Se midieron 3.030 cuadros de juego normal entre las cuatro muestras. La prueba de red agrega después una pausa artificial de 244 ms y la registra aparte en `blockedFrame`. El ensayo local no mide el rendimiento de diez PC de la oficina.

Para repetir las mediciones, compilá con `npm run build` y ejecutá `node test/character-bench.js --pair` con el historial de Git de P16 disponible. Para medir la partida ejecutá `node test/join.js --p17 --check` y después, en PowerShell, `$env:BROWSER='msedge'` y `node test/join.js --p17 --check --reverse`. Usá `node test/motion-browser.js` para verificar los movimientos de Vestuario.

## Armar una partida en la oficina

Para jugar con **P20** usá el servidor del ZIP de prueba y recargá las pestañas desde ese mismo servidor. El protocolo exige que todos tengan la misma versión.

1. Extraé el [ZIP del anfitrión](dist/Cero-Tickets-LAN.zip) completo en una PC con Node.js. El ZIP incluye la dependencia del servidor. Los invitados solo necesitan su navegador.
2. Ejecutá `Iniciar-LAN.cmd` y verificá la dirección de red que imprime. Si hay varias redes, copiá `host.example.json` a `host.json` y guardá la IPv4 de la oficina en `BIND`. El lanzador lee ese archivo y verifica los hashes al iniciar. También podés ejecutar `node diagnose.js --check` en la carpeta extraída.
3. Pasale a todo el grupo la dirección que imprime el servidor. No hay códigos, invitaciones ni lista: **hay una sola sala** y se entra con el nombre.
4. Cada persona elige **Red LAN → Crear o unirse a la sala** y escribe su nombre. **Si todavía no hay sala, se crea en ese momento** y esa persona queda a cargo.
5. **En la sala de espera** se ve quién entró. Cada uno elige su personaje, y se pasa de equipo con **Cambiarme** o, si el otro lado está lleno, con **Pedir intercambio**.
6. **Quien creó la sala elige cómo se juega:** mapa, modo, tiempo, formato y si los lugares libres se completan con bots. En **Más opciones** están la dificultad, los nombres de los equipos, la baliza, los uniformes, el perfil Táctico y la voz. El resto ve cada cambio al instante. Achicar el formato no deja a nadie afuera: si no entran todos, avisa.
7. Cuando están todos, quien creó la sala pulsa **Lanzar partida** y empieza para todo el grupo. Hacé clic en el juego para capturar el mouse. **Esc → Ver sala** muestra los equipos, la voz y el silencio de compañeros.
8. Al terminar, **Volver a jugar** te lleva a la sala de espera. Cada uno vuelve cuando quiere: nadie le cierra las estadísticas a otro. Si se lanza la siguiente mientras alguien sigue mirando el resultado, entra igual.

- **Quien llega con la partida en marcha** juega enseguida en lugar de un bot, en el equipo con menos gente. En Rondas mira hasta la próxima ronda.
- **Si se va quien creó la sala,** sigue a cargo la persona que lleva más tiempo. Un corte de red o una recarga no le quitan el rol mientras dure la reserva de 30 segundos.
- **Con bots se puede lanzar en soledad.** Sin bots hace falta al menos una persona de cada lado, y se juega con los que haya.
- La sala se cierra cuando sale la última persona. Ctrl+C en la consola detiene el servidor.

| Quien creó la sala | El resto |
| --- | --- |
| ![Ajustes, equipos y botón para lanzar](capturas/p32/sala.jpg) | ![Personaje, equipo y espera](capturas/p32/espera.jpg) |
| ![Entrar sin nadie en la sala](capturas/p32/entrada.jpg) | ![Unirse a una sala que ya existe](capturas/p32/unirse.jpg) |

Si se corta la conexión, mantené esa pestaña abierta. El cliente reintenta y el servidor reserva la plaza por 30 segundos desde la detección del corte. Si recargaste la página, entrá con el mismo nombre antes de que venza la reserva y recuperás tu lugar con tus puntos. No puede haber dos personas con el mismo nombre a la vez. Salir voluntariamente libera la plaza. El mapa se prepara durante la espera, y el botón para lanzar se habilita cuando está listo.

### Ranking histórico

El servidor acumula las bajas y las muertes de cada nombre, partida tras partida. Se ve antes de entrar, en la sala de espera y en **Esc → Ver sala**; el [resultado](capturas/p32/final.jpg) dice en qué puesto quedaste. Ordena por bajas y, si empatan, por menos muertes.

- **Suman sólo las bajas entre personas.** Las de bots no cuentan, ni las que recibe alguien que perdió la conexión. Las partidas de práctica tampoco.
- **El nombre es la única identidad.** «Tano» y «TANO» son la misma persona. No hay contraseña: quien use tu nombre suma en tu fila.
- Se guarda en `ranking/ranking.json`, junto a `server.js`, al terminar cada partida y cada 15 segundos si hubo bajas. Conservá esa carpeta al actualizar el servidor. Queda fuera de Git y del ZIP. `TC_RANKING` cambia la ruta.
- Para empezar de cero, detené el servidor y borrá el archivo. Si se daña, el servidor lo aparta con la terminación `.ilegible` y arranca uno nuevo.

Si se corta la conexión, mantené esa pestaña abierta. El cliente reintenta y el servidor reserva la plaza por 30 segundos desde la detección del corte. Si recargaste la página, entrá con el mismo nombre antes de que venza la reserva y recuperás tu lugar con tus puntos. Salir voluntariamente libera la plaza. Mientras alguien escribe su nombre, la pantalla muestra en vivo si la partida se creó, se llenó o terminó. Quien entra con el mapa sin preparar espera unos segundos en el botón y no en combate.

### Distinguir una demora de red de una pausa de la pantalla

La línea de estado muestra el tráfico de bajada, el p95 de los últimos 20 tiempos de ida y vuelta (RTT), la variación entre llegadas (Δ) y **UI**. UI indica la mayor espera reciente entre la recepción de un mensaje y su atención en la página. Si UI sube con ping bajo y hay tirones, probá **Integrado** y cerrá otras tareas gráficas. Si el ping sube para varios compañeros al mismo tiempo, revisá la carga del anfitrión y la red.

Un [Web Worker](src/worker.js) se ocupa del WebSocket. El [receptor](src/receiver.js) procesa cada cambio de estado. Si la pantalla está ocupada, conserva el estado más reciente de la misma fase y respeta las transiciones y los eventos. En un navegador que impide iniciar el worker se usa la página, donde un bloqueo vuelve a retrasar la recepción y también puede distorsionar el ping.

### Interfaz, puerto y cifrado

Usá una red privada autorizada. Evitá publicar el puerto en Internet. Cualquiera que llegue a la dirección puede entrar: no hay cuentas, códigos ni administrador. El script no modifica el firewall. Si las PCs están aisladas, consultá a TI.

- Para HTTPS y WSS, configurá `TC_CERT` y `TC_KEY` con las rutas a archivos PEM del certificado y la clave privada. El certificado debe ser válido para la IP y de confianza en los equipos. Ejecutá `node server.js --lan --bind IP` reemplazando IP por la IPv4 del anfitrión.
- En un laboratorio aislado, sin certificado, el lanzador de Windows pide confirmar el uso de HTTP y WebSocket sin cifrado. El comando equivalente es `node server.js --lan --lab --bind IP`. Los nombres viajan sin cifrar en ese modo.
- Se escucha en una sola interfaz. `PORT` cambia el puerto TCP predeterminado 8787.

## Hablar con el equipo

La voz viene apagada. Para usarla iniciá el servidor con TLS y abrí la URL HTTPS con un certificado de confianza en todas las PCs. Quien creó la sala marca **Más opciones → Permitir voz opcional por equipo**. Cada persona decide si pulsa **Aceptar y conectar micrófono** y concede permiso en su navegador. No se solicita acceso durante la práctica ni al entrar a la partida.

- Durante la ronda, mantené **Z** para hablar. Podés reasignar la tecla en Controles. El aviso de voz indica quién tiene pulsado el botón. Usá auriculares. El volumen del juego y la voz son independientes.
- En **Esc → Ver sala** podés silenciar a un compañero, incluidos sus mensajes de radio, o desconectar el micrófono. Soltar la tecla, perder el foco, quedar eliminado y abrir el menú cortan la transmisión. Al cambiar de equipo, perder la conexión o salir, se libera el dispositivo. Volvé a aceptar para reconectar.
- La señalización usa el mismo WSS de la sala. El audio viaja directamente entre compañeros mediante WebRTC. Los pares pueden conocer la dirección local del otro. El juego no graba voz y no configura servidores STUN/TURN. Si la red de oficina aísla los equipos, la conexión directa puede fallar. Sin HTTPS, sin permisos o sin conexión de voz, seguí usando **T**.

Para revisar el funcionamiento del navegador, consultá las referencias de [permiso de micrófono en MDN](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) y [conexiones entre pares de WebRTC](https://webrtc.org/getting-started/peer-connections).

Para probar sin capturar audio físico, `node test/voice.js` crea un certificado temporal en `.tmp` y usa dos páginas de Chrome con pistas silenciosas. Requiere OpenSSL (se puede indicar la ruta en `OPENSSL`). La confianza de prueba solo se aplica a ese certificado dentro del navegador de prueba. Para Edge, usá `BROWSER=msedge`.

## Cómo se gana

Gana el primer equipo que sume cuatro rondas. Cada jugador tiene una vida por ronda y los aliados bloquean los disparos sin recibir daño. Tras tres rondas con ganador, los equipos cambian de lado y mantienen nombres y puntaje. Una baja vale 100 puntos, una asistencia con al menos 25 de daño vale 40 y un objetivo vale 150. Estos puntos ordenan el marcador individual.

- **Eliminación.** Hay 75 segundos para eliminar al rival. Al terminar cuentan los supervivientes y luego la vida restante. El empate total se repite. Tras dos empates hay 25 segundos para controlar el centro. Ganá acumulando tres segundos sin rivales en la zona. Si quedan jugadores de ambos equipos al final, tiene prioridad el mayor tiempo de control.
- **Baliza.** El ataque alterna en cada ronda. Mantené E junto al objetivo durante dos segundos para activarlo antes de que termine el reloj. La defensa tendrá 25 segundos para detenerlo manteniendo E durante tres segundos. Una vez activo, eliminar al último atacante ya no alcanza. Si cae toda la defensa, gana el ataque.

## Elegir equipo y jugar

**Quién es quién.** Cada jugador lleva un contorno de luz y un brazalete en el brazo izquierdo: azul con triángulo o rojo con rombo, con cualquier vestuario. El contorno se dibuja sobre el cuerpo, así que no se ve a través de las paredes, y se apaga al caer. El rombo flotante marca solo a tus compañeros.

El menú abre en **Deathmatch** y **Azotea**. Aparece antes de preparar nada: cada mapa se arma cuando hace falta y se prepara cuando dejás de mover el mouse, para que los botones respondan siempre. `node test/menu-browser.js` lo comprueba. La cuenta de 3 a 1 se ve sobre la arena. La música se regula en **Controles**.

**El arma se sortea en cada vida.** Al empezar cada ronda y cada vez que reaparecés te toca Rayo (subfusil de ráfagas), Pulso (fusil automático), Trueno (escopeta) o Faro (rifle de precisión), y nunca la misma dos veces seguidas. Bruma, la pistola, va siempre de secundaria: cambiás con Q. Los bots entran en el mismo sorteo. No hay tienda, kits ni chalecos.

**Espacio dos veces da un doble salto, y con eso se sube por niveles.** Primero una caja o una tarima, después un contenedor o un equipo de ventilación, y desde ahí los techos de los edificios. En [Dársena](capturas/p36/techo-darsena.jpg) el último escalón es [una caja sobre un contenedor](capturas/p36/escalon-darsena.jpg), una de cada lado. En [Azotea](capturas/p36/azotea-desde-caja.jpg) se pasa del edificio bajo al alto. Todos los recorridos son iguales para los dos equipos. Desde arriba se domina el mapa, pero también te ven: los bots no suben y sí te disparan. Sector 7G no tiene segundo nivel, porque el techo está a 3,45 m. `node test/heights.js` lista cada superficie, desde dónde se llega y qué tan exigente es el salto.

**Al morir, el arma que tenías en la mano queda en el piso** con la munición que le quedaba. Con G la cambiás por la tuya. En Deathmatch quedan hasta 16 a la vez.

Con [Faro](capturas/mira.jpg) mantené clic derecho para ampliar la vista. Con Trueno, cada cartucho entra por separado. Podés interrumpir la recarga para disparar si ya hay munición. Cada arma tiene su propia dispersión y recuperación. Agachate o frená antes de apuntar y hacé pausas entre ráfagas.

La marca del primer proyectil distingue metal, madera y concreto. Solamente la ve quien dispara. El perfil Integrado limita la cantidad de partículas y prescinde de la luz puntual. Reducí el movimiento a cero para suprimir el balanceo, las vainas y el destello del arma.

[Operadores en Dársena](capturas/escenarios/0-0-1280-base.webp) · [Azotea al anochecer](capturas/escenarios/1-1-1280-base.webp) · [Galería del arsenal](capturas/armas)

Las ópticas y el metal cepillado reflejan la luz al girar. Al disparar y recargar se mueven la corredera, el cerrojo o el guardamanos según el arma. Guardia lleva auriculares con micrófono, visor reflectante, bolsillos y protecciones articuladas. El apoyo de los pies y la flexión de las rodillas acompañan al torso al apuntar.

En Dársena se ven las grúas del puerto, contenedores apilados y luminarias. En Azotea, la luz del anochecer se refleja en el piso mojado entre antenas y equipos de ventilación. El [acabado de las superficies](src/weather.js) añade desgaste y marcas de lluvia sin modificar las colisiones. Las texturas adicionales de la versión LAN se cargan desde la PC anfitriona.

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
| M | Activar o silenciar música y efectos, activos por defecto |
| Esc | Abrir menú. La práctica se pausa y la LAN sigue |

En **Controles** podés elegir perfil diestro o zurdo, reasignar acciones, invertir el eje vertical y calibrar sensibilidad, apuntado, mira y campo visual. Hay ajustes de movimiento, contraste, destello oscuro, subtítulos y volumen por canal. El navegador guarda preferencias si permite almacenamiento local. Para cambiar de perfil gráfico usá **Recargar y aplicar** antes de entrar a la sala.

La radio usa mensajes breves y efectos sin capturar el micrófono.

**El juego es para adultos y viene con todo encendido:** sangre, respiración con poca vida y texto fuerte en pantalla. Cada persona puede apagar cualquiera de los tres, o todos juntos con **Perfil Táctico**, en **Controles**. En LAN, quien creó la sala también puede apagarlos para todo el grupo en **Más opciones**.

**Recibir un disparo se nota.** La vista se enciende en rojo un instante, con más fuerza cuanto mayor es el daño, y el borde sigue latiendo un par de segundos. El centro queda despejado para poder responder. [Del cuerpo saltan unas gotas de sangre](capturas/p37/baja.jpg) que caen, manchan el piso o el techo donde estés y se borran a los pocos segundos. Si el golpe es tuyo, [también salpican la pantalla](capturas/p37/impacto-propio.jpg). Con la sangre apagada se ven chispas. Con el balanceo en 0 no hay gotas y el destello es más suave.

[Vista de Dársena](capturas/juego-darsena.jpg) · [Vista de Azotea](capturas/juego-azotea.jpg) · [Marcador](capturas/tab.jpg)

## Modelos y calidad gráfica

Los 14 personajes comparten las texturas de P21 en los modelos completos. Para ver los detalles de la ropa, los guantes y el calzado, elegí **Alto**. El perfil **Integrado** y los modelos lejanos usan la variante liviana. Podés ver el elenco en [Dársena](capturas/p22/darsena.jpg) y [Azotea](capturas/p22/azotea.jpg).

La [prueba de P22 con nueve jugadores animados](reports/0.12.0-p22-elenco-alto-comparacion.json) alterna los mapas anteriores y los ampliados con los mismos materiales. Se ejecuta con `node test/character-bench.js --p22 --cast --high --pair`. La [prueba de sala 5v5](reports/0.12.0-p22-lan.json) usa una ventana de Chrome y nueve clientes WebSocket locales. Se ejecuta con `node test/capacity-render.js --p22` tras compilar.

![Operador con Pulso en Dársena](capturas/p7/operador.jpg)

El [operador Guardia](assets/rig/guardia.glb) mide aproximadamente 1,85 m. El uniforme, las protecciones, el equipo y las lentes se articulan sobre un esqueleto de 24 huesos. Las dos facciones comparten la silueta y usan colores y acabados distintos. Los 17 clips permiten caminar, correr, desplazarse de costado, agacharse, saltar, aterrizar y caer. Se combinan con posturas de espera, apuntado, disparo, cambio de arma, recarga, uso de la baliza y reacción a impactos.

Las [cinco armas](assets/rig) tienen tres clips cada una para equipar, accionar el mecanismo y recargar. El mismo GLB se monta en el hueso de agarre del operador o frente a la cámara, que añade las manos en primera persona. La recarga por cartucho de Trueno y el cerrojo de Faro tienen recorridos propios. La vista LAN muestra el apuntado de un rival mientras es visible y descarta esa información al perderlo de vista.

Los [generadores](scripts/rig) producen geometría y animaciones originales. Los GLB llevan materiales base. El cliente crea [mapas PBR](src/outfitting.js) de color, normales, oclusión, rugosidad y metalizado, más un entorno de reflejos. Un visor externo de GLB muestra los materiales base. Para ver el acabado final y las variantes de uniforme, usá el vestuario del juego.

Elegí **Controles → Gráficos → Automático** y usá **Recargar y aplicar** si venís de otro perfil. Se conservan las preferencias manuales. En un navegador nuevo el objetivo inicial es **60 FPS**. También podés elegir 30, 90, 120 o 144. Cambiá el objetivo desde la pausa sin salir de la sala. En el HUD, **AUTO 60** indica el objetivo elegido junto a los FPS medidos. El panel muestra el tamaño real del render y el porcentaje de escala aplicado al presupuesto de píxeles.

Automático estima el refresco en el menú y adapta su objetivo cuando detecta que la pantalla funciona a menos Hz de los solicitados. Cada ventana de 1,5 s descarta los cuadros más lentos, hasta uno de cada veinte. Por debajo del 90 % del objetivo efectivo, el juego reduce resolución y detalle y comprueba si ganó FPS. Si no ganó al menos un 8 %, el freno no es la placa de video: devuelve la calidad y espera 30 segundos antes de volver a probar, el doble cada vez. Para recuperar un nivel pide cuatro ventanas estables y espera otras dos tras una caída. Puede usar modelos ligeros para todos los personajes a distancia y una escala mínima del 50 % por dimensión. La pantalla, la CPU y la GPU condicionan los FPS alcanzables. El juego mantiene su simulación a 60 pasos/s.

| Perfil | Tope 16∶9 | Operadores en detalle | Sombras |
|---|---:|---|---|
| Integrado | 540p | Modelos ligeros sin descargar el catálogo GLB | Contacto |
| **Automático, inicial** | 1080p | Desde modelos ligeros hasta unos 11 m | Móviles de 1024 px a 5–15 Hz |
| Equilibrado | 900p | Hasta unos 5 m | Fijas de 1024 px |
| Alto | 1080p | Hasta unos 11 m | Móviles de 2048 px a 15 Hz |
| Ultra | 1440p | Hasta unos 20 m | Móviles de 2048 px a 30 Hz |

Al apuntar con aumento se amplía la distancia de detalle. Ultra intenta supermuestreo de 1,25× con un límite de píxeles. La resolución efectiva depende de la ventana, la pantalla y la carga. En los perfiles manuales podés cambiar **Ajustar resolución según los FPS** durante la partida. Si la tasa sostenida cae por debajo de 45 FPS, reduce gradualmente ambas dimensiones hasta un mínimo del 75 %. Con margen sostenido por encima de 57 FPS recupera resolución. El texto conserva el tamaño.

## Intro 3D · P24

Al abrir el juego por primera vez en cada pestaña, elegí **Iniciar** o **Ir al menú**. La película dura 23 segundos. Mientras corre no hay botones en pantalla: Esc la salta y M silencia. En el misil se leen el logo de Claude y «AI». El jefe pregunta «¿Querés tus tickets?» y grita «¡Tomá plomo!». El desarrollador responde «¡Nooo!» mientras huye. Las voces argentinas y los efectos se reproducen desde el equipo o la LAN, sin globos de texto.

Con **M** alternás el sonido y con **Esc** saltás la escena. El menú aparece sobre el mismo cuadro congelado y conserva **Ver intro** al pie. El acceso LAN directo (`/LAN.html` o `?lan=1`) y la preferencia de movimiento reducido entran al menú sin reproducirla. En la página del juego, `?intro=1` fuerza la portada y `?intro=0` la omite.

El [video de arranque](capturas/p24/Intro.mp4) se pide por rangos al darle a reproducir. El juego libera el video y usa [el cuadro fijo](assets/cine/fondo.webp) de fondo al terminar, saltear o fallar la reproducción. El vestuario conserva la vista 3D. La música de menú espera al final de la escena.

### Vista 3D independiente

Para trabajar en la animación, ejecutá `npm run build` y abrí `dist/Intro.html` o `/Intro.html` en el servidor.

| Parámetro | Qué hace |
| --- | --- |
| `?final` | Va directo al cuadro congelado |
| `?menu` | Corre la escena a la derecha, con lugar para el menú |
| `?nivel=bajo`, `medio` o `alto` | Resolución, brillos y reflejo del piso. Por defecto, `alto` |

Para volver a exportar la escena, usá `node scripts/cine/mezcla.js` con FFmpeg, `npm run build`, `npm run intro -- --capturas --video` y una última compilación. Los tiempos de los diálogos, los efectos y la cámara están en `src/cine/guion.js`. La mezcla utiliza los efectos del juego y las tomas de Sound de `assets/audio/cine`. Las voces ficticias son Comando seco para el jefe y Relator de fútbol para el desarrollador. El montaje en video y la vista WebGL usan la misma pista. Ejecutá `node test/estreno-browser.js` para verificar la transición sobre el cuadro congelado.

Los modelos se regeneran con Blender 5.3 como módulo de Python (`bpy`), en el entorno o en `.tmp/blender`:

```powershell
py -3.13 scripts/cine/gente.py
py -3.13 scripts/cine/logo.py
node scripts/cine/compactar.js (Get-ChildItem assets/cine/*.glb)
```

Los cuerpos parten de la malla base de MakeHuman y MPFB, con licencia CC0. `utilero` guarda el origen de cada archivo. `npm run intro` prueba la página por servidor, desde una carpeta y en pantalla angosta. Con `-- --capturas --video` también genera `capturas/p24`.

## Compilar y verificar

En la raíz del repo ejecutá `npm ci` y `npm run build`. Para generar el ZIP en Windows ejecutá `./scripts/pack.ps1` después de compilar. Los archivos generados quedan en `dist/` y se excluyen de Git.

| Comando | Función |
|---|---|
| `npm run models` | Regenerar los seis GLB antes de compilar si cambian las mallas o las animaciones |
| `npm start` | Servir en [esta PC](http://127.0.0.1:8787) |
| `npm run lan -- --bind IP` | Iniciar con TLS en la interfaz elegida |
| `npm run lan:lab -- --bind IP` | Permitir una prueba HTTP en una red aislada |
| `npm test` | Verificar simulación, red y partidos con 2, 4, 6, 8 y 10 clientes WebSocket de reloj controlado |
| `node test/voice-lab.js` | Probar el HTML autónomo, selección de voces, comparación A/B, controles y compatibilidad |
| `node test/sound-browser.js` | Probar el generador, la autorización, el reproductor y las descargas con Sound simulado, sin consumir cuota |
| `node test/names-browser.js` | Probar un alias libre con la voz instalada, si está disponible, y el deletreo sin conexión |
| `node test/announcer-browser.js` | Verificar escucha desde disco, ajustes, rachas, atenuación de la música y fin de partida 5v5 |
| `npm run smoke` | Probar práctica, entrada a la LAN y reconexión en Chrome instalado. CHROME_PATH admite otra ruta y CAPTURES elige el destino de capturas |
| `node test/bench.js --five` | Medir diez clientes y repetir 3200 vistas de los dos mapas frente a la referencia de P11 |
| `node test/auto-render.js` | Verificar en WebGL los cambios de escala, sombras y modelos con tiempos de cuadro inyectados |
| `npm run join` | Medir la entrada 5v5 en ambos mapas e inyectar una pausa de 244 ms en la página |
| `npm run capacity` | Comparar 6, 8 y 10 jugadores por mapa y simular 72 rondas de bots |
| `npm run capacity:render` | Probar marcador y radar de las seis configuraciones a 720p |
| `npm run pressure` | Medir pausas reproducibles y la escena de diez puestos frente a la referencia 0.5 |
| `npm run bench` | Medir seis conexiones locales por mapa, ocho segundos de muestra |
| `npm run soak` | Probar dos servidores de 5 contra 5 con 30 minutos simulados y dos minutos de conexiones reales locales |
| `utilero verificar` | Verificar los recursos locales con el CLI de Dicsys |

## Comparar dos versiones en la oficina

Abrí [Prueba-LAN.html](scripts/Prueba-LAN.html) desde la carpeta extraída en una pestaña aparte. Usá los datos reales de la referencia 0.2.0 o extraé su [ZIP](dist/Turno-Cero-LAN-0.2.0.zip) en otra carpeta y probalo antes de la candidata. Si partís de un clon, la referencia se puede compilar desde el commit `b4f3677` en una copia separada. Para probar esta compilación seleccioná **0.12.0 P20** y anotá el perfil gráfico. Con Automático registrá también los FPS objetivo. Detené cada servidor antes de iniciar el siguiente en la misma IP y puerto.

Registrá la experiencia de cada lado y los FPS mínimos de la notebook más lenta. Con dos o más PCs físicas, jugá como mínimo diez minutos de la candidata por mapa y anotá el ping cada 30 segundos. Usá una ficha nueva para cada configuración. El formulario calcula el percentil 95 de las lecturas manuales y las diferencias entre versiones. Descargá el JSON antes de cerrar la pestaña. La ficha no persiste ni transmite datos. Un borrador o una prueba automática no acreditan una sesión física.

## P13 · Frecuencia de red y entrada 5v5

La simulación sigue a 60 pasos por segundo. El servidor descuenta el tiempo de simulación al programar el próximo paso. Si el temporizador se demora y llegan comandos válidos, aprovecha esa oportunidad para atender el lote. Al recuperar varios pasos juntos manda una sola vista actualizada y vuelve a apuntar a 20 por segundo. El cliente suaviza el movimiento de los demás entre posiciones visibles recibidas con una separación de hasta 220 ms. Descarta la predicción local vencida a los 160 ms. Si se suspende el proceso anfitrión, el juego no puede transmitir mientras dure la pausa.

Cada partida envía la primera vista en el primer paso completo. La sala conserva el diálogo hasta recibirla y evita un cuadro intermedio del menú desenfocado. El radar reutiliza el plano y los rótulos preparados en la sala. La posición y la visibilidad salen del estado actual.

### Cómo reproducir las mediciones

Después de `npm run build`, ejecutá `node test/bench.js --five` para mover y disparar con diez clientes WebSocket durante ocho segundos por mapa. El [ensayo de red](reports/0.12.0-p13-five.json) mide los intervalos que recibe cada cliente. Dársena alcanzó 19,988 estados por segundo y Azotea 19,984. La mayor separación fue de 96 y 83,3 ms, respectivamente.

Con `node test/bench.js --five --pause195` se pide una [pausa de servidor de 195 ms](reports/0.12.0-p13-recovery.json) en cada mapa. El sistema reanudó la ejecución a los 207 y 198 ms. Los intervalos entre llegadas alcanzaron 202,1 y 201,7 ms. A partir de la reanudación, las diez conexiones recibieron la primera vista entre 4 y 11 ms después. Las cuatro separaciones siguientes de cada conexión quedaron por debajo de 68 ms. Se verificó que cada vista avanzara al menos dos pasos.

Para medir el juego, usá `node test/join.js --check` y repetí con `--reverse` en Chrome y Edge. Elegí el navegador con `$env:BROWSER='chrome'` o `$env:BROWSER='msedge'` en PowerShell. Cada ejecución abre un navegador a 1280 × 720 en Automático a 60 FPS, nueve clientes WebSocket y el servidor en otro proceso de la misma PC. En juego se bloquea deliberadamente la interfaz durante 244 ms. Se mide ese bloqueo por separado y se incluye en la medición de red.

El banco empareja los envíos y las llegadas por número de actualización. Compara intervalos entre dos estados sucesivos en cada reloj. La separación entre estados y el tiempo de ida y vuelta se informan por separado. El control de 150 ms entre estados se aplica a toda la sesión y también a la ventana con bloqueo. Los límites visuales siguen siendo 120 ms por cuadro desde el clic, 150 ms en la ventana completa de entrada y 150 ms hasta ver el HUD.

Estas mediciones corresponden a la compilación previa al último ajuste para entregas en ráfaga. Resultados en ms por mapa, en el orden indicado. Todas las filas incluyen la partida de diez plazas. Los FPS son el promedio durante juego normal.

| Navegador y orden | Máx. entre estados | p95 entre estados | Cuadro máx. tras clic | Clic a HUD | FPS |
|---|---:|---:|---:|---:|---:|
| [Chrome, Dársena → Azotea](reports/0.12.0-p13-join-chrome.json) | 99,1 / 77,8 | 61 / 61,5 | 33,2 / 25,2 | 31,1 / 20,2 | 60 / 60 |
| [Chrome, Azotea → Dársena](reports/0.12.0-p13-join-reverse-chrome.json) | 65,9 / 84,8 | 61,4 / 60,8 | 27,5 / 23,5 | 40,3 / 28,9 | 60 / 60 |
| [Edge, Dársena → Azotea](reports/0.12.0-p13-load-msedge.json) | **157,3** / 76,3 | 68,7 / 65,4 | 24,8 / 21,3 | 83,1 / 27,4 | 60 / 60 |
| [Edge, repetición](reports/0.12.0-p13-join-msedge.json) | 106,7 / 141,3 | 64,1 / 63,4 | 59,4 / 21,7 | 33 / 27 | 60 / 60 |
| [Edge, Azotea → Dársena](reports/0.12.0-p13-join-reverse-msedge.json) | 103,5 / 124,4 | 68,3 / 70 | 24,4 / 25,2 | 34 / 27,9 | 60 / 60 |

**Queda un pico de red intermitente.** El intervalo de 157,3 ms de Edge excedió el límite durante la prueba de bloqueo. El mismo par de estados salió del servidor con 71,43 ms de separación. Esto ubica parte de la demora después del envío. Esta medición no identifica la causa exacta. Las demás filas pasaron los controles. En el [control adicional de Chrome en entorno aislado](reports/0.12.0-p13-isolated-chrome.json), Dársena registró 119,5 ms entre estados y un cuadro máximo de 44,9 ms tras el clic.

Para diagnóstico, `node test/join.js --first --trace` captura también eventos gráficos. En Edge, el cuadro máximo tras el clic en Dársena pasó de [83,1 ms](reports/0.12.0-p13-before-trace-msedge.json) a [26,1 ms](reports/0.12.0-p13-trace-msedge.json). Con esa captura activa apareció un intervalo de **193,2 ms** entre recepciones frente a 56,33 ms entre publicaciones. Las trazas agregan carga y se registraron con la instrumentación inicial por consola. Para las filas de la tabla se almacenaron las muestras directamente en el hilo del socket y se exigió que cada intervalo tuviera el par de envíos correspondiente.

### Verificación de la candidata final

Si llegan varios estados casi juntos al terminar un corte, la presentación conserva el inicio de la transición y usa la vista más reciente. La [prueba de interpolación](test/interpolation.test.js) reproduce tres entregas en 2 ms después de una pausa de 195 ms. El cambio de ronda descarta ese historial.

Después de este ajuste se volvió a medir Dársena como primer mapa en el entorno aislado, con la suite de pruebas en paralelo. Ambos navegadores pasaron los controles a 60 FPS de promedio durante el juego normal.

| Navegador | Intervalos comparados | Entre estados, p95 / máx. | Cuadro máx. tras clic | Clic a HUD / marcador con datos |
|---|---:|---:|---:|---:|
| [Chrome](reports/0.12.0-p13-first-chrome.json) | 160 | 69,5 / 98 ms | 45,4 ms | 40,3 / 62,8 ms |
| [Edge](reports/0.12.0-p13-first-msedge.json) | 164 | 68,6 / 113,6 ms | 106,2 ms | 33 / 139,2 ms |

El último valor registra el primer cuadro en que el observador encuentra los datos del marcador desde el clic. Puede incluir varios cuadros. La [prueba del ZIP extraído](reports/0.12.0-p13-chrome.json) verificó práctica, controles, dos clientes LAN y reconexión.

Queda pendiente medir las diez PCs y el switch de la oficina. Para esa validación usá la ficha incluida en el ZIP y registrá también el perfil gráfico y el objetivo de FPS.

## P12 · Primer ingreso y dibujo en 5v5

Para armar el paquete de prueba ejecutá `npm run build` y `./scripts/pack.ps1 -Preview`. Abrí el enlace del servidor actualizado y recargá cada navegador. El formato de red sigue siendo `rows3`. El [ensayo del ZIP extraído](reports/0.12.0-p12-chrome.json) incluye práctica, disparo, recarga y reconexión. Las capturas de [Dársena](capturas/p12/juego-darsena.jpg) y [Azotea](capturas/p12/juego-azotea.jpg) muestran la nueva mira y el radar.

En P11 el mayor salto de la cuenta regresiva llegó a 300,6 ms. Las [trazas previas](reports/0.12.0-p12-before-trace-chrome.json) mostraron que el navegador se detenía al dibujar el radar y los efectos de la interfaz 2D. El radar de 300 × 300 ahora solicita un lienzo por CPU. La mira tiene un contorno sólido y los textos usan fondos contrastados. La sala espera hasta tres cuadros fluidos después de restaurar el menú, con un límite adicional de 350 ms dentro del plazo de preparación existente.

### Cómo medir la entrada

Ejecutá `node test/join.js --check` y luego `node test/join.js --check --reverse`. Para Edge usá `$env:BROWSER='msedge'` en PowerShell. Cada corrida abre un navegador nuevo con un cliente WebGL a 1280 × 720 en Automático a 60 FPS y nueve jugadores WebSocket locales. La primera arena cambia con el orden. El intervalo completo incluye la espera del botón de inicio. La transición mide desde el clic hasta terminar la cuenta regresiva. La pausa inducida de 244 ms ocurre después, en una ventana separada.

Máximos en ms en las cuatro corridas que pasaron los controles. «Entrada» abarca todos los cuadros de la ventana de observación. «Tras el clic» descuenta la espera anterior a la orden de inicio. Cada par sigue el orden de los mapas.

| Navegador y orden | Entrada | Tras el clic | Clic hasta HUD |
|---|---:|---:|---:|
| [Chrome, Dársena → Azotea](reports/0.12.0-p12-join-chrome.json) | 56,5 / 24,7 | 41,3 / 24,7 | 52,6 / 23,1 |
| [Edge, Dársena → Azotea](reports/0.12.0-p12-join-msedge.json) | 79,3 / 20,6 | 79,3 / 20,6 | 58,1 / 46,7 |
| [Chrome, Azotea → Dársena](reports/0.12.0-p12-join-reverse-chrome.json) | 43,4 / 100,4 | 43,4 / 100,4 | 38,5 / 22,1 |
| [Edge, Azotea → Dársena](reports/0.12.0-p12-join-reverse-msedge.json) | 104,4 / 21,1 | 104,4 / 21,1 | 31,5 / 24,6 |

**Variabilidad observada.** Las dos primeras filas corresponden a pruebas locales fuera del entorno aislado. El orden inverso pasó dentro de ese entorno. Al probar Dársena primero dentro del entorno aislado se superaron algunos umbrales. En [Chrome](reports/0.12.0-p12-load-chrome.json) y [su repetición](reports/0.12.0-p12-repeat-chrome.json) hubo separaciones entre estados de 161,9 y 195,5 ms, por encima de 150 ms. En la segunda corrida el bucle del servidor llegó a 243 ms. En [Edge](reports/0.12.0-p12-load-msedge.json) y [su repetición](reports/0.12.0-p12-repeat-msedge.json) se observaron cuadros de 137 y 130,4 ms tras el clic, por encima de 120 ms. Las diferencias de carga impiden atribuir toda la variación a una sola causa. El [control aislado de entrada](reports/0.12.0-p12-first-chrome.json) y las cuatro corridas de la tabla mantuvieron los mismos umbrales.

Para inspeccionar la rasterización usá `node test/join.js --first --trace` en Chrome. La [traza de P12](reports/0.12.0-p12-trace-chrome.json) contiene las esperas del proceso gráfico de al menos 15 ms. Los datos detallados del diagnóstico quedan en `.tmp`. La instrumentación agrega trabajo, por eso las mediciones comparativas se hacen con la traza apagada.

### Costo de los personajes

[Antes](reports/0.12.0-p12-before-pressure.json) y [después](reports/0.12.0-p12-pressure.json) se dibujaron nueve operadores frente a la cámara, seis con esqueleto detallado. `node test/pressure.js p12` mide 180 cuadros después de 30 de preparación por mapa con la misma escala del 87,5 %. La resolución 3D es de 1120 × 630. El tiempo de envío mide cuánto tarda la CPU en preparar y enviar el cuadro al motor gráfico.

| Medida | Dársena, antes → P12 | Azotea, antes → P12 |
|---|---:|---:|
| Llamadas de dibujo p95 | 153 → 142 | 148 → 137 |
| Mediana del envío, ms | 3,6 → 3,2 | 3,3 → 2,8 |
| Envío p95, ms | 4,9 → 5,4 | 4,9 → 4,2 |
| FPS medios | 60 → 60 | 60 → 60 |

Las sombras de contacto y los indicadores de equipo se dibujan en dos grupos. Las mallas de cada operador reutilizan las matrices de su propio esqueleto. Los mecanismos de las armas en reposo dejan de recalcular su pose. La cantidad de triángulos p95 se mantuvo. La medición muestra menos llamadas y un costo típico menor, con variación en los tiempos extremos. Falta medir las PCs y la red físicas de la oficina.

## P11 en 5v5

El [ensayo de referencia](reports/0.12.0-p11-before.json) y el [de P11](reports/0.12.0-p11-after.json) usan diez WebSockets locales y el servidor en un proceso aparte. Durante ocho segundos por mapa, los diez clientes avanzan y disparan. Cada cifra de tráfico corresponde al contenido de los mensajes, sin cabeceras de red ni voz.

| Medida | Dársena, antes → P11 | Azotea, antes → P11 |
|---|---:|---:|
| Bajada por jugador, kB/s | 15,84 → 11,72 | 14,88 → 11,92 |
| Subida por jugador, kB/s | 4,72 → 2,14 | 4,72 → 2,14 |
| Estados por segundo | 19,87 → 19,85 | 19,74 → 19,87 |
| RTT p95 de la corrida, ms | 11,57 → 6,54 | 12,84 → 5,06 |
| CPU del servidor, % de un núcleo | 12,1 → 13,1 | 10,4 → 12,1 |

Después de medir el tráfico se ejecuta una prueba reproducible. Repite los mismos movimientos con semilla 771, compara 3200 vistas completas contra las autorizadas por el servidor y suma los bytes que se envían juntos a los diez jugadores. En Dársena bajan **28,8 %** los bytes totales y en Azotea **29,1 %**. El p95 por tanda pasa de 21 933 a 6501 bytes y de 21 799 a 6259 bytes. La primera vista sigue siendo completa. Los siguientes refrescos se reparten entre los jugadores. Para reproducir la referencia usá `node test/bench.js --five --baseline` en el commit `1d6b1d9`. En P11 ejecutá `node test/bench.js --five`.

La entrada 5v5 se probó en [Chrome](reports/0.12.0-p11-join-chrome.json) y [Edge](reports/0.12.0-p11-join-msedge.json) con un navegador a 1280 × 720, Automático a 60 FPS y otros nueve clientes WebSocket locales. En los tramos cortos de juego normal se midieron entre 59,7 y 60 FPS. Al pausar deliberadamente la interfaz 244 ms se observó el salto visual y el hilo de red siguió respondiendo. En ese tramo el RTT máximo fue 0,8 ms en Chrome y 3,5 ms en Edge.

La sala prepara modelos y sombras antes del inicio. En P11 **se observó un tirón visual en el primer ingreso** durante la cuenta regresiva. Invertimos el orden con `node test/join.js --check --reverse` en [Chrome](reports/0.12.0-p11-join-reverse-chrome.json) y [Edge](reports/0.12.0-p11-join-reverse-msedge.json). En ambos casos el tirón se trasladó al primer escenario. La tabla muestra la separación máxima entre cuadros al entrar.

| Orden de prueba | Primer mapa en Chrome / Edge | Segundo mapa en Chrome / Edge |
|---|---:|---:|
| Dársena → Azotea | 183,5 / 297,6 ms | 23,6 / 24,2 ms |
| Azotea → Dársena | 291,3 / 300,6 ms | 23,0 / 23,4 ms |

La [prueba del ZIP extraído](reports/0.12.0-p11-chrome.json) cubre práctica, reconexión y marcador. Al abrir dos clientes gráficos simultáneos en esta misma PC, sus indicadores iniciales mostraron 43 y 44 FPS. Para medir por separado cada PC de la oficina conviene usar una sola pestaña activa por jugador.

La CPU y los tiempos de ida y vuelta variaron entre ejecuciones. El ahorro reproducible es el de tráfico. Para medir la latencia con las PCs, el switch y el Wi-Fi de la oficina usá la ficha incluida en el ZIP.

## Verificación de 0.12.0

El [ensayo de Chrome](reports/0.12.0-chrome.json) usa el ZIP extraído y verifica práctica offline, las dos arenas, la entrada LAN y la reconexión. La [matriz de partidas](reports/matriz.json) usa clientes locales. Para la comparación entre versiones, extraé el ZIP de la 0.11.0 en `.tmp/p10-reference`. Ejecutá `node test/join.js --previous` y luego `npm run join`. El banco de audio completo se carga al habilitar el sonido.

La muestra de voz reproduce la segunda de dos rondas controladas con diez puestos. Para capturar la mezcla del juego desde el navegador, ejecutá `node test/announcer-browser.js --demo`. Guarda el audio en `.tmp/p10-mix.webm` sin abrir el micrófono.

## Mediciones históricas de 0.9.0 en 5v5

Estos informes corresponden al commit `48a6b88` anterior al cambio de audio y HUD. Para reproducir esas cifras usá esa revisión y su referencia 0.8.0.

### Qué pasó con los 244 ms

La lectura original de 244 ms apareció al entrar a una prueba local de dos jugadores en Edge, con otras tareas pesadas en paralelo. Esa lectura no permite atribuir la demora a la LAN. Para investigar el mecanismo, [la prueba de ingreso](test/join.js) usa un navegador y nueve clientes WebSocket activos en la misma PC, con el servidor en un proceso independiente. Primero mide la entrada a la partida. Después, con la ronda en curso, bloquea la interfaz 244 ms justo al emitir un pulso. Solo la prueba provoca esa pausa.

Máximos en milisegundos, **0.8.0 → 0.9.0**. El RTT y la confirmación de entradas se miden en el socket durante el tramo con la pausa. El cuadro de inicio se mide desde Iniciar hasta que arranca el reloj de ronda. Las dos últimas columnas muestran el intervalo entre cuadros con la pausa inducida y la espera para poder confirmar la sala en la candidata.

| Navegador y mapa | RTT | Confirmación | Cuadro de inicio | Cuadro con pausa | Espera de listo |
|---|---:|---:|---:|---:|---:|
| Chrome · Dársena | 247,3 → 5,9 | 254,3 → 47,9 | 754,4 → 173,7 | 250,9 | 2.563 |
| Chrome · Azotea | 251,2 → 34,4 | 270,6 → 61,2 | 246,8 → 23,1 | 257,6 | 800 |
| Edge · Dársena | 250,2 → 24,7 | 270,3 → 85,2 | 839,3 → 157,7 | 246,4 | 2.502 |
| Edge · Azotea | 246,9 → 10,6 | 255,1 → 52,6 | 214,0 → 22,8 | 257,1 | 1.038 |

Separar la recepción mantiene el socket activo durante una pausa del dibujo. La confirmación se cuenta desde el envío de una entrada, por lo que excluye la espera previa para leer el teclado o el mouse y el tiempo hasta ver la respuesta. **Una página bloqueada sigue sin dibujar ni leer controles.** La preparación gráfica adelanta trabajo a la sala. El juego deja de esperar esa preparación al cabo de 4,5 segundos.

Informes de referencia de [Chrome](reports/0.8.0-join-dedicated-chrome.json) y [Edge](reports/0.8.0-join-dedicated-msedge.json), e informes finales de [Chrome](reports/0.9.0-join-chrome.json) y [Edge](reports/0.9.0-join-msedge.json).

En la [corrida con el servidor dentro del proceso de automatización](reports/0.9.0-join-shared-chrome.json), Chrome superó el límite de 100 ms. En Dársena el ping llegó a 136,3 ms, el cliente de control a 211,7 ms y el proceso compartido se frenó hasta 181,5 ms. La separación máxima entre estados fue 322,5 ms. Por eso el banco final aísla el proceso del anfitrión en ambas versiones y registra las demoras de los dos procesos por separado. Aun con los procesos separados, el bucle del servidor llegó a demorarse 211 ms en la prueba de Chrome en Dársena. El worker del juego por sí solo no corrige un freno del servidor. Los máximos de ping se basan en pocos pulsos por mapa y una sola corrida por navegador y versión.

### Descarga por LAN

Las páginas de práctica y LAN comparten el motor, el cliente, los estilos y los modelos. Cada recurso tiene una URL derivada de su contenido. El navegador puede reutilizarlo al cambiar de página. El [presupuesto](reports/0.9.0-budget.json) cuenta los bytes de cuerpo HTTP con gzip, sin cabeceras ni voz.

| Recurso | Bytes |
|---|---:|
| HTML de práctica | 4.328 |
| motor | 168.297 |
| juego | 75.678 |
| estilos | 52.592 |
| **Página y recursos compartidos** | **300.895** |
| Catálogo y seis GLB | 991.203 |
| **Inicio de Equilibrado con GLB** | **1.292.098** |
| Worker al entrar en LAN | 2.122 |
| Audio al activarlo | 72.680 |
| Dársena en frío con mapa, baliza y audio | 1.773.294 |
| Azotea en frío con mapa, baliza y audio | 1.582.364 |

Al entrar en la sala se piden las texturas del mapa. Los materiales se preparan en la sala antes de confirmar. El archivo de modelos para práctica local se queda en el ZIP y el navegador lo usa solo desde disco. Ante un fallo del catálogo se puede jugar con la versión ligera. La prueba de páginas verifica el cambio entre los dos HTML, el modo local, la caché y la recuperación.

### Rendimiento local

En la [prueba de dibujo](reports/0.9.0-pressure.json) hay nueve operadores delante de una cámara a 1280 × 720 en Equilibrado. Se miden 180 cuadros luego de 30 de preparación. La [prueba de red](reports/0.9.0-capacity.json) mide por separado diez clientes WebSocket en la misma máquina durante ocho segundos por mapa. El percentil 95 (p95) deja por encima el 5 % de las muestras. Los tiempos de ida y vuelta no incluyen el renderizado.

| Medición | Dársena | Azotea |
|---|---:|---:|
| FPS | 60,0 | 60,0 |
| Cuadro p95 (ms) | 16,8 | 16,8 |
| Operadores GLB cercanos | 4 | 4 |
| Llamadas de dibujo p95 | 109 | 105 |
| Triángulos p95 | 156.014 | 149.904 |
| Estados por segundo | 19,9 | 19,7 |
| Bajada por jugador (kB/s) | 14,9 | 14,9 |
| RTT p95 (ms) | 11,15 | 11,24 |
| RTT p99 (ms) | 22,94 | 24,12 |
| RTT máximo (ms) | 23,12 | 24,71 |

El [ensayo de perfiles](reports/perfiles.json) registra 16 vistas cortas con seis puestos y humo en una GeForce RTX 3060 Laptop. Cada celda indica **FPS medios / p95 del cuadro en ms**. Las columnas son tamaños de ventana. La resolución 3D efectiva se consulta en el informe.

| Perfil | Dársena 720p | Azotea 720p | Dársena 1080p | Azotea 1080p |
|---|---:|---:|---:|---:|
| Integrado | 56,8 / 19,6 | 60,6 / 18,6 | 60,0 / 17,9 | 60,0 / 17,3 |
| Equilibrado | 61,3 / 19,0 | 60,3 / 20,8 | 60,7 / 19,1 | 60,5 / 17,8 |
| Alto | 58,4 / 19,8 | 60,1 / 20,6 | 61,2 / 22,2 | 60,4 / 19,8 |
| Ultra | 60,0 / 18,8 | 61,0 / 18,9 | 60,7 / 20,6 | 60,6 / 19,8 |

En **Integrado a 720p en Dársena**, los 56,8 FPS de esta muestra quedaron por debajo de la meta de 60 del presupuesto. El p95 de cuadro de 19,6 ms sí cumplió el límite de 33,3 ms. El perfil se midió en la misma GPU dedicada que los demás. El resultado en una notebook con gráfica integrada sigue pendiente de medición.

### Alcance y límites

- El [ZIP](dist/Turno-Cero-LAN-0.9.0.zip) se probó extraído en [Chrome](reports/0.9.0-chrome.json) y [Edge](reports/0.9.0-msedge.json) con práctica local, ambos mapas, vestuario, galería, invitación, marcador y reconexión. El SHA-256 de esa copia es `55DEDFAA0CABE18203DF2F328DF2F75267BBFECE8C0017C57609416804280BBC`.
- La [matriz](reports/matriz.json) cubre 40 combinaciones. La [prueba del marcador](reports/0.9.0-capacity-render.json) usa un navegador y el resto de puestos por WebSocket. La [repetición de una ronda](reports/corte.json) da el mismo resultado con Integrado y Alto. También se simularon [72 rondas de bots](reports/0.9.0-capacity-bots.json).
- El [ensayo de dos salas 5v5](reports/0.9.0-soak.json) cubrió 30 minutos simulados y dos minutos con 20 conexiones locales, 42.126 estados y seis reconexiones sin errores. En el [ensayo de bloqueo](reports/0.9.0-stall.json) se detuvo el proceso del servidor de prueba durante 428 ms. El bloqueo interrumpe la entrega de estados. Tras recibir el primer estado posterior, los diez clientes de cada mapa tardaron como máximo 55,1 ms adicionales en ver una entrada confirmada de menos de 60 ms.
- Falta medir diez PCs físicas en la oficina, incluida una notebook de gráfica integrada, y usar el certificado interno. La prueba de voz usa pistas silenciosas en dos páginas locales con HTTPS y WSS.

### Repetir las mediciones en la revisión 0.9.0

Ejecutá `npm run capacity`, `node test/views.js perfiles` y `npm run budget` en ese orden. Para verificar el resto usá `node test/pages.js`, `npm run pressure`, `npm run capacity:render`, `node test/views.js corte` y `npm run soak`. Para repetir el bloqueo, extraé la [referencia 0.8.0](dist/Turno-Cero-LAN-0.8.0.zip) en `.tmp/p7-reference` y ejecutá `npm run compare -- --stall`. El SHA-256 de la referencia es `AB3652933F5AE1F375DA476F485D22C20516738EA3F4EBEDE08F5D64B6B612E2`.

Con la referencia ya extraída, ejecutá `node test/join.js --previous` y `npm run join` por separado. En PowerShell elegí Chrome con `$env:BROWSER="chrome"` y repetí ambos comandos para Edge con `$env:BROWSER="msedge"`. En la candidata se exige un worker activo, RTT máximo inferior a 100 ms en ambos tramos y separación entre estados inferior a 150 ms en el tramo con pausa.

La [vista previa](capturas/p7/Cero-Tickets.mp4) se genera con `node test/showcase.js`, Chrome y FFmpeg locales. Dura 21 segundos, usa poses programadas en el motor y se guarda fuera del ZIP.

[Grupo en Dársena](capturas/p7/grupo-0.webp) · [Grupo en Azotea](capturas/p7/grupo-1.webp) · [Marcador 5v5](capturas/lan-5v5.jpg) · [Conexión de equipo](capturas/voz.jpg)

El [informe inicial](INVESTIGACION.md) compara motores y describe la 0.1. El HTML incluye los avisos de Three.js y Barlow. El ZIP conserva la licencia de ws. Escenarios, personajes y armas usan geometría original. Los efectos se prepararon con Sound. [Créditos de recursos locales](assets/CREDITOS.md).
