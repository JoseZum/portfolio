import { composing, decorate, positionPiece, useEdition } from './edition.js'
import { asset } from './assets.js'
import { names, romans, arrow, contents, getPages, explain, art } from './pages.js'
import { startInstrument } from './transit.js'
import { endTurn, single, turn } from './turn.js'
import { startBook } from './book3d.js'

const book = document.querySelector('#book')
const spread = document.querySelector('#spread')
const tools = document.querySelector('#tools')
const announce = document.querySelector('#announcement')
let lang = 'en'
book.dataset.reading = 'original'
try {
  if (localStorage.getItem('codexTranscription') === 'true') book.dataset.reading = 'plain'
  lang = localStorage.getItem('codexLang') === 'es' ? 'es' : 'en'
} catch {}
const t = (en, es) => (lang === 'es' ? es : en)
let current = -1
let stopInstrument
const audio = new Audio(asset('art/page-turn.mp3'))
audio.volume = 0.35
function rustle() {
  audio.currentTime = 0
  audio.play().catch(() => {})
}
const indexLabel = () => t('Contents', 'Índice')
const soundLabel = () => t('Sound', 'Sonido')
let sound = false
const soundIcon = `<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <path d="M11 4 5.7 9H2.5v6h3.2l5.3 5Z"/>
  <path class="muted" d="m16 10 5 5m0-5-5 5"/>
  <path class="loud" d="M15 8q4 4 0 8m3-11q7 7 0 14"/>
</svg>`

function spreadMarkup(chapter, key) {
  const vine = chapter === 3 ? 'bruges' : 'troyes'
  return getPages(chapter, t, key)
    .map(
      (content, side) => `
    <section class="leaf ${side ? 'recto' : 'verso'} ${names[chapter]}" aria-label="${t('Page', 'Página')} ${chapter * 2 + 1 + side}">
      <div class="vellum"></div>
      <div class="ink">
        ${side ? '' : art(vine, 'vine')}
        ${content}
        <span class="number" aria-hidden="true">${romans[chapter * 2 + side].toLowerCase()}</span>
      </div>
      <div class="grain"></div>
    </section>`,
    )
    .join('')
}

function toolsMarkup(chapter) {
  return `<a class="bookmark" aria-label="${indexLabel()}" title="${indexLabel()}" href="#contents"><span>⚜</span></a>
    <div class="language" role="group" aria-label="${t('Language', 'Idioma')}">
       <button lang="en" aria-label="EN · English" aria-pressed="${lang === 'en'}">EN</button>
       <button lang="es" aria-label="ES · Español" aria-pressed="${lang === 'es'}">ES</button>
    </div>
    <button id="transcribe" aria-pressed="${book.dataset.reading === 'plain'}">${book.dataset.reading === 'plain' ? t('Manuscript', 'Manuscrito') : t('Transcription', 'Transcripción')}</button>
    <div class="controls">
      ${chapter ? `<a class="previous" href="#${names[chapter - 1]}">${arrow} ${t('Prev', 'Anterior')}</a>` : ''}
      <button id="sound" aria-label="${soundLabel()}" aria-pressed="${sound}">${soundIcon}<span>${soundLabel()}</span></button>
      ${chapter ? `<a class="back" href="#contents">${indexLabel()}</a>` : ''}
      <a class="next" href="#${names[chapter + 1] || 'index'}">${chapter === 5 ? t('Return', 'Inicio') : t('Next', 'Siguiente')} ${arrow}</a>
    </div>`
}

function render() {
  endTurn()
  stopInstrument?.()
  const name = current ? contents(t)[current - 1][1] : indexLabel()
  document.documentElement.lang = lang
  document.title = `${name} · José Fabián Zumbado Ruiz`
  book.dataset.chapter = names[current]
  spread.innerHTML = spreadMarkup(current, location.hash.split('/')[1])
  tools.innerHTML = toolsMarkup(current)
  decorate(spread)
  announce.textContent = name
  stopInstrument = current === 4 ? startInstrument(t) : null
}
const rendered = (previous) =>
  document.dispatchEvent(new CustomEvent('codex:render', { detail: { previous, current } }))

const editing = () => document.documentElement.hasAttribute('data-design')
function openHash() {
  const previous = current
  const pages = Array.from(spread.children)
  const [slug, subpage] = location.hash.slice(1).split('/')
  current = Math.max(0, names.indexOf(slug))
  render()

  const isWork = subpage && current === 2
  const isIndex = slug === 'contents'
  const target = isIndex
    ? spread.querySelector('.contents')
    : isWork
      ? spread.querySelector('#detail')
      : spread.querySelector('h1,h2')
  target.tabIndex = -1
  if (previous >= 0) {
    const focus = isWork && !single.matches ? spread.querySelector('[aria-current]') : target
    focus.focus({ preventScroll: true })
    if (current !== previous) {
      if (sound) rustle()
      if (!editing()) turn(spread, pages, Math.sign(current - previous))
    }
  }
  if (single.matches && (isWork || isIndex)) target.scrollIntoView({ block: 'start' })
  else window.scrollTo(0, 0)
  rendered(previous)
}
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

