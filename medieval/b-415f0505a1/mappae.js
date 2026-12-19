import { asset } from './assets.js'
import { heraldry } from './armorial.js'

// ——— Heraldry from the armorial: the same cut, pen and pigments as Chapter V.
const crests = new Map()
const charges = {
  vercel: '<path d="M80 34 L124 114 H36 Z" fill="#fff5cd" stroke="#352119" stroke-width="3"/>',
  key: '<g fill="#ffcd48" stroke="#352119" stroke-width="3"><circle cx="80" cy="52" r="20"/><circle cx="80" cy="52" r="8" fill="#406bc4"/><path d="M74 70h12v62l-6 8-6-8zM86 102h16v9H86zM86 118h11v9H86z"/></g>',
  sun: '<g fill="#ffcd48" stroke="#352119" stroke-width="3"><circle cx="80" cy="80" r="26"/>' +
    Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30} 80 80)" d="M74 52 L80 26 L86 52Z"/>`).join('') + '</g>',
}
function crest(symbol, pigment = 'original', form = 0) {
  const key = symbol + '-' + pigment + '-' + form
  if (!crests.has(key)) {
    const own = charges[symbol]
    const svg = own ? heraldry.shieldSVG('', pigment, form, true).replace('<g clip-path="url(#field)">', '$&' + own) :
      heraldry.shieldSVG(symbol, pigment, form, true)
    crests.set(key, URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })) + '#map-' + key + '.svg')
  }
  return crests.get(key)
}

function election(t) {
  return [
    { name: 'Next.js', host: 'Vercel', arms: ['vercel','sable',1], id: 'next', roads: ['next-express'],
      path: 'Next.js → Express',
      note: t('Students sign in and cast their ballot over HTTPS.', 'Cada estudiante inicia sesión y vota por HTTPS.') },
    { name: 'Entra ID', host: 'Microsoft', arms: ['key','azure'], id: 'entra', roads: ['next-entra', 'express-entra'],
      path: 'Next.js → Entra ID ← Express',
      note: t('MSAL signs students in. Express checks tokens with JWKS.', 'MSAL inicia la sesión. Express valida los tokens con JWKS.') },
    { name: 'Express', host: 'Vercel', arms: ['express','ivory',2], id: 'express', roads: ['express-postgres'],
      path: 'Express → PostgreSQL',
      note: t('The functions check the roll and count anonymous ballots.', 'Las funciones validan el padrón y cuentan votos anónimos.') },
    { name: 'Grafana', host: 'Cloud', arms: ['sun','vermilion',1], id: 'grafana', roads: ['express-grafana'],
      path: 'Express → Grafana Cloud',
      note: t('OTLP carries logs, metrics and traces, never ballots.', 'OTLP envía registros, métricas y trazas, nunca votos.') },
    { name: 'PostgreSQL', host: 'Supabase', arms: ['postgresql','original',3], id: 'postgres', roads: ['express-postgres'],
      path: 'Express ↔ PostgreSQL',
      note: t('Express stores the roll and anonymous ballots over TLS.', 'Express guarda el padrón y los votos anónimos por TLS.') },
  ]
}

