# Insanity · Salas · Descenso por los 9 Círculos

Guía de autoría y contrato del sistema de salas (`src/rooms.js`, `src/rooms/`).

## Descenso secuencial: salidas sólo arriba (`'N'`) o a la derecha (`'E'`)

La partida comienza en el **Vestíbulo** (`calle`) y desciende de forma secuencial a través de los **9 Círculos del Infierno de Dante** (`totalCircles: 9`), hasta culminar en **Cocito** (`bossRoom: true`, sin salida física: termina al derrotar a Lucifer).

Toda sala con salida usa **exclusivamente** `side: 'N'` (arriba, `at: 195`) o `side: 'E'` (derecha, `at: 420`), alternando; se entra siempre por el borde opuesto (`'S'` abajo o `'W'` a la izquierda), con el arco de entrada alineado en la misma cota (`x 195` / `y 420`). `check(room)` rechaza cualquier otra salida, un `at` distinto y cualquier atrezo sólido que invada el umbral (franja de `140 px` desde el borde, `±(ROOMS.gate + 12)` en el eje de la puerta).

El cruce es ágil: `ROOMS.push = 0.08` s empujando contra el umbral abierto, de media anchura `ROOMS.gate = 58` px.

Todas las salas con salida exigen una cuota propia `quota >= 20`, respetando la regla de verosimilitud del ranking global (`src/ranking-rules.js`: `rooms <= 1 + kills / 20`).

| # | ID canónico (`LOOT.themes` / audio) | Romano | Sala (latín) | Cuota | `phenomenon` | Salida | Entrada | `bossRoom` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | `calle` | — | VESTIBVLVM | 20 | `vestibulo` | `'N'` → `limbo` | — | `false` |
| 1 | `limbo` | `I` | LIMBVS | 22 | `limbo` | `'E'` → `lujuria` | `'S'` | `false` |
| 2 | `lujuria` | `II` | LVXVRIA | 24 | `lujuria` | `'N'` → `gula` | `'W'` | `false` |
| 3 | `gula` | `III` | GVLA | 26 | `gula` | `'E'` → `avaricia` | `'S'` | `false` |
| 4 | `avaricia` | `IV` | AVARITIA | 28 | `avaricia` | `'N'` → `ira` | `'W'` | `false` |
| 5 | `ira` | `V` | IRA | 30 | `ira` | `'E'` → `herejia` | `'S'` | `false` |
| 6 | `herejia` | `VI` | HAERESIS | 34 | `herejia` | `'N'` → `violencia` | `'W'` | `false` |
| 7 | `violencia` | `VII` | VIOLENTIA | 38 | `violencia` | `'E'` → `fraude` | `'S'` | `false` |
| 8 | `fraude` | `VIII` | FRAVS | 42 | `fraude` | `'N'` → `cocito` | `'W'` | `false` |
| 9 | `cocito` | `IX` | COCYTVS | 0 | `cocito` | *(ninguna, `[]`)* | `'S'` | `true` |

### Alias legados (`LEGACY_ALIAS`)

Para no romper atajos ni pruebas anteriores, `src/rooms.js` exporta `LEGACY_ALIAS` y lo resuelve en `get()`, `start()`, `swap()`, `spawnTable()`, `init()` y todos los comandos de `debug`:

- `oficinas` → `limbo`
- `plato` → `lujuria`
- `banco` → `avaricia`
- `congreso` → `fraude`

## Cuota, salidas y barrido de página

Al alcanzar `room.quota` bajas propias en la sala (nunca en `cocito`, donde `bossRoom === true` bloquea toda apertura de salidas), se abre el umbral de salida (`'N'` o `'E'`) con flecha en tinta de botín (`#19E68C` / `#0B9E5C`), rótulo del destino en latín (`room.toward`: `AD LIMBVM`, `AD LVXVRIAM`… `AD COCYTVM`) y aviso `EXITVS PATET` en el HUD. Empujar contra la puerta abierta durante `ROOMS.push` s (en rojo o en huida azul; nunca durante Éxtasis / Modo Demonio ni ataques bestiales) inicia el barrido de página:

