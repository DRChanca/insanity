# Insanity · Anatomía de un cruce

Una esquina vista desde una ventana alta. En el primer paseo se reconoce a un señor de gafas por el golpe de la cartera contra la rodilla. Durante el combate es una Boca del Infierno con cuernos que todavía lleva esa cartera. En la última impresión la cartera sigue junto a la mano, lejos del cuerpo. Esa coincidencia sostiene el desenlace.

[Abrir la prueba de imprenta](art/concept.html). Es un documento autónomo de Canvas 2D; su código de dibujo es el que reutiliza el juego. Vistas sueltas con `?vista=`: `cuerpos`, `giro`, `calle`, `registro`, `ley`, `saturación`, `paso`, `restos`, `sellos`, `abrigo`, `movimiento`, y cada cuadro de 390 × 844 por separado (`walk`, `fight`, `reveal`, `humano`, `bestia`, `agentes`, `hueste`, `busca`, `busca-azul`, `primeras`, `sesenta`, `sesenta-azul`, `street`). Los cuadros son lienzos de 780 × 1688: capturarlos a DPR 2 para ver lo que verá el teléfono.

## Papel y tinta

|Función|Paseo y revelación|Combate|
|---|---|---|
|Punto de luz, salpicadura reciente|`#1B3FCC`|`#DE3040`|
|Tinta de línea y mancha|`#1232B0`|`#BB1929`|
|Saturación máxima, pelo y coágulo|`#0A1D66`|`#660F20`|
|Papel, reserva del buril|`#F6F1E3`|`#F6F1E3`|
|Velo de los restos|`#A9B5EA` (multiplicado) en lucidez, huida y caída; sin velo en la revelación|`#EDB3AC` (multiplicado), filete `#E9A39E`|
|Losas de acera|`#EFEBD9`|`#EFEBD9`|

Una sola familia de tinta por estado. Luz alta desde la izquierda. Tres reglas de valor ordenan la pantalla de combate y no se negocian:

1. **El blanco de papel pertenece a los vivos.** Toda figura viva lleva reserva de papel alrededor (1,5 px lógicos) y blancos enteros dentro. Los restos nunca compiten con ese blanco mientras se juega: en rojo se imprimen con velo rosado y filete de 0,6 px del mismo velo, sin sombra; en la partida azul (lucidez, huida, ruptura de vuelta, caída) las capas seca y de restos se imprimen multiplicadas por un velo azul `#A9B5EA`, recortado a su propia silueta, que apaga sus blancos y su filete de papel. Así, en la huida, sin poder atacar y bajo fuego, el jugador encuentra al instante su silueta y a los agentes armados. El papel entero de los restos vuelve sólo en la revelación: si se muere en azul el velo se levanta en sus primeros 600 ms; si se muere en rojo, la retirada convergente descubre la calle azul ya sin velo. Por eso es ahí, y sólo ahí, donde los restos se leen de golpe como personas. Copias veladas cacheadas, rehechas sólo cuando cambian las capas (pieza que aterriza, secado, borrado).
2. **El protagonista es la única silueta troquelada.** En rojo lleva reserva de 3 px y, por fuera, un filete de tinta saturada de 1,1 px; a sus pies una cruz de registro (elipse de papel 27 × 12,5, aro oscuro 24 × 10,5, cuatro marcas). En el paseo azul no la lleva: se troquela al romperse, y desde la primera ruptura la conserva también en la lucidez, la huida y la caída azules (celda `cut` horneada en azul), con su cruz de registro. Se imprime el último de los vivos. Es además un 10 % más alto que el resto.
3. **La sangre vieja se abre en trama.** Lo reciente es mancha plena; lo antiguo queda perforado por una red de puntos y deja ver la calle. Los restos de las últimas ocho bajas se imprimen plenos; los anteriores se velan con su tinta y se hunden en la misma trama: nunca desaparecen, pero retroceden para que lo reciente y los vivos se lean encima.

## De la matriz al sprite

Todas las figuras pasan por una sola entrada: `forms[k](ctx, paleta, pose)` con `pose = {view, sw, reach, tilt, tier}`. `view` es `'side'`, `'front'` o `'back'`. `sw` vale 1, 0 o −1 (fase del paso). `reach` es la extensión del golpe del protagonista. La paleta decide la anatomía: `paleta.hot` dibuja la forma roja.