function tournament(t) {
  return [
    { name: 'Next.js', host: 'Vercel', arms: ['vercel','sable',1], id: 'next', roads: ['next-api'],
      path: 'Next.js → FastAPI',
      note: t('Fans sign in with Google and send their picks to the API.', 'La afición entra con Google y envía pronósticos a la API.') },
    { name: 'CloudFront', host: 'Amazon S3', arms: ['aws-cloudfront','original',2], id: 'media', roads: ['next-media'],
      path: 'Next.js → CloudFront → S3',
      note: t('CloudFront serves the posters and portraits stored in S3.', 'CloudFront entrega los carteles y retratos guardados en S3.') },
    { name: 'FastAPI', host: 'Render', arms: ['fastapi','original',2], id: 'api', roads: ['api-atlas'],
      path: 'FastAPI ↔ MongoDB Atlas',
      note: t('The API issues its own JWT and scores each prediction.', 'La API emite su propio JWT y puntúa cada pronóstico.') },
    { name: 'Scrapy', host: 'GitHub Actions', arms: ['scrapy','original',1], id: 'scraper', roads: ['scraper-atlas', 'scraper-media'],
      path: 'GitHub Actions → Scrapy → Atlas + S3',
      note: t('Scrapy collects data from ESPN, UFC and Wikipedia.', 'Scrapy recoge datos de ESPN, UFC y Wikipedia.') },
    { name: 'MongoDB', host: 'Atlas', arms: ['mongodb','original',1], id: 'atlas', roads: ['api-atlas', 'scraper-atlas'],
      path: 'Scrapy → MongoDB Atlas ← FastAPI',
      note: t('Atlas stores fight cards, picks, results and standings.', 'Atlas guarda carteleras, pronósticos, resultados y posiciones.') },
  ]
}

// The plate and each cutout have their own image cache. The buttons and the routes between
// them share one 1000 x 1000 grid with the hand-drawn banks in tools/cut-portolan.cjs.
// A site is positioned by the baseline of its miniature, with the lettering just below.
const sites = {
  tee: {
    next:     ['chart-rampart', 192, 463, 166, -118, 94],
    entra:    ['chart-arcade',  368, 184, 106,   89, 111],
    express:  ['chart-great',   575, 525, 150, -103, 174],
    grafana:  ['map-lanterna',  841, 238,  76,   91, 89],
    postgres: ['map-elephant',  814, 803, 198,  115, 128],
  },
  ufc: {
    next:     ['chart-dome',    206, 222, 170, -119, 84],
    media:    ['chart-port',    679, 201, 158, 115, 96],
    api:      ['chart-citadel', 357, 610, 134,  108, 91],
    scraper:  ['vessel',        821, 588, 177,  116, 101],
    atlas:    ['chart-keep',    539, 855, 148, -116, 93],
  },
}

// [sprite, centre x, centre y, width]. Sea beasts, ridges and trees belong to the
// topography, never to the network. Keep them clear of lettering and landing points.
const margins = {
  tee: [
    ['chart-rose',110,119,146], ['chart-pass',557,78,154],
    ['chart-mount',876,521,137], ['chart-pass',491,658,103],
    ['chart-ship',190,841,184], ['map-serpent',399,916,146],
    ['chart-wood',247,104,32], ['chart-wood',265,126,23],
    ['chart-wood',63,530,31], ['chart-wood',82,553,18],
    ['chart-wood',283,557,24], ['chart-wood',457,295,22],
    ['chart-wood',598,253,28], ['chart-wood',620,270,21],
    ['chart-wood',695,457,25], ['chart-wood',939,306,22],
    ['chart-wood',678,801,26], ['chart-wood',646,774,19],
    ['chart-wood',918,932,24],
  ],
  ufc: [
    ['chart-rose',117,794,151], ['chart-pass',412,92,126],
    ['chart-mount',918,243,111], ['chart-pass',337,856,103],
    ['map-cog',99,582,106], ['map-lionfish',906,912,116],
    ['chart-wood',50,64,23], ['chart-wood',46,225,24],
    ['chart-wood',397,217,27], ['chart-wood',373,235,17],
    ['chart-wood',558,211,20], ['chart-wood',947,321,24],
    ['chart-wood',201,619,22], ['chart-wood',462,424,21],
    ['chart-wood',707,431,32], ['chart-wood',744,401,21],
    ['chart-wood',371,741,24], ['chart-wood',399,748,18],
    ['chart-wood',716,856,33], ['chart-wood',740,878,20],
  ],
}

