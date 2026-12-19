import { asset } from './assets.js'
import { instrument } from './transit.js'
import { armorialPage } from './armorial.js'

export const names = ['index', 'author', 'projects', 'systems', 'research', 'armorial', 'contact']
export const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']
export const art = (name, cls = '') => `<img class="${cls}" src="${asset(`art/${name}.webp`)}" alt="" draggable="false">`

export const arrow = `<svg viewBox="0 0 44 16" aria-hidden="true" fill="currentColor">
  <path d="M1 7.8 35 7C32 5 31 3 30 1Q36 6 43 8Q36 10 30 15Q31 11 35 9L1 8.7Z"/>
  <path d="M2 8 0 5Q5 7 10 8Q4 9 0 11Z"/></svg>`
export const title = (text) => `<h2>${text}</h2>`
const link = (url, text) =>
  `<a class="external" href="${url}" target="_blank" rel="noopener noreferrer">${text} <span aria-hidden="true">↗</span></a>`
const github = 'https://github.com/JoseZum/'
const repo = (slug, label) => link(github + slug, label)
const chart = (map, t) => `<a class="map-link" href="#map/${map}">${t('Map of the system', 'Mapa del sistema')} <span aria-hidden="true">☞</span></a>`

export function contents(t) {
  return [
    ['scribe', t('The Author', 'El autor'), t('A few words about me', 'Unas palabras sobre mí')],
    [
      'keep',
      t('Selected Works', 'Proyectos'),
      t('Five projects with source code', 'Cinco proyectos con código fuente'),
    ],
    ['vessel', t('Data Systems', 'Sistemas de datos'), t('The journey of an order', 'El viaje de un pedido')],
    [
      'dragon',
      t('Research', 'Investigación'),
      t('Exoplanets and a transit experiment', 'Exoplanetas y un experimento'),
    ],
    ['arms', 'Armorial', t('Tools and cloud services', 'Herramientas y servicios en la nube')],
    ['falcon', t('Correspondence', 'Correspondencia'), t('Contact and colophon', 'Contacto y colofón')],
  ]
}

const email = 'josezumbru@gmail.com'
const writing = 'https://substack.com/@masquebits'
const linkedin = 'https://www.linkedin.com/in/jos%C3%A9-fabi%C3%A1n-zumbado-ruiz-4ba737368/'

function shield(name, label, url, caption = '') {
  const target = url.startsWith('mailto:') ? '' : ' target="_blank" rel="noopener noreferrer"'
  return `<a class="external" href="${url}"${target} draggable="false">${caption}<img
    src="${asset('art/shield-'+name+'.webp')}" alt="${label}" draggable="false"></a>`
}

function author(t) {
  return [
    `<p class="opening">José Fabián Zumbado Ruiz.</p>
    <p>Costa Rica, 2006.</p>
    <p>${t('I make software, I like castles, and I start too many projects.', 'Hago software, me gustan los castillos y empiezo demasiados proyectos.')}</p>
    <p>${t('This book is one of them.', 'Este libro es uno de ellos.')}</p>
    <div class="shields">
      ${shield('github','GitHub',github)}
      ${shield('linkedin','LinkedIn',linkedin)}
      ${shield('mail',t('Email José Fabián','Escribile a José Fabián'),'mailto:'+email)}
    </div>`,
    `<div class="portrait">${art('scribe')}</div>
    ${title(t('Field notes', 'Apuntes'))}
    <p>${t('My work tends to live behind the screen. I write services in Python and TypeScript, design databases and trace requests as they travel between systems.', 'Mi trabajo suele estar detrás de la pantalla. Escribo servicios en Python y TypeScript, diseño bases de datos y sigo las peticiones de un sistema a otro.')}</p>
    <p>${t('I also write about APIs and software architecture in Spanish.', 'También escribo en español sobre APIs y arquitectura de software.')}</p>
    ${link(writing, 'Más que Bits')}`,
  ]
}

