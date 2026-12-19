import { asset } from './assets.js'
import { paperMarks, paintPaper, wearSheet, patinaSheet } from './wear.js'
// Copies what was put on a laid-out leaf onto three canvases the renderer lights as one surface:
// colour (ink multiplied over white), height (letters, raised paint and gold over black) and
// material (skin, ink, paint, gold). The skin and its grain are laid by the renderer at their
// own resolution, so painting stays cheap. Layout always comes from the browser, never from here.

const INK = 176 // heights, out of 255: the skin's grain sits around 128
const GOLD_H = 246
const M_INK = 80 // material codes
const M_PAINT = 160
const M_GOLD = 255
const GOLD = [148, 105, 42]

const images = new Map()
const svgs = new WeakMap()

// Built-in art is shared throughout the book. A bounded cache keeps replaced
// uploads and successive masks from retaining every past set of relief maps.
const edited = new Map()
// Retain the current armorial spread and its neighbours, not the whole atlas.
const insignia = new Map()
// A few decoded miniatures for the leaves nearest the reader. Keep the original <img> for
// layout and as a fallback after eviction, without pinning a bitmap for every page on mobile.
const miniatures = []
async function decodeMiniature(entry) {
  const { img } = entry
  if (img.naturalWidth * img.naturalHeight < 400000) return
  entry.picture = await createImageBitmap(img)
  miniatures.push(entry)
  if (miniatures.length > 6) {
    const oldest = miniatures.shift()
    oldest.picture.close()
    oldest.picture = oldest.img
  }
}
function load(src, mask) {
  const cache = mask || src.startsWith('data:') ? edited :
    src.startsWith('blob:') && src.endsWith('.svg') ? insignia : images
  const key = mask ? src+'|'+mask : src
  const cached = cache.get(key)
  if (cached) {
    if (cache !== images) {
      cache.delete(key)
      cache.set(key,cached)
    }
    return cached
  }
  const img = new Image()
  img.src = asset(src)
  const entry = {img, picture:img, ready:img.decode().catch(() => {})}
  if (!mask && img.src.endsWith('.webp') && document.documentElement.hasAttribute('data-phone') && window.createImageBitmap) {
    // Reuse the same decode across colour, relief and the GPU upload.
    entry.ready = entry.ready.then(() => decodeMiniature(entry)).catch(() => {})
  }
  if (mask) {
    const alpha = new Image()
    alpha.src = mask
    entry.ready = Promise.all([entry.ready,alpha.decode()]).then(() => {
      const w = img.naturalWidth, h = img.naturalHeight
      if (!w || !h) return
      const c = surface(w,h), ctx = c.getContext('2d')
      ctx.drawImage(img,0,0)
      ctx.globalCompositeOperation = 'destination-in'
      ctx.drawImage(alpha,0,0,w,h)
      entry.picture = c
    }).catch(() => {})
  }
  cache.set(key,entry)
  if ((cache === edited && cache.size > 8) || (cache === insignia && cache.size > 56)) {
    cache.delete(cache.keys().next().value)
  }
  return entry
}

function rgb(str) {
  const m = str.match(/[\d.]+/g) || [0, 0, 0, 0]
  return { r: +m[0], g: +m[1], b: +m[2], a: m[3] === undefined ? 1 : +m[3] }
}
const golden = (c) => Math.abs(c.r - GOLD[0]) + Math.abs(c.g - GOLD[1]) + Math.abs(c.b - GOLD[2]) < 40