// Route heads are set just outside the destination's walls. The optional second head
// marks a database read as well as a write. No unlabeled crossings are junctions.
const routes = {
  tee: [
    ['next-express','M283 425 C335 397 378 445 415 448 S451 433 489 445',[489,445,20]],
    ['next-entra',  'M204 318 Q209 270 242 246 T305 130',[305,130,-78]],
    ['express-entra','M551 318 C523 270 546 224 474 178 L433 153',[433,153,-149]],
    ['express-grafana','M653 395 C683 345 731 390 754 318 S748 226 796 188',[796,188,-38]],
    ['express-postgres','M663 497 C708 503 677 586 743 595 Q780 600 772 636',[772,636,98],[663,497,-170]],
  ],
  ufc: [
    ['next-api', 'M290 202 Q363 248 340 324 Q312 392 351 432',[351,432,54]],
    ['next-media','M302 132 C358 164 405 116 463 147 S536 108 592 115',[592,115,8]],
    ['api-atlas', 'M438 585 C496 607 464 657 514 680 L551 700',[551,700,26],[438,585,-158]],
    ['scraper-media','M811 454 Q865 367 845 313 C831 254 822 202 771 184',[771,184,-155]],
    ['scraper-atlas','M726 562 C672 613 709 665 681 697 Q631 723 622 775',[622,775,101]],
  ],
}

const pct = v => v / 10 + '%'
function decoration([name, x, y, width]) {
  return `<img class="mappa-cut illumination" style="left:${pct(x-width/2)};top:${pct(y)};width:${pct(width)}" src="${asset('art/'+name+'.webp')}" draggable="false" alt="">`
}

// A short crossbar and finial behind each armorial shield.
function standards(key) {
  return Object.values(sites[key]).map(([,x,y,,dx,rise]) =>
    `<g transform="translate(${x+dx} ${y-rise})" stroke="#42200e" stroke-linejoin="round">
       <path d="M-34 -35L34 -35M0 -50V56M-10 56Q0 49 11 56" stroke-width="2.6" fill="none"/>
       <path d="M-32 -32H30M-2 -44L-2 53" stroke-width="2.2" stroke="#cb9830"/>
       <path d="M-4 -46L0 -54L4 -46L0 -40Z" stroke-width="1.8" fill="#f4bf36"/>
     </g>`).join('')
}

function roads(key, active) {
  return routes[key].map(([id, d, ...tips]) => {
    const lit = active?.roads.includes(id)
    const colour = lit ? '#ae160d' : '#8f301f'
    const heads = tips.map(([x,y,a]) =>
      `<path transform="translate(${x} ${y}) rotate(${a})" d="M4 0L-26 -12L-19 0L-26 12Z" fill="${colour}" stroke="#fff1c2" stroke-width="2.3" paint-order="stroke"/>`).join('')
    return `<g data-link="${id}" opacity="${active && !lit ? .25 : 1}">
      <path d="${d}" fill="none" stroke="#fff1c2" stroke-width="${lit ? 13 : 10}" stroke-opacity=".85"/>
      <path d="${d}" fill="none" stroke="${colour}" stroke-linecap="round" stroke-width="${lit ? 8 : 5.4}" ${lit ? '' : 'stroke-dasharray="7 10"'}/>
      ${heads}
    </g>`
  }).join('')
}

function station(key, site, i, pressed) {
  const {name, host, arms, id} = site
  const [art, x, y, width, shield, rise = 72] = sites[key][id]
  const imageWidth = width / 3
  return `<button type="button" class="mappa-station" style="left:${pct(x-150)};top:${pct(y)}"
      aria-pressed="${pressed}" data-station="${i}" data-service="${id}">
    <img class="mappa-town illumination" style="left:${50-imageWidth/2}%;width:${imageWidth}%" src="${asset('art/'+art+'.webp')}" alt="" draggable="false">
    <img class="mappa-crest illumination" style="left:${40+shield/3}%;bottom:${(rise-35)/1.05+100}%" src="${crest(...arms)}" alt="" draggable="false">
    <span class="mappa-place">${name}</span>
    <span class="mappa-host">${host}</span>
  </button>`
}

