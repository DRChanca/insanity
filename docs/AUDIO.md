# Insanity · Sonido

En azul suena un nocturno de Chopin y una calle. El nocturno se pudre a medida que sube la tensión y se corta 280 ms antes de la ruptura. En rojo entra metal a compás con el cambio de plancha y cada cuerpo que se abre se oye entero: golpe, hueso, desgarro, chorro, pieza que cae. Al morir, el metal se para como una cinta. Cuando aparece «Eran personas.», el nocturno sigue exactamente donde se había cortado: la música no paró nunca; quien dejó de oírla fue él.

La música son tres archivos (ver `assets/audio/LICENSES.md`). Todo lo demás se sintetiza con Web Audio. Los tiempos de estado son los de DESIGN.md; si un tiempo de este documento contradice a DESIGN, manda DESIGN.

Nadie ha escuchado este diseño. Los niveles de la sección 5 están medidos sobre renders de escenas guionizadas (sonoridad, pico verdadero, trabajo del limitador, enmascaramiento por bandas), pero medir no es escuchar: ver «Sin verificar» al final.

## 1. Archivos de música

| Archivo | Contenido | Duración | Canales | Tamaño | Sonoridad | Pico |
|---|---|---:|---|---:|---:|---:|
| `assets/audio/chopin_nocturno_op9_n2.m4a` | Chopin, Nocturno op. 9 n.º 2, primeros 64,8 s (Musopen, CC0) | 64,81 s | mono | 540 kB | −20,0 LUFS | −1,7 dBFS |
| `assets/audio/metal_160.m4a` | «Heavy Dungeon», MintoDog (CC0). Bucle de 64 compases de 4/4 a 160 pulsos/min | 96,85 s (bucle 96,000) | estéreo | 1,46 MB | −20,1 LUFS | −8,8 dBFS |
| `assets/audio/metal_200.m4a` | «Heavy Boss Battle 1», MintoDog (CC0). Bucle de 90 compases de 4/4 a 200 pulsos/min | 108,85 s (bucle 108,000) | estéreo | 1,61 MB | −20,0 LUFS | −9,8 dBFS |

Total 3,44 MiB. Formato único: **AAC-LC en contenedor M4A, 44,1 kHz**. `decodeAudioData` lo descodifica en Safari de iOS y en Chrome de Android (los dos objetivos); Ogg Vorbis y Opus no son fiables en Safari de iOS, y a 64–112 kbit/s AAC degrada menos que MP3 las guitarras distorsionadas. Los tres están normalizados a −20 LUFS; las diferencias de nivel entre estados se hacen con las ganancias de la sección 5, nunca reescalando archivos.

**Constantes de las pistas**

| | `metal_160` | `metal_200` |
|---|---:|---:|
| Pulso | 0,375 s | 0,300 s |
| Compás (4 pulsos) | 1,500 s | 1,200 s |
| Longitud de bucle `L` | 96,000 s | 108,000 s |

**Estructura de los archivos de metal y puntos de bucle.** Cada archivo es: 0,100 s de silencio digital + el bucle completo + los primeros 0,750 s del bucle repetidos. Los descodificadores AAC añaden o quitan un retardo inicial distinto en cada navegador, así que los puntos de bucle se calibran tras descodificar:

1. Buscar en el canal 0 la primera muestra con |x| > 0,02 dentro de los primeros 0,5 s. Su tiempo es `loopStart` (≈ 0,1006 s en la descodificación de referencia). Si no se encuentra, usar 0,100.
2. `loopEnd = loopStart + L`.
3. `source.loop = true`, `source.loopStart`, `source.loopEnd`, y arrancar siempre con `source.start(cuando, loopStart + posición)`.

La cola repetida garantiza que el salto de `loopEnd` a `loopStart` cae sobre audio idéntico (correlación medida ≥ 0,996) aunque el descodificador desplace todo unas decenas de milisegundos. `playbackRate` del metal vale siempre 1 salvo en la caída; así la posición musical es `(ctx.currentTime − tInicioPista) mod L` y el pulso se calcula sin acumular error. Usar siempre el reloj de audio, nunca el reloj rojo de simulación: las congelaciones de impacto detienen la simulación y no la música.

**Nocturno.** Primera nota a ≈ 0,06 s del archivo, fundido de salida grabado en los últimos 3,0 s. No es un bucle: al acabar, esperar 2,0 s de silencio y volver a empezar desde 0. Mantener `nocPos`, la posición en segundos dentro del archivo, sumando en cada cuadro `dt × tasaBase` mientras suena (los vaivenes de la sección 3.2 promedian cero y no se integran).

**Memoria.** Descodificados a 44,1 kHz en coma flotante: nocturno 11 MB, `metal_160` 34 MB, `metal_200` 38 MB; 84 MB si los tres están cargados. Crear el contexto con `new AudioContext({ sampleRate: 44100, latencyHint: 'interactive' })` para evitar el remuestreo a 48 kHz (+9 %). Modo de memoria reducida (activarlo si `navigator.deviceMemory` existe y es ≤ 2): tras descodificar cada pista de metal, mezclarla a un `AudioBuffer` mono (0,5 L + 0,5 R) y soltar el estéreo; el total baja a 47 MB.

## 2. Arquitectura

### 2.1 Grafo

```
nocturno ─► cadena de degradación (3.2) ─┐
metal ─► filtros de estado (3.4) ────────┼─► musGanancia ─► musAgacha ─┐
respaldo sintético (2.5) ────────────────┘                             │
                                                                       │
voces de gore ─► busGore (saturador suave) ──┐                         │
voces de armas ─► busArmas ──────────────────┤                         │
golpes, pasos, latido ─► busCuerpo ──────────┼─► sfxGanancia ──────────┼─► preMaestro ─► maestro ─► limitador ─► destino
presencias, sirenas, calle ─► busAmbiente ───┤                         │
envíos ─► reverberación ─► revRetorno ───────┘                         │
                                                                       │
voces de interfaz ─► busUI ────────────────────────────────────────────┘
```

| Nodo | Tipo | Valor |
|---|---|---|
| `musGanancia` | Gain | Nivel de música por estado (tabla 5.1) |
| `musAgacha` | Gain | 1 en reposo; lo mueven solo las reglas de agachado (5.2) |
| `busGore` | Gain 1,0 → WaveShaper `suave` | — |
| `busArmas` | Gain 0,9 | — |
| `busCuerpo` | Gain 0,8 | — |
| `busAmbiente` | Gain 0,7 | — |
| `busUI` | Gain 0,8 | No pasa por agachados ni filtros de estado |
| `revRetorno` | Gain 0,5 | Salida de un único ConvolverNode |
| `sfxGanancia` | Gain 1,0 | — |
| `bombeo` | Gain | Entre `musAgacha` y `preMaestro`. 1 en reposo; sólo lo mueve el bombeo de frenesí (3.4), para no pisar los agachados |
| `maestro` | Gain 0,70 | 0 con el sonido apagado o durante la rampa de pausa. Era 0,85: medido, con 0,85 el limitador recortaba más de 1 dB el 66–84 % del tiempo en rojo (5.1) |
| `pasoAltoMaestro` | BiquadFilter highpass 30 Hz, Q 0,707 | Entre `maestro` y `limitador`. Lo que hay por debajo de 30 Hz (colas de K1, K9, ruptura, parada de cinta) no lo reproduce ningún altavoz de teléfono y sólo hacía trabajar al limitador; quita también la continua |
| `limitador` | DynamicsCompressor | umbral −6 dB, rodilla 0, ratio 20, ataque 0,003 s, relajación 0,12 s. El DynamicsCompressor de Web Audio aplica una ganancia de compensación automática que no se puede quitar: con estos valores ≈ +3,4 dB a todo lo que no llega al umbral. Las sonoridades de 5.1 son medidas después de él |

Recursos compartidos, creados una vez al crear el contexto:

- **Ruidos**: tres búferes mono de 2 s, reproducidos en bucle desde un desplazamiento aleatorio. `B` blanco (uniforme en ±1). `R` rosa (filtro de Kellet sobre blanco, normalizado a pico 1). `M` marrón (`y += 0,02 × blanco; y *= 0,998`, normalizado a pico 1).
- **Curvas de WaveShaper** de 1024 puntos: `suave` y = tanh(1,5x)/tanh(1,5); `sucia` y = tanh(4x); `rota` y = tanh(12x). Sobremuestreo `'2x'` solo en `rota`.
- **Reverberación**: respuesta estéreo de 0,9 s generada: ruido blanco × exp(−t/0,28), pasado por un polo simple `y += 0,35 (x − y)`, canales con semillas distintas, fundido lineal en los últimos 50 ms, normalizada a energía 1. (Era 1,2 s; la cola entre 0,9 y 1,2 s está por debajo de −32 dB y la convolución cuesta un 25 % menos.)
- **Q de los filtros.** Todos los Q de este documento son Q lineales (0,7 ≈ Butterworth). En Web Audio el Q de `lowpass` y `highpass` es resonancia en dB: el código lo convierte con 20·log10(Q). En `bandpass`, `peaking` y `notch` se usa tal cual.
- **Panorama**: toda voz con posición usa StereoPanner con `pan = clamp((x − 195)/195, −1, 1) × 0,6`. Jugador, interfaz, latido y música no se panoramizan.
- **Atenuación por distancia** al jugador para voces de enemigos: ganancia × `clamp(1 − (d − 80)/290, 0,25, 1)` (1 hasta 80 px, 0,25 desde 300 px).

### 2.2 Voces, límites y robo

Una voz es una instancia de una receta (puede contener varios osciladores). Hay dos clases:

- **Lechos persistentes**, fuera del reparto y nunca robados: nocturno, metal, latido, tráfico, lecho de sirena, ralentí de tanqueta, coro de la hueste, lecho de matanza, pitido de oído, lecho de sala, éxtasis. Máximo uno de cada.
- **Voces de un disparo**: reserva de **28** simultáneas (calidad baja: 16), con tope por categoría:

| Categoría | Tope | Contenido |
|---|---:|---|
| gore | 14 | Componentes de baja K1–K8, pisadas en sangre, lluvia bestial, `extasis_golpe` |
| armas | 6 | Disparos, avisos, porra, escudo, silbidos, impactos de bala, `tanqueta_fuera` |
| golpe | 3 | Puñetazos del jugador, daño recibido |
| presencia | 3 | Altas, voces y maniobras de civiles, puertas, radio, salas, horda |
| pasos | 2 | Pisadas secas del jugador y de otros |
| botin | 3 | Marca, suelta, aviso, caducidad y recogida de botín |
| poder | 2 | Poderes de combate y ataques bestiales (los de tiempo parado van al bus `bestia`, sin filtro `frz`) |
| interfaz | 2 | Aparte: no cuenta en los 28 ni puede ser robada |

Prioridad de 1 (máxima) a 12 en la tabla 5.3. Al pedir una voz:

1. Si la categoría está en su tope, robar dentro de la categoría la de peor prioridad; a igualdad, la más antigua.
2. Si la reserva global está llena, robar la de peor prioridad de cualquier categoría; a igualdad, la más antigua.
3. Si la candidata a ser robada tiene mejor prioridad que la voz nueva, descartar la nueva.

Robar es rampa lineal de ganancia a 0 en 5 ms, luego `stop()` y desconexión. Toda voz se desconecta al terminar su envolvente, incluidos sus envíos a reverberación y su panoramizador (medido: sin eso, el grafo vivo crecía unos 1100 nodos por minuto; ahora vuelve a 25–45 nodos en cada portada o paseo durante una partida de 10 minutos).

Cada componente de una baja (K1, K2, K3, cada chorro K4, cada K6, K5b, K7, K8, K9) es una voz propia con su prioridad de 5.3; así el robo sacrifica antes los adornos (K5–K7, prioridad 10) que el golpe y el hueso. Las balas de una misma ráfaga y su cola comparten una sola voz.

**Calidad baja.** Si la media del tiempo de cuadro supera 20 ms durante 2 s, activar hasta el final de la partida: reserva 14, gore 7, armas 4, sin envíos a reverberación (y la entrada de la convolución se desconecta, para que deje de procesar) y sin componentes K6 y K7.

### 2.3 Desbloqueo, iOS en modo silencio, pausa y visibilidad

- **Creación y desbloqueo.** El contexto se crea y se reanuda de forma síncrona dentro del manejador del primer toque («Toca para entrar», «Empezar», «Sonido · Sí», «Continuar» o «Volver al inicio»), siempre respetando `insanity.audio.v1` (`A.on`). En ese mismo manejador: quitar la marca de pausa antes de reanudar (evita que `onstatechange` vuelva a suspender el contexto al salir de pausa), fijar la sesión de audio, crear `AudioContext({ sampleRate: 44100, latencyHint: 'interactive' })`, llamar a `ctx.resume()`, reproducir un búfer silencioso de 1 muestra y arrancar el `<audio>` mudo en iOS.
- **Modo silencio en iOS.** Para que el juego suene aunque el iPhone tenga el interruptor físico en silencio (respetando siempre la opción «Sonido · Sí/No» del juego):
  1. Si existe `navigator.audioSession`, fijar `type = 'playback'` antes de crear el contexto y en cada gesto confiable mientras `A.on` esté encendido; al pasar a «Sonido · No» devolverlo a `'ambient'`.
  2. En iOS (Safari y PWA), mantener además un `<audio>` no silenciado (`muted = false`, `playsinline`, `loop`) con un WAV PCM de 16 bits / 8 kHz de 0,1 s de silencio digital exacto (todo ceros), porque en varias versiones de WebKit `audioSession.type = 'playback'` no basta por sí solo para despertar el canal de reproducción con Web Audio. Sólo se crea y reproduce cuando `A.on && !A.paused && !A.going`; se pausa inmediatamente en pausa, ocultación de pestaña (`visibilitychange`) o al apagar el sonido.
