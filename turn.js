// Only the moving sheet is sliced. The reader underneath remains real, live HTML.
const motion = matchMedia('(prefers-reduced-motion: reduce)')
export const single = matchMedia('(max-width: 930px)')
let finish

export function endTurn() {
  finish?.()
}

export function turn(spread, previous, direction) {
  if (motion.matches || !previous.length || document.documentElement.classList.contains('gl')) return
  if (single.matches) {
    // The reader scrolls freely on a phone. Hinge only the incoming leaf at the sewing.
    const leaf = spread.firstElementChild
    const origin = direction > 0 ? '100% center' : '0 center'
    const pose = (a, f) => ({
      transformOrigin: origin,
      transform: `perspective(1100px) rotateY(${-direction * a}deg)`,
      filter: `brightness(${f})`,
    })
    const moving = leaf.animate([pose(28,.72), pose(7,.92), pose(0,1)],
      { duration: 350, easing: 'cubic-bezier(.21,.61,.35,1)' })
    finish = () => {
      moving.cancel()
      finish = null
    }
    moving.onfinish = () => { finish = null }
    return
  }
  const right = Number(direction > 0)
  const front = previous[right]
  const still = previous[1 - right]
  const reverse = spread.children[1 - right].cloneNode(true)
  const layer = document.createElement('div')
  layer.className = 'turn'
  layer.inert = true
  layer.setAttribute('aria-hidden', 'true')
  const shade = document.createElement('div')
  shade.className = 'shade'
  shade.style.left = right ? '50%' : '0'
  still.style.left = right ? '0' : '50%'
  layer.append(still, shade)
  for (const leaf of [front, reverse, still]) {
    leaf.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'))
  }
  const width = spread.clientWidth / 2
  const count = 9
  const step = width / count
  const strips = Array.from({ length: count }, (_, i) => {
    const strip = document.createElement('div')
    strip.className = 'strip'
    strip.style.width = step + 'px'
    const glazes = []
    for (const [side, page] of [front, reverse].entries()) {
      const face = document.createElement('div')
      face.className = 'face'
      const copy = page.cloneNode(true)
      copy.style.width = width + 'px'
      const column = right !== side ? i : count - 1 - i
      copy.style.left = -step * column + 'px'
      const glaze = document.createElement('div')
      glaze.className = 'glaze'
      glazes.push(glaze)
      face.append(copy, glaze)
      strip.append(face)
    }
    layer.append(strip)
    return { strip, glazes }
  })
  spread.after(layer)
  let frame, start
  finish = () => {
    cancelAnimationFrame(frame)
    layer.remove()
    finish = null
  }
  function draw(time) {
    start ??= time
    const u = Math.min(1, (time - start) / 630)
    const angle = Math.PI * (0.5 - 0.5 * Math.cos(u * Math.PI))
    const lift = Math.sin(angle)
    let x = 0,
      z = 0
    for (let i = 0; i < count; i++) {
      // Integrate the tangent of a bowed sheet from the gutter outwards.
      const a = angle + lift * (0.5 - (i + 0.5) / count) * 1.32
      const dx = Math.cos(a),
        dz = Math.sin(a)
      const offset = x + (right ? 0 : dx * step)
      const depth = z + (right ? 0 : dz * step)
      strips[i].strip.style.transform =
        `translate3d(${direction * offset}px,0,${depth}px) rotateY(${-direction * a}rad)`
      for (const glaze of strips[i].glazes) glaze.style.opacity = lift * (0.04 + (0.25 * i) / count)
      x += dx * step
      z += dz * step
    }
    shade.style.opacity = 0.41 * lift
    if (u < 1) frame = requestAnimationFrame(draw)
    else finish()
  }
  draw(performance.now())
  start = null
}

window.addEventListener('resize', endTurn)
motion.addEventListener('change', endTurn)