1. **Tapar (`out`)**: la hoja dentada barre la sala vieja en la dirección de la salida mientras el jugador cruza el umbral y las piezas en el aire terminan de caer.
2. **Ficha (`hold`)**: se liberan fondos, figuras y piezas de la sala anterior, se limpian las capas de sangre y el botín del suelo, y se hornea el círculo nuevo en bloques de hasta `ROOMS.bake` ms por cuadro mientras se imprime la ficha con `card.kicker`, `room.name` y la cita dantesca (`card.line`).
3. **Destapar (`in`)**: se coloca la población inicial (`population.at`), la hoja descubre el círculo nuevo y el jugador entra `ROOMS.walkIn` px por el borde opuesto (`OPP['N'] === 'S'`, `OPP['E'] === 'W'`), a la altura del arco de entrada. La policía de la busca activa llega tras `ROOMS.follow` s (sirena `ROOMS.siren` s antes).

### Marea azul: obligar a moverse

En cuanto se abre un camino (`R.open` en `'red'` o `'flight'`; nunca en `cocito`) arranca la **marea azul**: tras un aviso de `ROOMS.blueWarn = 0.6` s, el azul cobalto (`PALS[0]`) llena la pantalla en `ROOMS.blueTimeout = 13` s desde el extremo **opuesto** a la salida abierta:

- salida `'N'` → de abajo (`view.H`) hacia arriba (`view.T + UI.band`);
- salida `'E'` → de izquierda (`0`) a derecha (`W`).

La cuenta se detiene durante el barrido (`transitioning()`), el Modo Demonio y los ataques bestiales (`game.js` no llama a `rooms.step` en esos estados) y se reinicia limpia a `0` al cruzar. `blueWave()` devuelve `{ active, side, u, front, inBlue, urgent }`; `render.js` la dibuja sobre el mundo y bajo flechas de salida, amenazas y HUD (plancha grabada con filo dentado de 3 px como la ruptura, tramado, filete oscuro y galones hacia la salida; sin deriva con movimiento reducido). El HUD cambia a `EXITVS PATET · FVGE ↑` / `→`, que late cuando `urgent`.

Consecuencias (`game.js`): tras el frente (`inBlue`) en rojo la locura cae `ROOMS.blueDrain = 0.36`/s y el paso se frena a `ROOMS.blueSlow = 0.88×`; si la marea completa (`u >= 1`) antes de cruzar, la Insanity se apaga (`world.madness = 0`, `world.ink = 0`, `app.src = 'lucidity_timeout'`) y se pierde al instante: caída → revelación → resultado. `app.god` la vuelve inofensiva.

### Contrato con audio, combate y botín

- **Audio**: al iniciar, cambiar o llegar a una sala (`init` / `start` / `swap` / `arrive`), `src/rooms.js` invoca defensivamente `music.setRoom?.(room.id, { circle, roman, phenomenon, bossRoom, totalCircles, visits, name })`. Compatible tanto con firmas antiguas (`setRoom(id)`) como con receptores extendidos.
- **Horda**: `spawnTable(room)` entrega `{ id, mix, defs, points, edges, forms, cap }` a `horde.js`, resolviendo alias legados.
- **Botín**: `loot.setTheme(room.id)` selecciona el tema de `LOOT.themes[room.id]` para los **10 IDs canónicos** (`calle`, `limbo`, `lujuria`, `gula`, `avaricia`, `ira`, `herejia`, `violencia`, `fraude`, `cocito`), con respaldo en `calle` si falta alguno. `check(room)` informa de claves faltantes en `LOOT.themes` sin romper al importar.
- **Metadatos expuestos**: `TOTAL_CIRCLES` / `totalCircles` (`9`), `get(id)`, `resolveId(id)`, `info(room)`, `quota(room)`, `emit(room)`, `summary()` y `debug.state()` exponen `circle`, `roman`, `phenomenon`, `bossRoom` y `totalCircles: 9`.