- **Red de seguridad de gestos.** En `touchstart`, `touchend`, `pointerdown`, `pointerup`, `click` y `keydown` (fase de captura, sólo `e.isTrusted`): si ya existe contexto, `A.on` es verdadero y el juego no está en pausa ni apagándose, reforzar `audioSession`, reanudar si `ctx.state !== 'running'` y asegurar el `<audio>` mudo en iOS. Nunca crea el contexto si el sonido está apagado.
- **Pausa manual o pérdida de visibilidad** (DESIGN suspende audio, relojes y puntero): marcar `A.paused = true`, pausar el `<audio>` mudo, bajar `maestro` a 0 con `setTargetAtTime(0, ahora, 0,008)` y 40 ms después `ctx.suspend()`. Si acaba de sonar `ui_pausa`, la rampa empieza 30 ms más tarde para que el clic se oiga. Los 40 ms se miden en el reloj de audio (`ended` de una fuente muda programada a ahora + 0,04), con `setTimeout` sólo de respaldo y contador de generación para anular suspensiones obsoletas.
- **Continuar**: `unlock()` / `music.resume()` limpian `A.paused`, fijan `audioSession`, llaman a `ctx.resume()`, `poke()` y `silentTag(true)` dentro del toque; `maestro` sube a 0,70 con rampa lineal de 60 ms. Al volver la visibilidad no se reanuda nada: se espera a «Continuar».
- **Interrupción de iOS** (`ctx.state === 'interrupted'`, llamada entrante): tratarla como pérdida de visibilidad. Si iOS devuelve el contexto a `'running'` al terminar la llamada mientras `A.paused` sigue activo (o `A.on` es falso), `onstatechange` pausa el `<audio>` mudo y vuelve a llamar a `ctx.suspend()`.
- **Volver al inicio desde pausa**: parar todas las voces y lechos sin rampa, reanudar el contexto y el canal iOS (`resumeAudio`), y arrancar portada (3.1).
- Ningún sonido se programa con `setTimeout`. Los desfases de hasta 150 ms dentro de una receta se programan en el reloj de audio en el momento del disparo. Todo lo que esté más lejos lo dispara el evento de simulación correspondiente.

### 2.4 Sonido apagado

Preferencia en `localStorage` bajo `insanity.audio.v1`: `'1'` encendido, `'0'` apagado; ausente o inválido equivale a encendido. Si el almacenamiento falla, conservar en memoria.

Con el sonido apagado: no se crea el contexto, no se descargan los archivos de música y toda llamada de sonido retorna sin hacer nada. El juego no cambia en nada más: ni tiempos, ni vibración de imagen, ni sustituto háptico.

Al pasar a «Sonido · Sí» en portada: crear o reanudar el contexto (es un gesto válido), `maestro` a 0,85, sonar `ui_si`, lanzar la carga de música y empezar el nocturno cuando esté listo. Al pasar a «Sonido · No»: sonar `ui_no`, y 90 ms después `maestro` a 0 en 30 ms, parar todas las fuentes y `ctx.suspend()`. El conmutador solo existe en portada, así que no hay cambios a mitad de partida.

`prefers-reduced-motion` no modifica el audio.

### 2.5 Carga de música

1. **Al arrancar la página**, si el sonido está encendido: `fetch` como `ArrayBuffer`, en serie y en este orden: nocturno, `metal_160`, `metal_200`. No necesita gesto. Guardar los bytes.
2. **Al crear el contexto**: descodificar el nocturno; al terminar, descodificar `metal_160`. Usar la forma con retrollamadas de `decodeAudioData` envuelta en promesa.
3. **`metal_200`** se descodifica al alcanzar el nivel de busca 2.
4. Un fallo de red o de descodificación marca la pista como fallida. Se reintenta una sola vez en el siguiente «Reintentar» o «Empezar».

Qué suena si una pista no está:

| Falta | Comportamiento |
|---|---|
| Nocturno al empezar el paseo | El paseo suena solo con la calle. Si queda listo antes del segundo 4,2, entra en la posición `tiempo de paseo` con fundido de 400 ms y ya con la degradación que corresponda. Después del segundo 4,2 no entra. |
| Nocturno en la revelación | Solo vuelve el tráfico (3.7). |
| `metal_160` en la ruptura | **Pulso de respaldo** (abajo) desde la ruptura +480 ms. Cuando la pista esté lista, entra en el siguiente múltiplo de 1,5 s contado desde ruptura +480 ms, desde la posición 0 del bucle; el respaldo se funde en 50 ms. Si falló, el respaldo dura toda la partida. |
| `metal_200` al nivel 4 | Seguir con `metal_160` usando las ganancias de nivel 4–5 y cambiar en el primer compás múltiplo de 4 en que esté lista. |

**Pulso de respaldo** (160 pulsos/min, lecho persistente hacia `musGanancia`): bombo en cada pulso (seno 110→45 Hz en 120 ms, pico 0,5, ataque 1 ms); zumbido de dos dientes de sierra a 55,0 y 82,4 Hz → WaveShaper `rota` → paso bajo 900 Hz Q 1, ganancia 0,12, troceado en corcheas (cada 187,5 ms la ganancia sube a 1 con constante 1,5 ms y cae a 0,3 con constante 40 ms desde 6 ms después; el salto instantáneo de la versión anterior se medía como un clic por corchea). Programarlo con el mismo planificador que el latido (4.9).

## 3. Música por estado

Notación de tiempo: `R` es el instante de inicio de la ruptura, `C` el de la caída, `V` el de la revelación.

### 3.1 Portada

- Nocturno limpio: tasa 1, sin filtros, `musGanancia` 1,0. Arranca cuando el contexto está desbloqueado y el búfer listo; en la primera visita eso ocurre con el toque «Toca para entrar». Con la prensa de portada (4.12) el nocturno espera a que termine el coro, o se agacha −14 dB si ya sonaba.
- Al llegar desde «Volver al inicio»: el nocturno que venía sonando en resultado continúa sin corte; `musGanancia` sube de 0,5 a 1,0 en 600 ms y el tráfico se funde en 600 ms.
- Sin efectos, salvo los de interfaz.

### 3.2 Paseo (8,4 s)

Al entrar: si el nocturno ya suena y `nocPos` ≤ 50 s, sigue sin cortes. Si `nocPos` > 50 s, o no sonaba, arrancar desde 0 (con fundido cruzado de 250 ms si sonaba) para que el fundido final del archivo no caiga dentro del paseo.

Cadena del nocturno: `fuente → pasoBajo → pasoAlto → cortes (Gain) → [seco + (Gain 4 → WaveShaper sucia → Gain 0,5) × mojado] → nivel (Gain) → musGanancia`. Dos osciladores senoidales (vaivén 0,6 Hz y trémolo de cinta 7,3 Hz) pasan cada uno por un Gain de profundidad y se suman a `fuente.playbackRate`.

Sea `s` el estrés de la partitura de DESIGN (interpolado linealmente entre filas) y `c(x) = clamp(x, 0, 1)`. Actualizar cada cuadro con `setTargetAtTime(valor, ahora, 0,05)`:

| Parámetro | Fórmula |
|---|---|
| Tasa base (tempo y tono juntos) | `1 − 0,10 · c((s−0,25)/0,75)²` |
| Profundidad del vaivén, 0,6 Hz (sobre la tasa) | `0,03 · c((s−0,10)/0,90)^1,5` |
| Profundidad del trémolo de cinta, 7,3 Hz | `0,008 · c((s−0,44)/0,56)²` |
| Paso bajo, frecuencia | `16000 · (300/16000)^x`, con `x = c((s−0,10)/0,88)^1,3` |
| Paso bajo, Q | `0,7 + 3,3x` |
| Paso alto, frecuencia (Q 0,7) | `20 · 9^c((s−0,65)/0,35)` |
| Saturación, mezcla mojada | `0,6 · c((s−0,44)/0,56)`; seco = 1 − mojado |
| Nivel | `1 − 0,45 · c((s−0,44)/0,54)` |
| Cortes | Cada 100 ms, con probabilidad `0,5 · c((s−0,65)/0,35)`, bajar el Gain de cortes a 0,05 durante 40–140 ms aleatorios (rampas de 4 ms). Mínimo 120 ms entre cortes. |
| Pitido de oído (lecho: senos 6200 y 6253 Hz, a `busAmbiente`) | ganancia de cada seno `0,035 · c((s−0,65)/0,33)²` |

Valores resultantes en las filas de la partitura:

| Segundo | Estrés | Tasa (cents) | Vaivén | Trémolo | Paso bajo / Q | Paso alto | Cortes por tic | Saturación | Nivel | Pitido |
|---:|---:|---|---:|---:|---|---:|---:|---:|---:|---:|
| 0 | 0 | 1,000 (0) | 0 | 0 | 16000 Hz / 0,7 | 20 Hz | 0 | 0 | 1,00 | 0 |
| 1,4 | 0,10 | 1,000 (0) | 0 | 0 | 16000 / 0,7 | 20 | 0 | 0 | 1,00 | 0 |
| 2,8 | 0,25 | 1,000 (0) | 0,0020 | 0 | 10740 / 1,0 | 20 | 0 | 0 | 1,00 | 0 |
| 4,2 | 0,44 | 0,994 (−11) | 0,0070 | 0 | 5040 / 1,7 | 20 | 0 | 0 | 1,00 | 0 |
| 5,6 | 0,65 | 0,972 (−50) | 0,0143 | 0,0011 | 1850 / 2,5 | 20 | 0 | 0,22 | 0,82 | 0 |
| 7 | 0,84 | 0,938 (−111) | 0,0224 | 0,0041 | 670 / 3,3 | 65 | 0,27 | 0,43 | 0,67 | 0,012 |
| 8,12 | 0,98 | 0,905 (−172) | 0,0290 | 0,0074 | 300 / 4,0 | 158 | 0,47 | 0,58 | 0,55 | 0,035 |

Lectura: hasta el segundo 2,8 el piano está intacto. Entre 2,8 y 4,2 pierde brillo y empieza a mecerse. A los 5,6 suena detrás de una pared, medio tono caído y ronco. A los 7 se entrecorta y queda una banda estrecha y resonante. A los 8,12 es un hilo desafinado bajo el latido.

La calle del paseo (tráfico, timbre, claxon, latido, pasos) está en 4.10 y sigue la misma partitura.

**Segundo 8,12 (DESIGN: «Cortar sonido»).** Todo lo que suena —nocturno, tráfico, latido, pitido, pasos— va a ganancia 0 con rampa lineal de 5 ms y se detiene. Guardar `nocCorte = nocPos`. Quedan 280 ms de silencio absoluto hasta la ruptura. En esos 280 ms no suena nada, tampoco los pasos.

**«Saltar».** Suena `ui_toque`; en el mismo instante se corta todo igual (5 ms) y se guarda `nocCorte`. La ruptura empieza de inmediato, sin los 280 ms de vacío.

### 3.3 Ruptura (480 ms)

Capturar `tR = ctx.currentTime` al empezar la ruptura y programar todo de una vez sobre el reloj de audio:

| Instante | Sonido | Receta |
|---|---|---|
| R+0 | Chasquido de plancha | `B` sin filtro, 3 ms, pico 0,9, ataque 0, caída lineal. A `busCuerpo`. |
| R+0 → R+470 | Caída de subgrave | Seno 160→28 Hz exponencial en 420 ms; pico 0,9, ataque 2 ms, sostenido hasta R+440, a 0 en R+470. |
| R+0 → R+470 | Subida de ruido | `B` → paso banda 200→7000 Hz exponencial en 470 ms, Q 1,5→6 lineal; ganancia 0,05→0,5 exponencial en 470 ms. |
| R+0 → R+470 | Cuerda que revienta | Cinco dientes de sierra a 311,13 Hz × [1; 1,012; 0,988; 2,01; 0,5] (mi bemol, la tónica del nocturno), todos con glissando de +700 cents en 470 ms → WaveShaper `rota` → paso bajo 3500 Hz. Ganancia 0,03→0,22 exponencial. |
| R+180 y R+270 | Doble registro | El Gain común de las tres capas anteriores cae a 0 en 2 ms, se mantiene 20 ms y vuelve en 2 ms. Coincide con la sobreimpresión de la plancha entre 180 y 270 ms (ART). |
| R+470 | Corte | Gain común a 0 en 3 ms. 7 ms de nada. |
| **R+480** | **Entra el metal** | `metal_160` con `start(tR + 0,480, loopStart)`: compás 1, pulso 1, a nivel pleno, sin fundido. Es también el cero del reloj rojo. |
| R+480 | Refuerzo de entrada | Seno 70→35 Hz en 500 ms, pico 0,8, ataque 1 ms + `B` paso alto 5000 Hz, pico 0,3, ataque 1 ms, caída 900 ms. A `busCuerpo`. |

`musGanancia` salta a 1,40 (nivel 0 de la tabla 5.1) en R+470, mientras no hay música sonando. El latido rojo (4.9) empieza en R+480 sobre el pulso 1.

La ruptura que viene de «Reintentar» es idéntica: `ui_toque`, corte de 5 ms de nocturno y tráfico, `nocCorte = nocPos`, y la tabla anterior desde R+0.

### 3.4 Rojo: escalera de metal cada vez más heavy (bucles CC0 + capas originales sintetizadas)

Cadena del metal: `[bucle CC0 + capas originales a compás] → sum → estanteBajo (lowshelf 90 Hz) → estanteAlto (highshelf 5000 Hz) → bolsillo (peaking 2400 Hz, Q 0,8, 0 dB en reposo) → pasoBajoEstado (lowpass, 20000 Hz Q 0,7 en reposo) → pasoAltoEstado (highpass, 20 Hz) → [seco × (1 − 0,5·envío) + (Gain 3 → WaveShaper sucia → Gain 0,12) × envío] → musGanancia`.

El envío de suciedad está compensado en sonoridad: el camino saturado sale a 0,12 y el seco cede la mitad del envío, de modo que la saturación endurece el timbre sin disparar la sonoridad ni aplastar el limitador.

**Afinación medida de los cinco bucles CC0.** `metal_160.m4a`, `metal_200.m4a`, `metal_206.m4a` y `metal_226.m4a` tienen centro tonal en **Mi menor / Mi frigio** (E2 = 82,41 Hz, quinta B2 = 123,47 Hz, segunda menor F2 = 87,31 Hz, tritono A♯2 = 116,54 Hz); `metal_190.m4a` está en **Do menor / Do frigio** (C2 = 65,41 Hz, quinta G2 = 98,00 Hz, C♯2 = 69,30 Hz). Cada escalón afina automáticamente su riff palm-mute y su realimentación a la pista activa.

**Puntos de escalada roja.** En cada partida en rojo se acumulan puntos:

`pts = bajas × 1 + segundosEnRojo / 3 + salas (+12 nueva / +4 revisita) + poderes (+8) + ataquesBestiales (+15)`

Los umbrales de los **5 escalones** son `[0, 25, 65, 120, 200]` (tope `u = 1` en 290). Además de la busca (`heatFloor = [0, 0, 1, 2, 3, 4]`), la **profundidad de círculo del descenso de Dante** (`circle` 0..9 vía `music.setRoom(id, info)`) fija un suelo mínimo de escalón y avance (`circleFloor = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]`, `circleUFloor = [0, 0,45, 0, 0,55, 0, 0,55, 0, 0,60, 0,25, 0,80]`), y el jefe final Lucifer fija suelo 3 (Fase 1) o 4 (Fases 2–3). Sólo se mantienen descodificados el nocturno, el escalón que suena y el siguiente (los anteriores se liberan de RAM al completar el cambio).

**Escalones de metal:**

