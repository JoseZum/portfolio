import { asset } from './assets.js'
import { setBearing } from './armorial.js'
import { applyLettering, registerFonts, restoreRuns } from './lettering.js'
// Reader-side layout, shared by the editor, the public reader and the pre-painted turn faces.
// Store deltas against the v3 markup, never HTML copied out of a live or editable document.
const embedded = document.getElementById('codex-edition')
export const composing = embedded?.hasAttribute('data-studio') === true
export let edition = embedded ? JSON.parse(embedded.textContent) : null
registerFonts(edition?.fonts)
export function useEdition(next) {
  if (edition?.fonts !== next?.fonts) registerFonts(next?.fonts)
  edition = next
}

const copy = [
  'h1 span', 'h2', 'h3', 'p', '.rubric', '.profession', '.incipit', '.number',
  '.entry-title', '.note', '.numeral', '.work-name', '.gloss', '.text a', '.election-return', '.exo-study a',
  '.diagram button', 'figcaption:not(.bearing > figcaption)', '.transit label', '.score-label', '.score-points',
  '.fieldbook td', '.fieldbook th', '.gloss-link span', '.ink-aside', '.models-divider',
].join(',')

function safeLink(value) {
  if (/^#[a-z0-9/-]+$/i.test(value)) return value
  try {
    const url = new URL(value)
    if (['https:', 'http:', 'mailto:', 'tel:'].includes(url.protocol)) return url.href
  } catch {}
  return null
}


// A move uses the width of the leaf, not screen pixels. Phone corrections are independent.
export function positionPiece(el, change, small) {
  const place = small ? change.phone ?? change : change
  const { x = 0, y = 0, size = 1 } = place
  const st = el.style
  if (el.dataset.inline) {
    st.position = x || y ? 'relative' : ''
    st.left = x ? x+'cqw' : ''
    st.top = y ? y+'cqw' : ''
  } else {
    st.translate = x || y ? `${x}cqw ${y}cqw` : ''
  }
  if (el.classList.contains('bearing')) {
    st.setProperty('--bearing-size',size)
  } else if (el.tagName === 'IMG') {
    st.scale = size !== 1 ? String(size) : ''
    if (change.angle != null) st.rotate = change.angle+'deg'
    // A plate and its live drawing share one centre and one set of editing handles.
    if (el.nextElementSibling?.matches('.transit svg')) {
      const layer = el.parentElement.style
      layer.setProperty('--plate-shift', st.translate)
      layer.setProperty('--plate-scale', st.scale)
      layer.setProperty('--plate-angle', st.rotate)
    }
  } else {
    if (size !== 1 && !el.dataset.originalSize) {
      el.dataset.originalSize = parseFloat(getComputedStyle(el).fontSize) * 100 / el.closest('.leaf').clientWidth
    }
    st.fontSize = size !== 1 ? Number(el.dataset.originalSize)*size+'cqw' : ''
  }
}

// One alpha mask for both the DOM (including lifted pieces) and the WebGL paint.
function maskPicture(el, mask) {
  if (!mask) return
  el.dataset.mask = mask
  const size = getComputedStyle(el).objectFit === 'contain' ? 'contain' : '100% 100%'
  el.style.mask = `url("${mask}") center / ${size} no-repeat`
}
const initialMask = () => asset('art/initial-d-mask.webp')

export function decorate(spread, stageLeaf = null) {
  if (!edition && !composing) {
    for (const el of spread.querySelectorAll('img.initial')) maskPicture(el, initialMask())
    for (const el of spread.querySelectorAll('.bearing')) setBearing(el)
    return
  }
  const lang = document.documentElement.lang
  const small = matchMedia('(max-width: 930px)').matches
  for (const leaf of spread.querySelectorAll(':scope > .leaf')) {
    if (stageLeaf && leaf !== stageLeaf) continue
    const scope = leaf.dataset.scope
    const ink = leaf.querySelector('.ink')
    const counts = new Map()
    const pageFont = edition?.changes[leaf.dataset.page+':lettering']?.font ?? edition?.bookFont
    // Include generated labels (e.g. the live controls on the transit diagram).
    if (!stageLeaf) applyLettering(leaf,pageFont)
    function add(el, kind, key) {
      const entry = el.closest('[data-entry]')?.dataset.entry
      const id = key ?? scope + ':' + kind + ':' + (entry ?? (counts.get(kind) || 0))
      counts.set(kind, (counts.get(kind) || 0) + 1)
      el.dataset.piece = id
      const edit = edition?.changes[id] || {}
      if (composing && !key) el.dataset.original = el.tagName === 'IMG' ?
        el.src.split('/').pop().replace('.webp','') : el.textContent
      const automatic = el.matches('.number,.entry .numeral,.text .rubric')
      if (automatic) el.dataset.automatic = ''
      if (el.classList.contains('bearing')) {
        setBearing(el,edit)
        el.dataset.original = el.textContent
      }
      if (!automatic && edit.removed) {
        const link = el.parentElement
        if (link.matches('a.external') && ![...link.children].some(child =>
          child !== el && child.getAttribute('aria-hidden') !== 'true' && child.style.display !== 'none'
        )) link.style.display = 'none'
        if (el.nextElementSibling?.matches('.transit svg')) el.nextElementSibling.style.display = 'none'
        el.style.display = 'none'
        return
      }
      if (el.tagName === 'IMG') {
        const image = edition?.images[edit.image]
        if (image) {
          el.src = image
          el.style.objectFit = 'contain'
        }
        const base = !image && el.matches('.initial') && edit.mask === undefined
        maskPicture(el, base ? initialMask() : edition?.images[edit.mask])
        if (edit.alt != null) el.alt = edit.alt
      } else if (!el.classList.contains('bearing')) {
        const str = edit[lang] ?? (key ? edit.en ?? edit.es : undefined)
        if (!automatic && str != null) {
          el.textContent = str
          el.style.whiteSpace = 'pre-wrap'
        }
        restoreRuns(el,edit,lang)
        if (edit.color) el.style.color = edit.color
      }
      if (el.tagName !== 'IMG') applyLettering(el,edit.font ?? pageFont)
      const anchor = el.closest('a')
      if (anchor?.classList.contains('external') || anchor?.closest('.mail')) {
        const url = safeLink(edit.url)
        if (url) {
          anchor.href = url
          if (anchor.closest('.shields')) {
            anchor.target = /^https?:/.test(url) ? '_blank' : '_self'
            anchor.rel = 'noopener noreferrer'
          }
        }
        if (anchor.closest('.mail')) {
          const address = url?.startsWith('mailto:') ? url.slice(7) : el.textContent.trim()
          if (/^[^\s@]+@[^\s@]+$/.test(address)) {
            anchor.href = 'mailto:' + address
            anchor.parentElement.querySelector('[data-email]').dataset.email = address
          }
        }
      }
      if (composing || Object.keys(edit).length) {
        if (getComputedStyle(el).display === 'inline' && el.tagName !== 'IMG') el.dataset.inline = 'true'
        positionPiece(el, edit, small)
      }
    }
    // Keep complex controls and inline links intact. Only their literal labels are edited.
    for (const el of ink.querySelectorAll(copy)) {
      if (stageLeaf && !el.closest('.explanation')) continue
      const stage = el.closest('.explanation') ?
        'step'+(ink.querySelector('[data-stage][aria-pressed=true]')?.dataset.stage ?? 0)+'-' : ''
      const kind = stage + (el.classList[0] || el.tagName.toLowerCase())
      if (!el.children.length) add(el, kind)
      else for (const node of [...el.childNodes]) {
        if (node.nodeType !== 3 || !node.data.trim()) continue
        const label = document.createElement('span')
        label.dataset.fragment = ''
        label.textContent = node.data
        node.replaceWith(label)
        add(label, kind+'-label')
      }
    }
    if (stageLeaf) continue
    // Keep placements, erasures and replacements separate for each opening.
    const preset = leaf.classList.contains('illuminated') ? edition.front+'-art' : 'art'
    for (const img of ink.querySelectorAll('img:not(.bearing > img)')) add(img, preset)
    const copyText = ink.querySelector('[data-initial]')
    if (copyText) {
      const cap = ink.querySelector('.work-initial')
      copyText.toggleAttribute('data-drop', copyText.textContent.startsWith(copyText.dataset.initial) && cap.style.display !== 'none')
    }
    for (const shield of ink.querySelectorAll('.bearing')) add(shield,'shield')
    for (const item of edition?.extras || []) {
      if (item.scope !== scope) continue
      const url = item.kind === 'text' && safeLink(edition.changes[item.id]?.url)
      const shield = item.kind==='shield'
      const el = document.createElement(shield ? 'figure' : item.kind === 'image' ? 'img' : url ? 'a' : 'div')
      el.className = shield ? 'addition bearing' : 'addition'
      if (url) {
        el.href = url
        el.target = '_blank'
        el.rel = 'noopener noreferrer'
      }
      if (item.kind === 'image') {
        el.alt = ''
        el.draggable = false
      }
      ink.append(el)
      add(el, item.kind, item.id)
    }
  }
}
