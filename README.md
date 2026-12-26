# juego-tipo-gta-en-madrid

**Madrid Canalla**: un juego de mundo abierto en el navegador, ambientado en Madrid, de Gran Vía a Legazpi y el parque del Planetario, con calles y edificios sacados de mapas reales. Conducir, encargos, taxi, policía, armas, la discoteca Gunilla, un casino donde apostar los euros del juego, motos que se pueden coger y dos deportivos modelados al detalle: un Ferrari 488 GTB y un Lamborghini Aventador.

## Jugar

Hace falta un servidor web sencillo (abrir `index.html` con doble clic no funciona) y conexión a internet, porque three.js y las letras se cargan de fuera:

```
python3 -m http.server 8000
```

y abre <http://localhost:8000>. Los controles están en el menú del juego. En coche o moto, R cambia de emisora y L pasa de luces automáticas a largas y a apagadas.

## Qué hay en cada archivo

| Archivo | Contenido |
| --- | --- |
| `index.html` | Página, menús y estilos |
| `world.js` | Calles, edificios, luces y discoteca |
| `zonas.js` | Carga por zonas: guarda comprimidos los edificios y las texturas, sube a la tarjeta gráfica solo lo que está dentro de la distancia de visión y lo suelta al alejarse. En los saltos largos tapa la pantalla hasta que el destino está listo |
| `sights.js` | Puerta del Sol, Callao y Palacio de Cibeles |
| `montera.js` | Calle de la Montera local a local, templete del metro, McDonald's, vecinas y fachada del casino |
| `granvia.js` | Gran Vía portal a portal: locales, marquesinas de teatro, luminosos, fachadas, mobiliario y edificios emblemáticos. También el sistema de locales que usan las plazas |
| `plazas.js` | Cibeles, Plaza Mayor y Colón: agua, fachadas, mercado de Navidad, monumentos y carga de las esculturas |
| `sur.js` | Paseo del Prado, Atocha, Delicias y Legazpi: portales y tiendas, arbolado, estación, museos, fuentes, Botánico, Cuesta de Moyano y Matadero |
| `casa.js` | La casa del jugador (Tomás Bretón, 39): fachada según fotos, con el arco del portal y el bar Casa Pedro, piso por dentro y coche propio |
| `barrio.js` | Barrio de Tomás Bretón (comercios de las calles vecinas, contenedores, motos, pistas) y parque Tierno Galván: Planetario, túnel, auditorio, miradores, lago y pasarela |
| `manzana.js` | La manzana de casa a partir de fotos de la calle: muro, puerta y pabellones de Yeserías, Tomás Bretón 58, plaza Casar de Cáceres con la pista en alto, y coches aparcados |
| `juana.js` | Calle de Juana Doña a partir de fotos, de Tomás Bretón a Juan de Vera. La casa beis de la esquina, Talleres Delicias, el edificio de madera del 5, el banco cerrado del 2, las terrazas verdes del 4 y la farmacia, la escuela de danza y el taller de turbos de los tres edificios gemelos (6, 8 y 10), el jardín en alto con rampa de la plaza Casar de Cáceres, y la esquina de la Cafetería Fátima |
| `alonso.js` | Calle de Alonso Martos y su cruce con Tomás Bretón, a partir de fotos: la casa crema de la esquina, las casas blancas, las bajas de colores, la escuela infantil con el patio en alto, el muro pintado y el parque vallado de la curva, y Tomás Bretón hacia el este. También estrecha la calzada del mapa y pone ahí los coches, los bolardos y los árboles |
| `breton.js` | Cruce de Tomás Bretón con Alonso Martos y Turmalina y el tramo que baja desde ahí, a partir de fotos: el bloque de ladrillo de miradores de bronce con su cuña en la esquina, el de miradores negros, el parque de la valla roja con la puerta verde del colegio, la torre crema y el edificio del cilindro de cristal. También la calle, con su fila de coches en batería y la otra en línea. |
| `jardin.js` | Tomás Bretón 47 y lo que tiene enfrente, a partir de fotos: la fachada de terrazas con las oficinas en los bajos y el garaje, la calle de adoquín rojo, la glorieta del banco curvo, el jardín con el parque infantil, el muro de las pintadas y la nave del ferrocarril. |
| `vecinos.js` | Los vecinos de Tomás Bretón, 39, a partir de fotos: la casa amarilla del garaje pintado (37), la casa parda (35), la blanca del arco rojo (33), los pares de enfrente; y la curva de Alonso Martos, con el garaje de ladrillo, la terraza de celosía, el tejado a dos aguas y el muro del mural con su hiedra. |
| `tramo.js` | Tomás Bretón entre el Paseo de las Delicias y el 31, casa por casa, a partir de un vídeo de la calle |
| `eusebio.js` | La curva de Tomás Bretón a la calle del Párroco Eusebio Cuenca, a partir del mismo vídeo: tapia con hiedra, bloque de las galerías negras, explanada de los cipreses, vías, vagón cuba, marquesina, verja y bloque rosa de los soportales |
| `turmalina.js` | La calle de la Turmalina, a partir de un vídeo: muro blanco del museo, medianera naranja, bloque rosa sobre zócalo gris, almacén de teja y tapia de los árboles con hiedra |
| `multi.js` | Partida con amigos, hasta tres jugadores: código de sala, nombres, coche compartido, disparos y golpes entre jugadores. Usa la función `room` de las páginas de Claude, así que fuera de ahí el juego funciona solo en solitario |
| `people.js` | Personajes: aspecto, posturas, animaciones y sangre |
| `gente.js` | Cómo se dibujan las personas: piezas de cuerpo y ropa, colores y articulaciones |
| `gente.json` | Los modelos y texturas de las personas ya preparados |
| `personas/` | Programas que generan `gente.json` a partir de los recursos libres de MakeHuman |
| `sonido.js` | Claxon, sirenas y la emisora de techno, sintetizados al momento |
| `luces.js` | Luces de los vehículos: haz de cruce y largas que ilumina suelo, fachadas y gente, sombras de lo que se pone delante, freno, marcha atrás, intermitentes y destellos de la policía |
| `motos.js` | Motos aparcadas que se pueden coger: modelos, postura de quien conduce, inclinación en curva y caídas |
| `casino.js` | Casino Gran Vía por dentro: ruleta, blackjack y tragaperras |
| `arms.js` | Armas, mochila y armerías |
| `game.js` | Coches, policía, encargos, controles y guardado |
| `exoticos.js` | Ferrari y Lamborghini: cómo se dibujan, puertas, luces, conductor y dónde aparecen |
| `coches.json` | Los dos modelos 3D ya preparados |
| `coches/` | Programas en Python que modelan los coches con Blender y generan `coches.json` |
| `estatuas.json` | Las esculturas 3D ya preparadas, en dos niveles de detalle |
| `estatuas/` | Programas en Python que esculpen la diosa Cibeles y sus leones, Felipe III a caballo, Colón, «Julia», Neptuno, Apolo, Velázquez y los Pegasos |
| `map.json` | Mapa ya preparado |
| `mapa/` | Programas en Python que descargan los datos y generan `map.json` |
| `pruebas/` | Pruebas automáticas con un navegador |