function projectReturn(t, slug) {
  const label = slug.includes('/') ? t('Project details','Ver proyecto') : slug === 'contents' ? t('Contents','Índice') : t('Projects','Proyectos')
  return `<a class="election-return" href="#${slug}"><span aria-hidden="true">☜</span> ${label}</a>`
}

// The T is a headpiece. The S takes the place of the first letter only in the painted reading.
function electionPlate(t, slug) {
  const scene = t('Merchants and customers beneath the arches of a market.', 'Mercaderes y compradores bajo los arcos de un mercado.')
  return `<article class="election-plate project-plate">
    ${art('tee-margin','election-margin')}${art('tee-foot','election-foot')}
    ${art('tee-capital-t','election-t')}
    <h2 class="election-title">TEE Voting System</h2>
    <p class="election-institution" lang="es">Tribunal Electoral Estudiantil · TEC</p>
    <img class="election-market" src="${asset('art/tee-market.webp')}" alt="${scene}" draggable="false">
    ${art('tee-capital-s','election-s work-initial')}
    <p class="election-copy" data-initial="S" data-drop>${t(
      'Student voting system with separate records for identities and ballots, eligibility checks and a tally authorized by custodians.',
      'Sistema de votación electrónica con separación de identidad y sufragio, control de elegibilidad y escrutinio por custodios.',
    )}</p>
    ${projectReturn(t, slug)}
  </article>`
}

function tournamentPlate(t, slug) {
  const scene = t('Two competitors face one another in a tournament before a gallery of spectators.',
    'Dos contrincantes se enfrentan en un torneo ante una tribuna de espectadores.')
  const rules = [
    [t('Winner','Ganador'), 'I'],
    [t('Method','Método'), '+ I'],
    [t('Round','Asalto'), '+ I'],
    [t('Perfect pick','Acierto total'), 'III'],
  ]
  const rows = rules.map(([label,points]) => `<div>
    <dt><span class="score-label">${label}</span>
      <svg viewBox="0 0 60 4" preserveAspectRatio="none" aria-hidden="true">
        <path d="M2 2H58" stroke="#6b4833" stroke-linecap="round" stroke-width="2.2" stroke-dasharray=".5 10.5"/>
      </svg>
    </dt><dd class="score-points">${points}</dd>
  </div>`).join('')
  return `<article class="tournament-plate project-plate">
    ${art('ufc-margin','tourney-margin')}${art('ufc-capital-u','tourney-u')}
    <h2 class="tourney-title" lang="en">UFC Picks</h2>
    ${art('ufc-flower','tourney-flower')}
    <p class="tourney-subtitle" lang="en">Ultimate Fighting Championship</p>
    <img class="tourney-scene" src="${asset('art/ufc-tournament.webp')}" alt="${scene}" draggable="false">
    ${art('ufc-capital-a','tourney-a work-initial')}
    <p class="tourney-copy" data-initial="A" data-drop>${t(
      'A distributed platform for fight predictions, automated scoring and competitive leaderboards.',
      'Aplicación de pronósticos de UFC con puntuación automática y clasificación entre jugadores.',
    )}</p>
    ${art('ufc-spray-left','tourney-spray left-spray')}${art('ufc-spray-right','tourney-spray right-spray')}
    ${art('ufc-scroll','score-scroll')}
    <h3 class="score-title">${t('Scoring','Puntaje')}</h3>
    ${art('ufc-flower','score-flower left-flower')}${art('ufc-flower','score-flower right-flower')}
    <dl class="score-table" aria-label="${t('Cumulative points per prediction','Puntos acumulados por pronóstico')}">${rows}</dl>
    ${projectReturn(t, slug)}
  </article>`
}

export const projectPlates = new Map([['tee', electionPlate], ['ufc', tournamentPlate]])