// Raised paint and gold, computed once per illustration from its own pixels.
// Only the illuminated borders carry shell gold; the woodcuts were coloured with plain washes.
const GILDED = /\/(troyes|bruges|flourish|sprig|initial-d|letter-d|device|orb|evangelist|copy-shield|copy-capital)\.webp/
function surface(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas
}
function relief(entry) {
  if (entry.relief) return entry.relief
  const gilded = GILDED.test(entry.img.src)
  const { img } = entry
  // Keep the original miniature in colour. Its relief only needs to resolve the surface grain.
  const limit = document.documentElement.hasAttribute('data-phone') ?
    (img.src.endsWith('.svg') ? 320 : 768) : 1840
  const scale = Math.min(1, limit / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.max(1, Math.round(img.naturalWidth * scale))
  const h = Math.max(1, Math.round(img.naturalHeight * scale))
  const src = surface(w, h).getContext('2d', { willReadFrequently: true })
  src.drawImage(entry.picture, 0, 0, w, h)
  const px = src.getImageData(0, 0, w, h).data
  const height = new ImageData(w, h)
  const mat = new ImageData(w, h)
  const heights = height.data, materials = mat.data
  for (let i = 0; i < px.length; i += 4) {
    const a = px[i + 3] / 255
    if (a < 0.03) continue
    const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255
    let gold = false
    if (gilded) {
      const max = Math.max(r, g, b), min = Math.min(r, g, b)
      if (max > .42 && max < .93 && (max - min) / max > .42) {
        const hue = max === r ? (60 * (g-b)) / (max-min) : max === g ? 120 + (60 * (b-r)) / (max-min) : 240 + (60 * (r-g)) / (max-min)
        gold = hue > 30 && hue < 58
      }
    }
    const lum = 0.3 * r + 0.59 * g + 0.11 * b
    heights[i] = heights[i+1] = heights[i+2] = gold ? GOLD_H - 10 + 10 * (1 - lum) : 150 + 62 * a + 34 * (1 - lum) * a
    heights[i+3] = 255 * Math.min(1, a * 1.4)
    materials[i] = materials[i+1] = materials[i+2] = gold ? M_GOLD : M_PAINT
    materials[i+3] = 255 * Math.min(1, a * 1.6)
  }
  const toCanvas = (data) => {
    const c = surface(w, h)
    c.getContext('2d').putImageData(data, 0, 0)
    return c
  }
  return (entry.relief = { height: toCanvas(height), mat: toCanvas(mat) })
}

// A canvas silhouette of anything dark, for svgs drawn from markup.
function silhouette(img, w, h, level) {
  const c = surface(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)))
  const ctx = c.getContext('2d')
  ctx.drawImage(img, 0, 0, c.width, c.height)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = `rgb(${level},${level},${level})`
  ctx.fillRect(0, 0, c.width, c.height)
  return c
}

const hasTransform = (cs) =>
  cs.transform !== 'none' || cs.rotate !== 'none' || cs.scale !== 'none' || cs.translate !== 'none'

// The element's own box before its transform, and that transform in canvas units.
function geometry(el, cs, box, s, measureFlat) {
  let r
  const moved = hasTransform(cs)
  if (moved) {
    const st = el.style
    const saved = [st.transition, st.transform, st.rotate, st.scale, st.translate]
    st.transition = 'none'
    st.transform = st.rotate = st.scale = st.translate = 'none'
    try {
      r = el.getBoundingClientRect()
      measureFlat?.()
    } finally {
      ;[, st.transform, st.rotate, st.scale, st.translate] = saved
      getComputedStyle(el).transform
      st.transition = saved[0]
    }
  } else r = el.getBoundingClientRect()
  const g = { x: (r.left - box.left) * s, y: (r.top - box.top) * s, w: r.width * s, h: r.height * s, m: null }
  if (moved) {
    const [ox, oy] = cs.transformOrigin.split(' ').map(parseFloat)
    const cx = g.x + ox * s, cy = g.y + oy * s
    const m = new DOMMatrix().translateSelf(cx, cy)
    if (cs.translate !== 'none') {
      const [tx, ty = '0'] = cs.translate.split(' ')
      m.translateSelf(parseFloat(tx) * s, parseFloat(ty) * s)
    }
    if (cs.rotate !== 'none') m.rotateSelf(parseFloat(cs.rotate.split(' ').pop()))
    if (cs.scale !== 'none') {
      const [sx, sy = sx] = cs.scale.split(' ').map(parseFloat)
      m.scaleSelf(sx, sy)
    }
    if (cs.transform !== 'none') {
      const t = new DOMMatrix(cs.transform)
      t.e *= s
      t.f *= s
      m.multiplySelf(t)
    }
    g.m = m.translateSelf(-cx, -cy)
  }
  return g
}