| Escalón | Nombre | Bucle CC0 | `musGanancia` (u=0) | Estante bajo / alto | Suciedad | Capas originales sintetizadas a compás |
|---:|---|---|---:|---|---:|---|
| 0 | Crudo | `metal_160` (160, Mi) | 1,20 | 0 / −3 dB | 0,00 | Desde `u ≥ 0,5`: subgrave en pulso 1. Desde `u ≥ 0,75`: doble bombo en pulso 4 cada 2 compases |
| 1 | Pesado | `metal_190` (190, Do) | 1,25 | +1 / −1 dB | 0,08 | Subgrave pulso 1; doble bombo pulso 4 (`u ≥ 0,7` cada compás); **octava fuzz** (0,35→0,55); **riff palm-mute** C2+G2 en pulsos 1 y 3 |
| 2 | Thrash | `metal_200` (200, Mi) | 1,32 | +2 / +0,5 dB | 0,16 | Subgrave pulsos 1 y 3; doble bombo 1–2 pulsos; octava fuzz (0,55→0,80); **palm-mute en galope** de corcheas con acento frigio; **plato china industrial** en pulsos 1 y 3 |
| 3 | Brutal | `metal_206` (206, Mi) | 1,38 | +2,5 / +1,5 dB | 0,22 | Subgrave 1 y 3; doble bombo pulsos 3 y 4; octava fuzz (0,75→0,95); palm-mute en galope→corcheas continuas; **plato china** a cada pulso; **realimentación disonante** E4+A♯4 cada 2 compases |
| 4 | Infierno | `metal_226` (226, Mi) | 1,44 | +3 / +3 dB | 0,30 | Subgrave 1 y 3; **doble bombo continuo en semicorcheas** (`u ≥ 0,35`); octava fuzz 1,0; palm-mute continuo con tritono E2+A♯2; plato china a cada pulso; realimentación disonante plena |

**Capas originales sintetizadas (osciladores permanentes por cadena, sin crear nodos por pulso):**

1. **Octava fuzz (`fz`)**: graves de la propia pista (`PB 200 Hz`) → rectificador de onda completa (`|x|`, octava arriba) → `PA 110 Hz` → ganancia 6 → `WaveShaper rota` → `PB 2400 Hz` (pico `0,15`).
2. **Golpe de subgrave (`sub`)**: seno `64→30 Hz` → `WaveShaper suave` (pico `0,34`).
3. **Doble bombo en semicorcheas (`dk`)**: seno `160→46 Hz` (pico `0,19`) + chasquido `B` `PA 2500 Hz` (pico `0,055`).
4. **Riff palm-mute (`chug`)**: dos sierras en quinta (82,41 + 123,47 Hz; acento frigio 87,31 + 130,81 Hz o tritono 116,54 Hz) → `rota` → `PB` resonante Q 1,8 barrido `1750→380 Hz` en cada púa (pico `0,14`).
5. **Plato industrial china/trash (`cym`)**: `B` → `PBn 5400 Hz Q 1,6` + dos cuadradas inarmónicas (587 y 841 Hz) → `PA 2800 Hz` (pico `0,085`).
6. **Realimentación armónica disonante (`shriek`)**: sierras E4 + A♯4 (`+7 cents`) → `sucia` → `PBn 1400 Hz Q 2,2` (pico `0,055`), respira en el pulso 1 cada dos compases.

**Transición entre escalones en límite de compás.** Al subir de escalón se programa un relleno sobre el límite del siguiente compás `tC` (`pasoAltoEstado` sube a 1200/1500/2500 Hz + redoble sintético y toms + golpe de entrada `entryHit`). Cuando el escalón comparte bucle CC0 (0→1, 1→2, 3→4), el bucle sigue sin corte y las capas/mezcla nuevas entran justo en el pulso 1 de `tC`; cuando salta de `metal_160` a `metal_200` (escalón ≤ 2 → ≥ 3), `metal_200` arranca en `tC` desde `loopStart` y la rejilla pasa a 200 BPM. En la partida no se baja nunca de escalón; «Reintentar» reinicia al escalón 0.

**Frenesí** (desde la baja 16 de la cadena hasta perderla):

- Al entrar: `frenesi_entra` (4.11). Envío de saturación +0,25 sobre el del nivel, estante alto +3 dB sobre el del nivel, `musGanancia` × 1,12; todo con rampa de 80 ms.
- Bombeo a pulso: en cada pulso de la pista, el Gain `bombeo` (2.1) baja −3 dB con constante 4 ms y vuelve a 1 con constante 60 ms desde 20 ms después. Va en su propio nodo para no borrar los agachados de `musAgacha`; si hay un agachado activo, el bombeo sólo baja lo que falte hasta −3 dB en total (nunca suma por debajo del más profundo, 5.2).
- Latido en cada pulso (160/min con `metal_160`, 200/min con `metal_200`).
- Al salir: `frenesi_sale`. `pasoBajoEstado` cae exponencialmente de su valor de reposo a 500 Hz en 120 ms y reabre exponencialmente en 900 ms. Envío, estante y ganancia vuelven a los del nivel en 400 ms. Cesa el bombeo.

**Daño recibido.**

- Contacto o porrazo o embestida: `pasoBajoEstado` a 700 Hz en 10 ms, reabre exponencial en 350 ms; `musAgacha` −4 dB (5.2).
- Bala: lo mismo a 1200 Hz y 250 ms.
- Francotirador: ver 4.7.

**Vida baja** (vida ≤ 30; se desactiva al superar 35):

- `pasoBajoEstado` en reposo pasa a 6000 Hz; con vida ≤ 15, a 3500 Hz. Rampas de 300 ms. Los barridos de daño parten de ese valor y vuelven a él.
- Latido × 1,6 de ganancia.
- Pitido de oído: seno 5800 Hz a 0,02 (lecho).
- Al cruzar el umbral hacia abajo, una vez: `vida_baja` (4.11).

### 3.5 Caída (800 ms)

| Instante | Qué pasa |
|---|---|
| C+0 | El golpe o bala mortal suena con su receta normal. En ese instante: todas las voces de un disparo salvo esa, y los lechos de sirena, tanqueta, coro, matanza y pitido, a 0 en 30 ms y fuera; también los latidos ya programados en el reloj de audio (hasta 100 ms por delante). Cesa el bombeo de frenesí y se anulan los agachados. |
| C+0 → C+120 (inmóvil) | El metal sigue a tasa 1 pero aturdido: `pasoBajoEstado` a 800 Hz en 10 ms, `musGanancia` × 0,5 en 10 ms. |
| C+120 | `caida_cuerpo` (4.11): el cuerpo gira y toca suelo. |
| C+120 → C+760 | **Parada de cinta**: `playbackRate` del metal de 1 a 0,05 con `setTargetAtTime(0,05, C+0,120, 0,16)`; `pasoBajoEstado` 800→200 Hz exponencial; `musGanancia` a 0 con rampa lineal que termina en C+760. `stop()` en C+770. |
| C+120, C+380, C+720 | Tres últimos latidos, cada vez más lentos y más graves: receta 4.9 con frecuencias × 1 / 0,85 / 0,7 y ganancia × 1 / 0,7 / 0,4. Solo el primer golpe del par en el último. |
| C+120 → C+780 | `desangrado` (4.11). |
| C+800 | Silencio completo. Ningún lecho ni voz sobrevive. |

### 3.6 Revelación (4,8 s)

El momento más importante del juego se sostiene con casi nada. Después de minutos de metal y vísceras, el contraste lo hace la ausencia.

| Instante | Qué se oye |
|---|---|
| V+0 → V+600 (se retira el rojo) | Solo un **pitido de oído**: seno 4100 Hz, ganancia 0,03 en V+0, cayendo con `setTargetAtTime(0, V+0, 0,8)`. Es lo que queda en el oído cuando se apaga el ruido. La retirada del rojo no tiene sonido propio. |
| V+600 → V+2400 (plano inmóvil, los vivos miran) | El pitido sigue apagándose. **Goteo**: entre 3 y 5 gotas en instantes aleatorios de ese tramo, separadas al menos 250 ms: seno 900→400 Hz en 30 ms, pico 0,05, ataque 1 ms, con envío 0,3 a reverberación. Lo que hay en la calle todavía gotea. Nada más: ni voces, ni pasos, ni sirena. |
| **V+2400** (aparece «Eran personas.») | **El nocturno vuelve en `nocCorte`**: arranca en la posición exacta donde se cortó, con rampa de solo 30 ms, tasa 1, sin filtro, sin vaivén, sin saturación; `musGanancia` 0,5. Entra a mitad de frase, limpio, como si llevara sonando todo el rato. Si nunca llegó a sonar, empieza en 0; si no está cargado, no suena. |
| V+2400 → V+3600 | Vuelve el tráfico (lecho de 4.10, paso bajo 450 Hz) de 0 a 0,04 en 1,2 s. Si hubo busca ≥ 1, una **sirena real lejana**: dos tonos de onda cuadrada 660/880 Hz alternando cada 0,31 s → paso bajo 700 Hz, ganancia 0,02, entra con el mismo fundido. Es la sirena tal como es, no la trompeta del delirio. |
| V+2400 → V+4800 | Nada más. Ningún sonido de premio, de puntuación ni de interfaz (DESIGN: «Ningún número ni sonido de premio»). El pitido ya es inaudible; pararlo en V+4800. |

Si `nocCorte` cae en los últimos 3 s del archivo (dentro del fundido grabado), usar `nocCorte = 0`.

### 3.8 Lucidez y huida (DESIGN: «Ciclo de locura»)

`Z` es el instante en que la locura llega a 0. La numeración va detrás de 3.7 pero el estado ocurre dentro de la partida, entre fases rojas.

**Lucidez (Z → Z+600).**

| Instante | Qué pasa |
|---|---|
| Z+0 | Voces de un disparo de armas y avisos, y los lechos de coro, matanza y trompetas del delirio, a 0 en 30 ms y fuera. Cesa el bombeo de frenesí; si había frenesí no suena `frenesi_sale`. También los latidos ya programados, el pitido de vida baja y el lecho de sirena de los niveles 4–5 (en la huida suena la sirena real). Las trompetas de `busca_sube` son una voz aparte, para poder retirarlas sin cortar la sirena del nivel. Los lechos de tanqueta y ralentí siguen. |
| Z+0 → Z+560 | **Parada de cinta** como en 3.5: `playbackRate` del metal a 0,05 con `setTargetAtTime(0,05, Z, 0,14)`; `pasoBajoEstado` 20000→200 Hz exponencial; `musGanancia` a 0 lineal hasta Z+560; `stop()` en Z+570. |
| Z+0 → Z+600 | Pitido de oído: seno 4100 Hz, ganancia 0,03, `setTargetAtTime(0, Z, 0,8)`. |
| Z+600 | Empieza la huida. |

**Huida (10 s).** Sea `h` el tiempo de huida y `s = h/10` la tensión.

- El nocturno vuelve en Z+600 desde `nocCorte` (regla de 3.6 para los últimos 3 s), rampa de 30 ms, con la cadena y las fórmulas de 3.2 evaluadas con un estrés efectivo `s' = 0,44 + 0,54·s`: entra ya ronco y medio caído y acaba en el hilo desafinado. `musGanancia` 0,8.
- Latido de 4.9 con periodo `1 − 0,58·s'` s. Pasos del jugador como en el paseo.
- Las sirenas se oyen como son: la sirena real de 3.6 (660/880 Hz, paso bajo 1800 Hz) a ganancia 0,06 mientras haya policía viva, en lugar de las sirenas del delirio. Las llegadas de coche, disparos, balas, porrazos, embestidas, francotirador y daño al jugador usan sus recetas de 4.4–4.8 sin las capas de trompeta, coro o llama; donde una receta sólo tiene versión de delirio, usar su capa de ruido e impacto y omitir la tonal.
- Los civiles no tienen voz de delirio. Un civil muerto por bala usa las capas de impacto y caída de 4.2 sin `voz`.
- En `h = 9,6 s`: todo a 0 en 5 ms, `nocCorte = nocPos`, 400 ms de silencio absoluto.
- En `h = 10 s`: ruptura de 3.3 completa. El metal entra en R+480 desde `loopStart` con la pista que corresponda a la busca actual (`metal_200` si es ≥ 4) y los valores de la tabla de 3.4 para ese nivel.

**Muerte en la huida.** Caída de 3.5 aplicada al nocturno en lugar del metal (misma parada de cinta). Revelación de 3.6 tal cual; como `nocCorte` se actualiza en la caída, el nocturno vuelve limpio en V+2400 donde se cortó.

### 3.9 Éxtasis · modo negro de 4 s (`music.ecstasy(true/false)`)

Activado por `ecstasy.js` durante los 4 segundos del modo negro (alias `music.extasis(on)`):

- **Entrada (`music.ecstasy(true)`, 0 → 120 ms)**: una copia del bucle de metal activo arranca en la posición exacta y se desploma a `playbackRate = 0,5` (una octava abajo, mitad de tempo), por `lowshelf 80 Hz (+8 dB)` → `PB 9000→1200 Hz` (300 ms, Q 1,3) → `WaveShaper sucia` → ganancia 0,44. Si aún sonaba el respaldo sintético, entra un drone oscuro E1/A♯1 en tritono. La cadena roja se silencia en 120 ms pero sigue corriendo muda debajo para conservar la rejilla. Golpe oscuro de entrada (subgrave `120→24 Hz`, barrido de ruido descendente y sierras de tritono cayendo).
- **Meseta oscura (0,12 → 3,84 s)**:
  - **Coro desafinado**: nueve sierras en racimo de segunda menor y tritono (Sol2, Sol♯2, Do♯3, ±9 cents, vibrato 4,6 Hz) filtradas por formantes «o» (420 y 780 Hz) con envío 0,5 a reverberación.
  - **Rugido alimentado por bajas (`busGore`)**: `B` modulado + sierras 55/58,3 Hz saturadas + `M` subgrave; durante el modo negro `killStack` redirige las bajas a este rugido y dispara un golpe seco `extasis_golpe` (máximo cada 90 ms) para mantener las muertes legibles.
  - **Latido y sub-pulso a mitad de tempo** (`2 × M.P`). El bus de ambiente (sirenas, salas, coro de la hueste) se hunde −8 dB.
  - **Anticipo (3,64 → 3,96 s)**: subida breve de ruido filtrado anunciando el regreso al rojo.
- **Salida (`music.ecstasy(false)` o seguro a 4,05 s)**: se ajusta al siguiente pulso en `[40, 220] ms` (en fase con el cierre visual de 160 ms), dispara golpe de retorno al rojo, apaga la copia oscura/coro/rugido, restaura `busAmbiente` y devuelve el metal rojo (o el nuevo escalón ganado durante los 4 s) en seco. En lucidez o caída durante el modo negro, la parada de cinta actúa directamente sobre la copia a media velocidad. Si el jefe final Lucifer está activo (`music.boss(1|2|3)`), su capa se silencia durante los 4 s de éxtasis y vuelve sincronizada al salir del modo negro.

### 3.10 Tema del Jefe Final Lucifer y Resolución Celestial (`music.boss(phase)`)