function projects(t, key) {
  const code = t('Source code', 'Código fuente')
  const list = [
    [
      'tee',
      'TEE Voting System',
      'keep',
      t(
        'I led the team building an election platform for the Tecnológico de Costa Rica.',
        'Lideré el equipo que construyó una plataforma electoral para el Tecnológico de Costa Rica.',
      ),
      t(
        'The system checks voter eligibility, accepts anonymous ballots and requires custodians to authorize the count. I worked on those flows and the audit trail.',
        'El sistema valida el padrón, recibe votos anónimos y exige autorización de los custodios para el escrutinio. Trabajé en esos flujos y en la bitácora de auditoría.',
      ),
      [repo('sistema-electoral-frontend', 'Frontend'), repo('sistema-electoral-backend', 'Backend'), chart('tee', t)],
    ],
    [
      'ufc',
      'UFC Picks',
      'gate',
      t(
        'A prediction league for fight nights. The tricky part is deciding exactly when a pick stops being editable.',
        'Una liga de pronósticos para las noches de UFC. El reto es decidir hasta qué momento se puede cambiar un pronóstico.',
      ),
      t(
        'Scrapy keeps the fight cards in sync with ESPN. The FastAPI service locks each section as it starts, scores picks and updates the standings.',
        'Scrapy sincroniza las carteleras con ESPN. El servicio en FastAPI cierra cada sección al comenzar, calcula los puntos y actualiza la clasificación.',
      ),
      [
        repo('ufc-picks-frontend', 'Web'),
        repo('ufc-picks-backend', 'API'),
        repo('ufc-picks-scraper', 'Scraper'),
        chart('ufc', t),
      ],
    ],
    [
      'album',
      'Album Bot',
      'piper',
      t(
        'A Telegram bot for the 2026 World Cup sticker album. It keeps track of the empty spaces and the growing pile of duplicates.',
        'Un bot de Telegram para el álbum del Mundial 2026. Lleva la cuenta de las estampas que faltan y de la pila de repetidas.',
      ),
      t(
        'Friends can share an album and compare collections to find trades that help both sides. I built it with TypeScript and PostgreSQL.',
        'Se puede compartir un álbum y comparar colecciones entre amigos para encontrar intercambios útiles para ambos. Lo hice con TypeScript y PostgreSQL.',
      ),
      [repo('album-bot', code), link('https://t.me/WCAPaniniBot', 'Telegram')],
    ],
    [
      'bank',
      'Bank Insight Engine',
      'scribe',
      t(
        'A service that estimates how likely a customer is to respond to a bank campaign.',
        'Un servicio que estima la probabilidad de que un cliente responda a una campaña bancaria.',
      ),
      t(
        'I trained a logistic regression model and served it through FastAPI. The response includes the contribution of each variable to explain the estimate.',
        'Entrené un modelo de regresión logística y lo expuse con FastAPI. La respuesta incluye el aporte de cada variable para explicar la estimación.',
      ),
      [repo('bank-insight-engine', code)],
    ],
    [
      'morpho',
      'MorphoChain',
      'listener',
      t(
        'A team prototype that connects agricultural producers and investors through tokenized projects.',
        'Un prototipo en equipo que conecta a productores agrícolas con inversionistas mediante proyectos tokenizados.',
      ),
      t(
        'My part was the backend. I modeled the data in MongoDB and built REST endpoints and application services with Node.js.',
        'Me encargué de parte del backend. Modelé los datos en MongoDB e implementé rutas REST y servicios de la aplicación con Node.js.',
      ),
      [link('https://github.com/Morpho-Hub/MorphoChain', code)],
    ],
  ]
  const glosses = [
    t('Of the secret ballot', 'Del voto secreto'),
    t('Before the bell rings', 'Del pronóstico y la hora'),
    t('Of missing portraits', 'De las estampas que faltan'),
    t('Of the odds of a reply', 'De la probabilidad de respuesta'),
    t('Of land and its backers', 'De la tierra y sus inversores'),
  ]
  const [id, name, image, lead, body, links] = list.find(([slug]) => slug === key) || list[0]
  return [
    `<nav class="works" aria-label="${t('Projects', 'Proyectos')}">${list
      .map(
        ([slug, label], i) =>
          `<a href="#projects/${slug}" ${id === slug ? 'aria-current="true"' : ''}><span class="numeral">${romans[i]}.</span><span class="work-name">${label}</span> <span class="gloss">${glosses[i]}</span></a>`,
      )
      .join(
        '',
      )}</nav>${art('errata','errata')}<p class="hint" lang="la">Hic sunt errores.</p>`,
    `<div class="portrait">${art(image)}</div>
    ${title(name)}<p class="opening">${lead}</p><p>${body}</p>
    <div class="links">${links.join('')}</div>`,
  ]
}
function index(t, menu) {
  const entries = menu.entries

  return [
    `<div class="frontispiece">
      <div class="rubric" lang="la">Ex Libris</div>
      <h1><span>José Fabián</span> <span>Zumbado Ruiz</span></h1>

      <div class="profession">${t('Data Engineer', 'Ingeniero de datos')}</div>
      <p>${t('From Costa Rica, I build data systems and look for signs of planets in the light of distant stars.', 'Desde Costa Rica, diseño sistemas de datos y busco señales de planetas en la luz de estrellas lejanas.')}</p>
      <a href="#contents" class="to-index">${t('Contents', 'Índice')} ${arrow}</a>
    </div>
    <div class="panorama">${art('eclipse', 'sun') + art('nuremberg', 'town')}</div>`,
    `<nav class="contents${menu.style}" aria-labelledby="index-title" id="contents">
      <div class="incipit" lang="la" aria-hidden="true">${art('initial-d','initial')}e capitulis</div>
      <h2 id="index-title">${t('Table of Contents', 'Índice de capítulos')}</h2>

      <div class="entries">${entries}</div>${menu.pager}
    </nav>${art('concert', 'concert')}`,
  ]
}

