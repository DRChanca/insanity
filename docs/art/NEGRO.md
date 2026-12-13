# Éxtasis · Reserva de hueso

[Abrir las cuatro pruebas y mover el reloj](concept-negro.html). Funciona directamente desde disco. La última columna es la elegida. Pulsa «Horda» para comparar el mismo instante a tamaño de teléfono. La calle, el suelo con 31 bajas, la cabecera y 25 celdas vienen del juego a DPR 2. La lámina mueve un reparto de muestra y simula los impactos, el aviso y el verde. No ejecuta la simulación.

**El mundo se imprime del revés. El hombre sigue del derecho.** Durante cuatro segundos el papel pasa a ser negro cálido. Los enemigos parecen grabados a punta seca en hueso, con dientes, plumas y costuras reconocibles. Los restos agujerean el negro. El único blanco macizo móvil es el troquel del protagonista. La tinta fluorescente sigue indicando lo que se puede recoger o activar.

## Qué se ve al comparar

|Prueba|Acierto|Coste de lectura|
|---|---|---|
|I · Carbón sobre crema|Conserva la claridad de la página.|A distancia se parece al paseo desaturado. La transformación pierde fuerza.|
|II · Negativo íntegro|El cambio se entiende incluso por el rabillo del ojo.|El centro del charco se convierte en un foco blanco. Las piernas desaparecen al cruzarlo.|
|III · Quemada|Punto de 8 px, masas de hueso, arrastre de 4 px, cuatro desgarros de 7 px y cantos mordidos. Es la más agresiva en una imagen fija.|Los rangos se vuelven intercambiables, se pierde el ojo de las alas y el borde compite con las salidas. Reservar para material impreso.|
|IV · Reserva de hueso|La mancha baja de valor por debajo de los vivos. Se puede seguir la bufanda y aún se distingue la boca de la cartera.|Exige separar suelo, jugador y verde en el orden de dibujo. Compensa en escenas densas.|

La lectura de esqueleto sale del negativo de las costillas, las plumas y las tallas existentes. Conservar el rasgo de cada civil. Sustituirlos todos por una misma calavera borraría el vínculo con la revelación.

## Receta para integrar

Las funciones **negro**, **velo** y **positivo** están en el script de la lámina y se muestran desplegando «Ver la función». Todo en coordenadas lógicas, con la transformación del lienzo ya aplicada. La base debe ser opaca. Para una escena roja ya aplanada basta este paso, equivalente a la prueba II.

```js
function negro(c, w, h) {
  c.save();
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'color';
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'difference';
  c.fillStyle = '#FCFAF6';
  c.fillRect(0, 0, w, h);
  c.restore();
}
```

El primer relleno conserva la luminosidad del destino y quita el croma. El segundo resta esa luminosidad a cada canal. Con redondeo de 8 bits, el papel crema original queda cerca de #0B0905 y la sombra roja profunda cerca de #D2D0CC. Son valores resultantes aproximados. Para trazos manuales usar negro #0B0A07 y hueso #F6F1E3. El contraste máximo queda disponible para el protagonista y las señales.

Para llegar a IV, dentro del dibujo rojo de un cuadro, seguir este orden.

1. Imprimir calle, manchas y restos como siempre. Sobre ese suelo, antes de los vivos, aplicar una sola vez por cuadro el patrón de papel perforado de **velo** con `source-over` al 74 %. Anclarlo a la página. Paso de 5 px lógicos, radio 1,8, ángulo arctan(5/12) ≈ 22,62°. Baldosa de 65 × 65 lógicos, vectores de base (12,5) y (−5,12) multiplicados por 5/13. Perforar con `destination-out` **sólo la baldosa**. Al invertir, los agujeros dejan puntos claros únicamente donde había materia. El papel libre queda negro. No superponer un fondo de lunares. Conservar la modulación tonal de las figuras que ya hace printTone a 22,5°, paso 2,2 píxeles físicos.
2. Añadir vehículos, sombras y figuras rojas en su orden. Mantener los chorros que vuelan fuera del velo de suelo. Así hay un golpe claro en el aire y una mella de trama al caer. Cuando la pantalla esté totalmente negra se puede omitir el primer dibujo rojo del protagonista si se repone después. No tocar las capas persistentes ni la elección de celda de la simulación.
3. Aplicar **negro** a la escena opaca con el recorte de entrada o salida. En la lámina la cabecera se incluye entera en el recorte. En juego es más sencillo dibujar el HUD al final directamente con papel negro y letras de hueso. Mantener vida, busca, puntos, pausa y cadena en su sitio. Reemplazar sólo el rótulo y la regla de locura por «ÉXTASIS» y el tiempo restante, de 358 a 0 px en cuatro segundos, descontando L y R. No barrer a través de letras ni cambiar zonas de toque.
4. En la parte negra reimprimir la cruz y el protagonista en positivo. Para **positivo**, en un lienzo del tamaño físico de la celda, rellenar crema, dibujar la celda roja troquelada, usar `color` negro y recortar con su alfa original en `destination-in`. Conservar la reserva de 3 px y el filete de 1,1. Misma pose, espejo, compresión y ancla que en rojo. No perder el troquel por inmunidad. Usar una única celda de trabajo invalidada al cambiar pose o empapado, o como máximo dos entradas con expulsión. El objeto de la celda puede sobrevivir a una recomposición. Invalidar también por etapa de empapado.
5. Reponer avisos y proyectiles por encima del protagonista, con doble trazo de 3,8 negro y 1,25 hueso para la línea de prueba. Mantener las diferencias de discontinuidad, flechas y grosor del juego. En caso de cruce con una marca verde, manda el aviso. El mando usa hueso al 45 %. Botín, portadores, ira, ataques bestiales y flechas conservan #19E68C y #0B9E5C. Imprimir sus marcas **después** de la conversión y fuera de su recorte. Un cuadro aplanado con verde incluido no puede recuperarlo con estas dos operaciones.