Exportado como `boss(phase)` y `music.boss(phase)` en `src/audio/music.js` (nodos permanentes sin asignaciones por pulso, limitado suavemente por `WaveShaper suave` hacia `musGanancia`):

- **`phase === 1` (Lucifer · Fase 1)**: tema infernal en Mi frigio/menor con **órgano grave** (subpedal 41,2 Hz + cuerpo E2/B2/E3 + lengüeta), **pulso épico** a compás, **coro oscuro** de seis voces con formantes vocales (`PBn 430 / 920 / 2200 Hz`, rev 0,35) y metal forzado al menos al escalón 3 (`metal_206`, Mi menor).
- **`phase === 2` (Lucifer · Fase 2)**: escala al escalón 4 (`metal_226`), abre brillo metálico y filtro del órgano (`1280 Hz`), activa **doble bombo** en semicorcheas, desplaza el coro hacia tensiones de tritono/segunda menor y dispara **acentos coral/tritono** agresivos en los pulsos fuertes y síncopas.
- **`phase === 3` (Lucifer · Fase 3)**: clímax absoluto con todas las capas al máximo: **riff palm-mute chug** continuo con tritono, **doble bombo** ininterrumpido, **plato china** a cada pulso, **realimentación armónica (`shriek` Mi4/Si♭4)**, órgano en registro pleno (`1950 Hz`) y **coro apocalíptico** con vibrato amplio.
- **`phase === 'death'`**: caída dramática de **3,2 s**: detiene lechos de combate, aplica parada de cinta lenta al metal, y dispara **gong/campana profunda** (7 parciales inarmónicos sobre Mi1/Mi2), **subgrave descendente** (`96→22 Hz` en 3,2 s) y **estallidos de hielo cristalino** en cascada con reverberación. Todas las fuentes se detienen y desconectan al acabar.
- **`phase === 'victory'` (*«Y salimos a volver a ver las estrellas.»*)**: limpia todo resto infernal/metal y abre un **coro luminoso en Mi mayor abierto (`E add9`)** con formantes cálidos y respiración lenta (`0,14 Hz`), acompañado de **armónicos cristalinos estelares** (`659 / 988 / 1661 / 1976 Hz`) y brisa nocturna tenue.
- **`phase === false || phase == null`**: sale del modo jefe con fundido limpio (`240 ms`), desconectando todos los nodos y restaurando la mezcla del círculo si sigue en rojo.

### 3.7 Resultado, reintento y vuelta

- **Resultado.** El nocturno continúa a `musGanancia` 0,5; tráfico 0,04 y sirena lejana 0,02 siguen. Al acabar el archivo, 2,0 s de silencio y vuelve a empezar. Al aparecer el pliego suena `ui_pliego` una vez. No hay fanfarria ni sonido de récord.
- **Reintentar.** `ui_toque`; nocturno, tráfico y sirena cortan en 5 ms; `nocCorte = nocPos`; ruptura (3.3).
- **Volver al inicio.** `ui_toque`; portada (3.1).

## 4. Efectos sintetizados

### 4.0 Notación

- Fuentes: `seno`, `tri`, `sierra`, `cuad` (OscillatorNode); `B`, `R`, `M` (ruidos de 2.1).
- `a→b Hz/t`: rampa exponencial de frecuencia de `a` a `b` en `t` ms desde el inicio de la capa.
- `PB`, `PA`, `PBn` = paso bajo, paso alto, paso banda (BiquadFilter) con frecuencia y Q; Q 0,7 si no se indica.
- Envolvente `p · A · D`: pico de ganancia `p`, ataque lineal de `A` ms, caída exponencial hasta 0,001 en `D` ms; después `stop()`. `S` = tiempo sostenido en el pico antes de la caída.
- `@t` = desfase de inicio de la capa en ms.
- `±n %` = aleatorio uniforme por disparo, aplicado a todas las frecuencias de la receta salvo indicación.
- `rev x` = envío de ganancia `x` a la reverberación.
- Cada receta indica bus, categoría y prioridad (tabla 5.3).

### 4.1 Jugador: pasos y puñetazos

**`paso`** · `busCuerpo` · pasos · prioridad 12. En azul, cada 27 px recorridos; en rojo, cada 43 px. ±8 % de frecuencia, ±15 % de pico.

| Variante | Capas |
|---|---|
| Azul, acera | `M` → PB 220 Hz Q 1 · 0,22 · A2 · D70. `B` → PBn 1800 Hz Q 2 · 0,05 · A1 · D18 (suela). |
| Rojo, seco | `M` → PB 160 Hz Q 1 · 0,20 · A2 · D80. Seno 70→45 Hz/50 · 0,15 · A1 · D60. |
| Paseo desde el segundo 7 («duplicar pasos») | El paso azul y, además, una copia @90 ms con frecuencias × 0,8 y pico × 0,6. |

**`paso_sangre`** · `busGore` · gore · prioridad 12. Sustituye a `paso` en rojo cuando el jugador tiene cargas de pisada (> 0) o pisa una celda con cobertura ≥ 0,45. Pico de todas las capas × (0,4 + 0,1 × cargas), con cargas = 6 si está sobre charco. ±20 % de frecuencia.

| Capa | Receta |
|---|---|
| Succión | `B` → PBn 500→1400 Hz/90, Q 5 · 0,22 · A8 · D90. La subida de la banda es el «chlup» del zapato despegándose. |
| Peso | `R` → PB 300 Hz · 0,18 · A2 · D60. |
| Burbujas | Dos senos 420→980 Hz/14 · 0,06 · A1 · D14, @60 y @85. |
| Chapoteo (solo sobre charco, cobertura ≥ 0,45) | `B` → PA 3000 Hz · 0,08 · A1 · D45. |

**`resbalon`** · `busGore` · gore · prioridad 12. Un enemigo retrocede sobre sangre (DESIGN: raya de ancho 8): `R` → PBn 700→300 Hz/100, Q 3 · 0,12 · A5 · D100.

**`golpe`** · `busCuerpo` → también por `busGore` la capa de carne · golpe · prioridad 9. Uno por ataque que impacta (no por objetivo), en el instante del impacto. Si el ataque mata, suena además la baja (4.2) y `golpe` se reduce a las capas Aire y Nudillo.

| Capa | Variante 1 | Variante 2 | Variante 3 |
|---|---|---|---|
| Aire | `B` → PBn 900→2600 Hz/45, Q 1,2 · 0,12 · A5 · D40 | igual | igual |
| Masa | Seno 150→42 Hz/90 · 0,75 · A1 · D110 | Seno 120→36 Hz/90 · 0,75 · A1 · D120 | Seno 175→50 Hz/80 · 0,70 · A1 · D100 |
| Nudillo | `B` → PA 2200 Hz · 0,30 · A0,5 · D22 | igual | igual + seno 3100 Hz · 0,10 · A0 · D6 (diente) |
| Carne | `R` → PBn 650 Hz Q 0,9; tres ráfagas de 30 ms @0/26/52 con picos 0,30/0,20/0,12 | PBn 520 Hz | PBn 800 Hz |

Variantes en rotación 1-2-3. ±6 % de frecuencia. La capa Masa pasa por WaveShaper `suave`.

**`golpe_fuerte`** (cada tercer golpe consecutivo, daño 46): la variante que toque con pico de Masa × 1,2 y, añadido, seno 62→30 Hz/180 · 0,70 · A1 · D200, y un crujido de K2 (un solo chasquido, pico 0,35).

**`golpe_escudo`** · `busArmas` · armas · prioridad 6. El golpe cae en los 120° frontales de un antidisturbios y se anula. Sustituye a `golpe` entero: no hay capa de carne. Senos 240 y 362 Hz · 0,40 · A1 · D90 + `B` → PBn 1100 Hz Q 5 · 0,25 · A0,5 · D40. Suena hueco y seco: el oído sabe que no ha entrado.

### 4.2 Bajas: el cuerpo que se abre

Una baja no es un sonido, es una pila de ocho componentes. Cada uno responde a algo que el jugador ve en la calle (tablas de piezas y chorros de DESIGN). Todos a `busGore`, categoría gore.

**K1 · `impacto_humedo`** · prioridad 5 · siempre. La carne cediendo.

| Capa | Receta |
|---|---|
| Masa | Seno 135→38 Hz/105 · 0,80 · A1 · D115 |
| Tajo | `R` → PBn 1800→350 Hz/70, Q 3 · 0,50 · A1 · D90 |
| Burbujas | Tres senos de frecuencia fija aleatoria en 300–900 Hz · 0,12 · A1 · D12, @15/40/70 |

**K2 · `hueso`** · prioridad 5 · siempre. Un racimo de chasquidos. Cada chasquido: `B` → PA 2400 Hz → PBn `f` Q 8 · 0,45 · A0,3 · D`d`, con `f` aleatoria en 1800–4200 Hz y `d` en 18–42 ms; más `tri` de `g`→0,6`g` Hz/12 con `g` en 900–1500 · 0,20 · A0 · D14.

| Variante de la baja | Racimo |
|---|---|
| Frontal (cabeza, mandíbula) | 2 chasquidos separados 25–45 ms. Antes del primero, cráneo: seno 520→300 Hz/35 · 0,30 · A0,5 · D40. |
| Lateral (brazo, pierna) | Crujido previo de 60 ms: `sierra` 180→90 Hz/60 → PBn 1200 Hz Q 6 · 0,15 · A10 · D50. Después 3 chasquidos separados 20–45 ms. |
| Desgarro (costillar) | 5 chasquidos separados 10–25 ms, con `f` descendente: 4200, 3500, 2900, 2400, 1900 Hz ±10 %. |

**K3 · `desgarro`** · prioridad 8 · en desgarro (260 ms) y en lateral (140 ms). Fibras que se rompen una a una.

| Capa | Receta |
|---|---|
| Fibra | `B` → PBn 1400→600 Hz/dur, Q 1,2 → Gain modulado por una `sierra` de 35→90 Hz/dur (profundidad 1: la ganancia va de 0 a 1) · 0,50 · A5 · S(dur−65) · D60 |
| Cuerpo | `M` → PB 400 Hz → la misma modulación · 0,40 · igual envolvente |
| Tendones | Tres `tri` 700→200 Hz/25 · 0,20 · A0 · D25, en instantes aleatorios dentro de la duración |

La modulación que acelera es lo que lo hace desgarro y no ruido: es una cremallera de carne.

**K4 · `chorro`** · prioridad 8 · uno por chorro que emita la baja (DESIGN: principal y segundo; dos extra en frenesí). El segundo y siguientes @40 ms cada uno y pico × 0,7.

| Capa | Receta |
|---|---|
| Presión | `B` → PA 1800 Hz → PBn 3100→700 Hz/320, Q 2. Envolvente de tres pulsos arteriales: picos 0,28 / 0,20 / 0,12 en @0 / 110 / 220, cada uno A8 · D95 |
| Siseo | `B` → PA 6000 Hz · 0,06 · A20 · D280 |

Los tres pulsos coinciden con las tres cuentas del sello `arterial` de ART: se oye el corazón de la víctima vaciándola.

**K5 · `pieza_cae`** · prioridad 10 · lo dispara la simulación en el rebote de cada pieza grande (0,32 s tras la baja, pico × 1) y en su aterrizaje (0,48 s, pico × 0,6). Solo las tres primeras piezas de la tabla de DESIGN (índices 0–2); el resto cae en silencio.

| Pieza | Capas |
|---|---|
| Cualquiera (base) | Seno 95→50 Hz/70 · 0,45 · A1 · D80. `R` → PBn 400 Hz Q 1,5 · 0,35 · A2 · D80. `B` → PA 2500 Hz · 0,10 · A0 · D10. |
| Cabeza (añadir) | Seno 330→210 Hz/40 · 0,25 · A0,5 · D45. Hueco. |
| Torso o mitad de torso (añadir) | Seno 60→32 Hz/120 · 0,40 · A1 · D140. |
| Cartera, mochila | Solo `M` → PB 300 Hz · 0,35 · A1 · D60. Sin capa húmeda. |
| Escudo, casco | Base + senos 523, 1187, 1873 y 2960 Hz · 0,12 en total · A0,5 · D180. |
| Badajo y campana (tipo C) | Base + senos 587 × [1; 2,76; 5,4; 8,9] Hz · 0,15 en total · A0,5 · D900 · rev 0,4. |
| Corona, paraguas | `B` → PBn 2600 Hz Q 6 · 0,12 · A0,5 · D60. |

**K5b · `intestino`** · prioridad 10 · solo desgarro, durante los 0,28 s de despliegue. `R` → PBn con frecuencia central 600 Hz modulada ±300 Hz por un seno de 14 Hz, Q 4 · 0,25 · A20 · S180 · D80. Seis burbujas (seno 250–700 Hz aleatorio · 0,08 · A1 · D15) en instantes aleatorios.

**K6 · `salpicadura`** · prioridad 10 · @220 ms tras cada K4. Seis gotas: `B` → PA 4000 Hz · 0,08 · A0 · D6, en instantes aleatorios dentro de 120 ms.

**K7 · `charco`** · prioridad 10 · al empezar a crecer el charco. Un solo `charco` a la vez: uno nuevo reinicia el anterior. `M` → PB 250 Hz · 0,10 · A200 · D1000. Burbujas (seno 180→320 Hz/40 · 0,07 · A2 · D40) en los sellados de 0,25 y 0,60 s, disparadas por la simulación.

**K8 · `voz`** · prioridad 8 · lo último que hace la figura. En rojo son las figuras del delirio; ninguna suena humana, y por eso el silencio de la revelación pesa.

| Víctima | Receta |
|---|---|
| A · Boca del Infierno | Bramido que acaba en gárgara. `sierra` 110→55 Hz/220 + `sierra` a × 1,5 → WaveShaper `rota` → PBn 700 Hz Q 2 en paralelo con PBn 1100 Hz Q 2 · 0,30 · A5 · S140 · D80. Los últimos 80 ms, ganancia modulada por seno de 30 Hz a profundidad 0,8. |
| B · Parca | Estertor seco. Tren de 8 golpes de `B` → PBn 2500 Hz Q 3, 4 ms cada uno, pico 0,22; el intervalo crece de 26 a 70 ms (se frena). Debajo, seno 2637 Hz · 0,05 · A1 · D300 (la guadaña suelta). |
| C · Trono | Campana que se raja. Senos 196 × [1; 2,0; 2,76; 5,4] Hz, cada uno con glissando de −300 cents en 500 ms · 0,25 en total · A1 · D700 · rev 0,4. Encima, `B` → PBn 3200 Hz Q 10 · 0,12 · A10 · D120 (metal rozando). |
| D · Serafín | Acorde que se desploma. Senos 880, 1108,7 y 1318,5 Hz, cada uno cae 1200 cents en 350 ms con vibrato de 5→14 Hz (profundidad ±20 cents) · 0,18 en total · A5 · D400 · rev 0,4. `B` → PA 6000 Hz modulado por `cuad` de 18 Hz · 0,08 · A5 · D250 (plumas). |
| Policía (hueste) | Trompeta que se corta y, debajo, la radio. `sierra` 233 Hz con caída de 700 cents en 180 ms → PB 1500 Hz · 0,22 · A3 · D180. @60: `B` → PBn 2000 Hz Q 4 · 0,14 · A1 · D40 y seno 1200 Hz · 0,06 · A0 · D40. Ese chirrido de radio es la única grieta por la que se cuela lo real. |