1. Origen (0,0) en la pelvis, +y hacia los pies, caja de 240 × 240 unidades. El dibujo deja valores de gris: transparente fuera de la pieza, blanco opaco para reservar papel.
2. Modelar con `burin(ctx)`: `P` perfil de Bézier, `L` línea, `E` óvalo, `grad` degradado de valores, `hatch(inicio, fin, n, gris, ancho)` haz de rayas entre dos curvas cuadráticas. Pliegues 0–25, medios 65–190, reflejos 235–255. Perfiles de 1,2–2,1 unidades.
3. Frente y espalda se montan con piezas comunes: `legF` (pierna con rodilla recogida según `lift`), `limb` (brazo colgante con puño y mano), `tube`, `face` (cara de frente con opciones `angry`, `glasses`, `beard`, `visor`) y `nape`. El envoltorio las ensancha ×1,14 y ×1,05 y las ladea 0,025 rad con el paso.
4. `printTone(original, paleta, paso, semilla)` convierte el gris en trama a 22,5°. Radio del punto = √(t/π) + 0,15 t⁶ en pasos de trama, con 65 % de oscuridad local y 35 % del nodo. Reservas bajo 0,036 y macizos sobre 0,92 se conservan, así la línea sobrevive a la trama. Ya no usa mapas: un plano `Float32Array` con la oscuridad y aritmética por píxel.
5. **Celda de juego** (`cel`): el original se dibuja directamente a su tamaño físico, lado lógico × DPR más 6 px lógicos de margen, y se imprime con paso de trama `GS` = 2,2 px de pantalla. El punto se ve en el teléfono; no reducir desde 240. Después se hornean la reserva (doce copias de la silueta en papel sobre una circunferencia) y, en el protagonista rojo, el filete oscuro. Guardar además dos máscaras a media resolución: tinta (sombra) y papel (destello de herida).
6. **Ampliación de lámina** (`sprite`): 240d con paso 1,65d. Sólo para el pliego.
7. Sombra: fijar los pies, sesgar x por −0,74, comprimir y a 0,35, imprimir al 22 %. Los muertos no llevan sombra.

## Cámara, vistas y escala

La calle se proyecta en planta y la figura se levanta. Tres dibujos por figura resuelven los 360°:

|Rumbo (dx, dy en pantalla)|Vista|
|---|---|
|\|dx\| ≥ \|dy\|, dx > 0|Perfil|
|\|dx\| ≥ \|dy\|, dx < 0|Perfil reflejado en x|
|\|dy\| > \|dx\|, dy > 0|Frente|
|\|dy\| > \|dx\|, dy < 0|Espalda|

Cambiar de vista con histéresis: exigir que el eje nuevo supere al otro en un 20 % y mantener la vista al menos 120 ms. El rumbo real sigue gobernando ataque, carreras y física. Dibujar los vivos de menor a mayor y.

|k|Azul / rojo|Factor desde 240|Celda física a DPR 2|Altura visible|Radio en suelo|
|---|---|---:|---:|---:|---:|
|0|Protagonista / Ruptura|0,330|183|63|11|
|1|Oficinista / Boca del Infierno|0,277|157|52–58|12|
|2|Corredora / Parca|0,279|158|50–58|10|
|3|Repartidor / Trono|0,313|175|57–61|18|
|4|Viandante / Serafín|0,283|160|56|14|
|5|Agente de barrio / Custodio|0,285|161|54–60|11|
|6|Patrullero / Heraldo|0,285|161|54–60|11|
|7|Antidisturbios / Cruzado|0,300|168|57–63|14|
|8|Asalto / Arcángel|0,292|165|55–62|12|
|9|Soldado / Legión|0,292|165|55–62|12|

## El delirio

En rojo el protagonista no ve monstruos cualesquiera: ve un Juicio Final de estampa antigua, el de las biblias ilustradas, los apocalipsis xilográficos, los bestiarios y las danzas de la muerte. Es su delirio, construido con imaginería apocalíptica clásica; ninguna figura retrata a creyentes actuales. Regla fija: el rasgo que se deforma es el que devuelve a la persona.