## Formato de una sala (`src/rooms/<id>.js`)

Cada módulo exporta por defecto un objeto registrado en `src/rooms/index.js`:

- `id`, `name`, `short`, `toward`: identificador canónico, nombre latino en la ficha (`Limbus`), rótulo corto en HUD/resultado (`LIMBVS`) y letrero de la flecha que lleva a la sala (`AD LIMBVM`). Todo texto visible de una sala va en latín.
- `circle` (`0..9`), `roman` (`''`, `'I'`…`'IX'`), `quota` (`>= 20` o `0` en `cocito`), `phenomenon`, `bossRoom` (`boolean`).
- `card`: `{ kicker, line }` para la ficha de transición.
- `floor(c, p)`: dibuja el grabado Doré en `390 × 844` con la paleta `p = { ink, mid, dark, paper, hot }`. Se hornea una vez por tinta (`p.hot` distingue tinta azul humana y delirio rojo).
- `props`: lista de `{ id, rect: [x, y, w, h] | circle: [x, y, r], solid = true, draw?(c, p) }` en `390 × 844`.
  - Los sólidos empujan a jugador, policía y civiles en rojo; se omiten si el recorte de pantalla o el área segura los deja a menos de `22` px del borde del campo (`shapes()`).
  - En huida azul los civiles rodean tangencialmente los sólidos (`skirtProp()`) para salir de escena sin atascarse.
- `civilians`: 4–5 figuras propias (`<= ROOMS.figures`) construidas en gris (`0..255`) con `src/rooms/kit.js` (`role`, `effigy` y accesorios con forma humana azul / delirio rojo).
- `parts`: piezas de despiece propias `{ [nombre]: { at: [dx, dy], draw(g, p) } }` en el espacio de `partCel` (`225 × 225`, gris). Se liberan al salir de la sala.
- `clock`, `mix`, `spawns`, `population: { n, at }`, `edges`, `forms`, `cap`, `police: { mouths, tape }`, `exits` (`[{ side: 'N', to, at: 195 }]` o `[{ side: 'E', to, at: 420 }]`).
- Puertas (`kit.js`): `exitGate(c, p, 'N' | 'E', rótulo, rótuloRojo)` dibuja dintel, vano y gradas en el borde de salida; `entryArch(c, p, 'S' | 'W', …)` el arco de llegada en el borde opuesto; `titleBand(c, p, …)` una cartela superior sin puerta para las salas que salen por la derecha. Ambas puertas limpian su umbral con reserva de papel.
- `reveal(c, p, u, kit)`: cartela azul satírico-dantesca en la revelación (`revealNote` en `kit.js`, `maxW: 196`).

## Los 10 escenarios del descenso

> Los repartos y citas se describen aquí en castellano; en pantalla todos los nombres, rótulos de suelo, fichas y revelaciones están en latín (p. ej. *«Nec salvati nec damnati: exspectant.»*).

