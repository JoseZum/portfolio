# Cartas de los sistemas

Cada mapa ocupa el recto de una apertura. [mappae.js](../mappae.js) coloca los recortes y las letras en la hoja. La geografía es ficticia. El estuario de TEE y el estrecho de UFC Picks se trazaron para separar las rutas de cada proyecto.

## Fuentes

- [Mapamundi de Fra Mauro, detalle del sudeste asiático](https://commons.wikimedia.org/wiki/File:Ayutthaya_Kingdom_Map_Detail_Fra_Mauro_Mappa_Mundi_c1450.jpg), hacia 1450. Facsímil de Carlo Naya, detalle de Artanisen. De este recorte de dominio público proceden las torres, el arco, las murallas, las ciudades, los montes, el árbol, el barco de TEE y el rayado del agua.
- [Rosa de los vientos del Atlas Catalán](https://commons.wikimedia.org/wiki/File:Compass_rose_from_Catalan_Atlas_(1375).jpg), 1375. Reproducción de dominio público. La rosa se coloca en el punto de encuentro de los rumbos de cada carta.
- El elefante, la serpiente, el faro, las naves y el pez con cabeza de león proceden de la [colección de grabados del libro](../sources.html). Los escudos usan los emblemas del Armorial.

## Reconstrucción

Los WebP transparentes se distribuyen con el libro. Para rehacerlos, guardá los dos archivos de resolución original en el orden indicado. El script comprueba sus sumas SHA-256 y necesita `sharp` como los demás recortadores del proyecto.

```powershell
curl.exe -fL 'https://upload.wikimedia.org/wikipedia/commons/2/24/Ayutthaya_Kingdom_Map_Detail_Fra_Mauro_Mappa_Mundi_c1450.jpg' -o fra-mauro.jpg
curl.exe -fL 'https://upload.wikimedia.org/wikipedia/commons/d/d2/Compass_rose_from_Catalan_Atlas_%281375%29.jpg' -o rose.jpg
node tools/cut-portolan.cjs fra-mauro.jpg rose.jpg
```

[cut-portolan.cjs](cut-portolan.cjs) contiene las máscaras trazadas sobre las láminas. Separa la tinta del papel, conserva los pigmentos y guarda cada pieza como `art/chart-*.webp`. Los archivos `art/coast-*.webp` solo contienen orillas, agua, rumbos y marco. Los ríos y las costas son trazados vectoriales con una muestra de tinta marina del facsímil.

## Lectura y edición

Los mapas usan una cuadrícula de 1000 por 1000 unidades. En [mappae.js](../mappae.js), `sites` fija la base de cada miniatura y su escudo. `margins` coloca los elementos de paisaje y `routes` traza las conexiones en SVG. El campo `roads` de cada servicio indica qué caminos se iluminan al activarlo. El epígrafe bajo la carta identifica el recorrido y explica la función del servicio en el idioma elegido. Una segunda pulsación recupera la vista general.