**K9 · `remate`** · prioridad 5 · en cada muerte durante el frenesí, añadido a la pila. Seno 50→25 Hz/300 · 0,90 · A1 · D320. `B` → PBn 3000→300 Hz/120, Q 1 · 0,20 · A1 · D120.

**Qué componentes lleva cada baja**

| Variante | K1 | K2 | K3 | K4 | K5 | K5b | K6 | K7 | K8 |
|---|---|---|---|---|---|---|---|---|---|
| Frontal | sí | frontal | — | 2 chorros | hasta 3 | — | sí | sí | sí |
| Lateral | sí | lateral | 140 ms | 2 chorros | hasta 3 | — | sí | sí | sí |
| Desgarro | sí, pico × 1,15 | desgarro | 260 ms | 2 chorros | hasta 3 | sí | sí | sí | sí |
| En frenesí (siempre desgarro) | sí, × 1,15 | desgarro | 260 ms | 4 chorros | hasta 3 | sí | sí | sí | sí + K9 |

Orden dentro de la pila, en ms desde el impacto: K1 @0, K2 @8, K3 @20, K4 @35, K8 @50. El desfase evita que los transitorios se sumen en un solo clic y hace que se lean en secuencia: golpe, hueso, carne, sangre, voz.

Variación por baja: desplazar todas las frecuencias de la pila por un factor común elegido en rotación entre 2^(0/12), 2^(−3/12), 2^(2/12) y 2^(−5/12). Dos bajas seguidas nunca suenan a la misma altura.

Baja por bala policial (civil usado de parapeto, sin puntos): solo K1 a pico × 0,7 y un chorro K4.

**Cuántas a la vez y cómo se aclara una matanza**

La pila completa ocupa hasta 8 voces. Con 12 voces de gore caben una pila y media; la regla siguiente decide quién se queda con qué.

*Dentro de un mismo ataque* (el sector puede matar a varios a la vez), ordenar las bajas por distancia:

| Baja del ataque | Recibe |
|---|---|
| 1.ª (la más cercana) | Pila completa |
| 2.ª | Media pila: K1 y K2 a pico × 0,7, un solo chorro K4, @45 ms respecto a la primera |
| 3.ª y siguientes | No generan voces propias. Engordan la primera: +2 dB a su K1 por cada baja extra (máximo +6 dB) y +2 chasquidos a su K2 por cada una (máximo 9 en total, cada chasquido extra @18 ms más tarde que el anterior). |

Cinco muertos de un golpe suenan como un golpe enorme con nueve huesos, no como cinco golpes iguales superpuestos.

*A lo largo del tiempo*, sea `n` el número de bajas del jugador en el último segundo:

| `n` | Qué se recorta |
|---|---|
| ≤ 2 | Nada. Pilas completas. |
| 3–5 | K4 dura 190 ms (dos pulsos en vez de tres). K5 solo la primera pieza. K7 no se dispara si ya suena uno. K8 solo en bajas alternas. |
| ≥ 6 | Cada baja es K1 + K2 con 2 chasquidos + K3 de 100 ms, y nada más. Entra el **lecho de matanza**. |

**Lecho de matanza** (persistente, `busGore`): `B` → PBn 1600 Hz Q 1,5, con la frecuencia central modulada ±700 Hz por un seno de 0,9 Hz y la ganancia modulada por una `sierra` de 22 Hz a profundidad 0,7; más `M` → PB 300 Hz a 0,5 de la anterior. Ganancia 0,22, entra en 60 ms cuando `n` ≥ 6 y sale en 250 ms cuando `n` < 6. Es un desgarro y un chorreo continuos: lleva la humedad para que los golpes individuales puedan quedarse en transitorios secos y contables.

Separación mínima entre dos K1: 45 ms. Si llega una baja antes, retrasar su pila hasta cumplirla; si el retraso superaría 90 ms, dejarla solo en K2.

Así diez bajas en un segundo son: diez golpes distintos a alturas alternas, una veintena de huesos, desgarros cortos, y debajo un lecho continuo de carne abierta. Brutal y legible.

### 4.3 Civiles en rojo: presencia y maniobras

Todas a `busAmbiente`, categoría presencia, prioridad 11, con panorama y atenuación por distancia (2.1). Solo una voz de presencia por tipo a la vez: la del individuo vivo más cercano de ese tipo.

| Sonido | Cuándo | Receta |
|---|---|---|
| **A · alta** | Entrada en trama (0,35 s) | `sierra` 62 Hz + `sierra` 93,4 Hz → PB 500 Hz Q 3 → ganancia modulada por seno de 28 Hz a profundidad 0,6 · 0,16 · A60 · S200 · D90. Gruñido. |
| **A · presencia** | Cada 2,5–4,5 s aleatorios | Dos dentelladas: `B` → PBn 1600 Hz Q 5 · 0,12 · A0 · D12, separadas 90 ms. Aliento: `R` → PBn 500 Hz Q 1 · 0,06 · A80 · D220. |
| **B · alta** | Entrada | `B` → PBn 5200 Hz Q 4 · 0,08 · A250 · D100 (susurro que crece). Senos 2637 y 3951 Hz · 0,05 en total · A1 · D400 (filo). |
| **B · aviso** | Al encogerse, 0,36 s | `sierra` 400→1600 Hz/360 → PBn que sigue la misma frecuencia, Q 8 · 0,05→0,14 creciendo linealmente en 360 ms, corte en 5 ms. La guadaña al desenvainarse. Prioridad 6. |
| **B · carrera** | 0,50 s a 300 px/s | `B` → PBn 700→2400 Hz en 250 ms y 2400→700 Hz en 250 ms, Q 1,5 · 0,20 · A30 · S400 · D70. Cuatro pisadas (`paso` rojo seco a pico × 0,5) cada 110 ms. |
| **B · descanso** | 0,45 s | Dos jadeos: `R` → PBn 900 Hz Q 1,5 · 0,07 · A40 · D120, @0 y @220. |
| **C · alta** | Entrada | Tañido (abajo) + `sierra` 49 Hz → PB 200 Hz · 0,14 · A100 · D500. |
| **C · paso** | Cada 0,52 s mientras camina | `M` → PB 120 Hz · 0,20 · A2 · D110. `sierra` 140→180 Hz/60 → PBn 900 Hz Q 8 · 0,04 · A10 · D60 (la rueda cruje). |
| **C · tañido** | Cada 3,5–5 s aleatorios | Senos 196 × [1; 2,0; 2,76; 5,4] Hz con pesos 1 / 0,6 / 0,4 / 0,25 · 0,12 en total · A1 · D1400 · rev 0,5. |
| **D · alta** | Entrada | `B` → PA 3000 Hz modulado por `cuad` de 18 Hz · 0,10 · A20 · D330 (aleteo). Senos 880, 1108,7 y 1318,5 Hz con vibrato 5 Hz ±6 cents · 0,06 en total · A150 · D600 · rev 0,5. |
| **D · aleteo** | Cada 0,9 s durante el desvío | Dos soplos: `B` → PB 900 Hz · 0,08 · A15 · D65, separados 140 ms. |
| **D · chillido** | Al pasar a persecución recta (distancia 86) | Seno 1760→2637 Hz/180 con modulación de frecuencia por un seno de 70 Hz (desviación 200 Hz) · 0,12 · A10 · D180 · rev 0,3. Prioridad 6. |

El primer Custodio (el agente de barrio que estaba en la farola) usa `policia · alta` (4.4) al convertirse en la ruptura, en R+480.

Contacto de un civil con el jugador: `dano_jugador` (4.8).

### 4.4 Policía: subida de busca y llegada

**`busca_sube`** · `busCuerpo` + `busAmbiente` · prioridad 4 · al alcanzar cada nivel. Tres partes simultáneas:

1. **Estampa** (coincide con el parche estampado con doble registro, 300 ms): dos golpes separados 40 ms: `M` → PB 200 Hz · 0,50 · A1 · D60, y `B` → PA 3500 Hz · 0,15 · A0 · D8.
2. **Trompeta del juicio** (lo que él oye): pila de `sierra` → PB 400→3000 Hz/80 Q 1 · A8 · S350 · D250 · rev 0,4. Las notas se acumulan con el nivel, pico 0,09 por nota:

| Nivel | Notas (Hz) |
|---:|---|
| 1 | 116,5 |
| 2 | 116,5 · 174,6 |
| 3 | 116,5 · 174,6 · 233,1 |
| 4 | 116,5 · 174,6 · 233,1 · 277,2 |
| 5 | 116,5 · 174,6 · 233,1 · 277,2 · 349,2 · y 58,3 de refuerzo |

3. **Sirena del nivel** (lo que hay de verdad), `cuad` → PB Q 1, 2,5 s a su pico y fundido de 400 ms:

| Nivel | Sirena | Pico |
|---:|---|---:|
| 1 | Aullido: una `cuad` que sube 600→1200 Hz en 1,25 s y baja en 1,25 s. PB 1800 Hz. | 0,09 |
| 2 | Ladrido: `cuad` oscilando 650↔1300 Hz con periodo 0,33 s (frecuencia modulada por `tri` de 3 Hz); segunda `cuad` a × 1,06 retrasada 120 ms. PB 1800 Hz. | 0,09 |
| 3 | Dos tonos: `cuad` alternando 660 y 880 Hz cada 0,31 s; segunda `cuad` a × 1,005. PB 1200 Hz. | 0,10 |
| 4 | Ladrido del nivel 2 + grave: `cuad` 180↔230 Hz cada 0,31 s, PB 500 Hz, pico 0,08. | 0,10 |
| 5 | Alarma aérea: dos `sierra` (× 1 y × 1,26) que suben 220→620 Hz en 2,2 s y se mantienen. PB 1400 Hz. | 0,11 |

En los niveles 4 y 5, al acabar los 2,5 s la sirena no se funde a cero: queda como **lecho de sirena** a 0,03: en el nivel 4 el ladrido con su grave (las mismas tres `cuad` de la tabla; la alternancia 180↔230 con un LFO cuadrado de 1/0,62 Hz); en el nivel 5, la alarma aérea con ciclo de 8 s: 4 s subiendo a 620 Hz, 4 s bajando a 220 Hz (LFO triangular de 0,125 Hz). Las alternancias de dos tonos de los lechos se hacen con LFO, no con listas de cientos de eventos.

**`coche_llega`** · `busAmbiente` · presencia · prioridad 11 · 0,9 s después de la sirena, con panorama en la boca de calle.

| Capa | Receta |
|---|---|
| Motor | `sierra` 70→110 Hz en 300 ms y 110→60 Hz en 300 ms → PB 400 Hz · 0,15 · A80 · S420 · D100 |
| Frenazo | @350: `sierra` 1900→1500 Hz/380 + `B` → PBn con la misma frecuencia, Q 12 · 0,12 · A20 · S280 · D80 |
| Balanceo | @750: `M` → PB 150 Hz · 0,20 · A2 · D90 |

**`puerta`** · al bajar cada agente (uno cada 0,3 s): `M` → PB 300 Hz · 0,20 · A1 · D50 + `B` → PA 3000 Hz · 0,08 · A0 · D5.

**`radio`** · una vez por oleada, al bajar el primer agente: tres ráfagas de `B` → PBn 1800 Hz Q 3, de 60, 40 y 90 ms, separadas 30 ms, pico 0,06; después seno 1200 Hz · 0,05 · A0 · D40.

**`policia · alta`** · entrada en trama de cada agente: `B` → PA 3000 Hz modulado por `cuad` de 14 Hz · 0,06 · A20 · D300 (alas) + `sierra` 233,1 Hz → PB 1200 Hz · 0,05 · A30 · D250.

**`cinta`** · una vez, al tenderse la cinta en el primer nivel 3: `B` → PBn 3000 Hz Q 2 modulado por `cuad` de 45 Hz · 0,06 · A20 · S220 · D60.

**`tanqueta_llega`** · una vez, en el nivel 5, boca este.

| Capa | Receta |
|---|---|
| Diésel | `sierra` 38 Hz + `cuad` 76 Hz → PB 220 Hz → ganancia modulada por seno de 19 Hz a profundidad 0,5. Sube de 0 a 0,20 en 1,2 s. |
| Orugas | Ocho golpes cada 140 ms: senos 310 y 742 Hz · 0,08 · A0 · D30 |
| Freno de aire | @1200: `B` → PA 4000 Hz · 0,12 · A5 · D500 |
| Ralentí | Tras el freno, el diésel baja a 0,05 y queda como **lecho de tanqueta** hasta la caída. |

**Coro de la hueste** (lecho, `busAmbiente`): mientras haya policías vivos. `sierra` 233,1, 349,2 y 466,2 Hz (± 4 cents entre sí) → PBn 1200 Hz Q 2 → ganancia modulada por seno de 4,5 Hz a profundidad 0,3. Ganancia `min(0,08; 0,012 × policías vivos)`, con rampas de 500 ms.

**Pasos de policía**: solo los dos agentes vivos más cercanos; `paso` rojo seco a pico × 0,35 cada 43 px.

### 4.5 Policía: armas por escalón

Todas a `busArmas`, categoría armas, con panorama y atenuación por distancia. Entre paréntesis, el doble del delirio (ART): la capa del delirio suena siempre en rojo, sumada a la real.

**Nivel 1 · porra (espada de llama)**

| Sonido | Cuándo | Receta | Prioridad |
|---|---|---|---:|
| `porra_aviso` | 0,30 s con el brazo en alto | `R` → PBn 600→1800 Hz/300, Q 2 · 0,15→0,60 lineal en 300 ms, corte en 5 ms. Crepitar: seis golpes de `B` → PA 5000 Hz · 0,12 · A0 · D4 en instantes aleatorios. (Subido desde 0,03→0,10 y 0,04: medido, quedaba unos 20 dB por debajo del metal y no se oía; ahora su pico de 20 ms queda a −2 dB del metal en 1–5 kHz y la mayor parte de su energía está por debajo de esa banda.) | 6 |
| `porra_golpe` | El porrazo alcanza al jugador | Seno 210→90 Hz/60 · 0,50 · A0,5 · D70. `B` → PA 1800 Hz · 0,30 · A0 · D20. `tri` 880 Hz · 0,15 · A0 · D25 (madera). Seguido de `dano_jugador`. | 3 |
| `porra_fallo` | El porrazo no alcanza | `B` → PBn 1200→500 Hz/90, Q 1,5 · 0,10 · A10 · D80 | 9 |