function bounds(g) {
  if (!g.m) return [g.x, g.y, g.x + g.w, g.y + g.h]
  const pts = [
    [g.x, g.y],
    [g.x + g.w, g.y],
    [g.x, g.y + g.h],
    [g.x + g.w, g.y + g.h],
  ].map(([x, y]) => g.m.transformPoint(new DOMPoint(x, y)))
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y)
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

const fontOf = (cs, s) =>
  `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * s}px ${cs.fontFamily}`

function shadowOf(cs, s) {
  if (cs.textShadow === 'none') return null
  const color = cs.textShadow.match(/rgba?\([^)]*\)/)?.[0]
  const [x = 0, y = 0, blur = 0] = cs.textShadow.replace(/rgba?\([^)]*\)/, '').match(/-?[\d.]+/g)?.map(Number) || []
  return { color, x: x * s, y: y * s, blur: blur * s }
}

function gradient(str) {
  const inner = str.slice(str.indexOf('(') + 1, str.lastIndexOf(')'))
  const parts = inner.split(/,(?![^(]*\))/).map((p) => p.trim())
  const angle = /deg$/.test(parts[0]) ? parseFloat(parts.shift()) : 180
  const stops = parts.map((p, i) => {
    const color = p.match(/rgba?\([^)]*\)|#[0-9a-f]+|transparent/i)?.[0] || 'transparent'
    const at = p.match(/([\d.]+)%/)
    return { color, at: at ? +at[1] / 100 : null, i }
  })
  stops.forEach((st, i) => (st.at ??= stops.length > 1 ? i / (stops.length - 1) : 0))
  return { angle, stops }
}

function polygon(str, g, s) {
  const inner = str.slice(str.indexOf('(') + 1, str.lastIndexOf(')'))
  return inner.split(',').map((pair) => {
    const [a, b] = pair.trim().split(/\s+/)
    const v = (t, len) => (t.endsWith('%') ? (parseFloat(t) / 100) * len : parseFloat(t) * s)
    return [g.x + v(a, g.w), g.y + v(b, g.h)]
  })
}

// Text nodes that are painted as part of an element, skipping out-of-flow descendants.
function inflowText(el) {
  const out = []
  const walk = (node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) out.push(child)
      else if (child.nodeType === 1) {
        const cs = getComputedStyle(child)
        if (cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed') continue
        walk(child)
      }
    }
  }
  walk(el)
  return out
}

const range = document.createRange()

function textOps(node, el, cs, box, s, alpha, ops) {
  const str = node.data
  if (!str.trim()) return
  const upper = cs.textTransform === 'uppercase'
  const base = { font: fontOf(cs, s), color: cs.color, ls: (parseFloat(cs.letterSpacing) || 0) * s, shadow: shadowOf(cs, s), alpha, gold: golden(rgb(cs.color)) }
  // ::first-letter has its own face and size on openings and titles.
  let first = null
  if (node === [...el.childNodes].find((n) => n.nodeType === 3 && n.data.trim())) {
    const fl = getComputedStyle(el, '::first-letter')
    if (fl.fontSize !== cs.fontSize || fl.fontFamily !== cs.fontFamily || fl.color !== cs.color)
      first = { font: fontOf(fl, s), color: fl.color, ls: 0, shadow: shadowOf(fl, s), alpha, gold: golden(rgb(fl.color)) }
  }
  for (const m of str.matchAll(/\S+/g)) {
    let start = m.index
    const end = start + m[0].length
    if (first) {
      range.setStart(node, start)
      range.setEnd(node, start + 1)
      const r = range.getBoundingClientRect()
      if (r.width) ops.push({ k: 'text', ...first, text: str[start], x: (r.left - box.left) * s, top: (r.top - box.top) * s, h: r.height * s, b: [(r.left - box.left) * s, (r.top - box.top) * s, (r.right - box.left) * s, (r.bottom - box.top) * s] })
      first = null
      start += 1
      if (start >= end) continue
    }
    range.setStart(node, start)
    range.setEnd(node, end)
    for (const r of range.getClientRects()) {
      if (!r.width) continue
      const text = str.slice(start, end)
      ops.push({ k: 'text', ...base, text: upper ? text.toUpperCase() : text, x: (r.left - box.left) * s, top: (r.top - box.top) * s, h: r.height * s, b: [(r.left - box.left) * s, (r.top - box.top) * s, (r.right - box.left) * s, (r.bottom - box.top) * s] })
      break
    }
  }
}