function steps(t) {
  return [
    [
      'scribe',
      'CSV',
      t('The register', 'El registro'),
      t(
        'The source files contain orders, reservations, restaurants and users. The project uses synthetic records.',
        'Los archivos de origen contienen pedidos, reservas, restaurantes y usuarios. El proyecto usa registros sintéticos.',
      ),
    ],
    [
      'vessel',
      'Airflow',
      t('The schedule', 'El calendario'),
      t(
        'Airflow runs the tasks in order. It starts the Spark jobs and tracks whether each task finishes.',
        'Airflow ejecuta las tareas en orden. Inicia los procesos de Spark y registra si cada tarea se completa.',
      ),
    ],
    [
      'gate',
      'Spark',
      t('The workshop', 'El taller'),
      t(
        'Spark reads the files, transforms the rows and computes summaries such as peak hours and growth.',
        'Spark lee los archivos, transforma las filas y calcula resúmenes como las horas pico y el crecimiento.',
      ),
    ],
    [
      'keep',
      'Hive',
      t('The archive', 'El archivo'),
      t(
        'Hive organizes Parquet tables in a star schema. Each order can be studied by date or restaurant.',
        'Hive organiza las tablas Parquet en un esquema de estrella. Cada pedido se puede analizar por fecha o restaurante.',
      ),
    ],
    [
      'falcon',
      'Superset',
      t('The view', 'La vista'),
      t(
        'Superset reads the warehouse. A dashboard can now tell us which hours saw the most orders.',
        'Superset lee el almacén de datos. Un tablero ya puede mostrar a qué horas hubo más pedidos.',
      ),
    ],
  ]
}