- **A · Oficinista → Boca del Infierno.** La calva se abre en fauces verticales con dos arcadas de dientes, lengua y llamas dentro, dos cuernos. Conserva traje y cartera. De frente la boca es un óvalo completo; de espalda, un cráneo estriado con los dientes asomando.
- **B · Corredora → Parca.** La visera es una cogulla, la cara una calavera, la coleta el sudario al viento, y aparece la guadaña cruzada a la espalda. Conserva calcetines de rayas, zapatillas y la zancada.
- **C · Repartidor → Trono.** La mochila cúbica se vuelve rueda dentro de la rueda, llanta sembrada de doce ojos, un ojo mayor en el cubo y fuego en la base. Conserva las piernas vencidas por el peso. De espalda, el cubo muestra radios.
- **D · Viandante → Serafín.** El paraguas es un dosel de alas con un ojo por paño; cuelgan plumas largas que cubren el cuerpo y un nimbo corona el conjunto. Conserva falda y zapatos.
- **Policía → la hueste.** Cada escalón tiene su propio cuerpo de uniforme en azul y su propia forma en el delirio; el tocado azul vuelve en rojo como nimbo con un solo ojo, y cada arma tiene su doble de mayor escala:
  - **1 · Agente de barrio → Custodio.** Camisa clara con corbata, gorra con placa, zapatos, porra. En rojo un par de alas caídas, nimbo de 16 rayos y espada de llama.
  - **2 · Patrullero → Heraldo.** Gorra con banda ajedrezada, chaleco reflectante claro con dos bandas oscuras, pistola. En rojo alas alzadas, nimbo de 24 rayos y trompeta.
  - **3 · Antidisturbios → Cruzado.** Chaqueta oscura acolchada con hombreras, casco con visera, espinillera, botas, escudo y porra. En rojo nimbo crucífero y escudo de cometa con ojo.
  - **4 · Asalto → Arcángel.** Chaleco de placas con portacargadores, pasamontañas (sólo la ranura de los ojos), casco con gafas, rodilleras, fusil cruzado al pecho. En rojo alas largas, nimbo de 22 puntas y lanza de fuego.
  - **5 · Soldado → Legión.** Uniforme de camuflaje, casco de combate, mochila con petate, fusil al hombro. En rojo tres pares de alas, tres nimbos (el central más alto, de puntas) y lanza de fuego más larga.

  El francotirador no tiene figura: sólo su línea, y en rojo un aro alrededor del protagonista.
- **Protagonista / Ruptura.** Abrigo claro, cinturón oscuro, bufanda de dos colas. En rojo baja la frente y abre los brazos.

## Celdas de animación

Nada se interpola en el dibujo: todo son celdas en caché más transformaciones baratas.

|Acción|Celdas|Qué cambia|Reproducción|
|---|---|---|---|
|Caminar|3 por vista: contacto izquierdo (`sw` = 1), paso intermedio y reposo (`sw` = 0), contacto derecho (`sw` = −1)|Perfil (`sideGait`): en los contactos el muslo adelantado va a +0,40·a rad con la rodilla casi recta y el atrasado a −0,36·a con la rodilla a 0,42·a; en el paso intermedio la pierna de apoyo queda vertical y la otra pasa recogida (muslo 0,26·a, rodilla 1,05·a). El cuerpo baja en los contactos para que el pie de apoyo pise el suelo; los brazos van a la contra. a = 1,1 protagonista, 1 oficinista y policía 1–3, 0,85 asalto, soldado y viandante, 0,8 repartidor; la corredora usa la zancada de carrera. Frente y espalda (`gait`): la pierna adelantada baja y crece hacia la cámara; en el paso intermedio apoyo en la izquierda y rodilla derecha suelta, el tronco sube 1,5 unidades y cadera y hombros basculan a la contra|Secuencia 0·1·2·1 (contacto, paso, contacto, paso), ciclo de 0,52 s a velocidad nominal, hasta 3 ciclos/s. En las celdas `sw` = 0 subir 1,5 px|
|Reposo|La celda `sw` = 0|—|Respiración de 1 px en 2 s|
|Golpe (sólo protagonista)|2 por vista: `reach` 0,25 y 0,12|Perfil: brazo a la horizontal, tronco vencido 0,125 rad, 4 px de avance. Frente: antebrazos en escorzo y manos ×1,9. Espalda: brazos en V|0,25 durante 90 ms, 0,12 durante 140 ms, vuelta al paso. Arco de radio 55, grosor 3→0 en 90 ms|
|Herida|Ninguna nueva|Máscara de papel sobre la celda 45 ms, compresión al 85 % 100 ms|—|
|Aviso de carga, carrera, embestida|Ninguna nueva|Escala 75 % recogida, 115 % estirada sobre la celda `sw` = 1|Según DESIGN|
|Apuntar y disparar|Ninguna nueva|Celda `sw` = 0 inmóvil; línea de aviso, fogonazo y bala son marcas de imprenta|Según DESIGN|
|Muerte|Ninguna|La estampa se sustituye por sus piezas|—|
|Caída del protagonista|Ninguna|Celda actual girada 70° y contraída al 80 %, conserva reserva|—|

