# Insanity · Revisión de arte para teléfono

**El detalle que explica el juego es la cartera.** Primero se ve en la mano de un oficinista. Luego cuelga de un monstruo que viene hacia ti. Al final está en el suelo. Conviene conservar ese tipo de detalle incluso en el segundo de más actividad. Si sólo se reconoce el color de la fase, se ha perdido la historia.

[Comparar las cuatro pruebas de negro](art/concept-negro.html) · [Receta de integración](art/NEGRO.md) · [Partitura de transiciones y pruebas de dispositivos](TRANSICIONES.md)

## Orden de intervención

|Prioridad|Qué estorba en el teléfono|Intervención|
|---|---|---|
|1|Sobre una pila azul, el abrigo empapado tiene el mismo valor que el suelo. Durante media intermitencia de inmunidad desaparecía la reserva entera. Un enemigo podía cubrir la cruz. En la ruptura de regreso también desaparecía.|**Hecho.** Mantener el troquel, modular el interior, imprimir cruz y hombre juntos al final de los vivos y conservar ambos en la estampa de vuelta. El velo azul sigue limitado a los restos.|
|2|La expansión permite que una etiqueta ocupe el mismo sitio que otra y que un sello tape al perseguidor. En la prueba conjunta se superponen los parches de poder y «SALIDAS ABIERTAS». El nombre de Bomba desborda al entrar.|**Pendiente de integración.** La corrección por función y coordenada está en [Transiciones](TRANSICIONES.md#puntos-de-integración-por-prioridad). Reservar una línea para la sala y encolar avisos. Proteger primero amenazas, jugador y mando.|
|3|El charco fresco tenía un centro oscuro de hasta el 84 % del radio, con apenas un filo de tinta roja. Al acumular y reducir, dominaba el granate y el borde parecía pulverizado.|**Hecho.** Centro al 62 % o 54 % en remanso, borde continuo, aureola al 18 % más estrecha, menisco corto. Mismos lóbulos, semillas y gotas. No hay un color de sangre nuevo.|
|4|En marcha frontal y dorsal los pies quedaban casi alineados. La cartera se fundía con la pierna y el dorso de la Boca era una cápsula. En la hueste, los escalones altos se parecían entre sí.|**Hecho.** Mayor separación de tobillos en los contactos, contrapeso de la cartera y seis incisiones en el dorso. Custodio con alas más caídas, Arcángel de gran envergadura horizontal y Legión con tercer par inferior desplegado. Quedan por afinar los uniformes azules 4 y 5 de perfil.|
|5|Una copia de la escena al 30 % recuperaba el 100 % de opacidad después de la primera figura. La segunda impresión podía sustituir el contorno y tapar marcas. El barrido seguía cruzando todo el teléfono con reducción de movimiento.|**Hecho.** Respetar el alfa heredado en figuras y sombras. Con reducción, sustituir desplazamientos por corte central sincronizado. Conservar la duración y la entrada.|
|6|Los indicadores de 8 px cuestan en 360 de ancho. En el paseo el consejo quedaba atravesado por el aro del dedo. En el resultado de muchas salas puede encogerse demasiado el desglose.|**Hecho.** Indicadores de busca y fase a 9 px, consejo oculto mientras se arrastra y regla estable con reducción. **Pendiente.** Dos líneas de destinos en el pliego al integrar clasificación.|
|7|Un verde luminoso identifica muy bien el objeto en la calle. Usarlo en cuerpo pequeño sobre un segundo verde o como relleno de un cono grande borra el rayado.|**Recomendación.** Mantener #19E68C y #0B9E5C. Reservar la masa plana para el objeto y el sello activable. Preferir rayos, contorno y huecos para el área de efecto. Identificar con forma y texto además del color.|
|8|La prensa ya tiene movimiento, ruido de borde, polvo, hilos y vibración. Otro efecto restaría tiempo de lectura al nombre.|**Conservar.** Las capturas en 204, 330, 390 y 660 ms distinguen inversión, despegue, impresión y entrada del botón. En el resultado, conservar el contraste de cifra negrita y unidad cursiva, el doble filete y la frase fuera del pliego.|

## Cambios y límites

- **src/render.js** conserva la silueta durante la inmunidad y la vuelta a rojo, corrige el orden de la cruz y la opacidad en doble registro. Las entradas usan la estampa disponible si una figura de sala carece de original. La opción de movimiento reducido afecta a los dos barridos.
- **src/art/blood.js** ajusta exclusivamente la matriz del charco. La opacidad por paso de acumulación y el secado quedan en el sistema de restos.
- **src/art/figures.js** ajusta el paso frontal y dorsal, la Boca, la cartera y tres juegos de alas. Perfil del oficinista, ataque, nombres de poses, claves y tamaños de celda intactos.
- **src/hud.js** ajusta los rótulos, el consejo del paseo y la regla de locura. Se conserva la geometría de botones.
- Sin lienzos persistentes adicionales en el juego. La máscara del destello se reutiliza para la inmunidad. La lámina de negro es independiente y la integración del modo sigue a cargo de su responsable.

## Decisiones de dirección

1. **Negro.** Adoptar IV, con el hombre en positivo y el suelo perforado. El contraste global distingue Éxtasis incluso de Hostia, cuyo negativo sigue siendo rojo. Recomiendo suspender el consumo de locura y el disparo automático de ira durante estos cuatro segundos y devolver ambos al salir. Esta elección afecta a las reglas y queda para el responsable del modo.
2. **Tiempo sin mando.** Mantener los 4,8 s de revelación obligatoria. Si las partidas repetidas muestran abandono, probar primero un salto después de leer la frase en partidas posteriores. No adelantar el marcador al momento de la caída.
3. **Salas.** Conservar la ficha de aproximadamente un segundo en la primera visita. Medir los fondos y el reparto finales antes de acortar regresos. Al revisar las puertas, los cuatro interiores eran provisionales.

## Cómo contrastar la revisión

En una página local con el parámetro de depuración, repetir el recorrido de portada a resultado. Para aislar la silueta, fijar un cuadro con 49 figuras, 24 bajas secas y 7 recientes bajo el jugador, abrigo a 40 bajas e inmunidad restante de 0,6 s. Mirar en rojo y en azul a ancho real. Comparar después los contactos y el paso intermedio del oficinista en ambas tintas. La misma cartera debe aparecer a la izquierda de frente y a la derecha de espalda. Al morir en huida se levanta el velo, sin un nuevo barrido rojo.

En la lámina comparar I a IV a 1 800 ms y examinar entrada a 65 ms y salida a 3 900 ms. El verde no cambia, el HUD cambia entero y las huellas siguen ahí al final. Las trayectorias son una reconstrucción para comparar valor y movimiento, no una prueba del rendimiento del modo integrado.