// The live book and its prepainted neighbours share the selection, even after changing language.
const selected = new Map()
export function selectStation(button, t) {
  const map = button.closest('.mappa')
  const key = map.dataset.chart
  const previous = map.querySelector('[data-station][aria-pressed=true]')
  const index = Number(button.dataset.station)
  const active = button === previous ? null : (key === 'tee' ? election(t) : tournament(t))[index]
  previous?.setAttribute('aria-pressed', 'false')
  if (active) {
    selected.set(key, index)
    button.setAttribute('aria-pressed', 'true')
  } else selected.delete(key)
  map.querySelector('.mappa-roads').innerHTML = roads(key,active) + standards(key)
  const route = map.querySelector('.mappa-route')
  const legend = map.querySelector('.mappa-legend')
  route.textContent = active ? active.path : route.dataset.default
  legend.textContent = active ? active.note : legend.dataset.hint
}

export function mapLeaf(key, t) {
  const tee = key === 'tee'
  const places = tee ? election(t) : tournament(t)
  const path = tee ? 'Next.js → Express → PostgreSQL' : 'Next.js → FastAPI → MongoDB Atlas'
  const hint = t('Select a shield to follow its route.', 'Elegí un escudo para seguir su ruta.')
  const active = places[selected.get(key)]
  return `<article class="mappa mappa-${key}" data-chart="${key}" aria-label="${mapSummary(key, t)}">
    <h2 class="mappa-title" lang="la">${tee ? 'Mappa Comitiorum' : 'Mappa Certaminum'}</h2>
    <div class="mappa-chart">
      <img class="mappa-ground" src="${asset('art/coast-'+key+'.webp')}" alt="" draggable="false">
      ${margins[key].map(decoration).join('')}
      <svg class="mappa-roads illumination" viewBox="0 0 1000 1000" aria-hidden="true">${roads(key,active)}${standards(key)}</svg>
      ${places.map((site, i) => station(key, site, i, site === active)).join('')}
    </div>
    <div class="mappa-key" aria-live="polite" aria-atomic="true">
      <p class="mappa-route" data-default="${path}">${active?.path ?? path}</p>
      <p class="mappa-legend" data-hint="${hint}">${active?.note ?? hint}</p>
    </div>
  </article>`
}

// For screen readers: the architecture in words, once per opening.
function mapSummary(key, t) {
  return key === 'tee' ?
    t('Architecture of the TEE Voting System: students reach a Next.js frontend on Vercel over HTTPS. It calls Express serverless functions on Vercel. Microsoft Entra ID signs users in with MSAL, and the functions validate its tokens with JWKS. The functions store data in Supabase PostgreSQL over TLS and send telemetry to Grafana Cloud with OTLP.',
      'Arquitectura del TEE Voting System: los estudiantes llegan por HTTPS a un frontend en Next.js alojado en Vercel. El frontend llama a funciones serverless de Express en Vercel. Microsoft Entra ID autentica con MSAL y las funciones validan sus tokens con JWKS. Las funciones guardan los datos en PostgreSQL de Supabase por TLS y envían telemetría a Grafana Cloud con OTLP.') :
    t('Architecture of UFC Picks: fans use a Next.js frontend on Vercel. Google OpenID Connect signs them in, and a FastAPI service on Render exchanges the Google token for its own JWT, scores picks and reads and writes MongoDB Atlas. Images live in Amazon S3 behind CloudFront. GitHub Actions runs Scrapy on a schedule to collect cards, results and portraits from ESPN, UFC and Wikipedia into MongoDB Atlas and S3.',
      'Arquitectura de UFC Picks: los aficionados usan un frontend en Next.js alojado en Vercel. Google OpenID Connect los autentica, y un servicio FastAPI en Render cambia el token de Google por un JWT propio, puntúa los pronósticos y lee y escribe en MongoDB Atlas. Las imágenes están en Amazon S3 detrás de CloudFront. GitHub Actions ejecuta Scrapy con horario para traer carteleras, resultados y retratos de ESPN, UFC y Wikipedia a MongoDB Atlas y S3.')
}
