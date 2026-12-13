# Combate y Modo Demonio (Éxtasis)

El Modo Demonio se activa automáticamente al acumular 40 bajas propias en rojo (sin botón). Al alcanzar el 78 % de carga (`ECSTASY.warnAt`), se activa una pre-avalancha que eleva el tope de civiles (+36, máx. 92) y genera oleadas de 2–3 civiles acelerados (`e.rush`, velocidad ×1,35) por los bordes disponibles. Las bajas de un ataque bestial cuentan para la carga. Las bajas propias durante Modo Demonio suman puntos ×2 (`ECSTASY.scoreMul`, además de cadena y botín ×2), curación, busca y progreso de poderes, y pueden soltar botín.

El jugador conserva el mando durante 4 s de juego visible, se mueve a 1,85 veces su velocidad base y elimina al instante en 360° a los enemigos a 82 px, incluidos los que llevan escudo, sin hitstop. Las balas que alcanzan al jugador (`p.r + BULLET.r + 6`) se evaporan al instante sin hacer daño. Durante los primeros 3,25 s del Modo Demonio la avalancha sigue alimentando la calle cada 0,09 s para sostener la matanza. Al acabar los 4 s se concede gracia de salida segura (`0,85 s` de inmunidad, limpieza de balas a `< 120 px`, empuje hacia fuera de enemigos a `< 58 px` y reinicio de punterías policiales).

Durante el negro se conservan la locura y la ira. El botín de locura e ira se puede recoger al volver a rojo. La pausa detiene el reloj del Modo Demonio. Los ataques bestiales se disparan automáticamente tras `BESTIAL.auto` (`0,35 s`) sin requerir botón (`¡JUICIO!`, `¡BOMBA!`, `¡MATANZA!`), y nunca se solapan con Modo Demonio ni con transiciones de sala.

## Dibujo y HUD

- `S` de `src/ecstasy.js` expone `active`, `t` en segundos transcurridos, `charge` entre 0 y 1, `kills` para el contador de la activación y `avalanche` (`true` en pre-avalancha o durante el tramo de avalancha activa en rojo). La fase sigue siendo `red` y la tinta de base sigue siendo `1`. Para el reloj visible, usar `ECSTASY.time - S.t`.
- `world.strike` informa de `dir`, `t`, `sector`, `range`, `side` y `demon` (`true` durante Modo Demonio, con `sector: TAU`, `range: ECSTASY.range`, `side: 0`).
- El cambio de modo dispara `music.ecstasy` en ambos sentidos, con `music.extasis` como compatibilidad.

## Pruebas desde `?debug`

En la consola, `insanity.debug.play()` salta a la ruptura. Ya en rojo se pueden comprobar estos casos con `insanity.debug`.

| Llamada | Resultado |
| --- | --- |
| `ecstasy()` | Llena la carga y activa Modo Demonio si el momento lo permite. |
| `ecstasyCharge(39)` | Deja una baja para la activación natural (y activa pre-avalancha). |
| `ecstasyState()` | Devuelve una copia del estado de `ecstasy.S`. |
| `ecstasy(false)` | Termina la activación en curso. |
| `horde(60)`, `group('corro')` | Rellena la sala o fuerza una formación. También se aceptan `marcha` y `estampida`. |
| `power(7)`, `loot('furia', 0, 0)` | Concede un escalón o suelta un objeto a los pies del jugador. |
| `rage()`, `bestial()` | Carga la ira o dispara el siguiente ataque de la rotación. |
| `room('oficinas')` | Fuerza un cruce si el jugador está en una fase compatible. |