function underlineOps(el, cs, box, s, alpha, ops) {
  const lines = []
  for (const node of inflowText(el)) {
    if (!node.data.trim()) continue
    range.selectNodeContents(node)
    for (const r of range.getClientRects()) {
      if (!r.width) continue
      const line = lines.find((l) => Math.abs(l.top - r.top) < 2)
      if (line) {
        line.left = Math.min(line.left, r.left)
        line.right = Math.max(line.right, r.right)
      } else lines.push({ top: r.top, left: r.left, right: r.right, h: r.height })
    }
  }
  const size = parseFloat(cs.fontSize)
  const offset = cs.textUnderlineOffset.endsWith('em') ? parseFloat(cs.textUnderlineOffset) * size : parseFloat(cs.textUnderlineOffset) || size * 0.12
  const width = parseFloat(cs.textDecorationThickness) || 1
  for (const l of lines) {
    // The baseline sits where the font's ascent ends inside the run's box.
    ops.push({ k: 'underline', font: fontOf(cs, s), top: (l.top - box.top) * s, x1: (l.left - box.left) * s, x2: (l.right - box.left) * s, offset: offset * s, width: width * s, color: cs.textDecorationColor, alpha, b: [(l.left - box.left) * s, (l.top - box.top) * s, (l.right - box.left) * s, (l.top + l.h - box.top + offset + 2) * s] })
  }
}

function borderOps(el, cs, box, s, alpha, ops) {
  const r = el.getBoundingClientRect()
  for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
    const w = parseFloat(cs[`border${side}Width`])
    if (!w || cs[`border${side}Style`] === 'none') continue
    const color = cs[`border${side}Color`]
    if (rgb(color).a === 0) continue
    const x = (r.left - box.left) * s, y = (r.top - box.top) * s, W = r.width * s, H = r.height * s, t = w * s
    const rect = { Top: [x, y, W, t], Bottom: [x, y + H - t, W, t], Left: [x, y, t, H], Right: [x + W - t, y, t, H] }[side]
    ops.push({ k: 'rect', rect, color, alpha, gold: golden(rgb(color)), b: [rect[0], rect[1], rect[0] + rect[2], rect[1] + rect[3]] })
  }
}