**Nivel 2 · pistola (trompeta)**

| Sonido | Cuándo | Receta | Prioridad |
|---|---|---|---:|
| `tiro_fijado` | Al fijar la línea (0,20 s antes del disparo; 0,18 s en niveles 4–5). Máximo uno cada 120 ms entre todos los tiradores. | Seno 1500 Hz · 0,12 · A0 · D12 | 6 |
| `pistola` | Sale la bala | Chasquido: `B` → PA 1800 Hz · 0,55 · A0,2 · D30. Cuerpo: seno 180→60 Hz/70 · 0,45 · A0,5 · D75. Cola: `B` → PBn 900 Hz Q 0,7 · 0,12 · A2 · D220 · rev 0,3. Delirio: `sierra` 466,2 Hz → PB 2500 Hz · 0,15 · A2 · D90. ±4 %. | 7 |

**Nivel 3 · escudo (cruzado)**

| Sonido | Cuándo | Receta | Prioridad |
|---|---|---|---:|
| `escudo_tambor` | Aviso de embestida, 0,45 s | Tres golpes en @0/180/320: seno 140→80 Hz/60 · 0,42 · A0,5 · D70 + `B` → PBn 1100 Hz Q 4 · 0,28 · A0 · D25 (+3 dB tras medir). Picos × 0,7 / 0,85 / 1. Una sola voz por fila, la del antidisturbios más cercano. | 6 |
| `embestida` | Carga de 0,50 s | Cinco botas cada 100 ms: `M` → PB 180 Hz · 0,30 · A1 · D60. `B` → PBn 500→1500 Hz/500, Q 1 · 0,24 · A100 · S350 · D50 (subido tras medir: la carga quedaba −14 dB bajo el metal). | 7 |
| `embestida_golpe` | La carga alcanza al jugador | Seno 90→35 Hz/150 · 0,80 · A1 · D170. `B` → PBn 1100 Hz Q 4 · 0,40 · A0 · D40. Seguido de `dano_jugador`. | 3 |
| `embestida_fallo` | Falla y queda abierto 0,60 s | `B` → PBn 2500→900 Hz/200, Q 3 · 0,10 · A10 · D200 (bota que derrapa). | 9 |
| `golpe_escudo` | Golpe del jugador anulado | Ver 4.1. | 6 |

**Nivel 4 · fusil (lanza de fuego)** — ráfaga de 3, una bala cada 90 ms.

`fusil`, por bala · prioridad 7: `B` → PA 2200 Hz · 0,42 · A0,2 · D22. Seno 200→70 Hz/55 · 0,35 · A0,5 · D60. `B` → PBn 3000 Hz Q 6 · 0,10 · A0 · D8 (cerrojo). Delirio: `B` → PBn 4000→1500 Hz/60, Q 2 · 0,10 · A2 · D60. Segunda y tercera bala a pico × 0,9. ±3 % por bala. Tras la última bala, cola: `B` → PBn 700 Hz Q 0,7 · 0,12 · A2 · D260 · rev 0,3. Las tres balas de una ráfaga cuentan como una sola voz.

**Nivel 5 · soldado (legión)** — ráfaga de 4. Como `fusil` con: `B` → PA 2000 Hz · 0,45 · D26; seno 170→55 Hz/60 · 0,40; añadido seno 80→40 Hz/40 · 0,25 · A0,5 · D45. Cola con D320.

### 4.6 Balas

| Sonido | Cuándo | Receta | Bus · prioridad |
|---|---|---|---|
| `silbido` | Una bala pasa a menos de 28 px del centro del jugador sin impactar. Máximo 2 cada 100 ms. | Seno 2600→1400 Hz/70 · 0,12 · A2 · D70. `B` → PBn 4000→2000 Hz/60, Q 6 · 0,10 · A2 · D60. Panorama según el lado por el que pasa. | `busArmas` · 9 |
| `bala_jugador` | Una bala impacta al jugador | Seno 160→60 Hz/50 · 0,60 · A0,5 · D60. `R` → PBn 900→400 Hz/60, Q 3 · 0,35 · A1 · D70. Un K6. Música: 3.4. | `busGore` · 3 |
| `bala_cuerpo` | Una bala se detiene en un civil o agente vivo | Lo mismo a pico × 0,7. Si lo mata: baja por bala (4.2). | `busGore` · 8 |
| `bala_escudo` | Una bala da en un escudo | Seno 240 Hz · 0,30 · A0,5 · D40. Seno 3200→1800 Hz/80 · 0,10 · A0 · D80 (rebote). | `busArmas` · 9 |

Las balas que salen del campo no suenan.

### 4.7 Francotirador (el Ojo)

Ciclo de DESIGN: sigue 1,30 s, fija 0,35 s, dispara, cada 5 s. Todo a `busArmas`, sin panorama: no tiene posición.

| Fase | Sonido | Música |
|---|---|---|
| Sigue (1,30 s) · prioridad 2 | Seno 880→1760 Hz en 1,30 s; ganancia 0,03→0,08 lineal, modulada por un seno cuya frecuencia sube 6→18 Hz (profundidad 0,5). Un gemido que se afila y tiembla cada vez más rápido. | Sin cambios. |
| Fija (0,35 s) · prioridad 2 | Clic: seno 2400 Hz · 0,20 · A0 · D20. Después, senos 1760 y 1766 Hz sostenidos a 0,09 durante 350 ms, sin modulación. | `musAgacha` −9 dB con constante 15 ms; `pasoBajoEstado` a 1200 Hz en 40 ms. La música contiene la respiración. |
| Disparo · prioridad 2 | Corte del tono en 2 ms. Chasquido: `B` sin filtro · 0,90 · A0,1 · D12. Onda: `B` → PA 5000 Hz · 0,50 · A0 · D4. Cuerpo: seno 110→32 Hz/260 · 0,90 · A0,5 · D280. Cola: `B` → PBn 500 Hz Q 0,6 · 0,25 · A2 · D400 · rev 0,5. Ecos de la calle: la cola repetida @180 a × 0,35 y @410 a × 0,18. | Se mantiene agachada 150 ms tras el disparo; después `musAgacha` vuelve a 1 con constante 130 ms y el filtro reabre en 400 ms. |
| Si alcanza al jugador | `bala_jugador` a pico × 1,3 + seno 3200 Hz · 0,04 · A5 · D1500 (oído). | `pasoBajoEstado` a 900 Hz y reabre en 600 ms. |

### 4.8 Daño al jugador

**`dano_jugador`** · `busCuerpo` · golpe · prioridad 3 · por contacto, porrazo o embestida (no durante la inmunidad).

| Capa | Receta |
|---|---|
| Golpe | Seno 120→45 Hz/130 · 0,70 · A1 · D140 |
| Gruñido | `sierra` 140→95 Hz/90 → PBn 700 Hz Q 3 · 0,20 · A5 · D90 |
| Costilla | Un chasquido de K2 a pico 0,25, @15 |

### 4.9 Latido

Lecho en `busCuerpo`. Un latido es un par:

| Golpe | Receta |
|---|---|
| Primero | Seno 75→42 Hz/110 · `g` · A3 · D110. `M` → PB 90 Hz · 0,4`g` · A3 · D90. |
| Segundo, @150 ms | Seno 68→38 Hz/90 · 0,7`g` · A3 · D90. |

| Estado | Periodo | `g` |
|---|---|---|
| Paseo, desde el segundo 4,2 | `1 − 0,58 × estrés` s (0,74 s a los 4,2 s; 0,43 s a los 8,12 s) | `0,25 + 0,45 · c((s−0,44)/0,54)` |
| Rojo | Cada 2 pulsos de la pista, sobre los pulsos 1 y 3 | 0,30 |
| Frenesí | Cada pulso. Si el periodo es < 0,32 s (con `metal_200`), el segundo golpe va @120 ms. | 0,45 |
| Vida baja | El del estado | × 1,6 |

Planificador: cada 25 ms, programar en el reloj de audio los latidos que caigan en los siguientes 100 ms. En rojo los instantes salen de la rejilla de pulsos de la pista que suena (o del pulso de respaldo). El latido no se agacha con nada.

### 4.10 Calle del paseo

Sigue la partitura de DESIGN. Todo a `busAmbiente`.

| Segundo | Sonido | Receta |
|---:|---|---|
| 0 | Pasos aislados | `paso` azul. Nada más suena salvo el nocturno. |
| 1,4 | **Tráfico** (lecho) | `R` → PB `450 + 950 s²` Hz, ganancia 0,08 con fundido de entrada de 1,05 s. `sierra` 55 Hz → PB 160 Hz, ganancia 0,02. **Coche que pasa**, primero a los 2,1 s y luego cada 2,1–3,5 s: `B` → PBn 500→1200 Hz en 0,8 s y 1200→500 Hz en 0,8 s, Q 1 · 0,05 · A600 · S400 · D600, con panorama de −0,6 a +0,6 o al revés. El filtro del lecho se abre con el estrés: la calle se vuelve más áspera. |
| 1,4–7 | Pasos de peatones | Cada peatón, `paso` azul a pico × 0,3 cada 27 px. Solo los dos más cercanos. |
| 2,8 | **Timbre doble** | Dos veces, separadas 150 ms: seno 880 Hz · 0,12 · A1 · D300 + seno 2217 Hz · 0,03 · A1 · D120. rev 0,3. |
| 4,2 | **Latido** | Empieza (4.9). |
| 4,41 | Radio del agente de barrio | `radio` (4.4) a pico × 0,6, con panorama en (36, 330). Primer uniforme, primer aviso. |
| 5,6 | **Claxon** | `sierra` 220 Hz + `sierra` 277 Hz → PB 1800 Hz · 0,12 · A8 · S380 · D30. Los últimos 120 ms, ambas frecuencias caen un 3 %. |
| 7 | **Duplicar tráfico y pasos** | Ganancia del lecho de tráfico a 0,16 en 300 ms. Segunda capa: `R` → PBn 900 Hz Q 0,8, ganancia 0,06. Coches que pasan cada 1,05–1,75 s. Pasos del jugador con su copia retrasada (4.1); pasos de peatones a pico × 0,5. |
| 8,12 | **Corte** | Todo a 0 en 5 ms (3.2). |

### 4.11 Estados, cadena e interfaz

| Sonido | Cuándo | Receta | Bus · prioridad |
|---|---|---|---|
| `cadena_sube` | El multiplicador pasa a ×2, ×3, ×4, ×5 | Seno a 587 / 698 / 880 / 1047 Hz · 0,10 · A1 · D40 | `busUI` · 1 |
| `cadena_pierde` | La cadena vence con multiplicador ≥ 2 y sin frenesí | Seno 330→220 Hz/60 · 0,06 · A2 · D60 | `busUI` · 1 |
| `frenesi_entra` | Baja 16 de la cadena | Seis `sierra` repartidas entre 400 y 460 Hz, glissando de +500 cents en 300 ms → WaveShaper `rota` → PB 4000 Hz · 0,12 · A40 · S200 · D60. `B` → PA 3000 Hz · 0,25 · A250 · D10 (aspiración). @260: seno 55→28 Hz/400 · 0,80 · A1 · D420. | `busCuerpo` · 4 |
| `frenesi_sale` | Se pierde la cadena en frenesí | `R` → PB 2500→200 Hz/600 · 0,20 · A30 · D600. Seno 80→30 Hz/500 · 0,30 · A5 · D500. | `busCuerpo` · 4 |
| `vida_baja` | Vida cruza 30 hacia abajo | Seno 196→185 Hz/400 · 0,20 · A20 · D400, más su octava 392→370 Hz/400 · 0,06 · A20 · D300 (la fundamental sola quedaba tapada por el metal) | `busCuerpo` · 4 |
| `caida_cuerpo` | C+120 | Seno 85→30 Hz/200 · 0,80 · A1 · D220. `M` → PB 200 Hz · 0,40 · A2 · D120. `B` → PBn 1500 Hz Q 1 · 0,12 · A2 · D60 (abrigo). | `busCuerpo` · 3 |
| `desangrado` | C+120 → C+780 | `M` → PB 300 Hz · 0,14 · A150 · S350 · D160. Cuatro burbujas (seno 200→340 Hz/40 · 0,07 · A2 · D40) en @200/330/480/600. | `busGore` · 3 |
| `ui_toque` | Cualquier botón al activarse | `tri` 660 Hz · 0,20 · A1 · D28. `B` → PA 4000 Hz · 0,10 · A0 · D4. | `busUI` · 1 |
| `ui_empezar` | «Empezar» | `tri` 330→220 Hz/90 · 0,22 · A1 · D90. `B` → PA 4000 Hz · 0,10 · A0 · D4. | `busUI` · 1 |
| `ui_si` | «Sonido · Sí» | `tri` 660 Hz y, @45, `tri` 880 Hz · 0,18 · A1 · D30 cada una | `busUI` · 1 |
| `ui_no` | «Sonido · No» | `tri` 880 Hz y, @45, `tri` 440 Hz · 0,18 · A1 · D30 cada una; después se apaga (2.4) | `busUI` · 1 |
| `ui_pausa` | «Pausa» | `tri` 440 Hz · 0,18 · A1 · D20, y a continuación la rampa de pausa (2.3) | `busUI` · 1 |
| `ui_pliego` | Aparece el pliego de resultado | `M` → PB 250 Hz · 0,25 · A2 · D90. `B` → PBn 2500 Hz Q 1 · 0,06 · A10 · D120 (papel). | `busUI` · 1 |
| `ui_recuento` | Solo si la cifra de puntos se anima contando; DESIGN hoy la muestra fija y entonces no suena | `tri` 1320 Hz · 0,05 · A0 · D12, máximo 30 por segundo; al llegar a la cifra final, `ui_pliego` | `busUI` · 1 |

«Continuar» suena `ui_toque` después de `ctx.resume()`. El mando y el arrastre no tienen sonido. No hay sonido de récord.

### 4.12 Portada: la prensa y el coro

El logotipo baja del cielo bajo una prensa hidráulica; al tocar el papel suena el golpe más pesado del juego y un coro canta «insanity» con la última sílaba sostenida. Entrada única: `titleSlam(cuando)` en `src/audio/sfx.js` (también `sfx.titleSlam`), con `cuando` = instante del impacto en el reloj de audio. La bajada ocupa los 200 ms anteriores (`SLAM_LEAD`): para oírla entera, llamarla 200 ms antes del cuadro de impacto con `cuando = audioNow() + SLAM_LEAD`; llamada sin argumento en el cuadro de impacto, suena sólo el impacto y el coro. Retorna `false` sin hacer nada si el sonido está apagado o el contexto no está desbloqueado (se admite un contexto aún «suspended» en los 1,5 s siguientes a `unlock()`, porque `resume()` es asíncrono en iOS). El desbloqueo lo hace el toque «Toca para entrar» llamando a `unlock()` de forma síncrona, igual que «Empezar».

