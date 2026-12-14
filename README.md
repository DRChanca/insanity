# Insanity

Juego arcade para móvil, en vertical y con un solo pulgar. Un paseo de 8,4 segundos en tinta azul por un cruce peatonal mientras sube la tensión y el nocturno de Chopin se degrada; después la plancha se vuelve roja, entra el metal y el protagonista ve a los transeúntes como figuras de un apocalipsis de estampa antigua y a la policía como una hueste alada. No hay botón de ataque: golpea solo a quien tiene al alcance. La partida alterna fases rojas (matar) con huidas azules de lucidez (sobrevivir a la policía sin poder atacar). Todo lo que ocurre queda impreso en la calle. Al morir, el mundo vuelve al azul y los mismos restos se leen como lo que eran: «Homines erant.» Todo el texto del juego está en latín (salvo el logotipo `Insanity`).

**Contiene violencia gráfica extrema.**

Diseño: [`docs/DESIGN.md`](docs/DESIGN.md) · Arte: [`docs/ART.md`](docs/ART.md) y la prueba de imprenta [`docs/art/concept.html`](docs/art/concept.html) · Sonido: [`docs/AUDIO.md`](docs/AUDIO.md).

## Cómo jugar

- Toca la pantalla al terminar la carga: el logotipo cae como una prensa (con sonido si está activado).
- Arrastra en cualquier parte de la pantalla para caminar: el pulgar fija un mando flotante donde se apoya. Un segundo dedo no mueve nada.
- En rojo, el personaje ataca solo. Las bajas desbloquean poderes, multiplicadores, anillos de multikill y rachas hasta `PROVIDENTIA!`. Recoge los objetos verde flúor pasando sobre ellos (incluidos `MAGNES` y `NOVA`).
- Al llenar la ira se dispara un ataque automático. Se alternan `IVDICIVM`, `FVLMEN` y `STRAGES`.
- El Modo Demonio (`DAEMONIVM`) llega por sorpresa: no hay medidor visible y el umbral de bajas se sortea en secreto (entre 18 y 36) cada vez. La tinta se invierte durante cuatro segundos y sólo una fina regla de hueso indica cuánto queda. Puedes moverte entre la multitud sin recibir daño. Al acabar vuelves al rojo.
- Al cumplir la cuota de bajas de cada mapa se abre una salida, siempre arriba o a la derecha (alternas): sigue la flecha para descender por los **9 Círculos del Infierno de Dante** (`Vestíbulo` → `I Limbo` → `II Lujuria` → `III Gula` → `IV Avaricia` → `V Ira` → `VI Herejía` → `VII Violencia` → `VIII Fraude` → `IX Cocito`), cada uno con enemigos, grabado Doré y fenómenos propios.
- En cuanto se abre la salida empieza la **marea azul**: el azul inunda la pantalla desde el lado opuesto a la salida (de abajo arriba o de izquierda a derecha) en 13 s. Quedarte detrás del frente te roba locura y te frena; si te cubre del todo antes de cruzar, la Insanity se apaga y pierdes.
- En el **Círculo IX (Cocito)** aguarda el jefe final **Lucifer** en 3 fases: derrótalo para salir a volver a ver las estrellas y sellar la partida con **PROVIDENTIA · IX/IX CIRCVLI**.
- Al terminar puedes consultar la clasificación mundial.
- «Pausa» arriba a la derecha (`In mora` · `Perge` · `Ad initium`). Al cambiar de aplicación o de pestaña la partida se pausa sola.
- Se juega en vertical; en horizontal todo se congela hasta que vuelvas a girar el móvil.
- En escritorio el juego es una columna centrada y se juega con el ratón (arrastrar con el botón izquierdo). Intro o espacio también pasan la pantalla de carga. Con Esc puedes pausar y reanudar la partida.

## Ejecutarlo en local

El juego usa módulos ES y Canvas 2D. Para probarlo con Node y una clasificación local en memoria, ejecuta desde la raíz del proyecto

```sh
node tools/ranking-dev-server.mjs --host 127.0.0.1 --port 8000
```

Puedes abrir <http://localhost:8000/>. La primera carga hornea las figuras y la sangre (medio segundo en un portátil, uno o dos en un móvil); la pantalla «IMPRIMENS» muestra el avance.

## Probarlo en un móvil de la misma red wifi

1. Arranca el servidor escuchando en todas las interfaces:
   ```sh
   node tools/ranking-dev-server.mjs --host 0.0.0.0 --port 8000
   ```
2. Averigua la IP local del ordenador:
   - macOS: `ipconfig getifaddr en0` (o `en1` si el ordenador usa otra interfaz wifi);
   - Linux: `hostname -I`;
   - Windows: `ipconfig` (línea «Dirección IPv4»).
