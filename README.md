# juego-tipo-gta-en-madrid

**Madrid Canalla**: un juego de mundo abierto en el navegador, ambientado en el centro de Madrid con calles y edificios sacados de mapas reales. Conducir, encargos, taxi, policía, armas, la discoteca Gunilla y un casino donde apostar los euros del juego.

## Jugar

Hace falta un servidor web sencillo (abrir `index.html` con doble clic no funciona) y conexión a internet, porque three.js y las letras se cargan de fuera:

```
python3 -m http.server 8000
```

y abre <http://localhost:8000>. Los controles están en el menú del juego.

## Qué hay en cada archivo

| Archivo | Contenido |
| --- | --- |
| `index.html` | Página, menús y estilos |
| `world.js` | Calles, edificios, luces y discoteca |
| `sights.js` | Puerta del Sol, Callao y Cibeles |
| `montera.js` | Calle de la Montera local a local, templete del metro, McDonald's, vecinas y fachada del casino |
| `people.js` | Personajes, animaciones y sangre |
| `casino.js` | Casino Gran Vía por dentro: ruleta, blackjack y tragaperras |
| `arms.js` | Armas, mochila y armerías |
| `game.js` | Coches, policía, encargos, controles y guardado |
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

Cada archivo se ejecuta por separado y deja sus capturas en `pruebas/capturas/`. `atascos.js` necesita un argumento: `node atascos.js despues`.

## Rehacer el mapa

Con `pyarrow`, `shapely` y `matplotlib` instalados, desde la carpeta `mapa/`: `python3 descargar.py` y luego `python3 preparar.py`.

## Créditos

Mapa: © colaboradores de OpenStreetMap y Overture Maps Foundation, con licencia [ODbL](https://opendatacommons.org/licenses/odbl/). Las marcas que aparecen son de sus dueños; el juego no tiene relación con ellas.