## Pruebas

```
cd pruebas
npm install
npx playwright install chromium
node estrellas.js
```

Cada archivo se ejecuta por separado y deja sus capturas en `pruebas/capturas/`. `atascos.js` necesita un argumento: `node atascos.js despues`. `exoticos.js` tiene varios modos: `juego`, `coste`, `movil`, `fallo` y `fotos` (`node exoticos.js fotos ferrari-tresd lambo-cola-22`). `zonas.js` tiene los modos `juego`, `movil` y `sinzip` (navegador sin compresión) y mide la memoria; `gran-via.js`, los modos `juego`, `movil` y `fallo`; `sur.js`, los modos `casa`, `mapa`, `movil` y `fallo`; `barrio.js`, los modos `escalera`, `tunel` y `movil`; `manzana.js`, los modos `pasos`, `trafico` y `movil`; `juana.js` y `alonso.js`, los modos `juego` y `movil`. `breton.js` y `jardin.js` y `vecinos.js` y `tramo.js`, los modos `juego` y `movil`. `atropellos.js`, los modos `turismo` y `moto`, comprueba que los peatones no pisan la calzada. `multi.js` abre varias pestañas con una sala simulada, en los modos `juntos`, `coche`, `moto` y `fallos`. `personajes.js` tiene además el modo `fallo`, que comprueba que se puede jugar sin `gente.json`, y `sonido.js` deja en `capturas/` los sonidos en `.wav`. Cada prueba abre hasta cuatro navegadores: mejor no lanzar más de dos a la vez.

## Añadir cosas a la ciudad

Lo que se construye dentro de `buildWorld` entra solo en la carga por zonas. Dos cuidados: las texturas creadas con `tex()` no se pueden repintar después, y una malla cuya geometría cambia en cada fotograma (como la bandera de Colón) debe llevar `geometry.userData.viva = 1`.

## Rehacer el mapa

Con `pyarrow`, `shapely` y `matplotlib` instalados, desde la carpeta `mapa/`: `python3 descargar.py` y luego `python3 preparar.py`.

## Rehacer los coches

Con Python 3.13 y `pip install bpy numpy shapely`: `PY=python3 coches/hazlos.sh`. Las medidas y formas están en `ferrari.py` y `lambo.py`; `taller.py` tiene las herramientas. Para ver fotos de control: `python3 ferrari.py construye` y `python3 ferrari.py fotos lado,tresd` (salen en `/tmp`).

## Rehacer las esculturas

Con `pip install numpy scipy scikit-image fast-simplification pillow`, desde la carpeta `estatuas/`: `python3 figuras.py` genera `estatuas.json` (un minuto). `python3 figuras.py julia --foto /tmp` saca una vista previa de una sola figura. Las herramientas de modelado están en `barro.py`.

## Rehacer las personas

Está explicado en `personas/LEEME.md`.

## Créditos

Personas: cuerpos, caras, pelo y ropa a partir de recursos de [MakeHuman](http://www.makehumancommunity.org), con licencia CC0, adaptados para este juego.

Mapa: © colaboradores de OpenStreetMap y Overture Maps Foundation, con licencia [ODbL](https://opendatacommons.org/licenses/odbl/). Los nombres y portales de los comercios salen de los datos abiertos de Overture; las fachadas y los interiores son una interpretación. También la casa del jugador: el edificio, el número y el bar existen, pero la fachada y el piso son inventados y no retratan a nadie. El Planetario, el Sputnik, la estatua de Tierno Galván, la pasarela y el lago están modelados mirando fotos de Wikimedia Commons (no se incluye ninguna). Los modelos de los coches y las esculturas están hechos desde cero para este juego. Las marcas que aparecen son de sus dueños; el juego no tiene relación con ellas.