Juego completo de celdas: 9 figuras × 3 vistas × 3 pasos en cada tinta = 81 + 81 (en la huida azul civiles y policía caminan con su estampa azul); protagonista rojo 3 × (3 + 2) = 15; protagonista azul 3 × 3 = 9, cada una con su variante troquelada `cut`. **186 celdas.** El empapado recompone sin `printTone` las 15 rojas y las 9 azules (con su troquelado) al cruzar cada umbral; el caído usa la celda de paso intermedio girada.

## Sangre, restos y arrastre

Todo es sello prehorneado; en combate sólo `drawImage`. Cada baja comparte semilla, posición, giro y orden en las dos tintas.

- **Charcos** (`pool`, 4 tipos × 3 semillas): remanso, lobulado, corrido hacia +x y estallido. Aureola al 25 %, cuerpo, coágulo y dos filos de papel como menisco. El golpe elige: frontal → corrido en la dirección d; lateral → lobulado hacia n; desgarro → estallido ×1,12.
- **Chorros** (3 semillas cada uno): `spray` cono de doce lenguas, `arterial` tres pulsos de cuentas decrecientes sobre una curva, `castoff` lágrimas radiales sobre el arco del arma (centrado en el protagonista, radio 59), `mist` niebla de 230 motas, `drops` goterones con corona, `smear` arrastre de 18 px con cerdas y calvas, `sole` suela de 5 × 11.
- **Composición de una baja** (`kill`): arrastre en d; charco en el centro final; cono en d; arterial en ±n; proyección del arma; en desgarro dos conos a ±35°, segundo arterial y niebla hacia atrás. Conos, arteriales y niebla crecen antes de fijarse, y una niebla estalla en el aire. Encima, el torso residual que cae tumbado en d (mitades abiertas ±12 px con la columna entre ellas en el corte longitudinal; pecho y pelvis separados en d con la tripa tendida en el transversal), las piezas de la tabla de DESIGN que parten de su sitio en la figura de pie y llegan a sus destinos con estela, goterón y derrape de rebote y charquito de aterrizaje, y seis trozos (nueve en desgarro). Semilla, exceso de daño y frenesí escalan distancia, altura, número de trozos y tamaño de los sellos; espejo y escala de la semilla evitan dos bajas iguales.
- **Piezas** (`fragment`, 29 nombres, `partCel` a 66 px lógicos): cabeza, visera, casco, moño, gorra; brazo, cartera, arma, mano; pierna, muslo, pantalón, zapato; mochila, paraguas, escudo, ala; mitades de tórax con costillas, costillar abierto, columna, corazón, hígado, tres ovillos de intestino (`nudo`, `tripa`, `lazo`) y tres trozos. `wound` remata cada corte con fibras y astilla de hueso. La anatomía interior es idéntica en azul y en rojo: por dentro siempre fueron iguales.
- **Secado**: cada 8 bajas, volcar la capa de sangre fresca sobre la seca, velar la de restos con su tinta (`source-atop`, 16 % en azul, 30 % en rojo) y volcarla también, vaciar ambas y perforar la seca con `dry`: discos de 1,42 px sobre red de 4 px, girada 22,5° y a escala 0,74, en `destination-out`. Es idempotente, así que la sangre vieja y los cuerpos viejos se quedan en una trama de un 45 % sin oscurecerse por acumulación. Hacerlo durante la congelación de una baja.
- **Pisadas**: seis suelas alternas a ±4 del eje cada 14 px, opacidad 0,12 × cargas + 0,1.
- **Abrigo** (`soak`): marea de tinta que sube desde el dobladillo, sobreimpresa en `multiply` para que la línea del grabado siga visible. Altura de la marea a 0 / 4 / 12 / 24 / 40 bajas: 0 / 16 / 34 / 52 / 70 % del cuerpo, con banda saturada 30 unidades por debajo, 0 / 5 / 9 / 14 / 18 lenguas que trepan y 0 / 10 / 22 / 36 / 52 salpicaduras por encima. Hombros, cuello y cabeza quedan siempre en papel. Vale para las tres vistas sin datos por vista. Regenerar las 15 celdas rojas y las 9 azules (con su troquelado) al cruzar cada umbral (sin `printTone`, sólo composición).