## Movimiento y convivencia

Tiempo visible activo. Cero es el disparo real. Entrada y salida están incluidas en los 4 000 ms. Mando, pausa y simulación permanecen vivos. Al pausar, congelar reloj y recorte.

|Instante|Gesto|
|---|---|
|−360…0 ms|Sólo si el disparador es previsible, dos mordidas de 2–8 px en los cantos, creciendo linealmente desde cero. Si la baja cruza el umbral de golpe, omitir el anticipo sin retrasar la activación.|
|0…120 ms|Abrir negro desde la abscisa del jugador hacia ambos cantos. El HUD cambia entero en el primer cuadro.|
|120…3 840 ms|Planchas en registro, trama quieta. El movimiento lo aporta la horda. Sin vibración continua, destellos de página ni rótulo central.|
|3 840…4 000 ms|Recuperar rojo desde ambos cantos hasta el jugador. Devolver la regla habitual al final. No limpiar suelo ni recolocar entidades.|
|Movimiento reducido|Corte directo en 0 y 4 000. Sin mordidas, doble registro, zoom ni sacudida. Conservar el reloj y el movimiento de juego. La lámina inmoviliza además la demostración de la horda.|

Para el recorte, usar bandas de 4 px desde T+68. En la banda i, con x del jugador, calcular `u = clamp01(min(t/120, (4000-t)/160))`, `k = clamp01(1.05*u - 0.01*((17*i)%6))`. El intervalo negro comienza en `x*(1-k)` y mide `W*k`. Construir un solo camino con todos los rectángulos y recortar. Reutilizar ese camino para el velo y la conversión. En la meseta omitir el recorte.

**Prioridad propuesta.** Muerte y pausa tienen preferencia. Una transición de sala ya iniciada termina antes del disparo. No superponer la inversión de Hostia con Éxtasis. Conservar la carga y suspender su cuenta automática mientras dure el negro. Si el diseño exige poder disparar durante esos cuatro segundos, reservar para Hostia el cono verde sobre negro, sin invertir la página de nuevo. La lucidez conserva su barrido rojo → azul. Acordar con simulación si el consumo de locura se suspende durante el negro.

## Coste y prueba de aceptación

- Dos rellenos con mezcla y una pasada de patrón sobre el suelo. Cero lecturas de píxeles, filtros CSS, nuevos atlas, cambios de tamaño por cuadro o copias persistentes de la pantalla. No usar la auto-copia de la prueba III.
- A DPR 2, 130² × 4 bytes para el patrón y hasta dos celdas de 192² × 4 dan 0,35 MiB de superficies propias. A escala 2,5, con 163² y dos de 240², menos de 0,55 MiB. Son estimaciones de memoria RGBA, sin las superficies internas del navegador. La lámina sí guarda las pruebas simultáneas. No trasladar sus capturas al juego.
- Medir mezcla y composición en dispositivo antes de dar por logrados 60 fps. En caso de coste, quitar primero el dentado en los extremos y usar cortes. Probar sin patrón antes de degradar figuras o avisos. Nunca leer píxeles en combate.
- Revisar una captura de 375 × 667 con el hombre herido sobre un charco y otra al borde de la salida. Se deben encontrar el troquel, el sentido de la línea, el corazón y «Pausa» al mismo tiempo. Comparar los restos justo antes y después de volver a rojo. No deben moverse ni teñirse de verde.