function systems(t) {
  const nodes = steps(t)
  return [
    `<p class="opening">${t('An order arrives at a restaurant in Cartago. By the end of the day, it is one point in a chart. What happened in between?', 'Un restaurante de Cartago recibe un pedido. Al final del día, ese pedido es un punto en un gráfico. ¿Qué pasó en el camino?')}</p>
    <p>${t('For my restaurant analytics project, I built a pipeline to turn order records into a warehouse that can answer questions about demand.', 'En mi proyecto de analítica de restaurantes, construí un flujo que transforma registros de pedidos en un almacén de datos para estudiar la demanda.')}</p>
    <p>${t('A separate route through Neo4j uses street data from OpenStreetMap to plan deliveries.', 'En paralelo, un grafo en Neo4j usa la red vial de OpenStreetMap para planear entregas.')}</p>
    ${repo('restaurantes-olap', t('View the repository', 'Ver el repositorio'))}`,
    `${title(t('The data pipeline', 'El flujo de datos'))}
    <p class="hint">${t('Select a figure to follow the order.', 'Elegí una figura para seguir el pedido.')}</p>
    <div class="diagram">${nodes.map(([img, name], i) => `<button data-stage="${i}" aria-pressed="${i === 0}">${art(img)}${name}${i < 4 ? `<span class="arrow" aria-hidden="true">${'→→⤶←'[i]}</span>` : ''}</button>`).join('')}</div>
    <div id="explanation" class="explanation" aria-live="polite">${explain(0, t)}</div>`,
  ]
}

export function explain(stage, t) {
  const [, , heading, body] = steps(t)[stage]
  return `<h3>${romans[stage]}. ${heading}</h3><p>${body}</p>`
}

export function researchPlates(side, t) {
  const plate = (name, alt) => `<img class="plate-${name}" src="${asset('art/exo-'+name+'.webp')}" alt="${alt}" draggable="false">`
  if (side === 'left') return `<article class="exo-models">
    ${art('flourish','models-flower')}
    <h2>${t('One signal, two readings', 'Una señal, dos lecturas')}</h2>
    <section class="model-cnn">
      <h3>${t('CNN · Local patterns', 'CNN · Patrones locales')}</h3>
      ${plate('cnn',t('Five windows over the light curve feed into a single prediction.', 'Cinco ventanas sobre la curva de luz se combinan en una predicción.'))}
      <p>${t(
        'A filter slides along the curve, looking for the same shape in different places.',
        'Un filtro recorre la curva y busca una misma forma en distintos tramos.',
      )}</p>
    </section>
    <button class="models-divider" type="button" data-gloss="curve" aria-haspopup="dialog">TIC 310002617 · ${t('7.94 days','7,94 días')}</button>
    <section class="model-mamba">
      <h3>${t('Mamba · Selective memory', 'Mamba · Memoria selectiva')}</h3>
      ${plate('mamba',t('Each blue seal passes information to the next along the same light curve.', 'Cada sello azul pasa información al siguiente a lo largo de la misma curva.'))}
      <p>${t(
        'At each step, Mamba chooses what to keep from earlier readings and what to forget.',
        'En cada paso, Mamba decide qué recordar de las mediciones anteriores y qué olvidar.',
      )}</p>
    </section>
  </article>`
  return `<article class="exo-atlas">
    ${plate('passage',t(
      'Five positions of one planet. Starlight dips as the planet passes in front of the star, then returns to its original level.',
      'Cinco posiciones de un mismo planeta. El brillo baja al pasar por delante de la estrella y recupera su nivel al salir.',
    ))}
    ${art('exo-roll','atlas-scroll illumination')}
    <h2>${t('Anatomy of a transit', 'Anatomía del tránsito')}</h2>
    <p class="atlas-y">${t('Brightness', 'Brillo')}</p>
    <p class="atlas-span">${t('Duration','Duración')}</p>
    <p class="atlas-x">${t('Time', 'Tiempo')}</p>
    <p class="atlas-caption">${t(
      'Five views of one planet, from entry to exit.',
      'Un planeta en cinco instantes, de entrada a salida.',
    )}</p>
  </article>`
}

