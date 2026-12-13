# Licencias de audio

Solo la música usa archivos. Los tres proceden de grabaciones dedicadas al dominio público con CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/). CC0 no exige atribución; los créditos de abajo son cortesía y registro de procedencia. Todos los efectos de sonido se sintetizan en el navegador y no tienen licencia de terceros.

Fecha de comprobación de las tres páginas: **2026-12-13**.

## chopin_nocturno_op9_n2.m4a

- **Título:** Frédéric Chopin, Nocturno op. 9 n.º 2 en mi bemol mayor (fragmento inicial, 64,8 s).
- **Autor / intérprete:** composición de Chopin (1832, dominio público). Grabación del proyecto Musopen «The Complete Chopin Collection»; la etiqueta `artist` del archivo original dice «Aya Higuchi».
- **Fuente:** https://archive.org/details/musopen-chopin — archivo `Nocturne Op. 9 no. 2 in E flat major.m4a` (ALAC 24 bit / 48 kHz, 41 479 738 bytes, SHA-256 `b61184e736924631…`).
- **Licencia tal como figura:** campo `licenseurl` de los metadatos del ítem en Internet Archive = `http://creativecommons.org/publicdomain/zero/1.0/` (CC0 1.0). Colección `musopen`, subido por `aaron@musopen.org`, creador «Aaron Dunn» (fundador de Musopen). Comprobado en `https://archive.org/metadata/musopen-chopin`.
- **Procesado:** recorte 0,44 s → 65,25 s del original; mezcla a mono (0,5 L + 0,5 R); remuestreo a 44,1 kHz; fundido de entrada de 10 ms y de salida de 3,0 s; ganancia lineal +7,1 dB; limitador de picos a −1,8 dBFS (actúa en 531 muestras, cinco instantes); codificado AAC-LC 64 kbit/s con `afconvert`.
- **Resultado medido:** 64,81 s, mono, 539 681 bytes, −20,0 LUFS integrados, LRA 10,0 LU, pico −1,7 dBFS.

## metal_160.m4a

- **Título:** «Heavy Dungeon».
- **Autor:** MintoDog (subido por el propio autor).
- **Fuente:** https://opengameart.org/content/heavy-dungeon — archivo `heavy_dungeon_bpm160.ogg` (Vorbis, 3 099 009 bytes, SHA-256 `ae7855a22eefe0e3…`). Publicado el 7 de noviembre de 2025.
- **Licencia tal como figura:** campo «License(s)» de la página = **CC0**, con enlace a `http://creativecommons.org/publicdomain/zero/1.0/`. Sin aviso de atribución. La descripción dice: «Music for dungeon theme. This music is loopable.»
- **Procesado:** descodificado a PCM; añadidos 0,100 s de silencio digital al principio y los primeros 0,750 s del propio bucle al final (cola de seguridad para el bucle); ganancia lineal −8,2 dB; sin recorte ni limitación; codificado AAC-LC 112 kbit/s con `afconvert`.
- **Resultado medido:** 96,85 s (bucle útil 96,000 s = 64 compases a 160 pulsos/min), estéreo, 1 462 873 bytes, −20,1 LUFS, LRA 1,0 LU, pico −8,8 dBFS.

## metal_200.m4a

- **Título:** «Heavy Boss Battle 1».
- **Autor:** MintoDog (subido por el propio autor).
- **Fuente:** https://opengameart.org/content/heavy-boss-battle-1 — archivo `heavy_boss_battle_1_bpm200.ogg` (Vorbis, 3 360 172 bytes, SHA-256 `4db07e3d7c7ed1bc…`). Publicado el 8 de enero de 2026.
- **Licencia tal como figura:** campo «License(s)» de la página = **CC0**, con enlace a `http://creativecommons.org/publicdomain/zero/1.0/`. Sin aviso de atribución. La descripción dice: «Music for boss battle theme. This music is loopable.»
- **Procesado:** igual que `metal_160.m4a`, con ganancia lineal −9,0 dB.
- **Resultado medido:** 108,85 s (bucle útil 108,000 s = 90 compases a 200 pulsos/min), estéreo, 1 606 353 bytes, −20,0 LUFS, LRA 0,9 LU, pico −9,8 dBFS.

## Total

3 608 907 bytes (3,44 MiB) entre los tres archivos.

## Candidatos descartados (no están en el repositorio)

| Pista | Licencia en su página | Motivo |
|---|---|---|
| «Metal Song - Energetic» (opengameart.org/content/metal-song-energetic) | CC0 | La subió un tercero (TinyWorlds) «with permission» del autor (The Real Monoton Artist): procedencia más débil que una subida del propio autor. No se declara como bucle; picos por encima de 0 dBFS (+0,9 dBTP). |
| «Megasong» (opengameart.org/content/megasong) | CC0, «released into the public domain as of January 2017» | 224 s, solo MP3, 1,4 s de silencio inicial y fundido final: no es un bucle. Masterizada a −6,7 LUFS. |
| «Untitled Metal Track» (opengameart.org/content/untitled-metal-track) | CC0 | Tema de portada de 145 s con final y silencio; no es un bucle. |
| Nocturno op. 9 n.º 2, segunda grabación de la misma colección (`NocturneOp9No2.m4a`, etiqueta «Frank Levy») | CC0 | Pico en 0,0 dBFS en el canal derecho; la otra grabación deja margen. |