0. **Calle · Vestíbulo (`calle.js`)**: cruce peatonal clásico que actúa como puerta al Infierno (*«Relinquite omnem spem, vos qui intratis.»*). Abre arriba (`'N'`) hacia el Limbo tras 20 bajas.
1. **Círculo I · Limbo (`limbo.js`)**: peristilo de mármol agrietado y pupitres neutros con columnas rotas y estatuas partidas. Reparto: Burócrata neutro, Poeta tibio, Sabio sin fe, Recadero del limbo y Sátira de mármol. Revelación: *«Ni salvados ni condenados: en espera.»*.
2. **Círculo II · Lujuria (`lujuria.js`)**: salón barroco y plató azotado por la borrasca (*bufera*), focos, cortinajes desgarrados, espejos y plumas. Reparto: Seductor de salón, Vanidosa del espejo, Adulador a gritos, Mirón de cámara y Cortesano del aplauso. Revelación: *«Aplaudan aunque el viento los arrastre.»*.
3. **Círculo III · Gula (`gula.js`)**: lodazal bajo lluvia eterna con mesas de banquete destrozadas, charcos y trípode de Cerbero. Reparto: Glotón del festín, Devorador del barro, Sumiller ahogado, Comensal insaciable y Maestresala del fango. Revelación: *«La cuenta se paga bajo lluvia fría.»*.
4. **Círculo IV · Avaricia (`avaricia.js`)**: bóveda acorazada de Pluto, montañas de monedas y carriles circulares enfrentados de avaros y pródigos. Reparto: Avaro del saco, Pródigo derrochador, Director de bóveda, Vigilante del tesoro y Usurero de la cola. Revelación: *«Todo el oro bajo la luna no da reposo.»*.
5. **Círculo V · Ira (`ira.js`)**: pantano de la Estigia ante las almenas de hierro de Dite, barca de Flegias, rocas de paso y burbujas de los acidiosos. Reparto: Iracundo del barro, Rebotero de Flegias, Acidioso hundido, Pendenciero de orilla y Vigía de Dite. Revelación: *«Bajo el fango aún burbujea el rencor.»*.
6. **Círculo VI · Herejía (`herejia.js`)**: necrópolis ardiente de Dite con sepulcros de piedra abiertos y llamas perpetuas. Reparto: Heresiarca en llamas, Falso profeta, Epicúreo de la tumba, Agitador del dogma y Guardián de lápidas. Revelación: *«Las tapas quedarán abiertas hasta el fin.»*.
7. **Círculo VII · Violencia (`violencia.js`)**: ribera hirviente del Flegetonte, árboles retorcidos del bosque de los suicidas y arenal bajo lluvia de brasas. Reparto: Tirano del río, Centauro flechero, Árbol doliente, Blasfemo en la arena y Saqueador del vado. Revelación: *«De cada rama rota brotan palabras y sangre.»*.
8. **Círculo VIII · Fraude (`fraude.js`)**: hemiciclo de Malebolge con diez fosas concéntricas, púlpito del falso consejo, gárgolas, pozos simoníacos y serpientes. Reparto: Adulador de escaño, Simoníaco de fosa, Malebranche del látigo, Ladrón de serpientes y Falso consejero. Revelación: *«La moción del engaño se aprueba por unanimidad.»*.
9. **Círculo IX · Cocito (`cocito.js`, `bossRoom: true`)**: gran lago helado concéntrico (CAINA, ANTENORA, PTOLOMAEA, IVDECCA) con grietas radiales y esquirlas de hielo, sin salida física. Reparto: Traidor de Caína, Traidor de Antenora, Traidor de Ptolomea y Sombra de Judeca. Revelación: *«De aquí salimos a volver a ver las estrellas.»*.

## Depuración (`?debug`)

- `insanity.rooms.list()` — lista los 10 `id` canónicos en orden de descenso.
- `insanity.rooms.aliases()` — devuelve `LEGACY_ALIAS`.
- `insanity.rooms.get(id)` / `insanity.rooms.info(id)` — obtiene definición o metadatos (resuelve alias legados).
- `insanity.rooms.check(id)` — valida la definición de una sala (`[]` si no hay problemas).
- `insanity.rooms.state()` — sala actual, `circle`, `roman`, `phenomenon`, `bossRoom`, `totalCircles`, bajas, cuota, visitas, figuras horneadas y enlace con `horde`/`loot`.
- `insanity.rooms.open()` / `insanity.debug.exits()` — abre salidas inmediatamente (bloqueado en `cocito`).
- `insanity.rooms.blueWave(u)` / `insanity.debug.blueWave(u)` — pone la marea azul en `u` (`0…1`), abriendo la salida si hace falta; con `debug.god(false)` y `u = 1` la partida se pierde en el siguiente paso.
- `insanity.debug.room(id)` — inicia el cruce inmediato a `id` (acepta alias legados).
- `?debug&room=<id>&lineup[&ink=1][&clean]` — lámina de comprobación con fondo, colisiones, bocas, puertas, figuras en tres vistas y piezas propias.