Fuera del reparto de voces (no roba ni es robada). Prensa a `busCuerpo`; coro directo a `sfxGanancia` con su propia reverberación de catedral (convolución de 5,5 s generada como en 2.1 con τ = 0,8 s y polo 0,22, creada sólo la primera vez que suena la portada y liberada al terminar).

**Prensa** (`I` = impacto, en ms)

| Instante | Capa | Receta |
|---|---|---|
| I−200 → I | Siseo presurizado | `B` → PA 2500 → PBn 6000 Q 0,8 · 0,02→0,12 exponencial · corte en 2 ms en I |
| I−200 → I | Servo | Dos `sierra` 180→520 y 361→1040 Hz/200 (exponencial) → PBn 400→1100 Hz/200, Q 4 · 0,03→0,09 lineal · corte en 3 ms |
| I−200 → I | Aire empujado | `M` → PB 120→300 Hz/200 · 0,02→0,25 lineal · corte en 4 ms |
| I | Chasquido | `B` sin filtro · 0,90 · A0 · D8 |
| I | Caída de subgrave | Seno 95→26 Hz/650 → WaveShaper `suave` · 1,00 · A1 · D760; más seno 52→30 Hz/400 · 0,60 · A1 · D520 |
| I | Tablero y papel | `M` → PB 320 Hz · 0,70 · A1 · D160. `R` → PBn 900 Hz Q 0,8 · 0,30 · A1 · D90 |
| I | Platina | Modos de placa 147 Hz × [1; 2,32; 4,25; 6,63; 9,38; 12,1], cada uno con su doble a +2,7 Hz (batido), pesos 1 / 0,7 / 0,5 / 0,35 / 0,25 / 0,15, 0,42 en total · A0,5 · D 1900/√k ms (los agudos mueren antes) · rev 0,35. Roce: `B` → PBn 3200 Hz Q 2 · 0,25 · A0 · D60 |
| I+170 | Clonc del cierre | Seno 70→48 Hz/90 · 0,30 · A1 · D120 + `B` → PA 1500 Hz · 0,10 · A0 · D15 |
| I+260 → I+1450 | Escape neumático | `B` → PBn 3800→1500 Hz/1100, Q 1,2 · 0,11 · A40 · S250 · D900 |

**Coro.** Empieza en I+60 (`V`). Cinco voces; cada una son tres `sierra` desafinadas −7 / 0 / +7 cents (±2 aleatorio), con vibrato de 5,2–5,7 Hz cuya profundidad pasa de ±6 a ±24 cents entre V+905 y V+1900 (la nota larga se abre) y un temblor lento de 1,6–3,2 Hz a ±5–8 cents (jitter). Portamento entre sílabas con constante 22 ms, 25 ms antes de cada sílaba. Notas (Hz):

| Voz | Peso | in | sa | ni | ty | ty resuelto (V+2100) |
|---|---:|---:|---:|---:|---:|---:|
| Soprano | 1,00 | 466,16 (Si♭4) | 622,25 (Mi♭5) | 587,33 (Re5) | 622,25 (Mi♭5) | 622,25 |
| Descanto (sólo en «ty») | 0,32 | — | — | — | 830,61 (La♭5) | 783,99 (Sol5) |
| Contralto | 0,50 | 392,00 | 523,25 | 466,16 | 523,25 | 466,16 |
| Tenor | 0,55 | 311,13 | 415,30 | 349,23 | 415,30 | 392,00 |
| Bajo | 0,30 | 155,56 | 207,65 | 233,08 | 207,65 | 155,56 |

«ty» se canta sobre La♭ mayor y resuelve a Mi♭ mayor (cadencia plagal, el «amén»), con el descanto haciendo 4–3; Mi♭ es la tónica del nocturno.

Fuente → PB 3600 Hz (inclinación glótica) → Gain sonoro (envolvente de la tabla de fonemas) → banco de formantes en paralelo (PBn F1 Q 5, F2 Q 14, F3 Q 16, con ganancias A1/A2/A3; más PBn 3900 Hz Q 8 · 0,12 fijo, el brillo de cantante) → suma × 2,2 → muesca (antirresonancia nasal) → salida 0,9 → seco 0,75 + envío 0,55 a la catedral. Un poco de ruido rosa (0,045) entra en la fuente: el aliento llena los formantes aunque los armónicos de la soprano caigan lejos de ellos.

Formantes (Hz) y ganancias relativas:

| Fonema | F1 | F2 | F3 | A1 | A2 | A3 | Muesca |
|---|---:|---:|---:|---:|---:|---:|---|
| /ɪ/ | 430 | 2350 | 3000 | 1 | 0,50 | 0,35 | 16 kHz (inactiva) |
| /æ/ | 860 | 2050 | 2850 | 1 | 0,45 | 0,30 | 16 kHz |
| /i/ | 310 | 2790 | 3310 | 1 | 0,55 | 0,45 | 16 kHz |
| /n/ | 250 | 1700 | 2600 | 1 | 0,12 | 0,08 | 1600 Hz Q 3 (constante 6 ms) |

Línea de fonemas (ms desde `V`). Las transiciones de formantes usan constante 20 ms; durante /s/ y /t/ los formantes van ya hacia la vocal siguiente (60 ms antes de su arranque) para que la vocal entre formada.

| Desde | Fonema | Gain sonoro | Rampa | Qué suena |
|---:|---|---:|---:|---|
| 0 | /ɪ/ | 0,70 | 40 ms | «i» de in, sobre Si♭4 |
| 160 | /n/ | 0,35 | 20 ms | murmullo nasal: F1 bajo, F2/F3 apagados, muesca a 1600 Hz; la fuente sigue sonora |
| 250 | /s/ | 0 | 15 ms | fuente muda; `B` → PA 4500 → PBn 6800 Q 1,2 (≈ 5–9 kHz) · 0,22 · A25 · S85 · D30 |
| 390 | /æ/ | 1,00 | 12 ms | «sa», sílaba tónica, Mi♭5 |
| 620 | /n/ | 0,40 | 15 ms | como arriba, Re5 |
| 700 | /ɪ/ | 0,80 | 15 ms | «ni» |
| 820 | /t/ | 0 | 8 ms | oclusión: 60 ms de silencio |
| 880 | /t/ | — | — | explosión: `B` → PA 2500 → PBn 4500 Q 1 · 0,30 · A1 · D25; aspiración `B` → PBn 2800 Q 2 · 0,07 · A2 · D40 @890 |
| 905 | /i/ | 0,90 → 1,00 en V+2100 | 15 ms | «ty» sostenida, La♭ → Mi♭ en V+2100 |
| 2500 | — | → 0 con constante 550 ms | — | fundido lento; fuentes paradas en V+4500, la catedral suena unos 5 s más |

**Música de la portada con la prensa.** Si el nocturno ya suena (vuelta desde «Volver al inicio»), `musAgacha` baja a −14 dB con constante 30 ms desde I−200 y vuelve con constante 600 ms desde I+3800. Si aún no suena (primera visita: el contexto se acaba de crear con el toque y el nocturno se está descodificando), no arranca hasta I+4400 y entra desde 0 con fundido de 2 s.

Inteligibilidad: la palabra está construida para leerse como «insanity», pero sólo un oído humano puede juzgar si se entiende (ver 7). Si no se lee, la alternativa honesta es grabar la palabra cantada (el dueño o una voz con licencia), en un archivo corto (≈ 3 s, AAC, mono, ~40 kB) que se reproduce en I+60 por la misma catedral, conservando la prensa sintética.

### 4.13 Poderes (Ampliación 2)

Cadencia protegida en `src/sfxgate.js`. Todos los poderes nuevos tienen categoría `poder` (o `ui` en `poder_sello`):

| Sonido | Cuándo | Receta resumida | Bus · prioridad |
|---|---|---|---|
| `poder_sello` | Desbloqueo I–VII (también llama `music.power(tier)`) | Estampa subgrave + acorde de quinta/octava creciente por escalón (`164,8 × 2^((tier−1)·2/12)` Hz) + brillo triangular | `busUI` / `busCuerpo` · 1 |
| `poder_acometida` | II · Acometida (embestida) | Rasgón de aire `B` PBn `650→2900 Hz/95` + empuje seno `145→52 Hz` | `busCuerpo` · 6 |
| `poder_lanza` | III · Lanza atraviesa enemigos | Corte metálico `B` PBn `3900→1100` + sierra `920→260` `sucia` + punción húmeda | `busArmas` / `busGore` · 6 |
| `poder_trueno` | IV · Onda al entrar en frenesí | Chasquido `B` + caída subgrave `115→26 Hz/420` + trueno `M`/`R` con rev 0,45 | `busCuerpo` · 3 |
| `poder_espejo` | VI · Rebote de bala (o tiro del Ojo) | Ping metálico/cristalino `2500→1550` y `4150→2850 Hz` + triángulo 3320 Hz (rev 0,35); más golpe grave si `sniper` | `busArmas` · 4 |
| `poder_aura` | VII · Despedazado continuo al contacto | `R` PBn `900→1950 Hz` modulado por sierra 38 Hz + siseo `B` PA 3200 Hz | `busGore` · 8 |

### 4.14 Botín (tinta verde)

Categoría `botin` (tope 3, cadencia filtrada en `src/sfxgate.js`):

- `botin_marca`: destello agudo breve (`1760 / 2637 Hz`, 0,055) al entrar un portador.
- `botin_suelta`: rebote tonal ascendente (`tri` `940→1420 Hz`, más brillante en huida) + toque metálico.
- `botin_aviso` / `botin_caduca`: doble pitido suave a 1318,5 Hz (2 s antes de caducar) y soplo descendente al desaparecer.
- Recogidas: `botin_vida` (quinta/octava cálida 523→784→1047 Hz + latido suave), `botin_locura` (oleada oscura de sierras saturadas; riser extra en huida), `botin_ira` (golpe subgrave + quinta saturada), `botin_x2` (arpegio 880/1318/1760 Hz), `botin_furia` (aceleración de ruido + sierra `220→440 Hz`), `botin_soborno` (crujido de papel + sello + descenso de alivio 659→494 Hz), `botin_iman` (barrido magnético ascendente cristalino `520→1560` y `780→2340 Hz` + filtro resonante), `botin_nova` (descarga/onda expansiva limpia con subgrave `185→38 Hz`, anillo `R` descendente y halo armónico).
- Expiraciones: `botin_fin_x2` y `botin_fin_furia` (descensos cortos suaves).
- **Dopamina ×500 (`cat: 'ui'`)**: `multikill` (usa `o.count` para elevar tono hasta +12 semitonos y brillo/armónico superior al crecer la racha; puerta `0,09 s`) y `racha_hito` (fanfarria breve infernal/metal con acorde de quinta distorsionado ascendente, plato y brillo; puerta `0,45 s`).

### 4.15 Salas y 9 Círculos del Infierno (transiciones, atmósfera y fenómenos)

- **Transiciones (`rooms.js`)**: `sala_abre` (cerrojo grave + doble campana 587/880 Hz), `sala_cruza` (paso de umbral), `sala_pagina` (barrido de papel panoramizado según `side` en `out`/`in`; `music.roomCard(true/false)` cierra el paso bajo del metal a 900 Hz mientras dura la ficha), `sala_entra` (asiento en sala nueva), `sala_sigue` (sirena policial acercándose).
- **Atmósferas diferenciadas por círculo (`music.setRoom(id, info)`)**: reconoce las **10 salas del descenso** (`calle`, `limbo`, `lujuria`, `gula`, `avaricia`, `ira`, `herejia`, `violencia`, `fraude`, `cocito`) más los **alias legados** (`oficinas→limbo`, `plato→lujuria`, `banco→avaricia`, `congreso→fraude`). Cada una tiene lecho ambiental propio en azul y en rojo (`busAmbiente`, atenuado durante el jefe y en éxtasis, y silenciado en `'death'`/`'victory'`):

| Círculo | ID | Alias | Suelo metal (`tier` / `u`) | Atmósfera sonora (azul / rojo) |
|---:|---|---|---:|---|
| 0 | `calle` | — | 0 / 0,00 | Callejón / vestíbulo base (aire urbano / zumbido oscuro) |
| 1 | `limbo` | `oficinas` | 0 / 0,45 | Susurro y dron espectral hueco en quinta |
| 2 | `lujuria` | `plato` | 1 / 0,00 | Viento arremolinado con filtros resonantes barridos |
| 3 | `gula` | — | 1 / 0,55 | Llovizna y ruido frío denso y grave |
| 4 | `avaricia` | `banco` | 2 / 0,00 | Resonancia metálica y tintineo oscuro |
| 5 | `ira` | — | 2 / 0,55 | Hervor turbio del Estigia y pulso rítmico contenido |
| 6 | `herejia` | — | 3 / 0,00 | Crepitar grave de llamas y armónicos ardientes |
| 7 | `violencia` | — | 3 / 0,60 | Latido pesado y subgrave sanguinolento |
| 8 | `fraude` | `congreso` | 4 / 0,25 | Disonancia de tritono y zumbido tenso |
| 9 | `cocito` | — | 4 / 0,80 | Viento helado cristalino y subgrave abisal |

- **Fenómenos de los Círculos (`src/audio/sfx.js` + `src/sfxgate.js`)**:
  - `infierno_viento` (ráfaga resonante de Lujuria, puerta `0,35 s`)
  - `infierno_granizo` (impacto frío de granizo de Gula, puerta `0,08 s`)
  - `infierno_roca` (retumbo rodante dorado y tintineo de Avaricia, puerta `0,18 s`)
  - `infierno_fuego` (llamarada y chispas de Herejía, puerta `0,16 s`)
  - `infierno_geiser` (erupción burbujeante de Ira/Violencia, puerta `0,20 s`)
  - `infierno_hielo` (crujido y fractura cristalina de Cocito, puerta `0,14 s`)

### 4.16 Ataques bestiales, tanqueta, horda, éxtasis y Jefe Final

