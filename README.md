# Medieval · José Fabián Zumbado Ruiz

Portafolio bilingüe en forma de códice. La primera doble página reúne la presentación y un índice de cinco capítulos. El texto es HTML seleccionable. Las láminas y el sonido se sirven desde el sitio, sin CDN ni modelos generativos.

## Abrir en local

Desde la raíz del repositorio, con Python 3 instalado, ejecutá el servidor estático.

```powershell
python -m http.server 5174 --bind 127.0.0.1
```

Abrí [el códice](http://127.0.0.1:5174/). Los módulos de JavaScript requieren HTTP. La lectura de archivos con `file://` puede bloquearlos. El sitio funciona sin compilación y sin instalar Node. Si el módulo principal no carga, queda una versión básica con acceso a los perfiles y al correo.

Para generar una copia autónoma con Node 22, ejecutá `node tools/portable.cjs ../Entrega/Medieval.html` desde la raíz. Abrí ese HTML directamente en el navegador. Incluye los módulos, las fuentes, las imágenes, los créditos y el sonido. Los enlaces a los repositorios externos requieren conexión.

## Recorrerlo

| Destino | Enlace |
| --- | --- |
| Portada abierta e índice | [Inicio](http://127.0.0.1:5174/#index) |
| Presentación y artículos | [El autor](http://127.0.0.1:5174/#author) |
| TEE, UFC Picks, Album Bot, Bank Insight Engine y MorphoChain | [Proyectos](http://127.0.0.1:5174/#projects) · [Abrir Album Bot](http://127.0.0.1:5174/#projects/album) |
| Recorrido por CSV, Airflow, Spark, Hive y Superset | [Sistemas](http://127.0.0.1:5174/#systems) |
| ExoMamba y simulador de tránsito | [Investigación](http://127.0.0.1:5174/#research) |
| Correo, perfiles y procedencia de los materiales | [Correspondencia](http://127.0.0.1:5174/#contact) |

- En escritorio con WebGL 2, arrastrá una esquina o el borde exterior de la hoja. Si la soltás antes del centro vuelve a su sitio. La rueda acerca el libro al puntero y permite volver a la vista completa.
- Transcripción alterna entre las escrituras históricas y una tipografía de lectura. Se conserva la elección en el dispositivo.
- Las flechas izquierda y derecha cambian de capítulo. Inicio vuelve al principio, Fin lleva al contacto y Escape abre el índice. Los controles del simulador conservan las teclas propias de un deslizador.
- La cinta roja y el enlace al índice permiten saltar de capítulo. Los enlaces se pueden guardar y el historial del navegador funciona entre capítulos y proyectos.
- Hasta 930 píxeles de ancho, las hojas se leen una debajo de otra. Se puede deslizar horizontalmente fuera de los controles para cambiar de capítulo.
- El sonido se activa de forma voluntaria. El idioma inicial es inglés y se recuerda la última elección si el navegador permite almacenamiento local.
- En el libro 3D, Siguiente, Anterior y las flechas pasan la hoja con su caída, también con movimiento reducido (por ejemplo, con los efectos de animación de Windows apagados): el giro es la forma de cambiar de capítulo. En ese modo se quitan el paralaje de la cámara y las animaciones de las láminas. En móvil y sin WebGL, la navegación es inmediata. El simulador solo se anima al pulsar Iniciar. También se puede examinar paso a paso con el control de posición.

## Implementación y edición

- [pages.js](pages.js) contiene textos en inglés y español, enlaces, capítulos y las cinco fases del diagrama. El contenido procede de los portafolios existentes, [el perfil de José](https://github.com/JoseZum) y los repositorios enlazados en cada capítulo.
- [reader.js](reader.js) mantiene la navegación, el foco, el idioma y las interacciones.
- [book3d.js](book3d.js) construye la mesa, el cuero, los cuadernillos, la cinta y las hojas en WebGL 2. El pliegue se calcula a partir del punto sujeto y de las dos puntas de la costura. La luz se filtra según la distancia entre las hojas.
- [paint.js](paint.js) convierte la composición del navegador en mapas de color, relieve y material. Conserva las dos caras de la hoja. Solo pinta la tinta, la pintura y el oro: el shader pone debajo el pergamino y su veta a resolución completa. La doble página abierta se pinta a 1,5 veces la resolución de las vecinas para leerla de cerca. El HTML proyectado sobre el libro mantiene el foco, la selección y los controles nativos.
- [turn.js](turn.js) da movimiento a la hoja móvil y, en escritorio sin WebGL, calcula la curvatura de una hoja temporal mediante nueve franjas con perspectiva CSS. La nueva doble página queda disponible desde el inicio del giro. Las franjas son inertes y se descartan al terminar o al navegar otra vez.
- [transit.js](transit.js) calcula el área de intersección de dos discos y la divide entre el área del disco estelar. Supone brillo uniforme, un cruce central y velocidad constante. La gráfica es una simulación didáctica. Los resultados experimentales publicados en [ExoMamba](https://github.com/JoseZum/ExoMamba) se presentan por separado.
- [codex.css](codex.css) define la composición en pantalla grande, la adaptación a una columna y los materiales. El diseño usa unidades de contenedor CSS y funciona sin WebGL.
- [tools/materials.py](tools/materials.py) genera el pergamino, la veta, los bordes, el cuero y la madera a partir de los escaneos originales en alta resolución. Las fuentes que hay que descargar figuran al inicio del archivo.
- [sources.html](sources.html) es el manifiesto de imágenes, tipografías y audio. Incluye autores, enlaces a las reproducciones, licencias y cambios realizados. Conservá los créditos de Wellcome Library, London, el enlace CC BY 4.0 y los avisos de licencia de las fuentes al redistribuir.

## Pruebas

Las dependencias de desarrollo quedan en [tests](tests). Se necesita Node 22, Python 3 y Google Chrome instalado. El siguiente procedimiento instala el motor WebKit de Playwright e inicia el servidor de prueba si está libre el puerto 5174.

```powershell
cd tests
npm ci
npx playwright install webkit
npm test
```

Las pruebas recorren la versión de escritorio en Chrome y la vista táctil en WebKit. Prueban el arrastre, el retorno de la hoja y la transcripción. Cubren tamaños de 320 a 1920 píxeles, dos idiomas, enlaces internos, historial, teclado, giros interrumpidos, recursos locales, simulación y controles de accesibilidad con axe. Las dimensiones y los gestos móviles son emulados.

## Versiones y despliegue

La rama local `Brutalist` guarda la edición original, incluidos los cambios locales de IA. La rama `medieval` parte de ese snapshot y sirve el nuevo códice en la raíz. Las etiquetas `medieval-v1`, `medieval-v2` y `medieval-v3` marcan cada entrega, y [snapshots](snapshots) guarda su copia autónoma. Conserva las rutas anteriores en [software/](software/) y [ai/](ai/).

Para desplegar en Vercel, usá la raíz de este repositorio como sitio estático, sin comando de compilación. [vercel.json](vercel.json) conserva las rutas anteriores y [.vercelignore](.vercelignore) excluye los archivos de pruebas. Para otro servidor estático, serví los archivos en la raíz del dominio con los tipos MIME de JS, CSS, WOFF2, WebP y MP3. Los enlaces a capítulos usan fragmentos de URL y no precisan reglas de reescritura.
