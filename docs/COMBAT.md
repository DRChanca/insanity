# Combate, Infierno vivo, Lucifer y Dopamina ×500

## Ritmo de combate y Modo Demonio (Éxtasis)

- **Cadena y Frenesí**: la ventana de cadena es de `2,3 s` (`CHAIN.time`), el multiplicador escala cada 4 bajas hasta `×5`, y el Frenesí se activa a partir de `12` bajas seguidas (`CHAIN.frenzyFrom`).
- **Modo Demonio (`src/ecstasy.js`, `DAEMONIVM`)**: sin medidor visible. Se activa por sorpresa al acumular un **umbral oculto y aleatorio** `S.target` de bajas propias en rojo, sorteado entre `ECSTASY.minKills = 18` y `ECSTASY.maxKills = 36` en cada `reset()` y en cada entrada/salida del Demonio. La pre-avalancha arranca en `S.avalancheAt` (sorteado en `0,80…0,92` del umbral; `+42` civiles de tope, máx. `96`, oleadas cada `0,14 s` con `e.rush` a `×1,4` de velocidad). Dura `4,5 s` visibles a `×1,92` de velocidad y siega automática en `360°` a `88 px`, evaporando balas enemigas; en el HUD sólo queda la cabecera negra (`T + 70`) con `DAEMON`, `N CAEDES` y una regla de hueso de `3 px` (`T + 66`) que se consume. Al salir otorga `0,9 s` de gracia, limpia balas en `130 px` y empuja enemigos a `62 px`. `ecstasy.charge(999)` y `debug.ecstasy(true)` siguen siendo deterministas.
- **Poderes (`src/powers.js`)**: desbloqueo ágil a lo largo del descenso por los Círculos I–IX (`10, 25, 45, 75, 110, 150, 195` bajas — siempre con holgura respecto al límite `powers <= kills / 5` de `src/ranking-rules.js`).
- **Ataques Bestiales (`src/bestial.js`)**: carga acelerada (`1/32` por civil, `1/10` por agente, `×1,35` en frenesí) y disparo automático tras `0,35 s` (`IVDICIVM!`, `FVLMEN!`, `STRAGES!`), sin solaparse con Modo Demonio ni con transiciones de sala.
- **Hordas por Círculo (`src/horde.js`)**: `H.setCircle(0..9)` escala la densidad y cadencia conforme el jugador desciende; en Cocito (`circle = 9`) el tope se modera (`14`, `22` en avalancha) para mantener legible la arena de Lucifer.

## Capa de Dopamina ×500 (`src/juice.js`) y Botín (`src/loot.js`)

Todas las cartelas, multikills y etiquetas están en latín: rachas `CAEDES!`, `FVROR!`, `INFERNALIS!`, `APOCALYPSIS!`, `PROVIDENTIA!` (`SERIES ×N`); multikills `DVPLVM!`, `TRIPLVM!`, `ATROX ×N!`, `LANIENA ×N`; botín `VITA +25`, `INSANIA`, `IRA`, `PVNCTA ×2`, `FVROR`, `MVNVS · VIGILES −1`, `MAGNES`, `NOVA`; poderes `FALX`, `IMPETVS`, `HASTA`, `TONITRVS`, `QVATTVOR BRACHIA`, `SPECVLVM`, `AVRA`; golpes a Lucifer `SPECVLVM`, `FVLMEN`, `IVDICIVM`, `STRAGES`, `TONITRVS`, `HASTA`, `IMPETVS`.

Cotas superiores sin solape (sin medidor de Demonio): banda `T + 0…68`, barra del jefe `T + 72…96`, insignias de botín `T + 79…94` (`T + 101…116` con jefe), sello de poder centrado en `T + 126` (`T + 148` con jefe), cartela de fase de Lucifer desde `T + 120` y cartelas de racha desde `T + 98` (`T + 128` con jefe); `FIELD.top = 80`.

- **`src/juice.js`** gestiona `S = { popups, rings, banner, camPunch, fever, bestStreak }` con pools acotados (`popups <= 24`, `rings <= 14`).
  - `onKills(count, x, y, pts, chain, frenzy)` emite anillos de impacto, popups de multikill (`sfx('multikill')` desde `count >= 2`), incremento de `fever` (`0..1`), `camPunch` (nulo si `view.reduced`) y banners de hito en `5` (*CAEDES!*), `15` (*FVROR!*), `30` (*INFERNALIS!*), `50` (*APOCALYPSIS!*) y `80` (*PROVIDENTIA!*) con `sfx('racha_hito')`.
- **Botín (`src/loot.js`)**:
  - `LOOT.themes` cubre los **10 círculos** (`calle`, `limbo`, `lujuria`, `gula`, `avaricia`, `ira`, `herejia`, `violencia`, `fraude`, `cocito`) además de alias heredados (`oficinas`, `congreso`, `banco`, `plato`).
  - **2 botines nuevos**:
    - **`iman`**: activa atracción magnética durante `7 s` (`S.iman`), atrayendo todo el botín del suelo hacia el jugador (`sfx('botin_iman')`). También existe un leve magnetismo pasivo a `< 54 px`.
    - **`nova`**: onda expansiva de `185 px` que limpia balas enemigas, daña enemigos cercanos (`120`) y golpea a Lucifer (`220`) con `sfx('botin_nova')`.

## Fenómenos vivos por Círculo (`src/inferno.js`)

`S = { kind, circle, t, particles, vortices, strikes, boulders, pillars, geysers }` con `particles.length <= 48`. Todos los fenómenos respetan `view.reduced`, tienen aviso claro (`>= 0,8 s`), nunca aparecen en el cuadro 0 (`t < 1,2 s`) y nunca dañan al jugador en fase azul.