- **Congelación de la música (`busBestia`)**: durante la carga de `hostia` y `bomba` (y la tensión de `matanza`), `frz` cierra el mundo a 300–1100 Hz; los sonidos bestiales salen por `busBestia` (directo a `maestro`, sin pasar por `frz`) y la suelta (`bestial_hostia`, `bestial_bomba`, `bestial_matanza_fin`) devuelve la música de golpe.
- **Recetas**: `ira_llena` (aviso de sello lleno), `ira_aviso` (cuenta atrás 3-2-1 ascendente), `bestial_pulsa`, `bestial_hostia_carga` / `bestial_hostia` / `bestial_hostia_fin`, `bestial_bomba_carga` / `bestial_bomba` / `bestial_lluvia` / `bestial_bomba_fin`, `bestial_matanza_carga` / `bestial_matanza_salto` (tono creciente con `i/n`) / `bestial_matanza_golpe` / `bestial_matanza_fin`, `tanqueta_fuera` y `tanqueta_vuelve`.
- **Horda y modo negro**: `horda_marcha`, `horda_estampida`, `horda_corro` y `extasis_golpe`.
- **Jefe Final Lucifer y Victoria (`src/audio/sfx.js` + `src/sfxgate.js`)**:
  - `boss_entra` (presencia abisal, trompa de tritono, viento glacial y campana al aparecer Lucifer en Cocito; `bed: true`, puerta `1,0 s`)
  - `boss_aviso` (telégrafo agudo metálico y doble ping de tritono nítido antes del ataque; `prio 2`, puerta `0,18 s`)
  - `boss_ataque` (disparo/descarga infernal con chasquido, golpe grave y sierra descendente; `prio 2`, puerta `0,10 s`)
  - `boss_golpe` (impacto pesado al herir al jefe: subgrave, fractura metálica/hielo y carne; puerta corta `0,065 s` para ráfagas rápidas sin saturar)
  - `boss_fase` (cambio de fase dramático con onda subgrave, acorde de tritono ascendente y estallido; `bed: true`, puerta `0,8 s`)
  - `boss_muerte` (colapso de 5 estallidos crecientes y eco infernal descendente; `bed: true`, puerta `1,5 s`)
  - `victoria` (campana y acorde angelical abierto en Mi mayor con brillo estelar; `bed: true`, puerta `1,5 s`)

## 5. Mezcla

### 5.1 Niveles por estado

Medido, no estimado: escenas guionizadas renderizadas con `OfflineAudioContext` en Chrome con los módulos reales, `maestro` 0,70, después del limitador. Sonoridad integrada (EBU R128) y pico verdadero con ffmpeg `ebur128`; «música sola» y «efectos solos» son la misma escena renderizada sin el otro grupo. «GR» es la reducción del limitador leída en cada cuadro. Ningún render tiene muestras ≥ 1,0 ni continua por encima de 1,3·10⁻⁴.

| Estado | `musGanancia` | Mezcla (LUFS / dBTP) | Música sola | Efectos solos | GR > 1 dB / > 3 dB | Qué manda |
|---|---:|---:|---:|---:|---:|---|
| Portada, primera visita (prensa + coro, nocturno después) | 1,00 | −16,4 / −1,6 | −20,8 | −14,6 | 0 % / 0 % | El golpe y el coro; el nocturno entra al acabar |
| Portada con nocturno sonando (agachado −14 dB) | 1,00 | −15,3 / −1,8 | −19,2 | −13,9 | 5,7 % / 0 % | Igual |
| Paseo con ruptura (medición histórica anterior al recorte a 8,4 s) | 1,00 × nivel de 3.2 | −14,2 / −2,0 | −15,4 | −17,4 | 0,6 % / 0 % | Al principio el piano; al final latido y tráfico |
| Ruptura (escena de 4 s) | 0 → 1,20 en R+470 | −14,0 / −1,7 | −19,2 | −9,4 | 7,0 % / 0 % | Subgrave, subida de ruido, cuerda |
| Rojo, busca 0, 20 s de combate | 1,20 | −15,4 / −1,3 | −18,8 | −16,8 | 38 % / 2,8 % | Bajas +8,6 dB sobre la música en 1–5 kHz |
| Rojo, busca 3, policía, armas | 1,36 | −14,1 / −1,2 | −16,9 | −16,6 | 44 % / 4,1 % | Bajas +6,7 dB en 1–5 kHz |
| Rojo, busca 5, frenesí, 10 bajas en 1 s | 1,45 × 1,12 | −12,9 / −0,5 | −15,6 | −15,8 | 62 % / 10,6 % | Bajas +17,7 dB en 1–5 kHz; música y bajas a la par en graves |
| Lucidez + huida + ruptura | 0 → 0,80 | −14,7 / −1,6 | −17,3 | −17,3 | 4,2 % / 0 % | Nocturno degradado, latido |
| Caída + revelación + resultado | × 0,5 → 0; 0,50 | −17,1 / −1,9 | −21,6 | −15,3 | 2,6 % / 0 % | Golpe mortal; después casi nada |
| Revelación 2,4–4,8 s y resultado | 0,50 | ≈ −27 (nocturno a −6 dB del de portada) | | | | Nocturno bajo; tráfico 0,04; sirena 0,02 |

Versión anterior, mismas escenas (`maestro` 0,85, ganancias 1,40 → 1,85, envío de suciedad aditivo): busca 3 −10,2 LUFS con la música sola a −10,2; busca 5 en frenesí −7,2 LUFS, limitador > 3 dB el 53 % del tiempo y > 1 dB el 98 %; pico verdadero −0,2 dBTP; las bajas quedaban por debajo de la música en 1–5 kHz en busca 0 y 3.

Equilibrio espectral (rojo, dB respecto al total): < 60 Hz −6,5 a −7,7; 60–250 Hz −1,9 a −2,5 (la banda dominante: bombo y guitarras del metal más las masas de K1 y el latido); 250 Hz–1 kHz −8 a −12; 1–3 kHz −12 a −15; 3–5 kHz −20 a −21; 5–10 kHz −20 a −21. Nada se amontona en 3–5 kHz (no hay aspereza medible); el grave sí domina, y es donde trabaja el limitador. En un altavoz de teléfono casi todo lo que hay por debajo de 200 Hz no se oye: ver 7.

Picos de referencia de los efectos (ganancia de la capa más fuerte, antes del bus):

| Grupo | Pico |
|---|---:|
| Disparo de francotirador, remate, K1 | 0,80–0,90 |
| Golpe del jugador, daño recibido, embestida | 0,70–0,80 |
| Pistola, fusil, hueso, desgarro | 0,42–0,55 |
| Chorro, piezas, voces de muerte | 0,25–0,45 |
| Latido rojo | 0,30–0,45 (× 1,6 con vida baja) |
| Prensa de portada (antes de su recorte suave × 0,75) | 1,00 subgrave, 0,90 chasquido |
| Presencias, altas, avisos | 0,06–0,20; `porra_aviso` 0,60 y `embestida` 0,24–0,30 (subidos tras medir) |
| Coro de portada | suma de formantes × 0,5; −20,8 LUFS seco, −14,6 con catedral y prensa |
| Sirena del nivel / lecho de sirena | 0,09–0,11 / 0,03 |
| Pasos | 0,20–0,22 |
| Interfaz | 0,10–0,22 |

### 5.2 Agachados de la música

Todos actúan sobre `musAgacha` con `setTargetAtTime` salvo el bombeo y el bolsillo (filas finales). Si coinciden varios, vale el más profundo y se mantiene hasta el final del más largo; nunca se suman por debajo de −9 dB. El agachado del francotirador se mantiene sin límite desde «fija» y se suelta en disparo + 150 ms.

El bolsillo es un agachado sólo en 2,4 kHz, donde viven el hueso (K2) y el chorro (K4): con él las bajas pasan de quedar a la par del metal en busca 3 a quedar 6–9 dB por encima sin que la música entera baje más de lo que dice la tabla.

| Disparador | Profundidad | Bajada (constante) | Mantenido | Vuelta (constante) |
|---|---:|---:|---:|---:|
| Baja frontal o lateral (K1) | −2,5 dB | 4 ms | 50 ms | 55 ms |
| Baja en desgarro o remate | −4 dB | 4 ms | 60 ms | 75 ms |
| Varias bajas en 200 ms | hasta −6 dB | 4 ms | 60 ms | 75 ms |
| Daño al jugador | −4 dB | 5 ms | 40 ms | 115 ms |
| `busca_sube` | −3 dB | 20 ms | 600 ms | 150 ms |
| Francotirador: fija → disparo + 150 ms | −9 dB | 15 ms | hasta disparo + 150 ms | 130 ms |
| Bombeo de frenesí, en cada pulso (nodo `bombeo`, no `musAgacha`) | −3 dB en total | 4 ms | 20 ms | 60 ms |
| Bolsillo de bajas: `bolsillo` del metal (peaking 2400 Hz, Q 0,8) en cada baja | −8 dB sólo en esa banda | 4 ms | 90 ms | 130 ms |

La música no se agacha con disparos de pistola o fusil, pasos, presencias ni interfaz. Los efectos no se agachan entre sí: el orden lo pone la prioridad de voces.

### 5.3 Prioridades

| Prioridad | Sonidos |
|---:|---|
| 1 | Interfaz, cadena |
| 2 | Francotirador: sigue, fija, disparo |
| 3 | Daño al jugador, `bala_jugador`, porrazo y embestida que alcanzan, caída |
| 4 | `busca_sube`, frenesí entra y sale, `vida_baja` |
| 5 | Baja: K1, K2, K9 |
| 6 | Avisos: `tiro_fijado`, `porra_aviso`, `escudo_tambor`, aviso de B, chillido de D, `golpe_escudo` |
| 7 | Disparos de pistola y fusil, embestida |
| 8 | Baja: K3, K4, K8; `bala_cuerpo` |
| 9 | `golpe` ordinario, `silbido`, `bala_escudo`, fallos de porra y embestida |
| 10 | Baja: K5, K5b, K6, K7 |
| 11 | Altas y presencias de civiles y policía, coche, puertas, radio, cinta |
| 12 | Pasos, `paso_sangre`, `resbalon` |

Regla de fondo: lo que avisa de un daño inminente y lo que confirma una muerte nunca se pierde. Lo primero que se sacrifica es lo que adorna.

## 6. Concordancia con DESIGN

| Evento de DESIGN | Tiempo | Audio |
|---|---|---|
| Paseo: tráfico / timbre / latido / claxon / duplicar | 1,4 / 2,8 / 4,2 / 5,6 / 7 s | 4.10 |
| Paseo: cortar sonido | 8,12 s | Corte en 5 ms, 280 ms de silencio |
| Ruptura | 480 ms; sobreimpresión 180–270 ms | Secuencia de 3.3; el metal entra en R+480 = cero del reloj rojo |
| Alta en trama | 0,35 s | Sonidos de alta, 300–350 ms |
| Recarga de ataque | 0,32 s; 0,23 en frenesí | Un `golpe` o una pila de baja por ataque |
| Vuelos de piezas | Rebote 0,32 s, aterrizaje 0,48 s | K5, disparado por la simulación |
| Chorro | 12 gotas en 0,30 s | K4, 320 ms, tres pulsos |
| Charco | 1,2 s; sellos en 0,25 / 0,60 | K7 |
| Intestino | 0,28 s | K5b |
| Parca | Encoge 0,36 · corre 0,50 · descansa 0,45 s | 4.3 |
| Cadena / frenesí | 1,8 s / desde la baja 16 | 4.11, 3.4 |
| Busca: sirena → coche → agentes | 0 / +0,9 s / cada 0,3 s | `busca_sube`, `coche_llega`, `puerta` |
| Porra / pistola / embestida / fusil | Avisos 0,30 / 0,70 (fija 0,20) / 0,45 + 0,50 / 0,55 (fija 0,18), balas cada 90 ms | 4.5 |
| Francotirador | Sigue 1,30 · fija 0,35 · cada 5 s | 4.7 |
| Caída | 800 ms; 0–120 inmóvil | 3.5; silencio total en C+800 |
| Revelación | 4,8 s; 0–600 / 600–2400 / 2400–4800 | 3.6; el nocturno vuelve en V+2400 |
| Pausa y visibilidad | Suspende audio | `ctx.suspend()` con rampa de 40 ms |
| Preferencia de sonido | `insanity.audio.v1` | 2.4 |
| Portada: el logotipo cae bajo la prensa | Impacto en el cuadro que decide la portada; bajada 200 ms antes | `titleSlam` (4.12) |

## 7. Sin verificar

Este documento se ha escrito sin oído. Medido con herramientas: duración, canales, tasa de bits, sonoridad integrada y pico de cada archivo; que los bucles duran un número exacto de compases al tempo que declara su autor; que el tempo estimado por autocorrelación es compatible con 160 y 200; que empiezan a nivel pleno desde la primera muestra y que el empalme del bucle codificado es continuo.

No verificado, y hay que escucharlo:

- Cómo suenan las tres pistas y si su carácter encaja. «Metal» es la etiqueta de su autor.
- Si el corte del nocturno a los 64,8 s cae en un final de frase. Se eligió por un mínimo de energía, no por la partitura; lleva un fundido de 3 s.
- La tonalidad de las dos pistas de metal. Las trompetas de `busca_sube` (si bemol) y el coro de la hueste pueden chocar con ella; si chocan, transportar esas notas.
- Si el empalme musical de cada bucle es limpio (el autor los declara «loopable»).
- Todos los niveles de mezcla, profundidades de agachado y recetas. La sección 5.1 ya está medida (sonoridad, pico verdadero, limitador, enmascaramiento por bandas), pero medir no es escuchar. La primera sesión de escucha en un teléfono debe ajustar, por este orden: `musGanancia` en rojo, picos de K1–K4, latido, sirenas, avisos.
- El grave en un altavoz de teléfono. La banda 60–250 Hz es la dominante en rojo y casi todo lo que hay por debajo de 200 Hz (masas de K1, latido, subgrave de la ruptura y de la prensa) no sale de un altavoz de teléfono. Hay que oír si el latido y los golpes siguen leyéndose; si no, la solución es armónicos (saturar suavemente esas capas o añadir su octava), no subirlas.
- El coro de portada. Medido: los formantes F2 y F3 siguen la tabla de 4.12 con menos de un 5 % de error, F1 sólo puede caer donde hay armónicos del acorde (/ɪ/ 452 Hz, /æ/ 635 Hz, /i/ 420 Hz frente a 430 / 860 / 310), la /s/ está (+24 dB en 5–9 kHz frente a 0,1–3 kHz), la oclusión de la /t/ es un silencio de −51 dB y su explosión está. Si la palabra se entiende como «insanity» sólo lo puede decir un oído; si no se entiende, grabar la palabra cantada (4.12).
- El coste de CPU. Medido en el peor caso guionizado (busca 5, frenesí, 10 bajas en un segundo, ráfagas, francotirador, tanqueta): 18 voces vivas a la vez, 50 fuentes, 410 nodos alcanzables; en 10 minutos de partida simulada, máximo 24 voces, 78 fuentes y 583 nodos, sin crecimiento. El render de 20 s de ese peor caso tarda 0,9 s en un Mac de escritorio (≈ 4,5 % de un núcleo); en un teléfono de gama baja puede ser 5–10 veces más. Lo caro: la convolución de 0,9 s siempre encendida, los WaveShaper con sobremuestreo `'2x'` (cuerda de la ruptura, `frenesi_entra`, voz de A, respaldo) y la catedral de 5,5 s, que sólo existe durante la portada. El modo de calidad baja (2.2) quita la convolución.
