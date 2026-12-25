# Personas del juego

`haz.sh CARPETA_ASSETS RUTA_meshoptimizer/index.js` genera `../gente.json` (medio minuto).

- **Origen**: cuerpos, caras, pelo y ropa salen de los recursos de [MakeHuman](http://www.makehumancommunity.org), con licencia CC0, tal como vienen en el paquete npm [`ara3d-data`](https://www.npmjs.com/package/ara3d-data) 1.4.0 (carpeta `package/assets`). Autores de los paquetes de ropa y pelo: Margaret Toigo, Elvaerwyn, culturalibre, RehmanPolanski, aethelraed, mindfront y wdg. Las capturas de movimiento de ese paquete no se usan: las posturas son las del juego (`people.js`).
- `mh.py` lee los recursos, deforma el cuerpo base y ajusta la ropa.
- `crea.py` monta las piezas (cabezas, prendas, pantalones, calzado, pelo), quita la piel que queda debajo de la ropa y prepara las dos texturas. La cara, la barba y la cazadora de chándal del protagonista se hacen aquí.
- `simplifica.mjs` reduce cada pieza a dos niveles de detalle con `meshoptimizer` y lo empaqueta todo.
- El juego las dibuja en `../gente.js`: cada persona combina piezas y colores, y la tarjeta gráfica dobla las articulaciones. Si `gente.json` no carga, salen los muñecos sencillos de antes.

Hace falta Python 3 con `numpy` y `pillow`, Node y `npm i ara3d-data@1.4.0 meshoptimizer`.