| Círculo | ID | `kind` | Fenómeno activo en rojo |
| --- | --- | --- | --- |
| 0 | `calle` | `vestibulo` | Cenizas ambientales |
| I | `limbo` | `limbo` | Niebla/bruma errante |
| II | `lujuria` | `lujuria` | `vortices`: remolinos de viento que desvían levemente sin dañar |
| III | `gula` | `gula` | `strikes` (`hail`): impactos de granizo helado telegrafiados |
| IV | `avaricia` | `avaricia` | `boulders`: cantos dorados con aviso que aplastan enemigos y sueltan chispas |
| V | `ira` | `ira` | `geysers` (`styx`): géiseres del Estigia tras aviso |
| VI | `herejia` | `herejia` | `pillars` (`fire`): columnas de fuego tras aviso |
| VII | `violencia` | `violencia` | `geysers` (`phlegethon`): géiseres hirvientes del Flegetonte |
| VIII | `fraude` | `fraude` | `strikes` (`whip`): latigazos/relámpagos de Malebolge |
| IX | `cocito` | `cocito` | Ventisca helada (arena reservada al combate contra Lucifer) |

## Jefe Final: Lucifer (`src/boss.js`, Círculo IX · Cocito)

- Al entrar en `cocito` (`room.bossRoom`), la policía convencional queda desactivada (`police.setDisabled(true)`), se invoca `boss.spawn()` y, al cerrar la ficha de sala, arranca `music.boss?.(1)`.
- **3 Fases (`maxHp = 3600`)**:
  1. **Fase I (`> 66 %` HP) — *SOLIVM GLACIEI***: barridos helados (`ray`), anillos de escarcha (`ring`) e invocación de súbditos si faltan enemigos para alimentar curas/Modo Demonio/botín.
  2. **Fase II (`66 %–33 %` HP) — *TRES FACIES PRODITIONIS***: ráfagas de proyectiles helados (reflejables con *Espejo*), fisuras cruzadas (`fissure`) y lluvia de botín de recompensa al cambiar de fase.
  3. **Fase III (`< 33 %` HP) — *IMPERATOR ABYSSI***: doble rayo + anillo, embestida helada que deja `trail`, ráfagas radiales y lluvia de súbditos/orbes.
- Cada cambio de fase llama `music.boss?.(phase)`, `sfx('boss_fase')`, `juice.banner(...)`, `juice.punch(...)`, aplica empuje de seguridad y limpia proyectiles cercanos.
- **Dañable por todo el arsenal**: golpe cuerpo a cuerpo (`combat.strike`), Modo Demonio, `acometida`, `lanza`, `trueno`, `brazos`, `espejo` (balas reflejadas), `aura`, ataques bestiales (`hostia`, `bomba`, `matanza`) y botín `nova`.
- **Muerte y Victoria**: al llegar a `hp <= 0`, se limpian telegraphs, hazards y balas enemigas, suena `music.boss?.('death')` + `sfx('boss_muerte')`, y durante `3,2 s` estallan 5 `deathBlasts` escalonadas. Al terminar (`S.deathDone = true`), `game.js` transiciona a `phase = 'victory'` (`3,4 s` de cielo estrellado dantesco + `HUD.victoryBand?.(...)`, `music.boss?.('victory')`, `sfx('victoria')`) y después a `'result'` con `victory: true` y `circlesCleared: 9`.

## Compatibilidad con el antitrampas de Supabase (`src/ranking-rules.js`)

- En `combat.kills()`, el multiplicador efectivo sobre `world.score` se acota a `<= 10` (`mult_max = 10`) y los puntos base a `<= 600` (civil) / `<= 1500` (agente), garantizando que ninguna combinación de cadena + `x2` + Modo Demonio viole `runProblem()`.
- La cuota mínima por sala (`ROOMS.quota = 24`, `quotaStep = 4`) mantiene siempre `rooms <= 1 + kills / 20`.
- En la victoria sobre Lucifer, el jefe se contabiliza como baja suprema (`kills += 1`, `agents += 1`) y el bono de `+15 000` se acota contra la fórmula exacta de `ranking-rules.js`, pasando `runProblem(run) === null` incluso con pocas bajas previas.

## Pruebas desde `?debug`

En la consola, `insanity.debug.play()` salta a la ruptura. Ya en rojo:

| Llamada | Resultado |
| --- | --- |
| `spawnBoss()` | Entra en modo Cocito sin policía e invoca a Lucifer. |
| `hurtBoss(1200)` / `killBoss()` | Daña o derrota a Lucifer para probar fases, explosiones y victoria. |
| `circle('avaricia')` | Activa un fenómeno de círculo (`calle`..`cocito` o `0..9`). |
| `victory()` | Transiciona directamente a la secuencia de victoria. |
| `ecstasy()` / `ecstasyCharge(999)` | Activa o prepara Modo Demonio (el umbral real es oculto y aleatorio: `999` lo llena siempre). |
| `blueWave(0.5)` | Pone la marea azul en `u` (abre la salida si hace falta); con `god(false)` y `blueWave(1)` se pierde al instante. |
| `horde(60)` / `group('corro')` | Rellena la sala o fuerza una formación (`marcha`, `estampida`, `corro`). |
| `power(7)` / `loot('iman')` / `loot('nova')` | Concede escalón de poder o suelta botín a los pies del jugador. |
| `rage()` / `bestial()` | Carga la ira o dispara el siguiente ataque bestial. |
| `room('cocito')` | Fuerza un cruce de sala si está registrada. |
