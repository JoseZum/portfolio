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

// Positions are percentages of the painted square. Keep names, heraldry and reading order
// independent of the illustration so they stay legible in both languages and in transcription.
function election(t) {
  return [
    { name: 'Next.js', host: 'Vercel', arms: ['vercel','sable',1], at: [20,35],
      path: 'Next.js → Express',
      note: t('Students sign in and cast their ballot over HTTPS.', 'Cada estudiante inicia sesión y vota por HTTPS.') },
    { name: 'Entra ID', host: 'Microsoft', arms: ['key','azure'], at: [81,34],
      path: 'Next.js → Entra ID ← Express',
      note: t('MSAL signs students in. Express checks tokens with JWKS.', 'MSAL inicia la sesión. Express valida los tokens con JWKS.') },
    { name: 'Express', host: 'Vercel', arms: ['express','ivory',2], at: [50,62],
      path: 'Express → PostgreSQL',
      note: t('The functions check the roll and count anonymous ballots.', 'Las funciones validan el padrón y cuentan votos anónimos.') },
    { name: 'Grafana', host: 'Cloud', arms: ['sun','vermilion',1], at: [20,88],
      path: 'Express → Grafana Cloud',
      note: t('OTLP carries logs, metrics and traces, never ballots.', 'OTLP envía registros, métricas y trazas, nunca votos.') },
    { name: 'PostgreSQL', host: 'Supabase', arms: ['postgresql','original',3], at: [79,89],
      path: 'Express ↔ PostgreSQL',
      note: t('Express stores the roll and anonymous ballots over TLS.', 'Express guarda el padrón y los votos anónimos por TLS.') },
  ]
}

function tournament(t) {
  return [
    { name: 'Next.js', host: 'Vercel', arms: ['vercel','sable',1], at: [20,35],
      path: 'Next.js → FastAPI',
      note: t('Fans sign in with Google and send their picks to the API.', 'La afición entra con Google y envía pronósticos a la API.') },
    { name: 'CloudFront', host: 'Amazon S3', arms: ['aws-cloudfront','original',2], at: [81,32],
      path: 'Next.js → CloudFront → S3',
      note: t('CloudFront serves the posters and portraits stored in S3.', 'CloudFront entrega los carteles y retratos guardados en S3.') },
    { name: 'FastAPI', host: 'Render', arms: ['fastapi','original',2], at: [50,56],
      path: 'FastAPI ↔ MongoDB Atlas',
      note: t('The API issues its own JWT and scores each prediction.', 'La API emite su propio JWT y puntúa cada pronóstico.') },
    { name: 'Scrapy', host: 'GitHub Actions', arms: ['scrapy','original',1], at: [20,88],
      path: 'GitHub Actions → Scrapy → Atlas + S3',
      note: t('Scrapy collects data from ESPN, UFC and Wikipedia.', 'Scrapy recoge datos de ESPN, UFC y Wikipedia.') },
    { name: 'MongoDB', host: 'Atlas', arms: ['mongodb','original',1], at: [79,89],
      path: 'Scrapy → MongoDB Atlas ← FastAPI',
      note: t('Atlas stores fight cards, picks, results and standings.', 'Atlas guarda carteleras, pronósticos, resultados y posiciones.') },
  ]
}

// The live book and its prepainted neighbours read the same selection, including after a
// change of language. Keep it in this reading session, separate from the saved edition.
const selected = new Map()
export function selectStation(button) {
  const map = button.closest('.mappa')
  const key = map.dataset.chart
  const previous = map.querySelector('[data-station][aria-pressed=true]')
  const active = button !== previous
  previous?.setAttribute('aria-pressed', 'false')
  if (active) {
    selected.set(key, Number(button.dataset.station))
    button.setAttribute('aria-pressed', 'true')
  } else selected.delete(key)
  const route = map.querySelector('.mappa-route')
  const legend = map.querySelector('.mappa-legend')
  route.textContent = active ? button.dataset.path : route.dataset.default
  legend.textContent = active ? button.dataset.note : legend.dataset.hint
}

function station({ name, host, arms, at, path, note }, i, pressed) {
  return `<button type="button" class="mappa-station" style="left:${at[0]}%;top:${at[1]}%"
      aria-pressed="${pressed}" data-station="${i}" data-path="${path}" data-note="${note}">
    <svg class="mappa-scroll illumination" viewBox="0 0 360 116" preserveAspectRatio="none" aria-hidden="true">
      <path d="M14 15Q177 4 350 13L346 94Q174 103 17 99Z" fill="#41220e" stroke="#422615" stroke-width="5"/>
      <path d="M9 9Q177 1 349 8Q339 51 345 94Q174 103 12 95Q18 49 9 9Z" fill="currentColor" stroke="#4b2312" stroke-width="4"/>
      <path d="M18 15Q177 8 340 14Q331 51 337 88Q174 96 21 89Q26 49 18 15Z" fill="none" stroke="#aa5521" stroke-width="2"/>
    </svg>
    <img class="mappa-crest" src="${crest(...arms)}" alt="" draggable="false">
    <span class="mappa-place">${name}</span>
    <span class="mappa-host">${host}</span>
  </button>`
}

export function mapLeaf(key, t) {
  const tee = key === 'tee'
  const sites = tee ? election(t) : tournament(t)
  const path = tee ? 'Next.js → Express → PostgreSQL' : 'Next.js → FastAPI → MongoDB Atlas'
  const hint = t('Select a shield to follow its route.', 'Elegí un escudo para seguir su ruta.')
  const active = sites[selected.get(key)]
  return `<article class="mappa mappa-${key}" data-chart="${key}" aria-label="${mapSummary(key, t)}">
    <h2 class="mappa-title" lang="la">${tee ? 'Mappa Comitiorum' : 'Mappa Certaminum'}</h2>
    <div class="mappa-chart">
      <img class="mappa-ground" src="${asset('art/mappa-'+key+'.webp')}" alt="" draggable="false">
      ${sites.map((site, i) => station(site, i, site === active)).join('')}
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