// Builds the list of everything inked on a leaf, in reading order, measured in canvas units.
export function collect(leaf, extras, width) {
  const box = leaf.getBoundingClientRect()
  const s = width / box.width
  const ops = []
  const walk = (el, alpha, flat = false) => {
    const cs = getComputedStyle(el)
    if (cs.display === 'none') return
    const a = alpha * parseFloat(cs.opacity)
    // A piece the editor is moving is shown by the DOM until it lands.
    if (a < 0.02 || el.matches('.vellum, .grain, .language, .bookmark, .to-index, [data-lifted=moving]')) return
    if (el.tagName === 'IMG') {
      if (!el.currentSrc && !el.src) return
      const g = geometry(el, cs, box, s)
      ops.push({ k: 'img', src: el.currentSrc || el.src, g, fit: cs.objectFit, alpha: a, el, b: bounds(g) })
      return
    }
    if (el.tagName === 'svg') {
      const g = geometry(el, cs, box, s)
      const clone = el.cloneNode(true)
      const drop = []
      el.querySelectorAll('*').forEach((n, i) => getComputedStyle(n).display === 'none' && drop.push(i))
      const all = clone.querySelectorAll('*')
      drop.forEach((i) => all[i].remove())
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
      clone.setAttribute('width', Math.max(1, Math.round(g.w)))
      clone.setAttribute('height', Math.max(1, Math.round(g.h)))
      clone.setAttribute('color', cs.color)
      clone.setAttribute('font-family', 'Georgia, serif')
      ops.push({ k: 'svg', markup: new XMLSerializer().serializeToString(clone), g, alpha: a, el, b: bounds(g) })
      return
    }
    if (el.tagName === 'INPUT' && el.type === 'range') {
      const g = geometry(el, cs, box, s)
      const t = (el.valueAsNumber - +el.min) / (+el.max - +el.min || 1)
      ops.push({ k: 'range', g, t, color: getComputedStyle(el).getPropertyValue('--rubric').trim() || '#7f1d13', alpha: a, b: bounds(g) })
      return
    }
    // A rotated DOM Range gives axis-aligned boxes, not the baselines of its words.
    // Measure the marginal note flat, then turn its ink and rule together on the page.
    if (!flat && el.matches('.ink-aside') && hasTransform(cs)) {
      const first = ops.length
      const g = geometry(el, cs, box, s, () => walk(el, alpha, true))
      const b = bounds(g)
      for (let i = first; i < ops.length; i++) {
        ops[i].g = g
        ops[i].b = b
      }
      return
    }
    const bg = rgb(cs.backgroundColor)
    if (bg.a > 0 || cs.backgroundImage.startsWith('linear-gradient')) {
      const g = geometry(el, cs, box, s)
      const shape = cs.clipPath.startsWith('polygon') ? polygon(cs.clipPath, g, s) : null
      const fill = bg.a > 0 ? cs.backgroundColor : null
      const grad = cs.backgroundImage.startsWith('linear-gradient') ? gradient(cs.backgroundImage) : null
      const gold = fill ? golden(bg) : grad.stops.some((st) => golden(rgb(st.color)))
      ops.push({ k: 'decor', g, shape, fill, grad, gold, alpha: a, b: bounds(g) })
    }
    borderOps(el, cs, box, s, a, ops)
    if (cs.textDecorationLine.includes('underline')) underlineOps(el, cs, box, s, a, ops)
    for (const child of el.childNodes) {
      if (child.nodeType === 3) textOps(child, el, cs, box, s, a, ops)
      else if (child.nodeType === 1) walk(child, a)
    }
  }
  walk(leaf, 1)
  for (const el of extras) walk(el, 1)
  return { ops, s, W: width, H: Math.round(box.height * s), box, marks:paperMarks(leaf) }
}

// Decodes everything the list needs before it can be drawn synchronously.
export async function prepare(page) {
  const waits = []
  if (page.marks?.length) {
    page.wear = load(wearSheet)
    waits.push(page.wear.ready)
    if (page.marks.some(m=>m.layer)) {
      page.patina = load(patinaSheet)
      waits.push(page.patina.ready)
    }
  }
  for (const op of page.ops) {
    if (op.k === 'img') {
      op.entry = load(op.src, op.el.dataset.mask)
      waits.push(op.entry.ready)
    } else if (op.k === 'svg') {
      const cached = svgs.get(op.el)
      if (cached?.markup === op.markup) {
        op.image = cached.image
        waits.push(cached.ready)
      }
      else {
        const image = new Image()
        image.src = URL.createObjectURL(new Blob([op.markup], { type: 'image/svg+xml' }))
        const ready = image.decode().catch(() => {}).finally(() => URL.revokeObjectURL(image.src))
        svgs.set(op.el, { markup: op.markup, image, ready })
        op.image = image
        waits.push(ready)
      }
    }
  }
  // Reading fonts.ready forces a style pass; once every face has arrived there is nothing to wait for.
  if (document.fonts && document.fonts.status !== 'loaded') waits.push(document.fonts.ready)
  await Promise.all(waits)
}