## Policía: marcas de aviso

- **Siguiendo**: trazo discontinuo 5/5 de 1 px sobre papel de 3 px, del arma al protagonista. Gira con él.
- **Fijado**: filete continuo de 1,4 px sobre papel de 3,6, con puntas de flecha cada 34 px, prolongado 70 px más allá. Ya no gira: es por donde pasará la bala.
- **Fogonazo**: estrella de ocho puntas en papel con contorno. **Bala**: raya de 16 px con núcleo de papel y estela de 9.
- **Francotirador**: filete de borde a borde y aro de radio 34 sobre el protagonista.
- **Coche patrulla**: el sedán con barra de luces y diez rayos. **Tanqueta**: vista desde arriba en el mismo grabado que el sedán, no un bloque: casco de papel con filete oscuro, ocho ruedas y faldones en tinta, glacis inclinado con dos visores blindados, costado derecho en sombra rayada, placas con juntas y remaches, escotillas traseras y rejilla del motor, torreta con cañón de agua, barra de luces y diez rayos. **Cinta**: dados alternos de 5 × 6.
- **Tira de busca** en el HUD: cinco parches de 10 × 10 como tira de control de imprenta; lleno = nivel alcanzado, rayado vertical = progreso hacia el siguiente.

## Calle, letras y cambio de plancha

[La esquina sin figuras](art/concept.html?vista=street) se imprime una vez por tinta. En 390 × 844 los bordillos quedan a 63 px de los lados. Paso de peatones en y = 363…495. Sumideros, tapa en (280,292), farola en (34,304), toldo de Café 17, bolardos y coche recortado. Ningún objeto bloquea movimiento. Grano fijo de semilla 45.

Times New Roman para titulares, cifras y cursivas; Arial para indicadores. Son fuentes del sistema, sin descargas. Reservas deliberadas para Android, Linux y Windows: Tinos, Liberation Serif o Nimbus Roman (métricas de Times) antes que Noto Serif; Arimo, Liberation Sans o Nimbus Sans antes que Roboto. Logotipo y titulares se ajustan a una anchura medida, así una reserva más ancha nunca desborda. Rótulos de palo seco en versalitas con interletraje de 0,6–2,2 px. Banda de papel de 68 px al 96 % con filete en y = T+63. Posiciones en DESIGN.

Cambio de plancha: en 480 ms, bandas horizontales de altura 3 avanzan hasta x = 402u − 3((17i) mod 5). Entre 180 y 270 ms sobreimprimir la plancha desplazada (+2,−1) al 35 %. En la vuelta de 600 ms retirar el rojo desde ambos lados hacia el caído. Con movimiento reducido omitir vibración y doble registro.

## Presupuesto del teléfono

Medido en el juego en marcha (`window.__loadStats` y lienzos reales, iPhone 15 emulado, lienzo a DPR 2,015, H = 845): 186 celdas y 122 sellos en dos tintas, horneados en **≈ 550 ms** en un portátil. Falta medirlo en un teléfono real; el objetivo es menos de 2 s.

|Partida|MiB|
|---|---:|
|186 celdas con reserva + dos máscaras a media resolución (+ celda limpia del protagonista)|32,9|
|122 sellos de sangre y piezas, dos tintas|13,3|
|Dos calles a 786 × 1703|10,2|
|Coche patrulla, tanqueta y cinta, dos tintas|0,6|
|Sangre seca y fresca y restos, dos tintas|30,2|
|Velo azul: copias veladas de seca y restos (se crean en la primera huida)|10,1|
|Portada: platina normal e invertida, brillo del logotipo, sombra|≈ 3|
|**Total**|**≈ 100**|

Si hace falta recortar: sangre seca y fresca a DPR 1,5 (−9 MiB; a DPR 1 la trama de secado se emborrona), restos a DPR 1,5 (−4,5 MiB), velo azul a DPR 1,5 (−4,4 MiB), celdas ajustadas al contorno en vez de cuadradas (≈ −35 %). No usar claves de ángulo continuo. En combate, sin lecturas de píxel ni tramas nuevas: sólo `drawImage`.
