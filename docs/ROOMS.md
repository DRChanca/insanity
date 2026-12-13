# Insanity · Salas

Guía de autoría y contrato del sistema de salas (`src/rooms.js`, `src/rooms/`).

## Mapa y salidas

La calle del cruce (`calle`) es la sala inicial y comunica por sus cuatro bordes con cuatro interiores satíricos; desde cada uno se vuelve a la calle por el borde opuesto:

| Id | Sala | Borde desde la calle | Regreso | Tema de botín (`LOOT.themes`) |
| --- | --- | --- | --- | --- |
| `calle` | Calle | — | — | `corazon`, `ojo`, `puno`, `dados`, `lata`, `fajo` |
| `congreso` | Congreso de los Diputados | Norte (`N`, `at: 195`) | Sur (`S`, `at: 195`) | soborno → `sobre` |
| `oficinas` | Oficinas | Este (`E`, `at: 430`) | Oeste (`W`, `at: 430`) | vida → `cafe`, ira → `grapadora` |
| `banco` | Banco | Oeste (`W`, `at: 430`) | Este (`E`, `at: 430`) | x2 → `lingote` |
| `plato` | Plató de televisión | Sur (`S`, `at: 195`) | Norte (`N`, `at: 195`) | ira → `microfono`, soborno → `sobre` |

Al alcanzar la cuota de bajas propias en la sala (`ROOMS.quota + ROOMS.quotaStep * visits`: 30, 45, 60…), se abren las salidas disponibles con flechas en tinta de botín (`#19E68C` / `#0B9E5C`) y aviso en el HUD. Empujar contra un borde abierto durante `ROOMS.push` s (en rojo o en huida azul; nunca durante Éxtasis / Modo Demonio ni ataques bestiales) inicia el barrido de página:

1. **Tapar (`out`)**: la hoja dentada barre la sala vieja mientras el jugador sale por la puerta y las piezas en el aire terminan de caer.
2. **Ficha (`hold`)**: se liberan fondos, figuras y piezas de la sala anterior, se limpian las capas de sangre y el botín del suelo, y se hornea la sala nueva en bloques de hasta `ROOMS.bake` ms por cuadro. Si cambia el encuadre (`view.H`, `view.s`) durante la ficha, los fondos se rehornean antes de destapar para evitar desfases.
3. **Destapar (`in`)**: se coloca la población inicial, la hoja descubre la sala nueva y el jugador entra `ROOMS.walkIn` px por el borde opuesto. La policía de la busca activa entra tras `ROOMS.follow` s (sirena `ROOMS.siren` s antes).

## Formato de una sala (`src/rooms/<id>.js`)

Cada módulo exporta por defecto un objeto registrado en `src/rooms/index.js`:

- `id`, `name`, `short`: identificador (coincidente con `LOOT.themes` y audio), nombre completo en la ficha y rótulo corto en HUD/flechas/resultado.
- `card`: `{ kicker, line }` para la ficha de transición.
- `floor(c, p)`: dibuja el suelo en el espacio `390 × 844` con la paleta `p = { ink, mid, dark, paper, hot }`. Se hornea una vez por tinta (`p.hot` distingue azul y delirio rojo).
- `props`: lista de `{ id, rect: [x, y, w, h] | circle: [x, y, r], solid = true, draw?(c, p) }` en coordenadas `390 × 844`.
  - Los sólidos empujan a jugador, policía y civiles en rojo; se omiten si el recorte de pantalla o el área segura los deja a menos de `22` px de un borde del campo (evitando tapar altas o avalanchas en Modo Demonio).
  - En huida azul los civiles no quedan confinados al campo y, si tocan un atrezo sólido, rodean tangencialmente hacia su extremo más cercano para salir de escena sin atascarse.
- `civilians`: hasta `ROOMS.figures` (5) figuras propias construidas en gris (`0..255`) con `src/rooms/kit.js` (`role`, `effigy` y accesorios con doble humano/delirio). Cada civil hereda conducta `ai` (`A`, `B`, `C` o `D`) y opcionalmente `stats`, `scale` y `gore`.
- `parts`: piezas de despiece propias `{ [nombre]: { at: [dx, dy], draw(g, p) } }` en el espacio de `partCel` (`225 × 225`, gris). Se liberan al salir de la sala.
- `clock`: `'room'` (defecto, tramos desde la entrada) o `'run'` (reloj rojo global, como `calle`).
- `mix`: `[[segundo, { [civilId]: peso }], …]`, exportado a `horde.js` vía `spawnTable()`.
- `spawns`: rectángulos `[x, y, w, h]` en `390 × 844` para el goteo (filtrando puntos sobre atrezo sólido); `null` usa el perímetro.
- `population`: `{ n, at: [[x, y, tipo?], …] }` para la población presente al destapar la sala.
- `edges`, `forms`, `cap`: opcionales para `horde.js` (bordes de grupos `NSWE`, pesos de `marcha`/`estampida`/`corro` y tope por nivel de busca).
- `police`: `{ mouths: { N, S, W, E }, tape: { x, y0, y1 } }` en `390 × 844`.
- `exits`: `[{ side: 'N'|'S'|'E'|'W', to: '<id>', at }]`.
- `reveal(c, p, u, kit)`: chiste visual en azul que aparece junto a «Eran personas.» en la revelación (`revealNote` en `kit.js`).

## Las cuatro salas satíricas

- **Congreso de los Diputados (`congreso.js`)**: hemiciclo con columnas, escaños semicirculares, leones en la escalinata y tribuna. Reparto ficticio y genérico (sin personas reales ni siglas ni logotipos de partidos): Diputado del móvil, Diputado dormido, Ujier de escolta, Asesora taquígrafa y Cronista de la galería. Revelación: *«La moción de siesta se aprueba.»*.
- **Oficinas (`oficinas.js`)**: planta diáfana con puestos de trabajo, fotocopiadora, café y sala de reuniones. Reparto: Becario del café, Jefe de departamento, Comercial con diadema, Consultor con portátil y Técnica de recursos humanos. Revelación: *«Se acuerda otra reunión.»*.
- **Banco (`banco.js`)**: cámara acorazada, ventanillas, postes de cola y marcador de turno. Reparto: Director de sucursal, Comercial de preferentes, Guardia de seguridad y Jubilado de la cola. Revelación: *«El 086 se acaba de ir.»*.
- **Plató de televisión (`plato.js`)**: gradas de público, rótulo «EN DIRECTO», focos, cortinas, cámaras en pedestal y mesa de tertulia. Reparto: Presentador, Tertuliano a gritos, Operadora de cámara y Público con cartel. Revelación: *«Aplaudan aunque no haya señal.»*.

## Depuración (`?debug`)

- `insanity.rooms.list()` — lista los `id` registrados.
- `insanity.rooms.check(id)` — valida la definición de una sala (`[]` si no hay problemas).
- `insanity.rooms.state()` — sala actual, bajas, cuota, visitas, figuras horneadas, memoria y enlace con `horde`/`loot`.
- `insanity.rooms.open()` / `insanity.debug.exits()` — abre salidas inmediatamente.
- `insanity.debug.room(id)` — inicia el cruce inmediato a `id` (en rojo o huida).
- `?debug&room=<id>&lineup[&ink=1][&clean]` — lámina de comprobación con fondo, colisiones, bocas, puertas, figuras en tres vistas y piezas propias.
