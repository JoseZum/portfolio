// Intersection of two disks, normalized to a uniformly luminous star of radius 1.
export function occultation(r, distance) {
  const d = Math.abs(distance)
  if (d >= 1 + r) return 0
  if (d <= 1 - r) return r * r
  const chord = (1 + d * d - r * r) / (2 * d)
  const angle = (x) => Math.acos(Math.max(-1, Math.min(1, x)))
  return (
    (angle(chord) + r * r * angle((d - chord) / r) - d * Math.sqrt(Math.max(0, 1 - chord * chord))) / Math.PI
  )
}

export function instrument(t) {
  const ticks = Array.from(
    { length: 72 },
    (_, i) => `<path transform="rotate(${5 * i} 200 88)" d="M200 11 v${i % 3 ? 3 : 7}"/>`,
  ).join('')
  return `<h2>${t('A planetary transit', 'Un tránsito planetario')}</h2>
    <p class="hint">${t('Vary the planet’s radius and watch the starlight dip.', 'Cambiá el radio del planeta y observá cómo baja el brillo.')}</p>
    <figure class="transit">
      <svg viewBox="0 0 400 257" aria-hidden="true">
        <g stroke="#975411" fill="none" stroke-width=".9">
          <circle cx="200" cy="88" r="79"/><circle cx="200" cy="88" r="69"/>${ticks}
          <path stroke-dasharray="2 4" d="M29 88H371M200 1V177"/>
          <path d="M23 88l5-3 5 3-5 3zM367 88l5-3 5 3-5 3z"/>
        </g>
        <circle cx="200" cy="88" r="59" fill="#efba53" stroke="#642b10"/>
        <circle cx="200" cy="88" r="56" fill="none" stroke="#c2822e"/>
        <path d="M74 88h252" stroke="#692917" stroke-dasharray="3 4" stroke-width=".8"/>
        <circle id="planet" cx="200" cy="88" r="11" fill="#172939"/>
        <path stroke="#70452b" fill="none" stroke-width=".85" d="M50 184v59h336M50 191h336M50 234h336" stroke-dasharray="2 3"/>
        <g fill="currentColor" font-size="14"><text x="5" y="195">100%</text><text x="13" y="239">84%</text></g>
        <path id="curve" stroke="#14364e" stroke-width="2" fill="none"/>
        <path id="cursor" stroke="#992c1b" stroke-width=".9"/>
        <circle id="sample" fill="#992c1b" r="4"/>
      </svg>
      <figcaption>${t('Light blocked', 'Luz bloqueada')} · <output id="reading" for="radius position"></output></figcaption>
      <div class="control"><label for="radius">${t('Radius', 'Radio')}</label> <input id="radius" type="range" min="3" max="40" value="21"><span id="ratio"></span></div>
      <div class="control"><label for="position">${t('Position', 'Posición')}</label> <input id="position" type="range" min="-160" max="160" value="-42">
        <button id="play" type="button">${t('Play', 'Iniciar')}</button></div>
      <p class="fine">${t('Idealized model. The star has uniform brightness. Radius is a percentage of the star’s radius.', 'Modelo ideal con brillo uniforme. El radio se expresa como porcentaje del radio estelar.')}</p>
    </figure>`
}

export function startInstrument(t, root = document) {
  const find = id => root.querySelector(`[id="${id}"],[id="${id}-second"]`)
  const radius = find('radius'),
    position = find('position'),
    play = find('play')
  let frame, started
  const y = (r, x) => 191 + (occultation(r, x) * 43) / 0.16
  function showPoint() {
    const r = radius.valueAsNumber / 100,
      x = position.valueAsNumber / 100
    const sx = 218 + x * 105,
      sy = y(r, x)
    find('planet').setAttribute('cx', 200 + 59 * x)
    find('cursor').setAttribute('d', `M${sx} 183V243`)
    find('sample').setAttribute('cx', sx)
    find('sample').setAttribute('cy', sy)
    const blocked = (occultation(r, x) * 100).toFixed(2).replace('.', t('.', ',')) + '%'
    const output = find('reading')
    if (output.textContent !== blocked) output.textContent = blocked
  }
  function plot() {
    const r = radius.valueAsNumber / 100
    find('ratio').textContent = radius.value + '%'
    radius.setAttribute('aria-valuetext', radius.value + '%')
    find('planet').setAttribute('r', 59 * r)
    let d = 'M'
    for (let i = -160; i <= 160; i++) d += `${218 + i * 1.05},${y(r, i / 100).toFixed(3)} `
    find('curve').setAttribute('d', d)
    showPoint()
  }
  function stop() {
    cancelAnimationFrame(frame)
    frame = null
    play.textContent = t('Play', 'Iniciar')
  }
  function tick(now) {
    const value = Math.round((now - started) / 18) - 160
    position.value = value
    showPoint()
    if (value >= 160) stop()
    else frame = requestAnimationFrame(tick)
  }
  radius.oninput = plot
  position.oninput = () => {
    stop()
    delete play.dataset.paused
    showPoint()
  }
  play.onclick = () => {
    if (frame) {
      stop()
      play.dataset.paused = 'yes'
      play.textContent = t('Resume', 'Seguir')
      return
    }
    started = performance.now() - (play.dataset.paused ? position.valueAsNumber + 160 : 0) * 18
    delete play.dataset.paused
    play.textContent = t('Pause', 'Pausa')
    frame = requestAnimationFrame(tick)
  }
  plot()
  return stop
}
