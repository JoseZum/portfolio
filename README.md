# Medieval · José Fabián Zumbado Ruiz

Portafolio bilingüe en forma de códice, publicado en [jose-zumbado.com/medieval](https://jose-zumbado.com/medieval). La primera doble página reúne el ex libris y el índice de capítulos. Las láminas, las fuentes y el sonido se sirven desde el sitio. El libro y el editor también funcionan sin conexión.

## Armorial de la versión 11

En el capítulo V, [Armorial](http://127.0.0.1:5174/#armorial), la página izquierda reúne nueve tecnologías del portafolio. La derecha muestra EC2, ECS con Fargate, Lambda, S3, DynamoDB, RDS, Aurora, CloudFront, SageMaker y Bedrock. Activá **Transcripción** para leer las inscripciones en letra de imprenta.

- Elegí un escudo y pulsá **Edit shield**. La inscripción y el dibujo se mueven y cambian de tamaño juntos. El nombre se comparte entre los dos idiomas.
- Con **Add shield** podés buscar un emblema por nombre o escribir una inscripción sobre un escudo liso con **Solid colour**. **Original colour** recupera la paleta propia del emblema. Con **PNG** descargás el dibujo sin la inscripción, con fondo transparente a 1600 × 1840 píxeles.
- **Add results as … pages** agrega al capítulo los resultados de la búsqueda, hasta nueve por página. Para consultar las 40 páginas del catálogo por separado, generá una copia con `node tools/portable.cjs --atlas ../Entrega/Armorial-catalogo.html`.

Los vectores están incluidos en `emblems.js`. Para reconstruirlos, descargá el [paquete de AWS de julio de 2026](https://d1.awsstatic.com/onedam/marketing-channels/website/public/shared/architecture-icon-release/Icon-package_07312026.5846e92413caa21490223536cc97f1269e44fa92.zip) y guardalo en `../Medieval-Assets/Armorial/Icon-package_07312026.zip`. En una carpeta de trabajo aparte, ejecutá `npm install --no-save --ignore-scripts fflate simple-icons@16.41.0 classic-icons@npm:simple-icons@13.21.0`. Apuntá `NODE_PATH` a su carpeta `node_modules` y ejecutá `node tools/emblems.cjs ../Medieval-Assets/Armorial/Icon-package_07312026.zip` desde este repositorio.

## Escudos de la versión 9

En **El autor**, los escudos de GitHub, LinkedIn y correo llevan a los perfiles y la dirección de José Fabián. En el editor, seleccioná cada escudo para moverlo o cambiar su tamaño, descripción y destino en **Link**. En **Preview** podés abrir los enlaces. El sobre usa `mailto:` y abre el programa de correo del visitante.

Los tres recortes vienen de la segunda fila de la imagen de referencia. Para reconstruirlos con Sharp, ejecutá `node tools/cut-shields.cjs "Medieval Heraldic Manuscript Spread.png" ../Entrega/Escudos`. El script guarda los PNG transparentes y prepara las copias WebP para la luz del libro.

## Pergamino de la versión 8

Cada hoja combina motas y pliegues con zonas de color tomadas de cinco escaneos del Cleveland Museum of Art. El pergamino se oscurece en distintos puntos de los cantos y conserva zonas más claras entre las manchas. El lector 3D imprime las muestras debajo de la tinta al preparar la hoja. La vista móvil conserva la misma distribución.

## Portadas de la versión 7

En la primera doble página del editor, elegí una opción de **Opening artwork**. Al cambiar de portada se conservan los capítulos y el índice. Cada diseño guarda por separado los retoques de sus ilustraciones.

- **I · Reference cutouts** recompone la imagen de referencia suministrada por José Fabián. Las letras originales son una imagen. Activá **Editable lettering** para conservar la ilustración y escribir el nombre en UnifrakturMaguntia.
- **II · Manuscript** usa recortes históricos y el nombre en dos renglones editables. La escena reúne detalles de distintos manuscritos y grabados. El escudo es una composición decorativa nueva. Las procedencias están en [los créditos](sources.html).
- **Classic · v6** conserva la portada anterior con la ciudad, la profesión y la presentación.

Al servir el proyecto, abrí [el manuscrito](./), [la versión con recortes](./?front=copy) o [la clásica](./?front=classic). **Save copy** conserva las tres opciones en el editor. **Export site** incluye el juego de ilustraciones de la portada elegida.

### Reconstruir los originales

Los archivos de `art/opening` ya están preparados. Solo necesitás Sharp si querés rehacerlos. Los archivos de partida se mantienen fuera del lector.

- `node tools/cut-opening.cjs <referencia.png> <carpeta>` separa los elementos y guarda también las dos mitades originales a resolución nativa. La referencia es una imagen generada suministrada para la primera variante.
- `node tools/facsimile.cjs <referencia.png> <facsímil.html>` incorpora el PNG íntegro en un visor independiente. Hacé clic para ampliar, usá las flechas para cambiar de mitad y Esc para ver el libro entero.
- `node tools/illuminate.cjs <patmos.jpg> ../Medieval-Assets` monta la segunda variante con la [reproducción de Méjanes](https://commons.wikimedia.org/wiki/File:Biblioth%C3%A8que_M%C3%A9janes_-_MS_22_-_p025_-_Saint_Jean_%C3%A0_Patmos.jpg) de 1626 × 2066 y los escaneos de la biblioteca local.

## Editar con el mouse

Abrí [Medieval-Editor.html](snapshots/medieval-v22/Medieval-Editor.html) con Chrome o Edge. Funciona sin servidor. Las herramientas están en tu copia privada. Esta versión abre el libro antes en la web; la [versión 19](snapshots/medieval-v19/Medieval-Editor.html) lleva el libro 3D al teléfono, la [versión 18](snapshots/medieval-v18/Medieval-Editor.html) reúne los mapas de TEE Voting y UFC Picks con el tratado de ExoMamba, la [versión con mapas](snapshots/medieval-mapas-v1/Medieval-Editor.html) no trae el tratado, la [versión 11](snapshots/medieval-studio-v11/Medieval-Editor.html) conserva el libro sin ellos, la [versión 10](snapshots/medieval-studio-v10/Medieval-Editor.html) conserva el libro antes del Armorial y la [versión 9](snapshots/medieval-studio-v9/Medieval-Editor.html) conserva la presentación anterior.

1. Elegí un capítulo abajo. En Proyectos y Sistemas hay otro selector para cambiar de proyecto o paso. Con **EN** y **ES** elegís qué texto querés editar.
2. Hacé clic sobre una línea para escribir o usá el cuadro de texto. Arrastrá el círculo para mover y el cuadrado para cambiar el tamaño. Mientras arrastrás o escribís, la pieza se ve plana sobre la hoja. La tinta, el relieve y la luz del libro 3D se aplican al soltarla o al hacer una pausa. En **On this page** podés seleccionar algo que quedó tapado y restaurar un elemento original eliminado.
3. Elegí la página izquierda o derecha y usá **Add text** o **Add image**. También podés pegar una imagen o soltarla en una página. **Replace image** sustituye la ilustración elegida. Las imágenes se guardan dentro del archivo como imágenes fijas, con un máximo de 2304 píxeles por lado.
4. Los estilos y las imágenes se comparten entre idiomas. Una línea nueva usa el texto inicial en ambos idiomas hasta que escribás la otra traducción. Usá la vista de teléfono para ajustar por separado el tamaño y la posición. Revisá ambas vistas si agregaste mucho texto.
5. Probá los enlaces y los giros en **Preview**. **Edit** o Esc te devuelve al editor. Podés deshacer y rehacer con los botones de arriba o con Ctrl+Z y Ctrl+Mayús+Z.

### Ajustar el desgaste del pergamino

Elegí **Left page** o **Right page**. Los cambios se aplican al soltar cada control.

- **Paper wear** ajusta el desgaste de la hoja. Empieza en 60 %. Al llevarlo a cero, queda el pergamino de la versión 5.
- **Yellowing** regula las zonas amarillentas y **Dark stains** los roces oscuros. Si ponés ambos en cero, quedan las motas y los pliegues de la versión 7.
- **Shuffle** redistribuye las marcas de esa hoja. La flecha circular recupera los valores predeterminados para la hoja en el patrón actual del libro.
- **Shuffle all pages** genera una nueva distribución para cada hoja del libro y conserva las intensidades elegidas. Con Ctrl+Z recuperás la distribución anterior.

El patrón se conserva al mover una ilustración o una página, cambiar de idioma, guardar una copia y exportar. Cada hoja nueva o duplicada recibe su propia distribución.

### Retocar una imagen

Abrí **Images** en el panel lateral y elegí una miniatura de las páginas abiertas. También podés seleccionar cualquier ilustración y usar **Eraser**, o pulsar el borrador junto a ella en **On this page**.

- **Erase** borra el fondo y **Restore** recupera lo que pintés. **Size** cambia el diámetro en píxeles de la imagen original y **Softness** suaviza el borde. Los tres círculos de abajo cambian el fondo de la vista previa.
- La rueda o los botones + y − acercan el dibujo. **Pan** mueve la vista y **Fit** la centra. Podés deshacer cada trazo y usar **Restore all** para recuperar el original completo.
- **Apply** guarda una máscara transparente sin modificar la fuente. **Cancel** descarta los trazos de esta sesión. La máscara se aplica al color, al relieve y al pan de oro en ambos idiomas. Cada copia de la imagen admite sus propios retoques.
- Con **Images → Open folder** podés explorar una carpeta local, por ejemplo la colección KCD. Elegí primero la página de destino. Solo la imagen seleccionada se incorpora al libro. El navegador puede solicitarte elegir la carpeta de nuevo en otra sesión.

### Organizar páginas y capítulos

Abrí **Pages** en la barra superior. Seleccioná un capítulo a la izquierda para ver sus páginas a la derecha. En teléfono, las listas aparecen una debajo de la otra.

- **Add chapter** crea un capítulo con su primera página. Podés incluir una nota breve para el índice. **Add page** agrega una página al final del capítulo elegido.
- **Duplicate** copia la página o el capítulo seleccionado con sus imágenes, traducciones y ediciones. Podés cambiar la copia sin modificar el original.
- Arrastrá una fila en su lista para cambiar el orden o usá las flechas. Soltá una página encima de otro capítulo para trasladarla. Si trasladás la única página de un capítulo, queda una hoja en blanco.
- **Rename** cambia el título en el idioma activo. **Open page** vuelve al libro para editar. **Contents** muestra la parte del índice que contiene el capítulo seleccionado.

La portada y el índice permanecen al principio. El índice enlaza a los capítulos y muestra hasta siete por vista. Cada capítulo empieza en la izquierda. Cuando tiene una cantidad impar de páginas, la última queda frente a una hoja de cortesía que podés usar para escribir o colocar imágenes. La numeración romana y la navegación se actualizan solas.

**Save copy** (Ctrl+S) descarga otra copia editable, con los cambios y las imágenes. Guardala para seguir después o en otro dispositivo. Si el navegador admite almacenamiento local, el editor recupera el borrador al abrir el mismo archivo en el mismo perfil. Cambiarle el nombre o borrar los datos del navegador puede dejar ese borrador inaccesible.

**Export site** descarga un `index.html` autónomo con el lector público. Abrilo para revisar la entrega o publicalo en un sitio estático. La exportación no modifica el repositorio ni publica automáticamente. La animación de las hojas y la lógica del simulador siguen definidas en el código.

Para reconstruir el editor de esta versión, ejecutá `node tools/portable.cjs --studio --front=manuscript ../Entrega/Medieval-Editor-v22.html` desde la raíz. `--fonts=../fonts` suma tu carpeta de fuentes. `--music=../Medieval-Assets/Musica/playlist.json` incluye la música en una copia privada: la herramienta solo la guarda fuera del repositorio, y el lector público no tiene reproductor. Podés elegir también `--front=copy` o `--front=classic`. Sin parámetro de portada, el editor se inicia con el diseño clásico por compatibilidad con los borradores anteriores.

## Abrir en local

Desde la raíz del repositorio, con Python 3 instalado, ejecutá el servidor estático.

```powershell
python -m http.server 5174 --bind 127.0.0.1
```

Abrí [el códice](http://127.0.0.1:5174/). Los módulos de JavaScript requieren HTTP. La lectura de archivos con `file://` puede bloquearlos. El sitio funciona sin compilación y sin instalar Node. Si el módulo principal no carga, queda una versión básica con acceso a los perfiles y al correo.

En un teléfono con WebGL 2 se lee el mismo libro 3D, una hoja por vez:
- Deslizá para pasar a la hoja de enfrente o dar vuelta la página.
- Tocá dos veces para ver la doble página entera.
- Pellizcá para acercarte a un punto y arrastrá con un dedo para recorrerlo.
- Con el teléfono horizontal se ve la doble página.

Para lograrlo, [index.html](index.html) le da al teléfono el ancho de escritorio, de 1000 píxeles. Sin WebGL 2, o con `?flat` en la dirección, las hojas se apilan en la versión plana.

Para generar una copia autónoma con Node 22, ejecutá `node tools/portable.cjs ../Entrega/Medieval.html` desde la raíz. Abrí ese HTML directamente en el navegador. Incluye los módulos, las fuentes, las imágenes, los créditos y el sonido. Los enlaces a los repositorios externos requieren conexión.

## Recorrerlo

| Destino | Enlace |
| --- | --- |
| Portada abierta e índice | [Inicio](http://127.0.0.1:5174/#index) |
| Presentación y artículos | [El autor](http://127.0.0.1:5174/#author) |
| TEE, UFC Picks, Album Bot, Bank Insight Engine y MorphoChain | [Proyectos](http://127.0.0.1:5174/#projects) · [Abrir Album Bot](http://127.0.0.1:5174/#projects/album) |
| Arquitectura de TEE Voting y UFC Picks como mapas medievales | [Mapa del TEE](http://127.0.0.1:5174/#projects-folio-3) · [Mapa de UFC Picks](http://127.0.0.1:5174/#projects-folio-5) |
| Recorrido por CSV, Airflow, Spark, Hive y Superset | [Sistemas](http://127.0.0.1:5174/#systems) |
| ExoMamba y simulador de tránsito | [Investigación](http://127.0.0.1:5174/#research) |
| Escudos de tecnologías y servicios de AWS | [Armorial](http://127.0.0.1:5174/#armorial) |
| Correo, perfiles y procedencia de los materiales | [Correspondencia](http://127.0.0.1:5174/#contact) |

- En escritorio con WebGL 2, arrastrá una esquina o el borde exterior de la hoja. Si la soltás antes del centro vuelve a su sitio. La rueda acerca el libro al puntero y permite volver a la vista completa.
- Transcripción alterna entre las escrituras históricas y una tipografía de lectura. Se conserva la elección en el dispositivo.
- Las flechas izquierda y derecha cambian de capítulo. Inicio vuelve al principio, Fin lleva al contacto y Escape abre el índice. Los controles del simulador conservan las teclas propias de un deslizador.
- La cinta roja y el enlace al índice permiten saltar de capítulo. Los enlaces se pueden guardar y el historial del navegador funciona entre capítulos y proyectos.
- En el teléfono, el libro 3D encuadra una hoja en vertical. Deslizá hacia los lados para pasar de hoja, juntá o separá dos dedos para ajustar el zoom y mové uno para recorrer la página ampliada. Un doble toque alterna entre una hoja y la apertura completa. La vista plana (`?flat`) apila las páginas hasta los 930 píxeles de ancho.
- El sonido se activa de forma voluntaria. El idioma inicial es inglés y se recuerda la última elección si el navegador permite almacenamiento local.
- En el libro 3D, Siguiente, Anterior y las flechas pasan la hoja con su caída incluso con movimiento reducido. En ese modo se quitan el paralaje de la cámara y las animaciones de las láminas. Las figuras decorativas se mantienen quietas en el teléfono para evitar repintar el libro mientras se lee. Sin WebGL, la navegación es inmediata. El simulador solo se anima al pulsar Iniciar. También se puede examinar paso a paso con el control de posición.

## Implementación y edición

- [pages.js](pages.js) contiene textos en inglés y español, enlaces, capítulos y las cinco fases del diagrama. El contenido procede de los portafolios existentes, [el perfil de José](https://github.com/JoseZum) y los repositorios enlazados en cada capítulo.
- [reader.js](reader.js) mantiene la navegación, el foco, el idioma y las interacciones.
- [mappae.js](mappae.js) presenta cada proyecto con su introducción ilustrada a la izquierda y el mapa de arquitectura a la derecha. Usá «Mapa del sistema» desde el proyecto o Siguiente desde la lista de obras. Al elegir un escudo del Armorial se resaltan sus caminos y se explica su función al pie de la carta. La selección se conserva al pasar páginas o cambiar de idioma. Las [notas de cartografía](tools/map-art.md) documentan los recortes históricos, las costas y las rutas interactivas.
- [book3d.js](book3d.js) construye la mesa, el cuero, los cuadernillos, la cinta y las hojas en WebGL 2. El pliegue se calcula a partir del punto sujeto y de las dos puntas de la costura. La luz se filtra según la distancia entre las hojas. La cinta sigue la curvatura del pergamino, se recoge al girar una hoja y vuelve a caer cuando la soltás.
- En la web, el libro abre con copias de un cuarto de tamaño de sus materiales, en [art/lite](art/lite). Las genera `python tools/lite.py`. Las fotos completas llegan cuando ya se ve la primera doble página y reemplazan a las copias entre giros. Los emblemas y las lecturas de TESS se piden cuando una página los necesita o después de cargar la primera doble página. Las páginas que los dibujan esperan a que lleguen.
- [paint.js](paint.js) convierte la composición del navegador en mapas de color, relieve y material. Conserva las dos caras de la hoja. Solo pinta la tinta, la pintura y el oro: el shader pone debajo el pergamino y su veta a resolución completa. La doble página abierta se pinta a 1,5 veces la resolución de las vecinas para leerla de cerca. El HTML proyectado sobre el libro mantiene el foco, la selección y los controles nativos.
- [turn.js](turn.js) da movimiento a la hoja móvil y, en escritorio sin WebGL, calcula la curvatura de una hoja temporal mediante nueve franjas con perspectiva CSS. La nueva doble página queda disponible desde el inicio del giro. Las franjas son inertes y se descartan al terminar o al navegar otra vez.
- [transit.js](transit.js) calcula el área de intersección de dos discos y la divide entre el área del disco estelar. Supone brillo uniforme, un cruce central y velocidad constante. La gráfica es una simulación didáctica. Los resultados experimentales publicados en [ExoMamba](https://github.com/JoseZum/ExoMamba) se presentan por separado.
- [codex.css](codex.css) define la composición en pantalla grande, la adaptación a una columna y los materiales. El diseño usa unidades de contenedor CSS y funciona sin WebGL.
- [tools/materials.py](tools/materials.py) genera el pergamino, la veta, los bordes, el cuero y la madera a partir de los escaneos originales en alta resolución. Las fuentes que hay que descargar figuran al inicio del archivo.
- [tools/wear.cjs](tools/wear.cjs) extrae las marcas a partir de los escaneos guardados en la biblioteca local. Con Sharp disponible, ejecutá `node tools/wear.cjs ../Medieval-Assets`. [wear.js](wear.js) distribuye las muestras en el pergamino con la misma posición en la vista plana y en el lector 3D.
- [tools/patina.cjs](tools/patina.cjs) reconstruye `art/patina.webp` con Sharp. Ejecutá `node tools/patina.cjs ../Medieval-Assets/Pergaminos --fetch` para descargar también los cinco originales de Cleveland. Omití `--fetch` para usar los originales guardados.
- [tools/surfaces.cjs](tools/surfaces.cjs) prepara la madera y el cuero del lector 3D. Para regenerarlos, instalá Sharp y ejecutá `node tools/surfaces.cjs <carpeta>` con los JPEG de Poly Haven en esa carpeta. Usá los mapas `diff`, `nor_gl` y `rough` de `wood_table_large` a 4K y de `fabric_leather_02` a 4K para color y 2K para los otros dos. Conservá sus nombres originales.
- [sources.html](sources.html) es el manifiesto de imágenes, tipografías y audio. Incluye autores, enlaces a las reproducciones, licencias y cambios realizados. Conservá los créditos de Wellcome Library, London, el enlace CC BY 4.0 y los avisos de licencia de las fuentes al redistribuir.

## Pruebas

Las dependencias de desarrollo quedan en [tests](tests). Se necesita Node 22, Python 3 y Google Chrome instalado. El siguiente procedimiento instala el motor WebKit de Playwright e inicia el servidor de prueba si está libre el puerto 5174.

```powershell
cd tests
npm ci
npx playwright install webkit
npm test
```

Las pruebas recorren la versión de escritorio en Chrome y la vista táctil en WebKit, con WebGL 2 oculto para leer la versión plana. El proyecto `phone-3d` maneja el libro 3D de un teléfono en Chrome, porque el WebKit de Playwright en Windows aplana las transformaciones 3D. Para correr solo lo que cambió, usá `npx playwright test -g "<nombre>"`. Prueban el arrastre, el retorno de la hoja y la transcripción. Cubren tamaños de 320 a 1920 píxeles, dos idiomas, enlaces internos, historial, teclado, giros interrumpidos, recursos locales, simulación y controles de accesibilidad con axe. Las dimensiones y los gestos móviles son emulados.

## Versiones y despliegue

La rama local `Brutalist` guarda la edición original, incluidos los cambios locales de IA. La rama `medieval` parte de ese snapshot y sirve el nuevo códice en la raíz. Las etiquetas `medieval-v*`, `medieval-studio*` y `medieval-mapas-v1` marcan cada entrega, y [snapshots](snapshots) guarda su copia autónoma. Conserva las rutas anteriores en [software/](software/) y [ai/](ai/).

La rama `main` es el sitio de [jose-zumbado.com](https://jose-zumbado.com). Vercel la despliega en cada push y conserva el portafolio anterior en `/software` y `/ai`. El códice vive en la carpeta `medieval/` de `main`, que su `vercel.json` sirve en [jose-zumbado.com/medieval](https://jose-zumbado.com/medieval). Para publicar lo último commiteado en la rama `medieval`, usá un worktree de `main`, por ejemplo `git worktree add ../software-portfolio-main main`:

```bash
node tools/publish.cjs ../software-portfolio-main
git -C ../software-portfolio-main push origin main
```

Cada publicación se guarda en su propia carpeta, `medieval/b-<commit>`. El `vercel.json` de `main` deja que los navegadores conserven esa carpeta un año. `medieval/index.html` se revalida en cada visita y nombra la carpeta vigente en `<base>`, con `modulepreload` para los módulos. Así, un deploy llega de inmediato a todos y nunca se pide un archivo viejo. La carpeta anterior se conserva un deploy más, por si alguien tenía el libro abierto.

Vercel quita la barra final de las rutas, así que `index.html` la repone en `/medieval`. Los enlaces `#capítulo` se manejan en [reader.js](reader.js) para que no resuelvan contra la carpeta. Si un enlace se abre en otra pestaña, `vercel.json` lo devuelve a `/medieval`. Para otro servidor estático, serví los archivos de la carpeta con los tipos MIME de JS, CSS, WOFF2, WebP y MP3. Los enlaces a capítulos usan fragmentos de URL y no precisan reglas de reescritura.