function contain(op, img) {
  const { g } = op
  if (op.fit !== 'contain' || !img.naturalWidth) return [g.x, g.y, g.w, g.h]
  const k = Math.min(g.w / img.naturalWidth, g.h / img.naturalHeight)
  const w = img.naturalWidth * k, h = img.naturalHeight * k
  return [g.x + (g.w - w) / 2, g.y + (g.h - h) / 2, w, h]
}

function baseline(ctx, op) {
  ctx.font = op.font
  // The same op is drawn on three canvases and again for every hover; measure it once.
  op.ascent ??= ctx.measureText('Hg').fontBoundingBoxAscent
  return op.top + op.ascent
}

function decorPath(ctx, op) {
  ctx.beginPath()
  if (op.shape) {
    op.shape.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.closePath()
  } else ctx.rect(op.g.x, op.g.y, op.g.w, op.g.h)
}

function decorFill(ctx, op, level) {
  if (!op.grad) return level === null ? op.fill : `rgb(${level},${level},${level})`
  const { g } = op
  const horizontal = Math.abs(op.grad.angle - 90) < 1 || Math.abs(op.grad.angle - 270) < 1
  const lin = horizontal ? ctx.createLinearGradient(g.x, 0, g.x + g.w, 0) : ctx.createLinearGradient(0, g.y, 0, g.y + g.h)
  for (const st of op.grad.stops) {
    const c = rgb(st.color)
    lin.addColorStop(Math.min(1, Math.max(0, st.at)), level === null ? st.color : `rgba(${level},${level},${level},${c.a})`)
  }
  return lin
}

