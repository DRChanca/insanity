# Ranking global de Insanity

Al llegar al resultado aparece un resumen debajo de la ficha. El botón «Clasificación mundial» abre la tabla de hoy, esta semana y siempre. El panel se puede cerrar y deja accesible «Reintentar».

La primera vez, introduce un alias en «Clasificación mundial» y pulsa «Publicar». A partir de entonces, cada partida con puntos se envía al llegar al resultado. Supabase guarda la mejor marca de cada periodo para ese navegador y calcula el puesto personal incluso fuera de los 20 primeros. El día cambia a medianoche y la semana empieza el lunes, en hora de Madrid.

El navegador guarda el alias y un identificador aleatorio en `localStorage`. Borrar ese almacenamiento genera una identidad nueva. Si falla un envío, puedes recuperarlo desde el panel del mismo resultado. El récord local sigue disponible durante una caída de red. Las partidas abiertas con `?debug` permiten consultar la tabla.

## Integración y despliegue

- `updateRanking(app, world)` se llama cada cuadro después de avanzar la partida. Se activa al llegar a `world.phase === 'result'` con un `app.result` nuevo.
- `openRanking(app)` abre el panel desde el gesto del botón del resultado. El nombre y las filas se escriben como texto en el DOM.
- `src/ranking.config.js` contiene la URL de `insanity` y la clave publicable. Vercel sirve el juego estático con la configuración que ya tiene. Las consultas y los envíos van directamente a Supabase.

El esquema privado `ranking` contiene las marcas, ajustes, términos moderados e intentos. El navegador usa las funciones públicas `get_ranking`, `submit_score` y `set_name`. Las filas públicas muestran el puesto, el alias y las estadísticas de la partida. El resumen de partida y los límites de verosimilitud y frecuencia frenan las alteraciones casuales. Las marcas sospechosas se pueden revisar desde Supabase.

## Pruebas

```sh
node tools/ranking-dev-server.mjs --seed 15
```

Abre `http://localhost:54321/`. El servidor simulado guarda las marcas en memoria. Puedes añadir `--latency 1200` para probar envíos lentos, `--fail 1` para fallos HTTP, `--unconfigured` para el estado sin servicio configurado o `--live` para usar el proyecto real. Usa el modo simulado para crear marcas de prueba.

Las rutas de prueba locales `/__dev/state` y `/__dev/mode` permiten observar y simular el estado. Por ejemplo, este comando pausa las respuestas de la API hasta desactivar el modo.

```sh
curl -s -H 'Content-Type: application/json' -d '{"stall":true}' http://localhost:54321/__dev/mode
curl -s -H 'Content-Type: application/json' -d '{"stall":false}' http://localhost:54321/__dev/mode
```

Con la migración aplicada y los ajustes iniciales, se puede comprobar la paridad entre JavaScript y PostgreSQL. El script valida además los permisos, los reenvíos y la mejor marca usando una transacción que se revierte.

```sh
PGDATABASE=insanity_rank_test node tools/ranking-sql-test.mjs
```

## Moderación

En el editor SQL, `ranking.board` muestra los puestos y los identificadores internos. `ranking.players.banned` oculta las marcas existentes y futuras de un aparato. `ranking.scores.hidden` permite ocultar una marca concreta. `ranking.settings.accept = false` pausa los envíos y cambios de alias mientras las tablas siguen disponibles. Los cambios de términos y límites viven en `ranking.banned_terms`, `ranking.allowed_terms` y `ranking.settings`.