// Language, layout and edition changes keep the current diagram and instrument values.
function refresh() {
  const selected = spread.querySelector('[data-stage][aria-pressed=true]')?.dataset.stage
  const controls = [...spread.querySelectorAll('input')].map((input) => input.value)
  render()
  if (selected) spread.querySelector(`[data-stage="${selected}"]`).click()
  spread.querySelectorAll('input').forEach((el, i) => {
    el.value = controls[i]
    el.dispatchEvent(new Event('input'))
  })
  rendered(current)
}
if (!composing && document.getElementById('codex-edition')) single.addEventListener('change', refresh)

tools.addEventListener('click', (e) => {
  const button = e.target.closest('button')
  if (!button) return
  if (button.id === 'transcribe') {
    const plain = book.dataset.reading !== 'plain'
    book.dataset.reading = plain ? 'plain' : 'original'
    try {
      localStorage.setItem('codexTranscription', String(plain))
    } catch {}
    button.setAttribute('aria-pressed', String(plain))
    button.textContent = plain ? t('Manuscript', 'Manuscrito') : t('Transcription', 'Transcripción')
    rendered(current)
  } else if (button.lang) {
    lang = button.lang
    try {
      localStorage.setItem('codexLang', lang)
    } catch {}
    refresh()
    tools.querySelector(`[lang="${lang}"]`).focus({ preventScroll: true })
  } else if (button.id === 'sound') {
    sound = !sound
    if (sound) rustle()
    else audio.pause()
    button.setAttribute('aria-pressed', String(sound))
  }
})
window.addEventListener('hashchange', openHash)
openHash()
book.querySelector('.fallback').remove()
// The lit, three-dimensional book on wide screens; the flat codex remains everywhere else.
try {
  startBook({
    book,
    spread,
    tools,
    decorate,
    count: names.length,
    chapter: () => current,
    key: () => location.hash.split('/')[1] || '',
    go: (chapter) => (location.hash = names[chapter]),
    markup: (chapter) => ({ spreadHTML: spreadMarkup(chapter, ''), toolsHTML: toolsMarkup(chapter), name: names[chapter] }),
    instrument: (root) => startInstrument(t, root)(),
  })
} catch (error) {
  console.error(error)
  document.documentElement.classList.remove('gl')
  document.querySelector('.desk-gl')?.remove()
}

document.addEventListener('click', async (e) => {
  if (e.defaultPrevented) return
  const same = e.target.closest('a[href^="#"]')
  if (same && (composing || same.hash === location.hash)) {
    // A fragment link in an embedded document otherwise resolves against the studio's URL.
    e.preventDefault()
    if (same.hash === location.hash) openHash()
    else location.hash = same.hash
  }
  const stage = e.target.closest('[data-stage]')
  if (stage) {
    spread
      .querySelectorAll('[data-stage]')
      .forEach((el) => el.setAttribute('aria-pressed', String(el === stage)))
    spread.querySelector('#explanation').innerHTML = explain(Number(stage.dataset.stage), t)
    decorate(spread, true)
    if (composing) document.dispatchEvent(new Event('codex:stage'))
  }
  const copy = e.target.closest('#copy')
  if (copy) {
    try {
      await navigator.clipboard.writeText(copy.dataset.email)
      copy.textContent = t('Address copied', 'Dirección copiada')
    } catch {
      window.getSelection().selectAllChildren(copy.previousElementSibling)
      copy.textContent = t('Select and copy the address', 'Seleccioná y copiá la dirección')
    }
    announce.textContent = copy.textContent
  }
})

function move(delta) {
  const page = names[current + delta]
  if (page) location.hash = page
}
window.addEventListener('keydown', (e) => {
  if (editing() || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.target.closest('input,textarea,select')) return
  if (e.key === 'ArrowRight') move(1)
  else if (e.key === 'ArrowLeft') move(-1)
  else if (e.key === 'Home') location.hash = 'index'
  else if (e.key === 'End') location.hash = 'contact'
  else if (e.key === 'Escape') location.hash = 'contents'
  else return
  e.preventDefault()
})
let touch
spread.addEventListener(
  'touchstart',
  (e) => {
    touch = !editing() && !document.documentElement.classList.contains('gl') &&
      !e.target.closest('a,button,input,label') && e.touches.length === 1 ? e.touches[0] : null
  },
  { passive: true },
)
spread.addEventListener(
  'touchend',
  (e) => {
    if (!touch || !window.getSelection().isCollapsed) return
    const dx = touch.clientX - e.changedTouches[0].clientX
    const dy = touch.clientY - e.changedTouches[0].clientY
    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.7) move(Math.sign(dx))
    touch = null
  },
  { passive: true },
)

// Only the private editing document exposes the editing bridge. Normal exports are readers.
if (composing) {
  const changed = () => document.dispatchEvent(new Event('codex:ink'))
  window.codexStudio = {
    change(data, rebuild) {
      useEdition(data)
      if (rebuild) refresh()
      changed()
    },
    design(flag) {
      document.documentElement.toggleAttribute('data-design', flag)
      document.dispatchEvent(new Event('codex:design'))
    },
    place(el, edit) { positionPiece(el, edit, single.matches) },
    stage(i) { spread.querySelector(`[data-stage="${i}"]`)?.click() },
    page(slug) {
      if (location.hash === '#' + slug) openHash()
      else location.hash = slug
    },
  }
  document.dispatchEvent(new Event('codex:ready'))
}