// layer: 'albedo' multiplies ink into the skin; 'height' and 'mat' keep the highest value.
function drawOp(ctx, op, layer) {
  ctx.save()
  ctx.globalAlpha = op.alpha
  ctx.globalCompositeOperation = layer === 'albedo' ? 'multiply' : 'lighten'
  const level = layer === 'albedo' ? null : layer === 'height' ? (op.gold ? GOLD_H : INK) : op.gold ? M_GOLD : M_INK
  const gray = level === null ? null : `rgb(${level},${level},${level})`
  if (op.g?.m) ctx.setTransform(ctx.getTransform().multiply(op.g.m))
  switch (op.k) {
    case 'text': {
      ctx.font = op.font
      ctx.fontKerning = 'normal'
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${op.ls}px`
      ctx.fillStyle = gray ?? op.color
      if (op.shadow && layer === 'albedo') {
        ctx.shadowColor = op.shadow.color
        ctx.shadowOffsetX = op.shadow.x
        ctx.shadowOffsetY = op.shadow.y
        ctx.shadowBlur = op.shadow.blur
      }
      op.ascent ??= ctx.measureText(op.text).fontBoundingBoxAscent
      ctx.fillText(op.text, op.x, op.top + op.ascent)
      break
    }
    case 'underline': {
      const y = baseline(ctx, op) + op.offset
      ctx.fillStyle = gray ?? op.color
      ctx.fillRect(op.x1, y, op.x2 - op.x1, Math.max(1, op.width))
      break
    }
    case 'rect':
      ctx.fillStyle = gray ?? op.color
      ctx.fillRect(...op.rect)
      break
    case 'decor':
      decorPath(ctx, op)
      ctx.fillStyle = decorFill(ctx, op, level)
      ctx.fill()
      break
    case 'img': {
      const img = op.entry.img
      if (!img.naturalWidth) break
      const [x, y, w, h] = contain(op, img)
      // Opaque miniature paint covers earlier pigment. The renderer still
      // multiplies the complete painting by the parchment, as on the flat leaf.
      if (op.el.classList.contains('illumination')) ctx.globalCompositeOperation='source-over'
      if (layer === 'albedo') ctx.drawImage(op.entry.picture, x, y, w, h)
      else ctx.drawImage(relief(op.entry)[layer], x, y, w, h)
      break
    }
    case 'svg': {
      if (!op.image?.naturalWidth) break
      const { x, y, w, h } = op.g
      // Large diagrams can contain thousands of paths. Rasterize them once for all three layers.
      if (!op.raster && w * h > 160000) {
        op.raster = surface(Math.ceil(w), Math.ceil(h))
        op.raster.getContext('2d').drawImage(op.image, 0, 0, op.raster.width, op.raster.height)
      }
      const source = op.raster || op.image
      // Like the painted miniatures, a scroll can cover previously laid ink.
      if (layer === 'albedo' && op.el.classList.contains('illumination')) ctx.globalCompositeOperation = 'source-over'
      if (layer === 'albedo') ctx.drawImage(source, x, y, w, h)
      else {
        op.sil ??= {}
        op.sil[level] ??= silhouette(source, w, h, level)
        ctx.drawImage(op.sil[level], x, y, w, h)
      }
      break
    }
    case 'range': {
      const { x, y, w, h } = op.g
      const mid = y + h / 2, r = Math.min(h * 0.42, w * 0.05)
      ctx.fillStyle = gray ?? op.color
      ctx.globalAlpha = op.alpha * 0.45
      ctx.fillRect(x + r, mid - h * 0.05, w - 2 * r, Math.max(1, h * 0.1))
      ctx.globalAlpha = op.alpha
      ctx.fillRect(x + r, mid - h * 0.07, (w - 2 * r) * op.t, Math.max(1, h * 0.14))
      ctx.beginPath()
      ctx.arc(x + r + (w - 2 * r) * op.t, mid, r, 0, Math.PI * 2)
      ctx.fill()
      break
    }
  }
  ctx.restore()
}

export function canvases(W, H) {
  const make = (w, h) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    return c
  }
  return { W, H, albedo: make(W, H), height: make(W, H), mat: make(Math.ceil(W / 2), Math.ceil(H / 2)) }
}

const meets = (b, r) => b[0] < r[2] && b[2] > r[0] && b[1] < r[3] && b[3] > r[1]

// Draws every op meeting rect r (canvas units) onto the three canvases. Full-leaf fills with
// blend modes cost ~50 ms a canvas to rasterise, so the renderer adds skin and grain itself.
export function draw(page, target, r = [0, 0, page.W, page.H]) {
  const { W, H } = target
  const a = target.albedo.getContext('2d')
  const h = target.height.getContext('2d')
  const m = target.mat.getContext('2d')
  const [x0, y0, x1, y1] = [Math.max(0, Math.floor(r[0])), Math.max(0, Math.floor(r[1])), Math.min(W, Math.ceil(r[2])), Math.min(H, Math.ceil(r[3]))]
  if (x1 <= x0 || y1 <= y0) return
  for (const [ctx, k, ground] of [[a, 1, '#fff'], [h, 1, '#000'], [m, 0.5, '#000']]) {
    ctx.save()
    ctx.setTransform(k, 0, 0, k, 0, 0)
    ctx.beginPath()
    ctx.rect(x0, y0, x1 - x0, y1 - y0)
    ctx.clip()
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = ground
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
  }
  paintPaper(a,page,[x0,y0,x1,y1])
  for (const op of page.ops) {
    if (!meets(op.b, [x0, y0, x1, y1])) continue
    drawOp(a, op, 'albedo')
    drawOp(h, op, 'height')
    drawOp(m, op, 'mat')
  }
  a.restore()
  h.restore()
  m.restore()
  return [x0, y0, x1, y1]
}