3. Con el móvil en la misma wifi, abre `http://<esa-IP>:8000/` (por ejemplo `http://192.168.1.34:8000/`).
4. Pon el móvil en vertical y toca «Tange ut intres». Si no oyes nada, comprueba «Sonus · Ita» y el volumen multimedia. Con `?debug` puedes consultar el estado del audio tras el primer toque.

Si no carga:
- el cortafuegos del ordenador debe permitir conexiones entrantes al puerto 8000 (macOS pregunta la primera vez que Node escucha; acepta);
- algunas redes de invitados o de empresa aíslan los dispositivos entre sí: prueba con el punto de acceso del propio móvil;
- tras cambiar código, recarga sin caché (en iPhone basta con cerrar la pestaña y abrirla de nuevo).

### Como aplicación a pantalla completa

- **iPhone / iPad (Safari):** Compartir → «Añadir a pantalla de inicio». Se abre sin barras, con el icono impreso y el papel como fondo.
- **Android (Chrome):** menú ⋮ → «Añadir a pantalla de inicio». Con el manifiesto se abre a pantalla completa y bloqueada en vertical. Instalarla como aplicación (no sólo un acceso directo) exige servirla por HTTPS; en la wifi local basta el acceso directo.

### Depurar desde el ordenador

- **iPhone:** Ajustes → Safari → Avanzado → «Inspector web»; conecta el cable y en Safari del Mac usa el menú Desarrollo → tu iPhone.
- **Android:** activa la depuración USB, conecta el cable y abre `chrome://inspect` en Chrome del ordenador.
- Con `?debug` en la URL (`http://<IP>:8000/?debug`) se expone `window.insanity` para la consola.

## Estructura

- `index.html` — página única: metadatos de pantalla de inicio, papel y rótulo de carga antes de que lleguen los módulos.
- `manifest.webmanifest`, `icon.svg`, `assets/icons/` — manifiesto e iconos (la I de Times con trama, una sola tinta).
- `src/config.js` — todos los números ajustables, espejo de DESIGN.md.
- `src/main.js` — arranque, pantalla de carga y puerta «Tange ut intres», bucle, visibilidad, giro y tamaño.
- `src/view.js`, `src/input.js` — lienzo lógico 390 × H, márgenes seguros, densidad; mando flotante y botones.
- `src/game.js` — máquina de estados, pasos fijos, combate, cadena, ciclo de locura y secuencias.
- `src/rooms.js`, `src/rooms/` — motor de descenso, salidas alternas `'N'`/`'E'`, marea azul y los 10 mapas secuenciales (`calle` y los 9 Círculos de Dante `limbo`..`cocito`).
- `src/boss.js`, `src/inferno.js`, `src/juice.js` — jefe final Lucifer (3 fases), fenómenos vivos por círculo y capa dopamínica (multikills, rachas, popups y fiebre).
- `src/art/` — código de dibujo (trama, figuras, piezas, sangre, Modo Demonio, Lucifer en `bossfx.js` y fenómenos/estrellas en `infernofx.js`).
- `src/gore.js` — capas persistentes de la calle, vuelos, charcos, pisadas y secado.
- `src/entities.js`, `src/police.js` — civiles, caminantes, director de altas; busca, oleadas, escalones, balas y francotirador.
- `src/render.js`, `src/hud.js` — dibujo del mundo, cambios de plancha, HUD y pantallas.
- `src/audio/` — motor Web Audio, recetas de efectos y música por estado.

Con `?debug` en la URL se expone `window.insanity.debug` (nivel de busca, reloj, locura, vida, inmortalidad, congelar imagen, `blueWave(u)` para la marea azul) para pruebas; en juego normal no existe.

## Pruebas

```sh
for f in src/*.js src/art/*.js src/audio/*.js src/rooms/*.js tools/*.mjs; do node --check "$f" || exit 1; done
node tools/smoke-mobile.mjs            # con playwright-core y Chrome instalados
REDUCED=1 node tools/smoke-mobile.mjs  # con movimiento reducido
```

`tools/smoke-mobile.mjs` recorre el juego en un móvil emulado: salidas sólo `'N'`/`'E'` en todo el descenso, marea azul (dirección y derrota por tiempo), Modo Demonio sin medidor y con umbral aleatorio, los 9 Círculos, Lucifer en 3 fases, victoria y resultado, sin errores de consola ni de red. `SHOTS=<carpeta>` guarda capturas.

## Créditos y licencias

Código, gráficos y efectos de sonido generados por el propio juego. Consulta la procedencia y las licencias de la música en [`assets/audio/LICENSES.md`](assets/audio/LICENSES.md).