function research(t) {
  const scene = t('An astronomer measures the stars from a stone tower opposite the Château de Saumur.',
    'Un astrónomo mide las estrellas desde una torre frente al castillo de Saumur.')
  return [
    `<article class="exo-study">
      ${art('exo-margin','exo-vine')}
      ${art('exo-capital-e','exo-e work-initial')}
      <h2 data-initial="E" data-drop>ExoMamba</h2>
      <p class="exo-subtitle">${t('Deep learning for exoplanet detection','Aprendizaje profundo para detectar exoplanetas')}</p>
      <img class="exo-watch" src="${asset('art/exo-watch.webp')}" alt="${scene}" draggable="false">
      <p class="exo-account">${t(
        'At TEC, Jeremmy Aguilar Villanueva and I tested whether Mamba could distinguish confirmed planets from false positives in TESS light curves.',
        'En el TEC, Jeremmy Aguilar Villanueva y yo probamos si Mamba podía distinguir planetas confirmados de falsos positivos en las curvas de luz de TESS.',
      )}</p>
      <p class="exo-results">${t('Test AUC · Mamba ensemble 0.806 · CNN 0.604','AUC de prueba · Mamba (×5) 0,806 · CNN 0,604')}</p>
      ${shield('github', 'GitHub', github + 'ExoMamba', t('Read story', 'Leer la historia'))}
    </article>`,
    instrument(t,art),
  ]
}

function contact(t) {
  return [
    `<p class="opening">${t('Have a question about a project, a correction for the margins, or a particularly odd light curve? Write to me.', 'Si tenés una pregunta sobre un proyecto, una corrección para el margen o una curva de luz particularmente rara, escribime.')}</p>
    <div class="mail"><a href="mailto:${email}">${email}</a>
      <button id="copy" data-email="${email}">${t('Copy address', 'Copiar dirección')}</button></div>
    <div class="links">${repo('', 'GitHub')}${link(linkedin, 'LinkedIn')}${link(writing, 'Más que Bits')}</div>
    <div class="birds">${art('piper') + art('listener')}</div>`,
    `${art('hare', 'hare')}${title(t('Colophon', 'Colofón'))}
    <p>${t('The city on the first leaf is Nuremberg in 1493. The flowers grew in the margins of French and Flemish Books of Hours. The skin beneath them is a blank leaf from Ghent, written on by no one since the 1470s.', 'La ciudad de la primera hoja es Núremberg en 1493. Las flores crecieron en los márgenes de libros de horas franceses y flamencos. El pergamino es una hoja en blanco de Gante que nadie escribió desde la década de 1470.')}</p>
    <p class="fine">${t('Vellum courtesy of The Cleveland Museum of Art.', 'Pergamino cortesía del Cleveland Museum of Art.')} ${link('https://commons.wikimedia.org/wiki/File:A_hare_sitting_up_on_its_haunches,_14th_C_Wellcome_L0037337.jpg', t('Hare', 'Liebre'))} · Wellcome Library, London · ${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')} · ${t('cropped and tinted', 'recorte y ajuste de color')}.</p>
    ${link(asset('sources.html'), t('Illustrations and credits', 'Ilustraciones y créditos'))}`,
  ]
}

export function getPages(chapter, t, key, number, menu) {
  if (!chapter) return index(t, menu)
  const source = names[chapter]
  if (source === 'armorial') return [armorialPage('left'),armorialPage('right')]
  if (source === 'research') return research(t)
  const [left, right] = {author,projects,systems,contact}[source](t,key)
  const label = {
    author: t('The Author', 'El autor'),
    projects: t('Selected Works', 'Proyectos'),
    systems: t('An order’s journey', 'El viaje de un pedido'),
    contact: t('Correspondence', 'Correspondencia'),
  }[source]
  return [
    `<article class="text">
       <div class="rubric" lang="la">Capitulum ${number}.</div>
       ${title(label)}${left}
     </article>`,
    `<article class="text" id="detail">${right}</article>${art('sprig', 'sprig')}`,
  ]
}
